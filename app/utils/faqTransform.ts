/**
 * @fileoverview FAQ transformation utilities for markdown AST processing
 * @description Provides functions to transform markdown AST nodes into structured FAQ data.
 * Handles extraction of questions, answers, "new" badges, and dynamic placeholder replacement.
 *
 * @module faqTransform
 */

/**
 * Represents attributes for a markdown element node.
 * Common attributes include class, id, style, and ARIA attributes.
 */
export interface MarkdownNodeAttributes {
  class?: string;
  id?: string;
  style?: string;
  [key: string]: string | number | boolean | undefined;
}

/**
 * Represents a markdown AST element node.
 * Element nodes are arrays with the structure: [tagName, attributes, ...children]
 *
 * @example
 * ```ts
 * // Paragraph with text: ['p', {}, 'Hello world']
 * // Heading with ID: ['h3', {id: 'my-heading'}, 'My Heading']
 * // Nested elements: ['div', {class: 'container'}, ['p', {}, 'Text']]
 * ```
 */
export type MarkdownElementNode = [
  string, // Tag name (e.g., 'p', 'h3', 'div')
  MarkdownNodeAttributes, // Attributes object
  ...MarkdownNode[], // Child nodes
];

/**
 * Represents a markdown AST text node.
 * Text nodes are simple strings.
 */
export type MarkdownTextNode = string;

/**
 * Union type for all possible markdown AST node types.
 * A node can be either a text node (string) or an element node (array).
 */
export type MarkdownNode = MarkdownTextNode | MarkdownElementNode;

/**
 * Legacy type alias for backward compatibility.
 * @deprecated Use MarkdownNode instead
 */
type MiniMarkNode = MarkdownNode;

/**
 * Number of days a question keeps its badge after its date tag.
 * Questions marked with {new:YYYY-MM-DD} show a "NEW" chip and questions marked
 * with {updated:YYYY-MM-DD} show an "Updated on mm/dd/yyyy" chip for this many days.
 *
 * @constant {number}
 * @default 21
 */
const NEW_QUESTION_DAYS = 21;

/**
 * Calculates days remaining until the compliance deadline (April 26, 2027).
 * The deadline is midnight Central Time (Chicago timezone, UTC-5 in April due to DST).
 * Extended from the original April 24, 2026 date by DOJ Interim Final Rule on April 20, 2026.
 *
 * @returns {number} Number of days remaining (0 if deadline has passed)
 * @private
 */
function getDaysUntilDeadline(): number {
  // April 26, 2027 midnight in Chicago (CDT = UTC-5)
  const deadline = new Date("2027-04-26T00:00:00-05:00").getTime();
  const now = Date.now();
  const distance = deadline - now;
  if (distance <= 0) return 0;
  return Math.floor(distance / (1000 * 60 * 60 * 24));
}

/**
 * Type guard to check if a node is an element node (not a text node).
 *
 * Element nodes are arrays where the first element is the tag name.
 *
 * @param node - The node to check
 * @returns True if the node is an element node
 * @private
 */
function isElementNode(node: MarkdownNode): node is MarkdownElementNode {
  return Array.isArray(node) && typeof node[0] === "string";
}

/**
 * Gets the tag name from an element node.
 *
 * @param node - The element node (array with tag name as first element)
 * @returns The tag name (e.g., 'p', 'h3', 'ul')
 * @private
 */
function tagName(node: MarkdownElementNode): string {
  return node[0];
}

/**
 * Replaces dynamic placeholders in text nodes with actual values.
 *
 * Currently supports:
 * - `{days_until_deadline}` - Replaced with days until April 26, 2027
 *
 * @param {string} text - Text that might contain placeholders
 * @returns {string} Text with placeholders replaced with actual values
 * @private
 *
 * @example
 * ```ts
 * replaceDynamicPlaceholders("There are {days_until_deadline} days left")
 * // Returns: "There are 123 days left"
 * ```
 */
function replaceDynamicPlaceholders(text: string): string {
  const daysUntilDeadline = getDaysUntilDeadline();
  return text.replace(/\{days_until_deadline\}/g, daysUntilDeadline.toString());
}

/**
 * Extracts text content from a node recursively.
 *
 * Handles both text nodes (strings) and element nodes (arrays).
 * For element nodes, recursively extracts text from all children.
 *
 * @param node - The node to extract text from
 * @returns Extracted text content
 * @private
 */
