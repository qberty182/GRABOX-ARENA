/// <reference types="node" />
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SAMPLE_FILES } from '../src/audio/sample-bank';
import { WEAPONS, WEAPON_ORDER } from '../src/data/weapons';
import { SURFACE_TEXTURE_FILES } from '../src/render/surface-textures';

/**
 * Tillgångsinventering: säkerställer att varje extern fil som spelet pekar på
 * verkligen finns i public/, har rätt filformat och är dokumenterad i
 * public/CREDITS.md. Fångar trasiga sökvägar och "glömda" assets i CI.
 */

const ROOT = resolve(process.cwd());
const PUBLIC = join(ROOT, 'public');
const CREDITS = readFileSync(join(PUBLIC, 'CREDITS.md'), 'utf8');

function publicFile(rel: string): string {
  return join(PUBLIC, rel);
}

function head(rel: string, bytes = 4): string {
  return readFileSync(publicFile(rel)).subarray(0, bytes).toString('ascii');
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

describe('Tillgångar i public/ och CREDITS.md', () => {
  it('har en CREDITS.md med alla källor och CC0-licens', () => {
    for (const needle of ['CC0 1.0', 'Quaternius', 'poly.pizza', 'polyhaven.com', 'opengameart.org', 'kenney.nl']) {
      expect(CREDITS).toContain(needle);
    }
  });

  it('har tre riktiga GLB-viewmodels och dokumenterar varje fil', () => {
    expect(WEAPON_ORDER).toEqual(['carbine', 'smg', 'marksman']);
    for (const id of WEAPON_ORDER) {
      const asset = WEAPONS[id].viewmodel;
      expect(asset.model).toMatch(/^models\/weapons\/.+\.glb$/);
      const file = publicFile(asset.model);
      expect(existsSync(file)).toBe(true);
      expect(head(asset.model)).toBe('glTF');
      expect(statSync(file).size).toBeGreaterThan(20_000);
      expect(CREDITS).toContain(asset.model.replace(/^models\//, 'models/'));
      expect(CREDITS).toContain(asset.model.split('/').pop()!);
      expect(asset.scale).toBeGreaterThan(0.1);
      expect(asset.scale).toBeLessThan(0.3);
      for (const value of [...asset.rotation, ...asset.position, ...asset.hipPos, ...asset.hipRot, ...asset.adsPos, ...asset.adsRot, ...asset.muzzle]) {
        expect(Number.isFinite(value)).toBe(true);
      }
      // ADS ska hålla siktet strax under/ovanför mitten och framför kameran.
      expect(asset.adsPos[2]).toBeLessThan(-0.25);
      expect(Math.abs(asset.adsPos[0])).toBeLessThan(0.05);
    }
  });

  it('har 29 laddade ljudfiler (26 CC0 + 3 valda ElevenLabs-tagningar) som alla är dokumenterade och spelbara format', () => {
    const files = [...new Set(Object.values(SAMPLE_FILES).flat())];
    expect(files).toHaveLength(29);
    for (const file of files) {
      expect(file).toMatch(/^audio\/(weapons|reload|feedback|footsteps|ambient)\/.+\.(wav|ogg|mp3)$/);
      const full = publicFile(file);
      expect(existsSync(full)).toBe(true);
      expect(statSync(full).size).toBeGreaterThan(1_000);
      const bytes = readFileSync(full).subarray(0, 4);
      const magic = bytes.toString('ascii');
      const mp3Frame = bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0;
      expect(magic === 'RIFF' || magic === 'OggS' || magic.startsWith('ID3') || mp3Frame).toBe(true);
      expect(CREDITS).toContain(file);
    }
    for (const key of ['shot:carbine', 'shot:smg', 'shot:marksman', 'reload:carbine', 'reload:smg', 'reload:marksman', 'empty', 'hit', 'kill', 'step:concrete', 'ambient:gull']) {
      expect(SAMPLE_FILES[key]?.length ?? 0).toBeGreaterThan(0);
    }
    expect(SAMPLE_FILES['ambient:gull']).toHaveLength(4);
    const lockedTake = { carbine: 1, smg: 2, marksman: 1 } as const;
    for (const id of ['carbine', 'smg', 'marksman'] as const) {
      const takes = SAMPLE_FILES[`shot:${id}`] ?? [];
      // En fast tagning per vapen: VK-72/RX-7 -01, M9 -02 (vald för kropp/punch).
      expect(takes).toEqual([`audio/weapons/${id}-dry-0${lockedTake[id]}.wav`]);
    }
  });

  it('har bara de valda tagningarna laddade; de sex övriga ligger parkerade och gamla reserver är borta', () => {
    const loaded = new Set(Object.values(SAMPLE_FILES).flat());
    const onDisk = walk(join(PUBLIC, 'audio'))
      .filter((file) => !relative(join(PUBLIC, 'audio'), file).replaceAll('\\', '/').startsWith('voice/'))
      .map((file) => relative(PUBLIC, file).replaceAll('\\', '/'))
      .sort();
    // De sex parkerade reservtagningarna finns kvar på disk för framtida bruk
    // men laddas inte: VK-72/RX-7 använder -01, M9 använder -02.
    const parked = [
      'audio/weapons/carbine-dry-02.wav', 'audio/weapons/carbine-dry-03.wav',
      'audio/weapons/smg-dry-01.wav', 'audio/weapons/smg-dry-03.wav',
      'audio/weapons/marksman-dry-02.wav', 'audio/weapons/marksman-dry-03.wav',
    ];
    for (const file of parked) expect(existsSync(publicFile(file)), file).toBe(true);
    expect(parked.filter((file) => loaded.has(file))).toEqual([]);
    expect(onDisk).toEqual([...loaded, ...parked].sort());
    expect(loaded.size).toBe(29);
    expect(onDisk).toHaveLength(35);
    for (const legacy of ['audio/weapons/carbine-shot.wav', 'audio/weapons/smg-shot.wav', 'audio/weapons/marksman-shot.wav']) {
      expect(onDisk).not.toContain(legacy);
    }
  });

  it('har ett röstmanifest som bara listar röstfiler som faktiskt finns (inga 404:or)', () => {
    const voiceDir = join(PUBLIC, 'audio', 'voice');
    const manifestFile = join(voiceDir, 'manifest.json');
    expect(existsSync(manifestFile)).toBe(true);
    const parsed: unknown = JSON.parse(readFileSync(manifestFile, 'utf8'));
    expect(parsed).toMatchObject({ version: 1 });
    const listed = (parsed as { files?: unknown }).files;
    expect(Array.isArray(listed)).toBe(true);
    const names = listed as string[];
    expect(new Set(names).size).toBe(names.length);
    expect(names).toHaveLength(9);
    const onDisk = readdirSync(voiceDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.(mp3|wav|ogg)$/i.test(entry.name))
      .map((entry) => entry.name)
      .sort();
    expect([...names].sort()).toEqual(onDisk);
    for (const name of onDisk) {
      expect(name).toMatch(
        /^(?:match-start|lead-taken|lead-lost|killstreak-3|killstreak-5|final-60|low-ammo|victory|defeat)\.(?:mp3|wav|ogg)$/,
      );
      expect(readFileSync(join(voiceDir, name)).length).toBeGreaterThan(100);
    }
  });

  it('har fem riktiga texturutppsättningar (15 JPG) och inga oanvända filer', () => {
    const files = Object.values(SURFACE_TEXTURE_FILES).flatMap((set) => [set.diffuse, set.normal, set.roughness]);
    expect(files).toHaveLength(15);
    expect(new Set(files).size).toBe(15);
    let total = 0;
    for (const file of files) {
      const full = publicFile(file);
      expect(existsSync(full)).toBe(true);
      const size = statSync(full).size;
      expect(size).toBeGreaterThan(80_000);
      total += size;
      expect(readFileSync(full).subarray(0, 2).toString('hex')).toBe('ffd8');
      expect(CREDITS).toContain(file.split('/').pop()!);
    }
    expect(total).toBeGreaterThan(5_000_000);
    const onDisk = readdirSync(join(PUBLIC, 'textures')).filter((name) => name.endsWith('.jpg'));
    expect(onDisk.sort()).toEqual(files.map((file) => file.split('/').pop()!).sort());
  });

  it('har 24 GLB-modeller (3 vapenreserver, 3 sikten, 2 karaktärer, 6 CC0-props, 4 Blender-hamnprops, 6 harbor-hero) dokumenterade i CREDITS', () => {
    const models = walk(join(PUBLIC, 'models')).filter((file) => file.endsWith('.glb'));
    const expectedPaths = [
      'models/characters/pistol.glb',
      'models/characters/swat.glb',
      'models/harbor-hero/bollard-rope.glb',
      'models/harbor-hero/conduit-run.glb',
      'models/harbor-hero/distant-ship.glb',
      'models/harbor-hero/electrical-cabinet.glb',
      'models/harbor-hero/gantry-crane.glb',
      'models/harbor-hero/worn-pallet.glb',
      'models/props/barrel.glb',
      'models/props/barrier-large.glb',
      'models/props/crate.glb',
      'models/props/harbor/cable-drum.glb',
      'models/props/harbor/corrugated-barrier.glb',
      'models/props/harbor/scrap-pile.glb',
      'models/props/harbor/supply-crate.glb',
      'models/props/palm-tree.glb',
      'models/props/shipping-container.glb',
      'models/props/traffic-barrier.glb',
      'models/weapons/carbine-assault-rifle.glb',
      'models/weapons/marksman-sniper-rifle.glb',
      'models/weapons/rx7-scope.glb',
      'models/weapons/smg-submachine-gun.glb',
      'models/weapons/vk72-front-sight.glb',
      'models/weapons/vk72-rear-sight.glb',
    ];
    expect(models).toHaveLength(expectedPaths.length);
    expect(models.map((file) => relative(PUBLIC, file).replaceAll('\\', '/')).sort()).toEqual(expectedPaths.sort());
    for (const full of models) {
      expect(head(relative(PUBLIC, full).replaceAll('\\', '/'))).toBe('glTF');
      const rel = relative(PUBLIC, full).replaceAll('\\', '/');
      expect(CREDITS).toContain(rel);
      expect(CREDITS).toContain(rel.split('/').pop()!);
    }
    const kinds = ['crate', 'traffic-barrier', 'palm-tree', 'shipping-container', 'barrel', 'barrier-large'];
    for (const kind of kinds) {
      expect(existsSync(join(PUBLIC, 'models', 'props', `${kind}.glb`))).toBe(true);
    }
    const expectedNames = ['swat.glb', 'pistol.glb', 'carbine-assault-rifle.glb', 'smg-submachine-gun.glb', 'marksman-sniper-rifle.glb'];
    for (const name of expectedNames) expect(models.some((file) => file.endsWith(name))).toBe(true);
    for (const source of ['tools/blender_weapon_sights.py', 'tools/generate_harbor_props.py', 'tools/generate_harbor_v2.py']) {
      expect(CREDITS).toContain(source);
    }
  });

  it('har inga tunga data-URI:er i källkoden', () => {
    for (const dir of ['src/audio', 'src/render', 'src/data']) {
      for (const full of walk(join(ROOT, dir)).filter((file) => file.endsWith('.ts'))) {
        const text = readFileSync(full, 'utf8');
        expect(text, relative(ROOT, full)).not.toMatch(/data:(audio|image)\/[^;]+;base64,/);
      }
    }
  });
});
