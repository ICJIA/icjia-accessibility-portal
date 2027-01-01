/**
 * @fileoverview Moves the render clock to the reader's time after hydration
 * @description See `app/composables/useRenderClock.ts`.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const clock = useRenderClock();
  nuxtApp.hook("app:suspense:resolve", () => {
    clock.value = Date.now();
  });
});
