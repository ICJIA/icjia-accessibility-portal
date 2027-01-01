<!--
  @fileoverview Default layout component
  @description Provides the default page layout with skip link, navbar, main content area, and footer
  Includes accessibility features like reduced motion support and focus indicators
-->
<template>
  <div class="app-wrapper">
    <SkipLink />
    <AppNavbar />
    <v-main
      id="main-content"
      tabindex="-1"
      class="main-content"
      aria-label="Main content"
    >
      <div class="main-inner">
        <slot />
      </div>
    </v-main>
    <AppFooter />
  </div>
</template>

<style>
/* App wrapper for sticky footer */
.app-wrapper {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

/* The app bar is fixed and 64px tall. Vuetify only works that out in the
   browser, so the prerendered page drew its content under the bar and then
   dropped it 64px (a layout shift of 0.43 on a phone). */
.main-content {
  --v-layout-top: 64px !important;
  flex: 1 0 auto;
}

/* Reduced motion support */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}

/* Focus indicators for accessibility */
*:focus-visible {
  outline: 3px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
</style>
