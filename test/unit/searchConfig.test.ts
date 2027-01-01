import { describe, it, expect } from 'vitest'
import searchConfig from '../../search.config.json'

/**
 * @fileoverview Unit tests for the search page's settings
 * @description How the search finds and ranks matches is tested in faqSearch.test.ts.
 */

describe('searchConfig', () => {
  it('has a label and a color for every relevance level, best first', () => {
    expect(Object.keys(searchConfig.relevanceLabels)).toEqual(['excellent', 'good', 'fair', 'partial'])
    for (const level of Object.values(searchConfig.relevanceLabels)) {
      expect(level.label).toBeTruthy()
      expect(level.color).toBeTruthy()
    }
  })

  it('accepts a two-letter abbreviation such as "AI" or "IT"', () => {
    expect(searchConfig.display.minSearchLength).toBe(2)
  })

  it('shows enough of an answer to judge a result by', () => {
    const { answerPreviewLength, contextBefore, contextAfter } = searchConfig.display
    expect(answerPreviewLength).toBeGreaterThan(50)
    expect(contextBefore).toBeGreaterThan(0)
    expect(contextAfter).toBeGreaterThan(0)
  })
})