function extractNodeText(node: MarkdownNode): string {
  if (typeof node === "string") return node;
  if (Array.isArray(node) && node.length > 2) {
    return node.slice(2).map(extractNodeText).join("");
  }
  return "";
}

/**
 * Checks if a date string is within the "new" window.
 *
 * A question is considered "new" if its date is within NEW_QUESTION_DAYS
 * (default: 21 days) of the current date.
 *
 * @param {string} dateStr - Date string in YYYY-MM-DD format
 * @param {number} [now] - The time to compare with. Pages pass `useRenderClock()`
 * so the server and the browser agree while the page hydrates.
 * @returns {boolean} True if the date is within the new window, false otherwise
 *
 * @example
 * ```ts
 * // If today is 2026-01-10
 * isWithinNewWindow('2026-01-05') // true (5 days ago, within the 21-day window)
 * isWithinNewWindow('2025-12-15') // false (26 days ago, outside the window)
 * ```
 */
export function isWithinNewWindow(dateStr: string, now: number = Date.now()): boolean {
  const addedDate = new Date(dateStr);
  const diffTime = now - addedDate.getTime();
  const diffDays = diffTime / (1000 * 60 * 60 * 24);
  return diffDays <= NEW_QUESTION_DAYS;
}

/**
 * Pattern for text that acts as a section heading (bold labels like "References:",
 * "Full explanation:", "1. Accessibility expands who we can reach.").
 * Used to convert <strong> inside <p> to proper <h4> for WCAG 1.3.1 (Info and Relationships).
 *
 * @constant {RegExp}
 * @private
 */
const HEADING_LIKE_PATTERN =
  /^[\d.]*\s*.{3,120}[.:]$/;

/**
 * Checks if a paragraph node contains only a single strong child with heading-like text.
 * Such patterns (e.g. **References:**, **Full explanation:**) should use proper heading markup.
 *
 * @param node - The node to check
 * @returns True if the node should be converted to h4
 * @private
 */
function isHeadingLikeParagraph(node: MarkdownNode): boolean {
  if (!isElementNode(node) || tagName(node) !== "p") return false;
  const children = node.slice(2) as MarkdownNode[];
  if (children.length === 0) return false;
  // Single child that is a strong element
  if (children.length === 1 && isElementNode(children[0]) && tagName(children[0]) === "strong") {
    const text = extractNodeText(children[0]).trim();
    return text.length > 0 && HEADING_LIKE_PATTERN.test(text);
  }
  return false;
}

/**
 * The kind of badge a question carries: brand-new question vs. revised question.
 */
export type FaqBadgeKind = "new" | "updated";

/**
 * Badge information extracted from a question's date tag.
 *
 * @interface TaggedBadgeInfo
 * @property {string} date - Date string in YYYY-MM-DD format
 * @property {FaqBadgeKind} kind - "new" for {new:...} tags, "updated" for {updated:...} tags
 */
export interface TaggedBadgeInfo {
  date: string;
  kind: FaqBadgeKind;
}

/**
 * Regular expression pattern to match the "new"/"updated" tags in various formats.
 *
 * Supports:
 * - `{new:2026-08-13}` / `{updated:2025-12-27}` - Curly braces format (preferred, survives markdown parsing)
 * - `<!-- new:2026-08-13 -->` / `<!-- updated:2025-12-27 -->` - HTML comment format (may be stripped by parser)
 *
 * Capture groups: [1] kind (curly), [2] date (curly), [3] kind (comment), [4] date (comment)
 *
 * @constant {RegExp}
 * @private
 */
const NEW_TAG_PATTERN =
  /(?:\{(new|updated):\s*(\d{4}-\d{2}-\d{2})\}|<!--\s*(new|updated):\s*(\d{4}-\d{2}-\d{2})\s*-->)/;

/**
 * Extracts the date and kind from a `{new:YYYY-MM-DD}` or `{updated:YYYY-MM-DD}` tag
 * (or their HTML-comment equivalents), regardless of whether the date is still
 * within the badge window.
 *
 * @param answerNodes - Array of answer nodes to search
 * @returns Badge info ({date, kind}) if a tag is found, null otherwise
 */
export function extractTaggedInfo(
  answerNodes: MarkdownNode[]
): TaggedBadgeInfo | null {
  try {
    for (const node of answerNodes) {
      let text: string | null = null;
      if (typeof node === "string") {
        text = node;
      } else if (isElementNode(node) && tagName(node) === "p") {
        text = extractNodeText(node);
      }
      if (text) {
        const match = text.match(NEW_TAG_PATTERN);
        if (match) {
          const kind = (match[1] || match[3]) as FaqBadgeKind | undefined;
          const dateStr = match[2] || match[4];
          if (kind && dateStr) return { date: dateStr, kind };
        }
      }
    }
    return null;
  } catch (error) {
    console.error("Error extracting tagged badge info from FAQ nodes:", error);
    return null;
  }
}

