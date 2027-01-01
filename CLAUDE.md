# CLAUDE.md - AI Assistant Guide for ICJIA Accessibility Portal

This document provides essential context for AI assistants working on this codebase.

## Project Overview

**ICJIA Accessibility Portal** is a Nuxt 4/Vue 3 static site for the Illinois Criminal Justice Information Authority (ICJIA). It provides accessibility resources, FAQs, and a countdown timer for the **ADA Title II April 26, 2027 compliance deadline**.

**Live site**: https://accessibility.icjia.app

### Purpose
- Centralized accessibility information hub for Illinois state agencies
- Comprehensive FAQ system about WCAG 2.1 AA compliance
- Countdown timer to the April 26, 2027 deadline
- Curated accessibility resource links

## Tech Stack

| Category | Technology |
|----------|------------|
| Framework | **Nuxt 4** (Vue 3 + TypeScript) |
| UI Library | **Vuetify 3**, restyled in the "Plakat" look of audit.icjia.app (`app/assets/css/plakat.css`) |
| Font | **Archivo**, self-hosted via `@fontsource-variable/archivo` |
| Content | **Nuxt Content 3** (Markdown-based) |
| Search | **MiniSearch** (client-side; matching rules in `app/utils/faqSearch.ts`) |
| Testing | **Vitest** (unit/integration), **Playwright** (E2E), **axe-core** (accessibility) |
| Analytics | **Plausible** (privacy-friendly) |
| Deployment | **Netlify** (static hosting) |
| Node | **22.23.4** (see `.nvmrc`) |
| Package Manager | **Yarn** (preferred) |

## Project Structure

```
app/
├── pages/           # Route pages (index.vue, faqs.vue, faqs-print.vue, links.vue, search.vue, trust.vue, whats-new.vue)
├── components/      # Vue components (FaqBrowser, FaqAccordion, CountdownTimer, WhatsNewBanner, SkipLink, etc.)
├── composables/     # Reusable logic (useDeadlineCountdown, useFaqCollapse, useRenderClock, useSlugify, useSeo)
├── layouts/         # Page layouts (default.vue, print.vue)
├── plugins/         # Nuxt plugins (client/server)
├── utils/           # Utility functions (faqSearch.ts, faqTransform.ts, icons.ts, renamedQuestions.ts, reviewHistory.ts, whatsNew.ts)
└── error.vue        # Error page

content/
├── faqs.md          # FAQ content (Markdown with frontmatter)
└── links.md         # Links/resources content

scripts/
├── generate-routes.js          # Route generation for sitemap
├── generate-sitemap.js         # Sitemap generator
├── generate-og-image.js        # OG image generator (Plakat look, self-hosted Archivo)
├── generate-faq-docx.js        # Word document generator
├── generate-faq-md.js          # Markdown export generator
├── generate-faq-txt.js         # Plain text export generator
└── ensure-accessibility-report.js

test/
├── unit/            # Unit tests (pure functions)
├── nuxt/            # Nuxt component tests
└── e2e/             # End-to-end tests (Playwright)

public/
├── docs/            # Documentation portal (static HTML)
│   ├── accessibility/   # Accessibility audit reports
│   ├── architecture/    # Architecture docs
│   └── jsdoc/           # API documentation
└── sitemap.xml      # Auto-generated sitemap

markdown-documentation/  # Project documentation (22+ files)
```

## Essential Commands

```bash
# Development
yarn dev              # Start dev server (http://localhost:3000)
yarn build            # Build for production (SSR)
yarn generate         # Generate static site (.output/public/)
yarn preview          # Preview production build
yarn generate:serve   # Generate + serve static site (port 5150)

# Testing
yarn test             # Run all tests + generate HTML report
yarn test:run         # Run tests (no watch)
yarn test:unit        # Unit tests only
yarn test:nuxt        # Nuxt component tests only
yarn test:watch       # Watch mode

# Accessibility Audits
yarn audit:a11y       # Quick console accessibility check (axe-core)
# (it also writes the HTML report; if another project is on port 3000: A11Y_PORT=3111 yarn audit:a11y)

# Documentation Generation
yarn generate:jsdoc   # Generate API docs from JSDoc comments
yarn generate:routes  # Generate routes.json
yarn generate:sitemap # Generate sitemap.xml
yarn generate:og-image # Regenerate og-image.png (from scripts/og-image-template.html)
```

