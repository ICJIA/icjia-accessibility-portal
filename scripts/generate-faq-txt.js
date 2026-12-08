/**
 * Generate an accessible plain text (.txt) version of the FAQs.
 *
 * Reads the faqs.md content and converts it to a well-formatted plain text file
 * that is fully accessible and universally readable.
 *
 * Usage:
 *   node scripts/generate-faq-txt.js --input content/faqs.md --out .output/public/ICJIA-Accessibility-FAQs.txt
 */

import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";

function getArg(name, fallback = undefined) {
  const idx = process.argv.indexOf(name);
  if (idx === -1) return fallback;
  const value = process.argv[idx + 1];
  return value ?? fallback;
}

const inputPath = getArg("--input", "content/faqs.md");
const outPath = getArg("--out", ".output/public/ICJIA-Accessibility-FAQs.txt");

/**
 * Strip HTML tags from text
 */
function stripHtml(text) {
  return text
    .replace(/<a[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/gi, "$2 ($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/**
 * Convert markdown to plain text
 */
function markdownToPlainText(markdown) {
  let text = markdown;

  // Remove YAML frontmatter
  text = text.replace(/^---[\s\S]*?---\n*/m, "");

  // Set fenced code blocks aside before any conversion: the inline-code, emphasis,
  // table, and HTML rules below would otherwise rewrite their contents (and pair up
  // backticks across fences). They're restored verbatim, indented, at the end.
  const codeBlocks = [];
  text = text.replace(
    /^([ \t]*)```[^\n]*\n([\s\S]*?)^[ \t]*```[ \t]*$/gm,
    (_, indent, code) => {
      const lines = code.replace(/\n$/, "").split("\n");
      codeBlocks.push(lines.map((line) => (line.startsWith(indent) ? line.slice(indent.length) : line)));
      return `\u0000CODE${codeBlocks.length - 1}\u0000`;
    }
  );

  // Set URLs and inline code aside too, so the emphasis rules below cannot eat
  // the underscores in a web address (ada_title_I.htm) or the angle brackets
  // in a code word (`<label>`). Links become "text (URL)"; a link to another
  // question in this FAQ ("#...") keeps its text only, because the anchor
  // means nothing in a text file.
  const held = [];
  const hold = (value) => `\u0001${held.push(value) - 1}\u0001`;
  // A screenshot becomes its description: a text file cannot show the image.
  text = text.replace(/^!\[([^\]]*)\]\([^)]+\)\s*$/gm, (_, alt) => `[Screenshot: ${alt}]`);
  text = text.replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, url, label) =>
    url.startsWith("#") || url === label ? (url.startsWith("#") ? label : hold(url)) : `${label} (${hold(url)})`
  );
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) =>
    url.startsWith("#")
      ? label
      : `${label} (${hold(url.startsWith("/") ? `https://accessibility.icjia.app${url}` : url)})`
  );
  text = text.replace(/`([^`\n]+)`/g, (_, code) => hold(`"${code}"`));
  // "\*" is a literal asterisk, not emphasis
  text = text.replace(/\\\*/g, () => hold("*"));
  text = text.replace(/https?:\/\/[^\s)<"]+/g, (url) => hold(url));

  // Convert headers to uppercase with underlines
  text = text.replace(/^# (.+)$/gm, (_, title) => {
    const clean = stripHtml(title);
    return `\n${"=".repeat(70)}\n${clean.toUpperCase()}\n${"=".repeat(70)}\n`;
  });

  text = text.replace(/^## (.+)$/gm, (_, title) => {
    const clean = stripHtml(title);
    return `\n${"-".repeat(60)}\n${clean.toUpperCase()}\n${"-".repeat(60)}\n`;
  });

  text = text.replace(/^### (.+)$/gm, (_, title) => {
    const clean = stripHtml(title);
    return `\n${clean}\n${"~".repeat(clean.length)}\n`;
  });

  text = text.replace(/^#### (.+)$/gm, (_, title) => {
    const clean = stripHtml(title);
    return `\n${clean}:\n`;
  });

  // Convert bold and italic
  text = text.replace(/\*\*\*(.+?)\*\*\*/g, "$1");
  text = text.replace(/\*\*(.+?)\*\*/g, "$1");
  text = text.replace(/\*(.+?)\*/g, "$1");
  // Underscore emphasis only where the underscores sit at word edges, so
  // snake_case words are left alone.
  text = text.replace(/(^|[^\w])_{1,3}([^_\n]+?)_{1,3}(?!\w)/gm, "$1$2");

  // Strip any remaining HTML
  text = stripHtml(text);

  // Convert blockquotes (a bare ">" line is an empty line inside a quote)
  text = text.replace(/^> ?(.*)$/gm, (_, line) => (line ? `    ${line}` : ""));

  // Convert horizontal rules
  text = text.replace(/^---+$/gm, "\n" + "-".repeat(50) + "\n");

  // Remove table separator rows first, then convert the rows that are left
  text = text.replace(/^\|[-:\s|]+\|$/gm, "");
  text = text.replace(/^\|(.+)\|$/gm, (match, content) => {
    const cells = content.split("|").map((c) => c.trim());
    return cells.join("  |  ");
  });

  // Clean up {new:YYYY-MM-DD} and {updated:YYYY-MM-DD} tags
  text = text.replace(/\{new:\s*\d{4}-\d{2}-\d{2}\}/g, "[NEW]");
  text = text.replace(/\{updated:\s*\d{4}-\d{2}-\d{2}\}/g, "[UPDATED]");

  // Clean up multiple newlines
  text = text.replace(/\n{4,}/g, "\n\n\n");

  // Put the URLs and inline code back, untouched
  text = text.replace(/\u0001(\d+)\u0001/g, (_, i) => held[Number(i)]);

  // Restore fenced code blocks, indented four spaces, without their fences
  text = text.replace(/\u0000CODE(\d+)\u0000/g, (_, i) =>
    codeBlocks[Number(i)].map((line) => (line ? `    ${line}` : "")).join("\n")
  );

  return text.trim();
}

async function main() {
  console.log(`[generate-faq-txt] Reading ${inputPath}...`);

  const markdown = await readFile(inputPath, "utf-8");

  // Get current date for header
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Create header
  const header = `
