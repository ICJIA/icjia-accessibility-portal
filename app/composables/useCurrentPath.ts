/**
 * @fileoverview The current path without a trailing slash
 * @description Netlify serves every page at a trailing-slash address
 * (`/trust/`), while the site's own links say `/trust`. Comparing the two
 * directly never matched, so the menu did not mark the current page.
 * @module useCurrentPath
 */

/**
 * The current route's path, without a trailing slash (the home page stays `/`).
 * @returns {ComputedRef<string>} For example `/trust`
 */
export const useCurrentPath = () => {
  const route = useRoute();
  return computed(() => route.path.replace(/\/+$/, "") || "/");
};
