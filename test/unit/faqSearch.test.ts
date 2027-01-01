import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import { createFaqSearch, findHighlights } from '../../app/utils/faqSearch'

/**
 * @fileoverview Unit tests for the FAQ search
 * @description The search is tested against the real `content/faqs.md`, with the
 * questions people type rather than the words the FAQ happens to use. Before
 * January 2027 the page looked for the whole query as one phrase, so most of the
 * queries below found nothing.
 */

interface Entry { question: string; answer: string; section: string }

/** Reads the FAQ the way the page does: one entry per h3, grouped by h2. */
function loadFaq(): Entry[] {
  const md = readFileSync(resolve(process.cwd(), 'content/faqs.md'), 'utf8')
  const plain = (s: string) =>
    s
      .replace(/<[^>]+>/g, ' ')
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[*_`>#|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  const entries: Entry[] = []
  let section = ''
  for (const part of md.split(/^(?=#{2,3} )/m)) {
    const m = /^(#{2,3}) (.*)\n([\s\S]*)/.exec(part)
    if (!m) continue
    if (m[1] === '##') section = m[2]!
    else entries.push({ question: plain(m[2]!), answer: plain(m[3]!), section })
  }
  return entries
}

const search = createFaqSearch(loadFaq())
const top = (query: string, n = 3) => search(query).slice(0, n).map(hit => hit.item.question)

describe('FAQ search: ordinary questions', () => {
  const cases: Array<[query: string, expected: RegExp]> = [
    ['how do I fix my pdf', /fix.*PDF|PDF.*(fix|accessible)/i],
    ['captions live meeting', /live meetings and webinars need captions/i],
    ['do I need captions for a webinar', /live meetings and webinars need captions/i],
    ['someone filed a complaint', /handle accessibility complaints/i],
    ['we have never had a complaint', /never had a complaint/i],
    ['alt text for charts', /complex images like charts/i],
    ['how long should alt text be', /How long should alt text be/i],
    ['old pdf', /old PDF/i],
    ['archive a file', /archiving a file|old PDF/i],
    ['powerpoint slides', /PowerPoint presentations accessible/i],
    ['make excel accessible', /Excel spreadsheets accessible/i],
    ['too expensive to fix', /undue burden/i],
    ['undue burden', /undue burden/i],
    ['what is a vpat', /What is a VPAT/i],
    ['web page instead of pdf', /web page instead of fixing the PDF/i],
    ['grantees', /grantees and subrecipients/i],
    ['my file failed', /file failed an accessibility check/i],
    ['accessibility statement', /accessibility statement/i],
    ['what happens if we miss the deadline', /can't meet the April 26, 2027 deadline/i],
  ]
  it.each(cases)('"%s" finds the right answer in the top three', (query, expected) => {
    expect(top(query).join(' | ')).toMatch(expected)
  })
})

describe('FAQ search: the question itself', () => {
  it('puts the question that asks exactly this first', () => {
    expect(top('what is wcag', 1)).toEqual(['What is WCAG?'])
  })
})

describe('FAQ search: spelling and word forms', () => {
  it('forgives typos', () => {
    expect(top('accesibility statment').join(' | ')).toMatch(/accessibility statement/i)
    expect(search('captoins').length).toBeGreaterThan(0)
  })
  it('treats singular and plural, and British spelling, alike', () => {
    expect(top('spreadsheet')).toEqual(top('spreadsheets'))
    expect(top('colour contrast').join(' | ')).toMatch(/color contrast ratio/i)
  })
  it('matches the start of a word while the reader is still typing', () => {
    expect(top('captio').join(' | ')).toMatch(/caption/i)
  })
  it('finds success-criterion and section numbers', () => {
    expect(search('35.201').length).toBeGreaterThan(0)
    expect(search('1.4.3').length).toBeGreaterThan(0)
  })
})

describe('FAQ search: results', () => {
  it('finds nothing for nonsense, blanks, and markup', () => {
    for (const q of ['zzzzqq', '', '   ', '<>', '???']) expect(search(q)).toEqual([])
  })
  it('reads a two-letter query as an abbreviation, in capitals only', () => {
    const items = [
      { question: 'Who do I ask?', answer: 'Ask the IT department.', section: '' },
      { question: 'Is it done?', answer: 'It is done.', section: '' },
    ]
    expect(createFaqSearch(items)('it').map(h => h.item)).toEqual([items[0]])
  })
  it('says how good each match is, best first', () => {
    const order = ['excellent', 'good', 'fair', 'partial']
    for (const q of ['pdf', 'alt text for charts', 'how do I fix my pdf']) {
      const ranks = search(q).map(h => order.indexOf(h.relevance))
      expect(ranks.length).toBeGreaterThan(0)
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
    }
  })
  it('answers fast enough to search on every keystroke', () => {
    const start = performance.now()
    for (let i = 0; i < 10; i++) search('how do I make my old pdf files accessible')
    expect((performance.now() - start) / 10).toBeLessThan(50)
  })
})

describe('findHighlights', () => {
  const marked = (text: string, query: string) =>
    findHighlights(text, query).map(([a, b]) => text.slice(a, b))

  it('marks the words searched for, in any form, and not the small words', () => {
    expect(marked('How do I fix my PDF? Fixing PDFs takes time.', 'how do I fix my pdf'))
      .toEqual(['fix', 'PDF', 'Fixing', 'PDFs'])
  })
  it('does not light up the insides of other words', () => {
    expect(marked('An alternative explains alt text', 'alt')).toEqual(['alt'])
    expect(marked('It is the IT department', 'it')).toEqual(['IT'])
  })
  it('marks the start of a word for an unfinished word', () => {
    expect(marked('Live captioning', 'captio')).toEqual(['captioning'])
  })
  it('marks nothing for an empty query', () => {
    expect(findHighlights('Anything', '')).toEqual([])
  })
})