${"=".repeat(70)}
ICJIA DIGITAL ACCESSIBILITY FAQ
Illinois Criminal Justice Information Authority
${"=".repeat(70)}

Generated: ${dateStr}
Source: https://accessibility.icjia.app
ADA Title II Compliance Deadline: April 26, 2027

This is an accessible plain text version of the ICJIA Accessibility FAQ.
For the interactive web version, visit: https://accessibility.icjia.app

${"=".repeat(70)}

`;

  // Create footer
  const footer = `

${"=".repeat(70)}
END OF DOCUMENT
${"=".repeat(70)}

© ${now.getFullYear()} Illinois Criminal Justice Information Authority (ICJIA)
Website: https://icjia.illinois.gov
Accessibility Portal: https://accessibility.icjia.app

For questions about this document, contact your agency's accessibility
coordinator or Illinois DoIT: DoIT.Accessibility@Illinois.gov

This FAQ offers general guidance, not legal advice. For legal questions,
talk with your agency's legal counsel or Illinois DoIT.

${"=".repeat(70)}
`;

  // Convert markdown to plain text
  const content = markdownToPlainText(markdown);

  // Combine all parts
  const output = header + content + footer;

  // Write output
  await writeFile(outPath, output, "utf-8");

  console.log(`[generate-faq-txt] ✅ Plain text FAQ generated: ${outPath}`);
  console.log(`[generate-faq-txt] File size: ${(output.length / 1024).toFixed(1)} KB`);
}

main().catch((e) => {
  console.error("[generate-faq-txt] Failed:", e);
  process.exit(1);
});