## Key Conventions

### 1. Accessibility First (WCAG 2.1 AA)

This is an **accessibility-focused project**. All code must maintain WCAG 2.1 AA compliance:

- **All pages must pass axe-core audits** (zero violations)
- Use semantic HTML (`<nav>`, `<main>`, `<article>`, `<section>`)
- Include proper ARIA attributes on interactive elements
- Ensure keyboard navigation works (visible focus indicators)
- Maintain 4.5:1 contrast ratio for normal text, 3:1 for large text
- Add `alt` text to images (or `aria-hidden="true"` for decorative)
- Use `aria-live` regions for dynamic content updates
- Include skip links for keyboard navigation

### 1a. Visual Design (Plakat look)

The site shares its look with audit.icjia.app. Keep to it when adding UI:

- Use the `--pk-*` tokens from `app/assets/css/plakat.css` (mirrored in the Vuetify dark theme in `nuxt.config.ts`); don't add new hex colours in components
- One typeface (Archivo), heavy and tight for headings; square corners everywhere; thick white rules, not cards or shadows
- One purple block (`.pk-block`, `--pk-brand`, `#7b4acf`) per page. It is deliberately not audit.icjia.app's cobalt, so the two sites are easy to tell apart. It is a background only, never body text on the dark page (3.5:1): purple text uses `--pk-brand-text` (`#916ecf`, 5:1); small labels use `--pk-accent` on `--pk-accent-wash` (8.1:1); there is no green; links use `--pk-link`
- Reading pages use `.pk-page` > `.pk-page-head` (`.pk-label` + `.pk-page-title` + `.pk-page-intro`)

### 2. Vue 3 Composition API

Always use `<script setup lang="ts">` syntax:

```vue
<script setup lang="ts">
import { ref, computed } from 'vue'

const count = ref(0)
const doubled = computed(() => count.value * 2)
</script>
```

### 3. TypeScript

- Use proper types, avoid `any` when possible
- Interfaces go in the same file or a dedicated types file
- All composables and utilities should have JSDoc comments

### 4. JSDoc Documentation

All JavaScript/TypeScript files include comprehensive JSDoc:

```typescript
/**
 * @fileoverview Brief description of the file
 * @description Longer description with details
 * @module moduleName
 */

/**
 * Function description.
 * @param {string} input - Parameter description
 * @returns {number} Return value description
 * @example
 * ```ts
 * const result = myFunction('test')
 * ```
 */
```

### 5. Chicago Timezone for Dates

All deadline calculations use Chicago timezone (Central Time):

```typescript
// April 26, 2027 at midnight in Chicago (CDT = UTC-5)
const DEADLINE_DATE = new Date('2027-04-26T00:00:00-05:00').getTime()
```

## Content Management

### Adding/Editing FAQ Questions

FAQs are in `content/faqs.md`. Structure:

```markdown
## Section Heading

### Question text here?

{updated:2026-01-15}   <!-- Optional: Shows "Updated on mm/dd/yyyy" chip for 21 days -->

**Quick answer:** Brief answer...

Detailed explanation...
```

**Key patterns:**
- H2 (`##`) = Section headings
- H3 (`###`) = Questions
- `{new:YYYY-MM-DD}` = "New" chip for brand-new questions (auto-expires after 21 days)
- `{updated:YYYY-MM-DD}` = "Updated on mm/dd/yyyy" chip for revised questions (auto-expires after 21 days)
- `{days_until_deadline}` = Dynamic placeholder replaced with actual days

### Screenshots in FAQ Answers

Keep these few. Each one goes stale when the tool it shows changes.

- Files live in `public/images/faq/`. Write a screenshot on its own line: `![full description](/images/faq/name.png)`. No attributes, no caption line.
- The alt text must carry the same information as the picture, and the answer must read complete without it. The Word and text downloads print "Screenshot: <alt text>" in place of the image, so avoid `*`, `_`, `[`, and `]` in alt text.
- The four file-checker screenshots come from public pages, captured at a 1100px-wide viewport: `audit-drop-zone.png` is `section.grid` on `https://audit.icjia.app`; the other three are from `https://audit.icjia.app/sample-report` (for the grade, the file name and the grade row together: from the top of `[data-testid="sample-report"]` to the bottom of its second child; the top 850px of `#action-plan` for the fix list, the top 592px of `[data-testid="automation-limit"]` for the "check by hand" panel). To replace one, capture it again, save it under the same name, and update the alt text if what it shows changed.
- Never screenshot a real uploaded file or the password-protected fleet audit.

