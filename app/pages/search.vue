<template>
  <v-container>
    <div class="pk-page">
      <div class="pk-page-inner">
        <div class="search-page">
          <!-- Header -->
          <div class="search-header pk-page-head">
            <p class="pk-label">Find an answer</p>
            <h1 class="pk-page-title">Search FAQs</h1>
            <p class="pk-page-intro">
              Search ICJIA accessibility FAQs for WCAG compliance, the compliance deadline, and state agency requirements.
            </p>
          </div>

          <!-- Search Input -->
          <div class="search-input-wrapper mb-6">
            <v-text-field
              v-model="searchQuery"
              ref="searchInputRef"
              label="Search FAQs"
              :prepend-inner-icon="mdiMagnify"
              variant="outlined"
              clearable
              autofocus
              hide-details
              density="comfortable"
              class="search-input"
              aria-label="Search FAQs"
              @keydown.enter="handleEnterKey"
            />
            <!-- Always in the page, so a screen reader hears the count change
                 as the reader types (WCAG 4.1.3 Status Messages). -->
            <p
              class="text-caption text-medium-emphasis mt-2 search-status"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              <template v-if="trimmedQuery.length >= minSearchLength">
                {{ searchResults.length }} result{{ searchResults.length !== 1 ? 's' : '' }} found
              </template>
              <template v-else-if="trimmedQuery">
                Type at least {{ minSearchLength }} characters
              </template>
            </p>
          </div>

          <!-- Results -->
          <div v-if="trimmedQuery.length >= minSearchLength" class="search-results">
            <TransitionGroup name="fade" tag="div" class="results-list">
              <div
                v-for="(result, index) in searchResults"
                :key="result.item.question"
                class="result-card"
                :class="{ 'result-new': result.item.isNew }"
              >
                <!-- Relevance indicator -->
                <div class="relevance-indicator">
                  <v-chip
                    size="x-small"
                    :color="relevanceLabels[result.relevance].color"
                    variant="flat"
                    class="relevance-chip"
                  >
                    {{ relevanceLabels[result.relevance].label }}
                  </v-chip>
                  <span class="result-number text-caption text-medium-emphasis">
                    #{{ index + 1 }}
                  </span>
                </div>

                <!-- Question with highlighted matches -->
                <h2 class="result-question">
                  <span
                    v-if="result.item.isNew"
                    class="new-badge mr-2"
                  >
                    {{ result.item.badgeKind === "new" ? "NEW" : "UPDATED" }}
                  </span>
                  <!-- The question is the link. Its ::after covers the whole
                       card, so the card is clickable without being a fake
                       button (WCAG 4.1.2). -->
                  <a
                    :href="resultUrl(result)"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="result-link"
                    ><span v-html="markText(result.item.question, findHighlights(result.item.question, trimmedQuery))"></span
                    ><span class="sr-only"> (opens in a new tab)</span></a
                  >
                </h2>

                <!-- Section badge -->
                <div v-if="result.item.section" class="result-section">
                  <v-chip size="x-small" variant="outlined" color="primary">
                    {{ result.item.section }}
                  </v-chip>
                </div>

                <!-- Answer preview with highlighted matches -->
                <p class="result-preview" v-html="getAnswerPreview(result.item.answer)"></p>

                <!-- Open indicator -->
                <div class="open-indicator" aria-hidden="true">
                  <v-icon size="small" color="primary" :icon="mdiOpenInNew" />
                  <span class="text-caption text-primary">Opens in new tab</span>
                </div>
              </div>
            </TransitionGroup>

            <!-- No results message -->
            <div v-if="searchResults.length === 0" class="no-results">
              <v-icon size="64" color="grey-lighten-1" class="mb-4" :icon="mdiFileSearchOutline" />
              <h2 class="text-h6 text-medium-emphasis mb-2">No results found</h2>
              <p class="text-body-2 text-medium-emphasis">
                Try fewer words, or a different word for the same thing.
              </p>
            </div>
          </div>

          <!-- Empty state -->
          <div v-else-if="!searchQuery" class="empty-state">
            <v-icon size="80" color="grey-lighten-1" class="mb-4" :icon="mdiTextSearch" />
            <h2 class="text-h6 text-medium-emphasis mb-2">Start typing to search</h2>
            <p class="text-body-2 text-medium-emphasis mb-4">
              Search across all FAQ questions and answers instantly.
            </p>
            <div class="search-tips">
              <p class="text-caption text-medium-emphasis mb-1">
                <strong>Tips:</strong>
              </p>
              <ul class="text-caption text-medium-emphasis">
                <li>Ask a question the way you would say it: "how do I fix my PDF"</li>
                <li>Or use a few keywords: "captions live meeting"</li>
                <li>Small typos are fine, and the best matches come first</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  </v-container>