/**
 * Extracts the date from a `{new:YYYY-MM-DD}` or `{updated:YYYY-MM-DD}` tag,
 * regardless of whether the date is still within the badge window.
 *
 * This is useful for features like sorting by the tag date while still keeping
 * the visual chip limited to a recent window.
 *
 * @param answerNodes - Array of answer nodes to search
 * @returns Date string (YYYY-MM-DD) if found, null otherwise
 */
export function extractTaggedDate(answerNodes: MarkdownNode[]): string | null {
  return extractTaggedInfo(answerNodes)?.date ?? null;
}

/**
 * Extracts the "new" date from answer nodes if present.
 *
 * Searches through answer nodes for the new tag pattern and returns the date
 * if found and within the new window. Returns null if not found or outside window.
 *
 * @param answerNodes - Array of answer nodes to search
 * @returns Date string (YYYY-MM-DD) if found and within window, null otherwise
 *
 * @example
 * ```ts
 * const nodes = [['p', {}, '{new:2026-01-01}'], ['p', {}, 'Answer text']]
 * extractNewDate(nodes) // Returns: "2026-01-01" if within 21 days
 * ```
 */
export function extractNewDate(answerNodes: MarkdownNode[]): string | null {
  try {
    const taggedDate = extractTaggedDate(answerNodes);
    if (!taggedDate) return null;
    return isWithinNewWindow(taggedDate) ? taggedDate : null;
  } catch (error) {
    console.error("Error extracting new date from FAQ nodes:", error);
    return null;
  }
}

/**
 * Removes the "new" tag from answer nodes so it doesn't display.
 *
 * Also replaces dynamic placeholders like `{days_until_deadline}` with actual values.
 * Filters out empty nodes that result from removing the new tag.
 *
 * @param answerNodes - Array of answer nodes to process
 * @returns Filtered array without the new tag and with dynamic values replaced
 *
 * @example
 * ```ts
 * const nodes = [['p', {}, '{new:2026-01-01}'], ['p', {}, 'Answer text']]
 * filterNewComments(nodes) // Returns: [['p', {}, 'Answer text']]
 * ```
 */
export function filterNewComments(answerNodes: MarkdownNode[]): MarkdownNode[] {
  try {
    const newTagFullPattern =
      /(?:\{(?:new|updated):\s*\d{4}-\d{2}-\d{2}\}|<!--\s*(?:new|updated):\s*\d{4}-\d{2}-\d{2}\s*-->)/g;

    return answerNodes
      .map((node) => {
        if (typeof node === "string") {
          // Remove the new tag from strings and replace dynamic placeholders
          let cleaned = node.replace(newTagFullPattern, "").trim();
          cleaned = replaceDynamicPlaceholders(cleaned);
          return cleaned;
        }
        // Handle paragraph nodes that might contain the tag or placeholders
        if (isElementNode(node) && tagName(node) === "p") {
          // Process text content recursively
          const processedNode = processNodeForDynamicContent(node);
          const text = extractNodeText(processedNode);
          // If the paragraph only contains the new tag, filter it out by returning null
          const cleaned = text.replace(newTagFullPattern, "").trim();
          if (cleaned === "") {
            // A paragraph that holds only a screenshot has no text but is not empty
            if (containsImage(processedNode)) return processedNode;
            return null; // Will be filtered below
          }
          // Convert heading-like bold labels (e.g. **References:**, **Full explanation:**)
          // to proper h4 elements for WCAG 1.3.1 (Info and Relationships)
          if (isHeadingLikeParagraph(processedNode)) {
            const strongChild = (processedNode as MarkdownElementNode)[2];
            const innerContent = isElementNode(strongChild)
              ? (strongChild as MarkdownElementNode).slice(2)
              : [strongChild];
            return ["h4", {}, ...innerContent] as MarkdownElementNode;
          }
          return processedNode;
        }
        // Process other element nodes recursively
        if (isElementNode(node)) {
          return processNodeForDynamicContent(node);
        }
        return node;
      })
      .filter((node) => {
        // Remove null nodes and empty strings
        if (node === null) return false;
        if (typeof node === "string" && node.trim() === "") return false;
        return true;
      });
  } catch (error) {
    console.error("Error filtering new comments from FAQ nodes:", error);
    return answerNodes; // Return original nodes if error occurs
  }
}