### Internal Links in FAQs

Use the `useSlugify` composable pattern for internal FAQ links:
- Slugs are limited to 150 characters
- Format: `#section-heading-question-text-here`
- **Renaming a question changes its address.** Add the old and new slugs to `app/utils/renamedQuestions.ts` so links people have saved still open it, and update the links to it in `content/faqs.md` and `app/utils/whatsNew.ts`

## Testing

### Test Organization

| Type | Directory | Command | Description |
|------|-----------|---------|-------------|
| Unit | `test/unit/` | `yarn test:unit` | Pure function tests |
| Nuxt | `test/nuxt/` | `yarn test:nuxt` | Component tests with Nuxt context |
| E2E | `test/e2e/` | `yarn test:e2e` | End-to-end browser tests (project currently commented out in `vitest.config.ts`) |

### Running Tests

```bash
yarn test              # All tests + HTML report
yarn test:run          # Quick test run
yarn test:coverage     # With coverage report
```

### Accessibility Testing

```bash
yarn audit:a11y        # Quick axe-core audit

# yarn audit:a11y (= node audit-accessibility.js) prints a summary AND writes the
# HTML report to public/docs/accessibility/index.html. It starts the dev server
# on port 3000 if none is running, and stops if another project is on that port:
npx nuxt dev --port 3111           # Terminal 1, if port 3000 is taken
A11Y_PORT=3111 yarn audit:a11y     # Terminal 2
```

## Build & Deployment

### Build Process

`yarn generate` performs:
1. Ensures accessibility report placeholder exists
2. Generates routes.json
3. Generates sitemap.xml
4. Generates JSDoc API docs (`generate:jsdoc`)
5. Runs Nuxt static generation (a Nitro `close` hook rewrites routes.json from the prerendered output)
6. Regenerates sitemap.xml
7. Generates FAQ downloads (DOCX, MD, TXT)
8. Outputs to `.output/public/`

### Netlify Deployment

- **Branch**: Push to main triggers auto-deploy
- **Build**: `npx playwright install chromium && yarn generate`
- **Publish**: `.output/public`
- **Headers**: Security headers configured in `netlify.toml`

## Important Files Reference

| File | Purpose |
|------|---------|
| `nuxt.config.ts` | Nuxt configuration, Vuetify theme, modules |
| `content.config.ts` | Nuxt Content collections with Zod schemas |
| `vitest.config.ts` | Test configuration (unit + nuxt projects) |
| `netlify.toml` | Deployment config, security headers, caching |
| `search.config.json` | Search page settings (relevance labels, preview length) |
| `app/utils/faqSearch.ts` | Search matching, ranking, and highlighting |
| `app/utils/renamedQuestions.ts` | Old addresses of renamed FAQ questions |
| `audit-accessibility.js` | Comprehensive accessibility audit script |
| `scripts/generate-og-image.js` | OG image generator (Plakat look, self-hosted Archivo) |
| `app/assets/css/plakat.css` | Design tokens (`--pk-*`) and global rules for the Plakat look |
| `app/utils/faqTransform.ts` | FAQ markdown AST transformation |
| `app/composables/useDeadlineCountdown.ts` | Countdown timer logic |

## Common Tasks

### Adding a New Page

1. Create `app/pages/[pagename].vue`
2. Use proper layout (`default` or `print`)
3. Include `useSeo()` for meta tags
4. Add accessibility features (skip link, proper headings)
5. Run `yarn audit:a11y` to verify

### Adding a New Component

1. Create `app/components/[ComponentName].vue`
2. Use `<script setup lang="ts">`
3. Include JSDoc file header
4. Ensure ARIA compliance
5. Add to test suite if complex

### Adding a What's New Entry