</template>

<script setup lang="ts">
/**
 * @fileoverview Search page for the FAQs
 * @description Searches every question and answer as the reader types. The
 * search itself is in `app/utils/faqSearch.ts` (MiniSearch).
 */

import { ref, shallowRef, computed, watch, onMounted } from "vue";
import { mdiMagnify, mdiOpenInNew, mdiFileSearchOutline, mdiTextSearch } from '~/utils/icons';
import { createFaqSearch, findHighlights, type FaqSearchHit } from "../utils/faqSearch";
import {
  extractTaggedDate,
  extractTaggedInfo,
  isWithinNewWindow,
  filterNewComments,
  type MarkdownNode,
} from "../utils/faqTransform";
import { useSeo } from "../composables/useSeo";
import { slugify } from "../composables/useSlugify";
import searchConfig from "../../search.config.json";

// SEO
useSeo({
  title: "Search FAQs",
  description: "Search Illinois accessibility FAQs. Find answers about WCAG 2.1 AA compliance, ADA requirements, and digital accessibility.",
  url: "/search",
});

// Types
interface FaqItem {
  question: string;
  answer: string;
  answerNodes: MarkdownNode[];
  section: string | null;
  sectionSlug: string | null;
  isNew: boolean;
  /** Which chip the question carries: a brand-new question or a revised one. */
  badgeKind?: "new" | "updated";
  newDate?: string;
}

type SearchResult = FaqSearchHit<FaqItem>;

// Config values
const { minSearchLength, answerPreviewLength, contextBefore, contextAfter } = searchConfig.display;
const relevanceLabels = searchConfig.relevanceLabels;

// Refs
const searchQuery = ref("");
const searchInputRef = ref<HTMLInputElement | null>(null);
/** Rebuilt when the FAQ loads; null until then. */
const search = shallowRef<((query: string) => SearchResult[]) | null>(null);

// Load FAQ data
const { data: page } = await useAsyncData("faqs-search", () => {
  return queryCollection("faqs").first();
});

/**
 * Type guard for element nodes
 */
function isElementNode(node: MarkdownNode): node is [string, Record<string, unknown>, ...MarkdownNode[]] {
  return Array.isArray(node) && typeof node[0] === "string";
}

/**
 * Get tag name from element node
 */
function tagName(node: [string, Record<string, unknown>, ...MarkdownNode[]]): string {
  return node[0];
}

/**
 * Extract text from markdown node
 */
function extractText(node: MarkdownNode): string {
  if (typeof node === "string") return node;
  if (Array.isArray(node) && node.length > 2) {
    // A space between blocks (list items, table cells, paragraphs), so their
    // words are not glued together in the preview
    const blocks = ["p", "li", "td", "th", "h4", "h5", "tr", "blockquote", "pre"];
    const text = node.slice(2).map(extractText).join("");
    return blocks.includes(String(node[0])) ? `${text} ` : text;
  }
  return "";
}

/**
 * Parse FAQ data from page content
 */
function parseFaqData() {
  if (!page.value) return;

  const body = page.value.body;
  if (!body || body.type !== "minimark" || !Array.isArray(body.value)) return;

  const nodes = body.value;
  const items: FaqItem[] = [];
  let currentSection: string | null = null;
  let i = 0;

  while (i < nodes.length) {
    const node = nodes[i];

    if (isElementNode(node)) {
      const tag = tagName(node);

      if (tag === "h2") {
        currentSection = extractText(node);
        i++;
        continue;
      }

      if (tag === "h3") {
        const questionText = extractText(node);
        const answerNodes: MarkdownNode[] = [];
        i++;

        // Collect answer nodes
        while (i < nodes.length) {
          const next = nodes[i];
          if (isElementNode(next)) {
            const t = tagName(next);
            if (t === "h1" || t === "h2" || t === "h3" || t === "hr") break;
          }
          answerNodes.push(next);
          i++;
        }

        if (questionText) {
          const taggedDate = extractTaggedDate(answerNodes);
          const filteredNodes = filterNewComments(answerNodes);
          const answerText = filteredNodes.map(extractText).join(" ").trim();

          items.push({
            question: questionText,
            answer: answerText,
            answerNodes: filteredNodes,
            section: currentSection,
            sectionSlug: currentSection ? slugify(currentSection) : null,
            isNew: taggedDate ? isWithinNewWindow(taggedDate) : false,
            newDate: taggedDate || undefined,
            badgeKind: extractTaggedInfo(answerNodes)?.kind,
          });
        }
        continue;
      }
    }
    i++;
  }

  search.value = createFaqSearch(items);
}

