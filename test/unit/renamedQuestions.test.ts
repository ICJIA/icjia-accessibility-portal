import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import { RENAMED_QUESTIONS, currentAnchor } from '../../app/utils/renamedQuestions'
import { slugify } from '../../app/composables/useSlugify'

/**
 * @fileoverview Tests that links to renamed questions still open them
 */
const questions = new Set(
  [...readFileSync(resolve(process.cwd(), 'content/faqs.md'), 'utf8').matchAll(/^### (.+)$/gm)].map(m => slugify(m[1]!.trim()))
)

describe('renamed questions', () => {
  it('sends every old address to a question that exists', () => {
    for (const [from, to] of Object.entries(RENAMED_QUESTIONS)) {
      expect(questions.has(to), `${to} is not a question in faqs.md`).toBe(true)
      expect(questions.has(from), `${from} is still a question in faqs.md`).toBe(false)
    }
  })

  it('keeps the section part of an address', () => {
    const [from, to] = Object.entries(RENAMED_QUESTIONS)[0]!
    expect(currentAnchor(from)).toBe(to)
    expect(currentAnchor(`some-section-${from}`)).toBe(`some-section-${to}`)
  })

  it('leaves other addresses alone', () => {
    expect(currentAnchor('glossary')).toBe('glossary')
    expect(currentAnchor('')).toBe('')
  })
})
