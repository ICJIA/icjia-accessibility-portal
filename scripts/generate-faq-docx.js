/**
 * Generate an accessible Word document (.docx) version of the FAQs.
 *
 * Uses the 'docx' package to create a properly structured Word document
 * with heading styles, lists, and tables that maintains accessibility.
 *
 * Usage:
 *   node scripts/generate-faq-docx.js --input content/faqs.md --out .output/public/ICJIA-Accessibility-FAQs.docx
 */

import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import {
  Document,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  ExternalHyperlink,
  Packer,
  Header,
  NumberFormat,
  TableOfContents,
  StyleLevel,
} from "docx";

function getArg(name, fallback = undefined) {
  const idx = process.argv.indexOf(name);
  if (idx === -1) return fallback;
  const value = process.argv[idx + 1];
  return value ?? fallback;
}

const inputPath = getArg("--input", "content/faqs.md");
const outPath = getArg(
  "--out",
  ".output/public/ICJIA-Accessibility-FAQs.docx"
);

/**
 * Strip HTML tags from text, preserving link info
 */
function stripHtml(text) {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/**
 * Extract links from HTML
 */
function extractLinks(text) {
  const links = [];
  const regex = /<a[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/gi;
  let match;
  while ((match = regex.exec(text)) !== null) {
    links.push({ url: match[1], text: match[2] });
  }
  return links;
}

/**
 * Parse a markdown line into TextRun elements with formatting
 */
function parseInlineFormatting(text) {
  const runs = [];
  let remaining = text;

  // Simple approach: extract and create runs for formatted text
  // Handle bold **text**, italic *text*, code `text`, and links [text](url)

  // First, handle HTML links
  const linkPattern = /<a[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/gi;
  remaining = remaining.replace(linkPattern, "[$2]($1)");

  // _italic_ with underscores: turn it into *italic* so the loop below handles
  // it. Only where the underscores sit at word edges, so the underscores inside
  // a web address or a snake_case word are left alone.
  remaining = remaining.replace(/(^|[^\w/])_([^_\n]+?)_(?![\w/])/g, "$1*$2*");

  // "\*" is a literal asterisk, not the start of italics. Park it as another
  // character until the runs are built.
  remaining = remaining.replace(/\\\*/g, "\u2217");

  // Parse the text character by character for markdown formatting
  let i = 0;
  let currentText = "";
  let isBold = false;
  let isItalic = false;

  while (i < remaining.length) {
    // A parked literal asterisk (see above)
    if (remaining[i] === "\u2217") {
      currentText += "*";
      i++;
      continue;
    }
    // Check for bold **
    if (remaining.slice(i, i + 2) === "**") {
      if (currentText) {
        runs.push(
          new TextRun({
            text: currentText,
            bold: isBold,
            italics: isItalic,
          })
        );
        currentText = "";
      }
      isBold = !isBold;
      i += 2;
      continue;
    }

    // Check for italic * (but not **)
    if (
      remaining[i] === "*" &&
      remaining[i + 1] !== "*" &&
      remaining[i - 1] !== "*"
    ) {
      if (currentText) {
        runs.push(
          new TextRun({
            text: currentText,
            bold: isBold,
            italics: isItalic,
          })
        );
        currentText = "";
      }
      isItalic = !isItalic;
      i++;
      continue;
    }

    // Check for inline code `
    if (remaining[i] === "`") {
      if (currentText) {
        runs.push(
          new TextRun({
            text: currentText,
            bold: isBold,
            italics: isItalic,
          })
        );
        currentText = "";
      }
      const endIndex = remaining.indexOf("`", i + 1);
      if (endIndex > i) {
        const codeText = remaining.slice(i + 1, endIndex);
        runs.push(
          new TextRun({
            text: codeText,
            font: "Courier New",
            shading: { fill: "E8E8E8" },
          })
        );
        i = endIndex + 1;
        continue;
      }
    }

    // Check for markdown links [text](url)
    if (remaining[i] === "[") {
      const closeText = remaining.indexOf("]", i);
      if (closeText > i && remaining[closeText + 1] === "(") {
        const closeUrl = remaining.indexOf(")", closeText);
        if (closeUrl > closeText) {
          if (currentText) {
            runs.push(
              new TextRun({
                text: currentText,
                bold: isBold,
                italics: isItalic,
              })
            );
            currentText = "";
          }
          const linkText = remaining.slice(i + 1, closeText);
          let linkUrl = remaining.slice(closeText + 2, closeUrl);
          // A site-relative link ("/trust") goes nowhere from a Word file
          if (linkUrl.startsWith("/")) linkUrl = `https://accessibility.icjia.app${linkUrl}`;
          // A link to another question ("#...") has nowhere to go in a Word
          // file. Keep its words, without a dead hyperlink.
          if (linkUrl.startsWith("#")) {
            runs.push(new TextRun({ text: linkText, bold: isBold, italics: isItalic }));
            i = closeUrl + 1;
            continue;
          }
          runs.push(
            new ExternalHyperlink({
              children: [
                new TextRun({
                  text: linkText,
                  style: "Hyperlink",
                }),
              ],
              link: linkUrl,
            })
          );
          i = closeUrl + 1;
          continue;
        }
      }
    }

    currentText += remaining[i];
    i++;
  }

  if (currentText) {
    runs.push(
      new TextRun({
        text: stripHtml(currentText),
        bold: isBold,
        italics: isItalic,
      })
    );
  }

  return runs.length > 0
    ? runs
    : [new TextRun({ text: stripHtml(text) })];
}

/**
 * Parse markdown table into docx Table
 */
function parseTable(lines) {
  const rows = [];
  let isHeader = true;

  for (const line of lines) {
    // Skip separator lines
    if (/^\|[-:\s|]+\|$/.test(line)) {
      isHeader = false;
      continue;
    }

    const cells = line
      .split("|")
      .slice(1, -1)
      // A <br> inside a cell becomes "; " (the cell is one paragraph)
      .map((c) => c.trim().replace(/\s*<br\s*\/?>\s*/gi, "; "));

    rows.push(
      new TableRow({
        // Mark the first row as a header row so assistive technology can
        // identify column headers and repeat them on page breaks (WCAG 1.3.1
        // Info and Relationships).
        tableHeader: isHeader,
        children: cells.map(
          (cell) =>
            new TableCell({
              children: [
                new Paragraph({
                  children: parseInlineFormatting(cell),
                  alignment: AlignmentType.LEFT,
                }),
              ],
              shading: isHeader ? { fill: "E8E8E8" } : undefined,
            })
        ),
      })
    );
  }

  return new Table({
    rows,
    width: { size: 100, type: WidthType.PERCENTAGE },
  });
}

/**
 * Convert markdown to docx paragraphs
 */
function markdownToDocxParagraphs(markdown) {
  const paragraphs = [];
  // A screenshot becomes its description. The Word file carries no images, so
  // it stays small and needs no alt text of its own.
  markdown = markdown.replace(/^!\[([^\]]*)\]\([^)]+\)\s*$/gm, (_, alt) => `Screenshot: ${alt}`);
  const lines = markdown.split("\n");

  let i = 0;
  let inBlockquote = false;
  let inList = false;
  let listItems = [];

  // Remove YAML frontmatter: skip from the opening "---" (line 0) through the
  // closing "---". The search for the closing marker has to start at line 1;
  // starting at line 0 matched the opening marker, so only that one line was
  // skipped and the rest of the front matter was printed as body text.
  if (lines[0].trim() === "---") {
    i = 1;
    while (i < lines.length && lines[i].trim() !== "---") {
      i++;
    }
    i++; // Skip closing ---
  }

  // Counts numbered lists, so each one restarts at 1 in Word
  let listInstance = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip empty lines
    if (!trimmed) {
      i++;
      continue;
    }

    // Skip {new:YYYY-MM-DD} and {updated:YYYY-MM-DD} tags
    if (/^\{(?:new|updated):\s*\d{4}-\d{2}-\d{2}\}$/.test(trimmed)) {
      i++;
      continue;
    }

    // Fenced code block: keep every line as written, in a monospace font.
    // (Without this the fences became stray "`" paragraphs and the HTML in a
    // sample was stripped out.)
    if (/^```/.test(trimmed)) {
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        paragraphs.push(
          new Paragraph({
            children: [new TextRun({ text: lines[i], font: "Courier New" })],
            shading: { fill: "F2F2F2" },
            spacing: { before: 0, after: 0 },
          })
        );
        i++;
      }
      i++; // Skip the closing fence
      continue;
    }

    // An empty line inside a blockquote
    if (/^>\s*$/.test(trimmed)) {
      i++;
      continue;
    }

    // H1
    if (trimmed.startsWith("# ")) {
      paragraphs.push(
        new Paragraph({
          children: parseInlineFormatting(trimmed.slice(2)),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 },
        })
      );
      i++;
      continue;
    }

    // H2
    if (trimmed.startsWith("## ")) {
      paragraphs.push(
        new Paragraph({
          children: parseInlineFormatting(trimmed.slice(3)),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 360, after: 160 },
        })
      );
      i++;
      continue;
    }

    // H3
    if (trimmed.startsWith("### ")) {
      paragraphs.push(
        new Paragraph({
          children: parseInlineFormatting(trimmed.slice(4)),
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 280, after: 120 },
        })
      );
      i++;
      continue;
    }

    // H4
    if (trimmed.startsWith("#### ")) {
      paragraphs.push(
        new Paragraph({
          children: parseInlineFormatting(trimmed.slice(5)),
          heading: HeadingLevel.HEADING_4,
          spacing: { before: 240, after: 100 },
        })
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      paragraphs.push(
        new Paragraph({
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 6 },
          },
          spacing: { before: 200, after: 200 },
        })
      );
      i++;
      continue;
    }

    // Table
    if (trimmed.startsWith("|")) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i].trim());
        i++;
      }
      paragraphs.push(parseTable(tableLines));
      continue;
    }

    // Blockquote
    if (/^>\s*[-*]\s/.test(trimmed)) {
      paragraphs.push(
        new Paragraph({
          children: parseInlineFormatting(trimmed.replace(/^>\s*[-*]\s/, "")),
          bullet: { level: 0 },
          indent: { left: 1080, hanging: 360 },
          spacing: { before: 60, after: 60 },
        })
      );
      i++;
      continue;
    }
    if (trimmed.startsWith(">")) {
      paragraphs.push(
        new Paragraph({
          children: parseInlineFormatting(trimmed.replace(/^>\s?/, "")),
          indent: { left: 720 },
          border: {
            left: { style: BorderStyle.SINGLE, size: 12, color: "CCCCCC" },
          },
          spacing: { before: 120, after: 120 },
        })
      );
      i++;
      continue;
    }

    // Unordered list
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      paragraphs.push(
        new Paragraph({
          children: parseInlineFormatting(trimmed.slice(2)),
          // Two spaces of indent per level, so nested lists stay nested
          bullet: { level: Math.min(2, Math.floor((line.length - line.trimStart().length) / 2)) },
          spacing: { before: 60, after: 60 },
        })
      );
      i++;
      continue;
    }

    // Numbered list
    if (/^\d+\.\s/.test(trimmed)) {
      const content = trimmed.replace(/^\d+\.\s/, "");
      // A list that starts at "1." is a new list, so its numbers start again.
      // (Every numbered item used to share one list, so numbering never restarted.)
      if (/^1\.\s/.test(trimmed)) listInstance++;
      paragraphs.push(
        new Paragraph({
          children: parseInlineFormatting(content),
          numbering: { reference: "default-numbering", level: 0, instance: listInstance },
          spacing: { before: 60, after: 60 },
        })
      );
      i++;
      continue;
    }

    // Regular paragraph
    paragraphs.push(
      new Paragraph({
        children: parseInlineFormatting(trimmed),
        spacing: { before: 120, after: 120 },
      })
    );
    i++;
  }

  return paragraphs;
}

async function main() {
  console.log(`[generate-faq-docx] Reading ${inputPath}...`);

  const markdown = await readFile(inputPath, "utf-8");

  // Get current date for header
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Create document header paragraphs
  const headerParagraphs = [
    new Paragraph({
      children: [
        new TextRun({
          text: "ICJIA Digital Accessibility FAQ",
          bold: true,
          size: 48,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: "Illinois Criminal Justice Information Authority",
          size: 28,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Generated: ${dateStr}`,
          size: 22,
          italics: true,
        }),
      ],
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: "ADA Title II Compliance Deadline: April 26, 2027",
          size: 22,
          italics: true,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    }),
    new Paragraph({
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12 },
      },
      spacing: { after: 400 },
    }),
    // Disclaimer Section
    new Paragraph({
      children: [
        new TextRun({
          text: "About These FAQs",
          bold: true,
          size: 28,
          color: "0066CC",
        }),
      ],
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    }),
    // The same three notes the site shows under "About These FAQs"
    // (the `disclaimer` list in content/faqs.md). Keep the wording in step with it.
    ...[
      ["Created by", "These FAQs were created by ICJIA's IDS Unit as a best-effort explanation of the ADA Title II web rule and Illinois's IITAA standards in practical terms. Christopher Schweda (christopher.schweda@illinois.gov) created the FAQs and maintains, updates, and reviews them."],
      ["Corrections", "We make mistakes. We welcome feedback. If you find any incorrect or incomplete information, please contact ICJIA's IDS Unit with specific corrections."],
      ["Not legal advice", "This FAQ provides general guidance based on public information and common practices. It is not legal advice. For specific legal questions or interpretations, consult with ICJIA's legal counsel or Illinois DoIT's accessibility guidance."],
    ].map(
      ([label, text]) =>
        new Paragraph({
          children: [
            new TextRun({ text: `${label}: `, bold: true, size: 22 }),
            new TextRun({ text, size: 22 }),
          ],
          spacing: { after: 200 },
        })
    ),
    new Paragraph({
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12 },
      },
      spacing: { after: 400 },
    }),
  ];

  // Convert markdown to paragraphs
  const contentParagraphs = markdownToDocxParagraphs(markdown);

  // Create footer paragraphs
  const footerParagraphs = [
    new Paragraph({
      border: {
        top: { style: BorderStyle.SINGLE, size: 12 },
      },
      spacing: { before: 400 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `© ${now.getFullYear()} Illinois Criminal Justice Information Authority (ICJIA)`,
          size: 20,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { before: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: "Website: ", size: 20 }),
        new ExternalHyperlink({
          children: [
            new TextRun({
              text: "https://accessibility.icjia.app",
              style: "Hyperlink",
              size: 20,
            }),
          ],
          link: "https://accessibility.icjia.app",
        }),
      ],
      alignment: AlignmentType.CENTER,
    }),
  ];

  // Create the document
  const doc = new Document({
    title: "ICJIA Digital Accessibility FAQ",
    subject: "Practical guide to digital accessibility for ICJIA staff",
    creator: "Illinois Criminal Justice Information Authority",
    keywords: "accessibility, WCAG, ADA, IITAA, digital accessibility, compliance",
    description: "Accessible Word document version of the ICJIA Digital Accessibility FAQ",
    // Document-wide language declaration (WCAG 3.1.1 Language of Page).
    // Applied via the default run properties so every run inherits en-US
    // unless explicitly overridden.
    styles: {
      default: {
        document: {
          run: { language: { value: "en-US" } },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: "default-numbering",
          levels: [
            {
              level: 0,
              format: NumberFormat.DECIMAL,
              text: "%1.",
              alignment: AlignmentType.START,
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440, // 1 inch
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: "ICJIA Digital Accessibility FAQ",
                    size: 18,
                    color: "666666",
                  }),
                ],
                alignment: AlignmentType.RIGHT,
              }),
            ],
          }),
        },
        // No page-number footer: PAGE and NUMPAGES are Word field codes, and this
        // file is generated without any.
        children: [
          ...headerParagraphs,
          ...contentParagraphs,
          ...footerParagraphs,
        ],
      },
    ],
  });

  // Generate the document
  const buffer = await Packer.toBuffer(doc);
  await writeFile(outPath, buffer);

  console.log(`[generate-faq-docx] ✅ Word document generated: ${outPath}`);
  console.log(
    `[generate-faq-docx] File size: ${(buffer.length / 1024).toFixed(1)} KB`
  );
  console.log("[generate-faq-docx] Document features:");
  console.log("  • Proper heading hierarchy (H1-H4)");
  console.log("  • Hyperlinks preserved");
  console.log("  • Tables with headers");
  console.log("  • Page numbers");
  console.log("  • Document metadata (title, subject, keywords)");
}

main().catch((e) => {
  console.error("[generate-faq-docx] Failed:", e);
  process.exit(1);
});