// Parse FAQ data on mount
onMounted(() => {
  parseFaqData();
});

// Also parse when page data changes
watch(page, () => {
  parseFaqData();
}, { immediate: true });

/** The search text without leading or trailing spaces (spaces alone are not a search). */
const trimmedQuery = computed(() => (searchQuery.value || "").trim());

/** Matching questions, best first. */
const searchResults = computed<SearchResult[]>(() =>
  search.value && trimmedQuery.value.length >= minSearchLength
    ? search.value(trimmedQuery.value)
    : []
);

/**
 * Escapes a text and wraps the given ranges in <mark>.
 * @param {string} text - Plain text
 * @param {Array<[number, number]>} ranges - Start and end (exclusive) of each part to mark
 * @returns {string} Safe HTML
 */
function markText(text: string, ranges: Array<[number, number]>): string {
  let html = "";
  let last = 0;
  for (const [start, end] of ranges) {
    html += `${escapeHtml(text.slice(last, start))}<mark class="search-highlight">${escapeHtml(text.slice(start, end))}</mark>`;
    last = end;
  }
  return html + escapeHtml(text.slice(last));
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text: string): string {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/**
 * The part of an answer around its first match, with the matches marked
 * (lengths come from search.config.json).
 * @param {string} answer - The answer as plain text
 * @returns {string} Safe HTML
 */
function getAnswerPreview(answer: string): string {
  const first = findHighlights(answer, trimmedQuery.value)[0];
  let start = first ? Math.max(0, first[0] - contextBefore) : 0;
  // Start on a whole word
  if (start > 0) start = answer.indexOf(" ", start) + 1;
  const end = first ? first[1] + contextAfter : answerPreviewLength;
  const preview = answer.slice(start, end);
  const html = markText(preview, findHighlights(preview, trimmedQuery.value));
  return `${start > 0 ? "..." : ""}${html}${end < answer.length ? "..." : ""}`;
}

/**
 * Generate FAQ ID for URL
 */
function getFaqId(item: FaqItem): string {
  if (item.sectionSlug) {
    const combined = `${item.sectionSlug}-${slugify(item.question)}`;
    return slugify(combined);
  }
  return slugify(item.question);
}

/**
 * Open FAQ in new window with search term highlighted
 */
function openFaqInNewWindow(result: SearchResult) {
  window.open(resultUrl(result), "_blank", "noopener,noreferrer");
}

/**
 * The address of a result: the home page, with the search term to highlight
 * and the question's anchor (the query string comes before the hash).
 * @param {SearchResult} result - A search result
 * @returns {string} The URL the result's link points to
 */
function resultUrl(result: SearchResult): string {
  const query = encodeURIComponent(trimmedQuery.value);
  return `/?highlight=${query}#${getFaqId(result.item)}`;
}

/**
 * Handle enter key to open first result
 */
function handleEnterKey() {
  if (searchResults.value.length > 0) {
    openFaqInNewWindow(searchResults.value[0]);
  }
}
</script>

<style scoped>
/* Plakat look: a heavy outlined search box, and results as bordered panels
   on --pk-card. */
.search-header {
  text-align: left;
}

.search-input-wrapper {
  position: sticky;
  top: 64px;
  background: var(--pk-body);
  padding: 1rem 0;
  z-index: 10;
}

.search-input {
  font-size: 1.1875rem;
}

.search-input :deep(.v-field__input) {
  font-size: 1.1875rem;
  color: var(--pk-heading);
}

/* A 2px white outline instead of Vuetify's hairline. */
.search-input :deep(.v-field__outline) {
  --v-field-border-width: 2px;
  --v-field-border-opacity: 1;
  color: var(--pk-heading);
}

/* The site's focus ring, drawn around the whole box: Vuetify removes it from the input itself. */
.search-input :deep(.v-field:focus-within) {
  outline: 3px solid var(--pk-link);
  outline-offset: 2px;
}

.search-input :deep(.v-field-label) {
  color: var(--pk-text-2);
  opacity: 1;
}

.search-input-wrapper .text-caption {
  color: var(--pk-text-2) !important;
  font-size: 0.9375rem !important;
}

/* Results list */
.results-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.result-card {
  background: var(--pk-card);
  border: 1px solid var(--pk-border-alt);
  padding: 1.25rem 1.375rem;
  position: relative;
}

/* The question link covers the whole card. */
.result-link {
  color: inherit;
  text-decoration: none;
}

.result-link::after {
  content: "";
  position: absolute;
  inset: 0;
}

/* Above the link's overlay, so the preview text can be selected and copied. */
.result-preview {
  position: relative;
  z-index: 1;
}

.result-link:hover {
  text-decoration: underline;
}

.result-link:focus-visible {
  outline: none;
}

.result-card:focus-within {
  outline: 3px solid var(--pk-link);
  outline-offset: 2px;
}

.search-status {
  min-height: 1.25rem;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.result-card:hover {
  border-color: var(--pk-heading);
  background: var(--pk-hover);
}

.result-card:focus {
  outline: 3px solid var(--pk-link);
  outline-offset: 2px;
}

.result-card.result-new {
  border-top: 4px solid var(--pk-brand-text);
}

.relevance-indicator {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.75rem;
}

.relevance-chip {
  font-size: 0.75rem !important;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

/* The lowest relevance level uses Vuetify's grey, which gives white text on
   #9e9e9e (2.7:1). Draw it on a dark surface instead: white on #333 is 12.6:1. */
.relevance-chip.bg-grey {
  background: var(--pk-border-input) !important;
  color: var(--pk-heading) !important;
}

/* "Good" is light blue, which needs dark text: white on it is 2.5:1. */
.relevance-chip.bg-info {
  color: var(--pk-body) !important;
}

.result-section :deep(.v-chip) {
  font-size: 0.75rem;
}

.result-number {
  font-weight: 600;
  color: var(--pk-text-2) !important;
  opacity: 1 !important;
}

.result-question {
  font-size: 1.375rem;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: var(--pk-heading);
  margin-bottom: 0.625rem;
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.new-badge {
  display: inline-block;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  font-size: 0.75rem;
  line-height: 1.25rem;
  padding: 1px 8px;
  background-color: var(--pk-accent-wash);
  color: var(--pk-accent);
  flex-shrink: 0;
  white-space: normal;
  overflow-wrap: break-word;
  max-width: 100%;
}

/* Fix text clipping when zoomed to 200% - WCAG 1.4.4 Resize Text */
.relevance-chip :deep(.v-chip__content),
.result-section :deep(.v-chip__content) {
  overflow: visible !important;
  white-space: normal !important;
  word-wrap: break-word !important;
  overflow-wrap: break-word !important;
  max-width: 100% !important;
  padding: 4px 8px !important;
  line-height: 1.2 !important;
}

.result-section {
  margin-bottom: 0.75rem;
}

.result-preview {
  font-size: 1.0625rem;
  /* WCAG 1.4.8 Visual Presentation (Enhanced) - AAA: Minimum 1.5 line-height */
  line-height: 1.55 !important;
  color: var(--pk-text);
  margin-bottom: 0.75rem;
}

/* Ensure all paragraphs in search result previews meet AAA line-height */
.result-preview :deep(p) {
  line-height: 1.55 !important;
}

.open-indicator {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
}

/* Search highlights: dark ink on yellow (15:1). */
:deep(.search-highlight) {
  background: var(--pk-mark);
  color: var(--pk-mark-ink);
  padding: 0.05em 0.2em;
  font-weight: 700;
}

/* Empty/no results states */
.empty-state,
.no-results {
  text-align: left;
  padding: 2rem 0 1rem;
  border-top: 2px solid var(--pk-border-alt);
}

.empty-state .v-icon,
.no-results .v-icon {
  display: none;
}

.empty-state h2,
.no-results h2 {
  font-size: 1.5rem !important;
  font-weight: 800 !important;
  letter-spacing: -0.03em !important;
  line-height: 1.15 !important;
  color: var(--pk-heading) !important;
  opacity: 1 !important;
}

.empty-state p,
.no-results p,
.search-tips li {
  font-size: 1.0625rem !important;
  color: var(--pk-text) !important;
  opacity: 1 !important;
}

.search-tips {
  background: var(--pk-card);
  border: 1px solid var(--pk-border-alt);
  padding: 1rem 1.25rem;
  text-align: left;
  display: block;
}

.search-tips ul {
  margin: 0;
  padding-left: 1.25rem;
}

.search-tips li {
  margin: 0.25rem 0;
  line-height: 1.5;
}

/* Transition animations */
.fade-enter-active,
.fade-leave-active {
  transition: all 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

.fade-move {
  transition: transform 0.3s ease;
}

@media (max-width: 600px) {
  .result-card {
    padding: 1rem;
  }

  .result-question {
    font-size: 1.1875rem;
  }
}
</style>
