/**
 * @fileoverview The time a page is rendered with
 * @description The site is built once and read for weeks, so the server's clock
 * and the reader's disagree. Anything drawn from the clock (the footer's year,
 * the New/Updated chips) must start from the same moment on both sides, or Vue
 * reports a hydration mismatch and can leave stale text on the page. This shares
 * the build's time with the browser; `app/plugins/render-clock.client.ts` moves
 * it to the real time once the page is hydrated.
 * @module useRenderClock
 */

/**
 * The shared render clock.
 * @returns {Ref<number>} Milliseconds since the epoch: the build time while the
 * page hydrates, then the reader's current time
 */
export const useRenderClock = () =>
  useState<number>("render-clock", () => Date.now());

/**
 * The current year in Chicago, for copyright lines.
 * @returns {ComputedRef<string>} A four-digit year
 */
export const useCurrentYear = () => {
  const clock = useRenderClock();
  return computed(() =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      year: "numeric",
    }).format(clock.value)
  );
};
