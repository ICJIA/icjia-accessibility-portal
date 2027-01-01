import { describe, it, expect, beforeEach } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { nextTick } from 'vue'
import AppFooter from '../../app/components/AppFooter.vue'
import { useRenderClock } from '../../app/composables/useRenderClock'
import { isWithinNewWindow } from '../../app/utils/faqTransform'

/**
 * @fileoverview Tests for what the page draws from the clock
 * @description The site built in December 2026 logged a hydration mismatch on
 * every page from January 1, 2027, because the footer read the year from the
 * reader's clock while the page still held the build's year.
 */
describe('render clock', () => {
  beforeEach(() => {
    useRenderClock().value = Date.parse('2026-12-28T18:00:00Z')
  })

  it('draws the footer year from the shared clock, then follows it', async () => {
    const footer = await mountSuspended(AppFooter)
    expect(footer.find('.copyright-link').text()).toContain('2026 Illinois')
    useRenderClock().value = Date.parse('2027-01-01T18:00:00Z')
    await nextTick()
    expect(footer.find('.copyright-link').text()).toContain('2027 Illinois')
  })

  it('uses the year in Chicago, not in UTC', async () => {
    useRenderClock().value = Date.parse('2027-01-01T03:00:00Z') // 9 p.m. on December 31
    const footer = await mountSuspended(AppFooter)
    expect(footer.find('.copyright-link').text()).toContain('2026 Illinois')
  })

  it('judges the New and Updated chips by the time it is given', () => {
    const clock = Date.parse('2026-12-28T18:00:00Z')
    expect(isWithinNewWindow('2026-12-08', clock)).toBe(true)
    expect(isWithinNewWindow('2026-12-05', clock)).toBe(false)
  })
})
