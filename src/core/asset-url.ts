/**
 * Resolve a static file under `public/` against the document base. Works in
 * dev (`/models/...`), preview and a sub-path deployment (Vite `base: './'`).
 */
export function assetUrl(path: string): string {
  return new URL(path.replace(/^\.?\//, ''), document.baseURI).href;
}
