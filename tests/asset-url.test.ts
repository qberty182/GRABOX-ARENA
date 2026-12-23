import { afterEach, describe, expect, it, vi } from 'vitest';
import { assetUrl } from '../src/core/asset-url';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('assetUrl', () => {
  it('resolves public assets inside the GitHub Pages repository sub-path', () => {
    vi.stubEnv('BASE_URL', '/GRABOX-ARENA/');

    expect(assetUrl('models/weapons/rx7-scope.glb')).toBe('/GRABOX-ARENA/models/weapons/rx7-scope.glb');
    expect(assetUrl('/audio/weapons/carbine-dry-01.wav')).toBe('/GRABOX-ARENA/audio/weapons/carbine-dry-01.wav');
    expect(assetUrl('./textures/asphalt_floor_diff_1k.jpg')).toBe(
      '/GRABOX-ARENA/textures/asphalt_floor_diff_1k.jpg',
    );
  });

  it('adds the missing trailing slash to BASE_URL', () => {
    vi.stubEnv('BASE_URL', '/GRABOX-ARENA');

    expect(assetUrl('audio/feedback/hitmarker.ogg')).toBe('/GRABOX-ARENA/audio/feedback/hitmarker.ogg');
  });

  it('keeps a relative Vite base usable', () => {
    vi.stubEnv('BASE_URL', './');

    expect(assetUrl('/models/props/crate.glb')).toBe('./models/props/crate.glb');
  });
});