/**
 * Says whether a node is, or contains, an image.
 *
 * Used so a paragraph that holds only a screenshot is not mistaken for an
 * empty one and dropped.
 *
 * @param node - The node to check
 * @returns True if the node or any descendant is an `img` element
 * @private
 */
function containsImage(node: MarkdownNode): boolean {
  if (!isElementNode(node)) return false;
  if (tagName(node) === "img") return true;
  return (node as MarkdownElementNode)
    .slice(2)
    .some((child) => containsImage(child as MarkdownNode));
}

/**
 * Processes a node recursively to replace dynamic placeholders.
 *
 * Traverses the node tree and replaces placeholders like `{days_until_deadline}`
 * in all text nodes.
 *
 * @param node - The node to process
 * @returns Processed node with dynamic content replaced
 * @private
 */
function processNodeForDynamicContent(node: MarkdownNode): MarkdownNode {
  if (typeof node === "string") {
    return replaceDynamicPlaceholders(node);
  }
  if (isElementNode(node)) {
    // Node structure: [tagName, attributes, ...children]
    const [tag, attrs, ...children] = node;
    const processedChildren = children.map((child) =>
      processNodeForDynamicContent(child)
    );
    return [tag, attrs, ...processedChildren];
  }
  return node;
}

/**
 * Wraps each H3 question and all following content into a single container div.
 *
 * This ensures the entire answer (all content until the next H3/H2/H1/HR) stays
 * together in one "card" for consistent styling and layout.
 *
 * Process:
 * 1. Finds H3 nodes (questions)
 * 2. Collects all following nodes until next heading or HR
 * 3. Wraps question + answer in a div with class "qa-card"
 *
 * This is intentionally simple and only operates on top-level nodes.
 *
 * @param value - Array of markdown nodes from markdown AST
 * @returns Array with H3 questions and answers wrapped in div.qa-card
 *
 * @example
 * ```ts
 * const nodes = [
 *   ['h3', {}, 'Question 1'],
 *   ['p', {}, 'Answer 1'],
 *   ['h3', {}, 'Question 2'],
 *   ['p', {}, 'Answer 2']
 * ]
 * wrapFaqQuestionsIntoCards(nodes)
 * // Returns: [
 * //   ['div', {class: 'qa-card'}, ['h3', {}, 'Question 1'], ['p', {}, 'Answer 1']],
 * //   ['div', {class: 'qa-card'}, ['h3', {}, 'Question 2'], ['p', {}, 'Answer 2']]
 * // ]
 * ```
 */
export function wrapFaqQuestionsIntoCards(
  value: MarkdownNode[]
): MarkdownNode[] {
  if (!Array.isArray(value)) return value;

  const out: MarkdownNode[] = [];
  let i = 0;

  while (i < value.length) {
    const node = value[i];

    if (isElementNode(node) && tagName(node) === "h3") {
      const group: MarkdownNode[] = [node];
      i += 1;

      while (i < value.length) {
        const next = value[i];

        if (isElementNode(next)) {
          const t = tagName(next);
          if (t === "h1" || t === "h2" || t === "h3" || t === "hr") break;
        }

        group.push(next);
        i += 1;
      }

      out.push(["div", { class: "qa-card" }, ...group]);
      continue;
    }

    out.push(node);
    i += 1;
  }

  return out;
}

/**
 * Interface for a FAQ item with question, answer, and optional "new" badge information.
 *
 * @interface FaqItem
 * @property {string} question - The question text (extracted from H3 heading)
 * @property {MiniMarkNode[]} answer - Array of nodes containing the answer content
 * @property {boolean} [isNew] - Whether the question should display a badge chip
 * @property {string} [newDate] - The date string (YYYY-MM-DD) from the question's tag
 * @property {FaqBadgeKind} [badgeKind] - "new" (NEW chip) or "updated" (Updated-on chip)
 */
export interface FaqItem {
  question: string;
  answer: MarkdownNode[];
  isNew?: boolean;
  newDate?: string;
  badgeKind?: FaqBadgeKind;
}

/**
 * Checks if a paragraph node starts with bold "See also:" text.
 *
 * @param node - The node to check
 * @returns True if the node is a "See also" paragraph
 * @private
 */
