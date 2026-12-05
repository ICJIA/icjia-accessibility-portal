/**
 * Generate a Markdown (.md) version of the FAQs for download.
 *
 * Creates a self-contained Markdown file with proper formatting,
 * header, and footer that can be viewed in any Markdown viewer.
 *
 * Usage:
 *   node scripts/generate-faq-md.js --input content/faqs.md --out .output/public/ICJIA-Accessibility-FAQs.md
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
const outPath = getArg("--out", ".output/public/ICJIA-Accessibility-FAQs.md");

async function main() {
  console.log(`[generate-faq-md] Reading ${inputPath}...`);

  let markdown = await readFile(inputPath, "utf-8");

  // Get current date for header
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Remove existing YAML frontmatter
  markdown = markdown.replace(/^---[\s\S]*?---\n*/m, "");

  // Clean up {new:YYYY-MM-DD} and {updated:YYYY-MM-DD} tags - convert to visible badges
  markdown = markdown.replace(/\{new:\s*(\d{4}-\d{2}-\d{2})\}/g, "*New*");
  markdown = markdown.replace(/\{updated:\s*(\d{4}-\d{2}-\d{2})\}/g, "*Updated*");

  // Links that only work on the site: a link to another question ("#...") or
  // to another page ("/trust") points at the site, so it works from the file.
  markdown = markdown.replace(/\]\(#([^)]+)\)/g, "](https://accessibility.icjia.app/faqs#$1)");
  markdown = markdown.replace(/\]\(\/([^)]*)\)/g, "](https://accessibility.icjia.app/$1)");

  // The file gets its own title below, so the FAQ's own title becomes a subtitle
  markdown = markdown.replace(/^# (.+)$/m, "**$1**");

  // Create header
  const header = `# ICJIA Digital Accessibility FAQ

**Illinois Criminal Justice Information Authority**

---

| | |
|---|---|
| **Generated** | ${dateStr} |
| **Source** | [https://accessibility.icjia.app](https://accessibility.icjia.app) |
| **Compliance Deadline** | April 26, 2027 (ADA Title II) |

> **About this file**: This is a downloadable Markdown version of the ICJIA Accessibility FAQ.
> Markdown files can be viewed in any text editor, or rendered with formatting in:
> - GitHub, GitLab, Bitbucket
> - VS Code, Obsidian, Typora
> - Any Markdown viewer app
>
> For the interactive web version, visit: [https://accessibility.icjia.app](https://accessibility.icjia.app)

---

## About These FAQs

**Created by:** These FAQs were created by ICJIA's IDS Unit as a best-effort explanation of the ADA Title II web rule and Illinois's IITAA standards in practical terms. Christopher Schweda (christopher.schweda@illinois.gov) created the FAQs and maintains, updates, and reviews them.

**Corrections:** We make mistakes. We welcome feedback. If you find any incorrect or incomplete information, please contact ICJIA's IDS Unit with specific corrections.

**Not legal advice:** This FAQ provides general guidance based on public information and common practices. It is not legal advice. For specific legal questions or interpretations, consult with ICJIA's legal counsel or Illinois DoIT's accessibility guidance.

---
`;

  // Create footer
  const footer = `

---

## Document Information

| | |
|---|---|
| **Organization** | Illinois Criminal Justice Information Authority (ICJIA) |
| **Website** | [https://icjia.illinois.gov](https://icjia.illinois.gov) |
| **Accessibility Portal** | [https://accessibility.icjia.app](https://accessibility.icjia.app) |
| **Generated** | ${dateStr} |
| **Compliance Deadline** | April 26, 2027 |

---

*© ${now.getFullYear()} Illinois Criminal Justice Information Authority (ICJIA)*

*For questions about this document, contact your agency's accessibility coordinator or Illinois DoIT: DoIT.Accessibility@Illinois.gov*
`;

  // Combine all parts
  const output = header + markdown + footer;

  // Write output
  await writeFile(outPath, output, "utf-8");

  console.log(`[generate-faq-md] ✅ Markdown FAQ generated: ${outPath}`);
  console.log(
    `[generate-faq-md] File size: ${(output.length / 1024).toFixed(1)} KB`
  );
}

main().catch((e) => {
  console.error("[generate-faq-md] Failed:", e);
  process.exit(1);
});