Every release that changes what readers see gets a What's New entry. Entries live in `app/utils/whatsNew.ts` (`WHATS_NEW_ENTRIES`); add the new one at the **top** (newest first; a unit test enforces the order). The newest entry is the banner at the top of the countdown card (`WhatsNewBanner.vue`, on `/`, `/faqs`, and `/links`); `/whats-new` lists them all. Write for readers, not developers: a short `title`, a one- or two-sentence `summary` (the banner shows it), optional `details` bullets, and optional `links` (`/faqs#…` anchors are checked by `test/unit/whatsNew.test.ts`). Dates are `YYYY-MM-DD` strings.

### Recording a FAQ Review

After every full review of the FAQ, add an entry at the **top** of `REVIEW_HISTORY` in `app/utils/reviewHistory.ts` (date + one or two plain sentences on what was done and found), in the same commit that moves `lastReviewed` in `content/faqs.md`. The `/trust` page lists these; `test/unit/reviewHistory.test.ts` fails if the newest entry's date differs from `lastReviewed`.

### Recording a Security Audit

Every red/blue team security audit is listed in the README's **Security Audits** section, newest first, each dated with its findings and mitigations. **Only the most recent audit is shown open; every older one goes in its own collapsed `<details>` block** (keep its findings and mitigations). When adding an audit: collapse the one that was open, add a row to the summary table, add a CHANGELOG entry, and update the "Security Audited" badge date.

### Modifying FAQ Content

1. Edit `content/faqs.md`
2. Add `{updated:YYYY-MM-DD}` for new or updated questions
3. Run `yarn dev` to preview
4. Run `yarn test` to verify transformations
5. Run `yarn audit:a11y` to check accessibility

## Gotchas & Tips

1. **Hydration mismatches**: Use `<ClientOnly>` for client-dependent content, or prerender it at its full size with blank values that `onMounted` fills in (`CountdownTimer.vue`), which also avoids a layout shift

2. **Static docs in public/**: The `/docs/` directory contains static HTML. Nuxt prerendering ignores these paths (`nitro.prerender.ignore`).

3. **FAQ "New"/"Updated" chips**: Auto-expire after 21 days. Configure in `app/utils/faqTransform.ts` (`NEW_QUESTION_DAYS`).

4. **Timezone handling**: Always use explicit timezone offsets for deadline calculations.

5. **Vuetify console logs**: Suppressed by `app/plugins/suppress-vuetify-logs.client.ts` - known Nuxt 4 compatibility issue.

6. **PDF generation removed**: Previously used Playwright for PDF, but it lacks PDF/UA accessibility. Now generates Word, MD, and TXT formats.

7. **Anything drawn from the clock** (a year, "is this still new?") must read `useRenderClock()` or `useCurrentYear()`, never `new Date()`. The site is built once and read for weeks, so the build's clock and the reader's differ, and Vue reports a hydration mismatch.

8. **Don't read `window.location.hash` while the page hydrates** (`onMounted`, `app:suspense:resolve`): the router takes it out of the address for a moment. `content-links.client.ts` reads it when the plugin starts. The same plugin changes links only after `app:suspense:resolve`.

9. **Run the unit and Nuxt tests in one `vitest run`.** Started as two processes at the same time, they fight over Nuxt Content's database.

## Documentation Resources

- **Architecture Guide**: `markdown-documentation/ARCHITECTURE_GUIDE.md` (comprehensive technical guide)
- **FAQ Content Guide**: `markdown-documentation/FAQ_CONTENT_GUIDE.md`
- **Accessibility Guide**: `markdown-documentation/ACCESSIBILITY_GUIDE.md`
- **Documentation Index**: `markdown-documentation/INDEX.md`

## Quick Reference: Project Status

- **WCAG Compliance**: 100% (0 violations)
- **Test Coverage**: 241/241 tests passing across 17 files (unit + Nuxt)
- **Node Version**: 22.23.4
- **Last Major Update**: January 2027 (v1.12.0, full review of the FAQ, the interface, and security, and a search that takes ordinary questions). Before that, December 2026 (v1.11.0, screenshots of the file checker in two answers; v1.10.0, two questions on "we've never had a complaint"; v1.9.0, four questions about ICJIA's tools; v1.8.0, ten new questions; v1.7.0, hostile review of the FAQ, the trust page's claims, and the site's code)
- **Deadline**: April 26, 2027