function isSeeAlsoParagraph(node: MarkdownNode): boolean {
  if (!isElementNode(node) || tagName(node) !== "p") return false;
  // Check if the full text content starts with "See also"
  const fullText = extractNodeText(node).trim().toLowerCase();
  if (fullText.startsWith("see also")) return true;
  // Also check first child for bold "See also:" pattern
  const children = node.slice(2) as MarkdownNode[];
  if (children.length === 0) return false;
  const firstChild = children[0];
  if (isElementNode(firstChild) && tagName(firstChild) === "strong") {
    const text = extractNodeText(firstChild).trim().toLowerCase();
    return text.startsWith("see also");
  }
  return false;
}

/**
 * Moves "See also:" paragraphs to the end of the answer and wraps them
 * in a styled container div for distinct visual presentation.
 *
 * @param nodes - Array of markdown nodes to process
 * @returns Array with "See also" paragraphs moved to end and wrapped
 */
export function wrapSeeAlsoLinks(nodes: MarkdownNode[]): MarkdownNode[] {
  if (!Array.isArray(nodes)) return nodes;
  const seeAlso: MarkdownNode[] = [];
  const rest: MarkdownNode[] = [];
  for (const node of nodes) {
    if (isSeeAlsoParagraph(node)) {
      seeAlso.push(node);
    } else {
      rest.push(node);
    }
  }
  if (seeAlso.length === 0) return nodes;
  return [
    ...rest,
    ["div", { class: "see-also-card" }, ...seeAlso] as unknown as MarkdownElementNode,
  ];
}

/**
 * Wraps markdown table nodes in a horizontally-scrollable container.
 *
 * Why this approach?
 * - Works with Nuxt Content's minimark AST (where tables may render as raw `<table>` elements)
 * - Avoids DOM mutation / observers in components
 * - Can be reused anywhere we pass minimark nodes to `<ContentRenderer>`
 *
 * Implementation details:
 * - Wraps `['table', attrs, ...children]` as:
 *   `['div', { class: 'table-scroll-wrapper', tabindex: '0', role: 'region', 'aria-label': 'Table: <label>' }, ['table', {...attrs, 'data-responsive-table': 'true'}, ...children]]`
 * - Idempotent via `data-responsive-table="true"` marker on the table node.
 *
 * Why `role="region"` with a unique name?
 * - The wrapper takes keyboard focus (`tabindex="0"`) so keyboard users can scroll
 *   a wide table (axe `scrollable-region-focusable`). A focusable element needs a
 *   role that belongs in the focus order; for a scroll container that is a
 *   landmark role (axe `focus-order-semantics` / `valid-scrollable-semantics`).
 *   `role="group"` fails that check on every table.
 * - A region is a landmark, and landmarks of the same role need distinct names
 *   (axe `landmark-unique`), so each table is named after its question, with
 *   "(n of m)" added when one answer holds several tables.
 *
 * Code samples (`<pre>`) scroll sideways as well, so they get the same focus,
 * role, and a name of their own ("Code sample: <label>").
 *
 * @param nodes - Markdown nodes that may contain tables
 * @param label - What the tables belong to (usually the question text); used to
 *   give each scroll region a unique accessible name
 * @returns The same nodes with each table wrapped in a scroll region
 */
export function wrapTablesForResponsiveScroll(
  nodes: MarkdownNode[],
  label?: string
): MarkdownNode[] {
  if (!Array.isArray(nodes)) return nodes;

  const countTables = (node: MarkdownNode): number => {
    if (!isElementNode(node)) return 0;
    const [tag, rawAttrs, ...children] = node;
    const attrs = (rawAttrs || {}) as MarkdownNodeAttributes;
    const self =
      tag === "table" &&
      attrs["data-responsive-table"] !== "true" &&
      attrs["data-responsive-table"] !== true
        ? 1
        : 0;
    return children.reduce((sum, c) => sum + countTables(c), self);
  };
  const total = nodes.reduce((sum, n) => sum + countTables(n), 0);
  const base = `Table: ${(label || "").trim() || "scrollable content"}`;
  let seen = 0;
  const nextName = (): string => {
    seen += 1;
    return total > 1 ? `${base} (${seen} of ${total})` : base;
  };

  // Code samples scroll sideways too: each one is numbered within its answer.
  let codeSeen = 0;
  const codeName = (): string => {
    codeSeen += 1;
    const name = `Code sample: ${(label || "").trim() || "scrollable content"}`;
    return codeSeen > 1 ? `${name} (${codeSeen})` : name;
  };

  const wrapNode = (node: MarkdownNode): MarkdownNode => {
    if (!isElementNode(node)) return node;

    const [tag, rawAttrs, ...children] = node;
    const attrs: MarkdownNodeAttributes = (rawAttrs || {}) as MarkdownNodeAttributes;
    const processedChildren = children.map(wrapNode);

    if (tag === "table") {
      // Idempotency guard
      if (
        attrs["data-responsive-table"] === "true" ||
        attrs["data-responsive-table"] === true
      ) {
        return ["table", attrs, ...processedChildren] as MarkdownElementNode;
      }

      const tableAttrs: MarkdownNodeAttributes = {
        ...attrs,
        "data-responsive-table": "true",
      };

      const tableNode: MarkdownElementNode = [
        "table",
        tableAttrs,
        ...processedChildren,
      ];

      return [
        "div",
        {
          class: "table-scroll-wrapper",
          tabindex: "0",
          role: "region",
          "aria-label": nextName(),
        },
        tableNode,
      ] as unknown as MarkdownElementNode;
    }

    if (tag === "pre") {
      return [
        tag,
        { ...attrs, tabindex: "0", role: "region", "aria-label": codeName() },
        ...processedChildren,
      ] as unknown as MarkdownElementNode;
    }

    return [tag, attrs, ...processedChildren] as MarkdownElementNode;
  };

  return nodes.map(wrapNode);
}

