/**
 * Resolve a static file under `public/` against Vite's configured base URL.
 * Works in dev, preview and the GitHub Pages project sub-path
 * (`https://qberty182.github.io/GRABOX-ARENA/`) without relying on the current
 * page URL or an origin-rooted asset path.
 */
export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  return `${base}${path.replace(/^(?:\.\/|\/)+/, '')}`;
}
