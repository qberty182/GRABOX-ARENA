/**
 * Liten skrivskyddad statuslista för externa resurser (modeller, texturer,
 * ljud). Renderings- och ljudmodulerna rapporterar hit när en fil har laddats
 * eller misslyckats; `window.__GRABOX__.getAssets()` läser listan i browser-QA.
 * Innehåller ingen spelmekanik och påverkar inte spelet.
 */
export type AssetState = 'pending' | 'ready' | 'failed';

const states = new Map<string, AssetState>();

export const assetStatus = {
  set(key: string, state: AssetState): void {
    states.set(key, state);
  },
  snapshot(): Record<string, AssetState> {
    return Object.fromEntries([...states.entries()].sort(([a], [b]) => a.localeCompare(b)));
  },
};