/**
 * Transforms FAQ markdown AST into structured accordion data.
 *
 * This is the main transformation function that:
 * 1. Extracts H3 headings as questions
 * 2. Groups all following content (until next H1/H2/H3/HR) as answers
 * 3. Extracts "new" dates from answer content
 * 4. Filters out the "new" tags from display
 * 5. Replaces dynamic placeholders with actual values
 *
 * @param value - Array of markdown nodes from the markdown AST
 * @returns Array of FAQ items with question, answer, and optional isNew flag
 *
 * @example
 * ```ts
 * const ast = [
 *   ['h3', {}, 'What is accessibility?'],
 *   ['p', {}, '{new:2026-01-01}'],
 *   ['p', {}, 'Accessibility means...']
 * ]
 * transformFaqsToAccordionData(ast)
 * // Returns: [{
 * //   question: 'What is accessibility?',
 * //   answer: [['p', {}, 'Accessibility means...']],
 * //   isNew: true,
 * //   newDate: '2026-01-01'
 * // }]
 * ```
 */
export function transformFaqsToAccordionData(value: MarkdownNode[]): FaqItem[] {
  try {
    if (!Array.isArray(value)) {
      console.warn(
        "transformFaqsToAccordionData: Expected array, received:",
        typeof value
      );
      return [];
    }

    const faqItems: FaqItem[] = [];
    let i = 0;

    while (i < value.length) {
      const node = value[i];

      if (isElementNode(node) && tagName(node) === "h3") {
        try {
          // Extract question text from H3 node
          // H3 node structure: ['h3', {}, ...children] or ['h3', {id: '...'}, ...children]
          let questionText = "";
          if (node.length > 2) {
            // Extract text from children nodes - use extractNodeText helper
            questionText = node.slice(2).map(extractNodeText).join("").trim();
          }

          // Collect answer content (everything until next H1/H2/H3/HR)
          const answerNodes: MarkdownNode[] = [];
          i += 1;

          while (i < value.length) {
            const next = value[i];

            if (isElementNode(next)) {
              const t = tagName(next);
              if (t === "h1" || t === "h2" || t === "h3" || t === "hr") break;
            }

            answerNodes.push(next);
            i += 1;
          }

          if (questionText) {
            // Capture the tag date/kind for sorting + chips; badge window computed separately
            const taggedInfo = extractTaggedInfo(answerNodes);
            const isNew = taggedInfo ? isWithinNewWindow(taggedInfo.date) : false;
            const filteredAnswer = filterNewComments(answerNodes);
            const seeAlsoWrapped = wrapSeeAlsoLinks(filteredAnswer);
            const responsiveAnswer = wrapTablesForResponsiveScroll(
              seeAlsoWrapped,
              questionText
            );

            faqItems.push({
              question: questionText,
              answer: responsiveAnswer,
              isNew,
              newDate: taggedInfo?.date,
              badgeKind: taggedInfo?.kind,
            });
          }
        } catch (error) {
          console.error("Error processing FAQ item:", error);
          // Continue processing other items
          i += 1;
        }
        continue;
      }

      i += 1;
    }

    return faqItems;
  } catch (error) {
    console.error("Error transforming FAQs to accordion data:", error);
    return [];
  }
}
