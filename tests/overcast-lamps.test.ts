import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { HARBOR_01 } from '../src/data/maps/harbor-01';
import {
  WARNING_RED,
  floodlightMasts,
  sodiumLamps,
  warningBeacons,
} from '../src/data/maps/harbor-01/overcast-lamp-anchors';
import { OVERCAST_LAMP_STATS } from '../src/render/overcast-lamps';
import { OVERCAST_GLOW_COUNT } from '../src/render/overcast-lamp-glow';
import { buildOvercastFixtureGeometry } from '../src/render/overcast-lamp-fixtures';
import { OVERCAST_RAIN_STATS } from '../src/render/overcast-rain';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel: string): string => readFileSync(`${ROOT}${rel}`, 'utf8');
const stripComments = (source: string): string => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const lit = sodiumLamps.filter((lamp) => lamp.intensity > 0 && lamp.distance > 0);
const outsideArena = (x: number, z: number): boolean => Math.abs(x) > 49.1 || Math.abs(z) > 49.1;

describe('Övercast-lampor — budget och ankare', () => {
  it('håller ljusbudgeten: högst 8 nya PointLights, 4–6 kajarmaturer, 2 vid porten och 2 på fasad', () => {
    expect(OVERCAST_LAMP_STATS.pointLights).toBe(lit.length);
    expect(lit.length).toBeLessThanOrEqual(8);
    expect(lit.length).toBe(8);
    const quay = sodiumLamps.filter((lamp) => lamp.kind === 'quay-wall');
    const posts = sodiumLamps.filter((lamp) => lamp.kind === 'street-post');
    const facades = sodiumLamps.filter((lamp) => lamp.kind === 'facade-lantern');
    expect(quay.length).toBeGreaterThanOrEqual(4);
    expect(quay.length).toBeLessThanOrEqual(6);
    expect(posts).toHaveLength(2);
    expect(facades.length).toBeGreaterThanOrEqual(2);
    expect(facades.length).toBeLessThanOrEqual(4);
    // Armaturerna längs norra kajmuren sitter på innerväggen (z = -48), 4,6–5,4 m upp.
    for (const lamp of quay) {
      const [x, y, z] = lamp.position;
      expect(Math.abs(x)).toBeLessThan(40);
      expect(y).toBeGreaterThanOrEqual(4.6);
      expect(y).toBeLessThanOrEqual(5.4);
      expect(z).toBeGreaterThan(-48);
      expect(z).toBeLessThan(-46.5);
      // Fästet ligger mot innerväggen, inte ute i luften.
      expect(z - lamp.arm).toBeGreaterThanOrEqual(-48.05);
      expect(z - lamp.arm).toBeLessThan(-47.5);
      expect(lamp.outward).toEqual([0, 1]);
    }
    // Varje lysande armatur har varm natriumfärg, rimlig styrka och räckvidd.
    for (const lamp of lit) {
      expect(lamp.intensity, lamp.id).toBeGreaterThanOrEqual(25);
      expect(lamp.intensity, lamp.id).toBeLessThanOrEqual(55);
      expect(lamp.distance, lamp.id).toBeGreaterThanOrEqual(12);
      expect(lamp.distance, lamp.id).toBeLessThanOrEqual(18);
      const c = lamp.color;
      expect((c >> 16) & 255, lamp.id).toBeGreaterThanOrEqual(0xff);
      expect((c >> 8) & 255, lamp.id).toBeGreaterThanOrEqual(0x9a);
      expect(c & 255, lamp.id).toBeLessThanOrEqual(0x70);
      // Ingen armatur är på marknivå (allt dekorativt ovanför huvudhöjd).
      expect(lamp.position[1], lamp.id).toBeGreaterThan(4.2);
    }
    // Pollarlyktorna är korta, varma och helt utan egen punktljuskälla.
    const markers = sodiumLamps.filter((lamp) => lamp.kind === 'quay-marker');
    expect(markers).toHaveLength(2);
    for (const marker of markers) {
      expect(marker.intensity).toBe(0);
      expect(marker.position[1]).toBeLessThanOrEqual(1.2);
      expect(marker.position[1]).toBeGreaterThan(0.85);
    }
  });

  it('undviker befintliga beacon-armaturer (ingen dubbelbelysning vid porten)', () => {
    // Bara riktiga lamp-armaturer; stora fönsterband räknas inte som armaturer.
    const existing = HARBOR_01.boxes.filter((box) =>
      box.role === 'beacon' && box.position[1] > 4 && Math.max(...box.size) <= 1.5);
    expect(existing.length).toBeGreaterThan(0);
    for (const lamp of lit) {
      for (const box of existing) {
        const d = Math.hypot(lamp.position[0] - box.position[0], lamp.position[2] - box.position[2]);
        expect(d, `${lamp.id} för nära befintlig ${box.id}`).toBeGreaterThan(2.5);
      }
    }
  });

  it('placerar allt utanför waypoints och kollisionsytor', () => {
    const waypoints = HARBOR_01.waypoints ?? [];
    expect(waypoints.length).toBeGreaterThan(30);
    for (const lamp of sodiumLamps) {
      for (const wp of waypoints) {
        const d = Math.hypot(lamp.position[0] - wp.position[0], lamp.position[2] - wp.position[2]);
        expect(d, `${lamp.id} står på waypoint ${wp.id}`).toBeGreaterThan(2);
      }
    }
    for (const mast of floodlightMasts) {
      expect(outsideArena(mast.base[0], mast.base[1]), `${mast.id} står innanför muren`).toBe(true);
      for (const stay of mast.stays) {
        expect(outsideArena(stay[0], stay[1]), `${mast.id} stag innanför muren`).toBe(true);
      }
      for (const wp of waypoints) {
        const d = Math.hypot(mast.base[0] - wp.position[0], mast.base[1] - wp.position[2]);
        expect(d, `${mast.id} för nära ${wp.id}`).toBeGreaterThan(6);
      }
    }
    // Inga nya ankare råkar ligga i en solid box på marknivå (bortsett från
    // pollarlyktorna som medvetet står ovanpå befintliga pollare).
    const solids = HARBOR_01.boxes.filter((box) => box.solid !== false && box.role !== 'floor' && box.role !== 'wall');
    for (const lamp of sodiumLamps) {
      const [x, y, z] = lamp.position;
      for (const box of solids) {
        const [bx, by, bz] = box.position;
        const [w, h, d] = box.size;
        const inside = Math.abs(x - bx) < w / 2 && Math.abs(y - by) < h / 2 && Math.abs(z - bz) < d / 2;
        if (lamp.kind === 'quay-marker') expect(inside, `${lamp.id} inuti ${box.id}`).toBe(false);
      }
    }
  });
});

describe('Övercast-lampor — master och blinkfyrar', () => {
  it('har 2–3 höga floodlightmastar (18–24 m) med 2–4 strålkastare var', () => {
    expect(floodlightMasts.length).toBeGreaterThanOrEqual(2);
    expect(floodlightMasts.length).toBeLessThanOrEqual(3);
    for (const mast of floodlightMasts) {
      expect(mast.height, mast.id).toBeGreaterThanOrEqual(18);
      expect(mast.height, mast.id).toBeLessThanOrEqual(24);
      expect(mast.crossbarY, mast.id).toBeLessThan(mast.height);
      expect(mast.crossbarY, mast.id).toBeGreaterThan(mast.height - 3);
      expect(mast.heads.length, mast.id).toBeGreaterThanOrEqual(2);
      expect(mast.heads.length, mast.id).toBeLessThanOrEqual(4);
      expect(mast.stays.length, mast.id).toBeGreaterThanOrEqual(2);
      for (const head of mast.heads) {
        // Strålkastaren sitter på masten och pekar in mot arenan (mål på marken).
        expect(head.position[1], head.id).toBeGreaterThan(15);
        expect(head.position[1], head.id).toBeLessThan(mast.height);
        expect(head.target[1], head.id).toBeLessThan(head.position[1] - 8);
        expect(Math.abs(head.target[0]), head.id).toBeLessThan(47);
        expect(Math.abs(head.target[2]), head.id).toBeLessThan(47);
        expect(head.glow, head.id).toBeGreaterThanOrEqual(3);
        expect(head.beam, head.id).toBeGreaterThan(0);
        expect(head.beam, head.id).toBeLessThanOrEqual(0.1);
      }
      // Masten står utanför muren (6,2 m) och syns därför över den.
      expect(outsideArena(mast.base[0], mast.base[1]), mast.id).toBe(true);
      expect(mast.height).toBeGreaterThan(6.2);
    }
    expect(OVERCAST_LAMP_STATS.floodlightHeads).toBe(floodlightMasts.reduce((n, m) => n + m.heads.length, 0));
    expect(OVERCAST_LAMP_STATS.floodlightHeads).toBe(9);
  });

  it('har långsamt blinkande röda/ambera varningsljus på kran, fyr och master', () => {
    const ids = warningBeacons.map((b) => b.id);
    expect(ids).toContain('warning-crane-beam');
    expect(ids).toContain('warning-crane-boom');
    expect(ids).toContain('warning-lighthouse');
    expect(ids).toContain('warning-pilot-lookout');
    for (const beacon of warningBeacons) {
      expect(beacon.rate, beacon.id).toBeGreaterThanOrEqual(0.4);
      expect(beacon.rate, beacon.id).toBeLessThanOrEqual(0.8);
      expect(beacon.floor, beacon.id).toBeGreaterThanOrEqual(0);
      expect(beacon.floor, beacon.id).toBeLessThan(0.5);
      expect(beacon.size, beacon.id).toBeGreaterThanOrEqual(0.8);
      // Fyrstången står på underlaget och lyfter linsen fri från tak/balkar.
      expect(beacon.mountY, beacon.id).toBeLessThan(beacon.position[1]);
      expect(beacon.position[1] - beacon.mountY, beacon.id).toBeLessThanOrEqual(1.2);
      expect(['double', 'breathe']).toContain(beacon.pulse);
      const r = (beacon.color >> 16) & 255;
      const g = (beacon.color >> 8) & 255;
      expect(r, beacon.id).toBeGreaterThanOrEqual(0xff);
      expect(g, beacon.id).toBeLessThan(0xa8);
    }
    // Hero-kran A (z = -66) och fyren (z = -63) sitter högt och långt bort.
    expect(warningBeacons.find((b) => b.id === 'warning-crane-beam')!.position[2]).toBeCloseTo(-66, 0);
    expect(warningBeacons.find((b) => b.id === 'warning-crane-beam')!.position[1]).toBeGreaterThan(25.2);
    expect(warningBeacons.find((b) => b.id === 'warning-crane-boom')!.position[1]).toBeGreaterThan(22.3);
    // Fyren: fyrlinsen sitter på takkanten som vetter mot hamnen.
    const lighthouse = warningBeacons.find((b) => b.id === 'warning-lighthouse')!;
    expect(lighthouse.position[2]).toBeGreaterThanOrEqual(-62);
    expect(lighthouse.position[2]).toBeLessThanOrEqual(-61);
    expect(lighthouse.position[1]).toBeGreaterThan(27.2);
    // Mastfyrarna härleds ur mastdatan: samma antal som antalet master.
    for (const mast of floodlightMasts) {
      expect(mast.beacon.rate).toBeGreaterThanOrEqual(0.4);
      expect(mast.beacon.rate).toBeLessThanOrEqual(0.8);
      expect(mast.beacon.size).toBeGreaterThanOrEqual(1.5);
    }
    expect(OVERCAST_LAMP_STATS.warningBeacons).toBe(warningBeacons.length + floodlightMasts.length);
    expect(OVERCAST_LAMP_STATS.glowBillboards).toBe(OVERCAST_GLOW_COUNT);
    expect(OVERCAST_GLOW_COUNT).toBe(26);
    expect(WARNING_RED).toBe(0xff3d26);
  });
});

describe('Övercast-lampor — geometri, determinism och städning', () => {
  it('bygger samma geometri varje gång (deterministiskt, inga NaN, rimlig storlek)', () => {
    const a = buildOvercastFixtureGeometry(sodiumLamps, floodlightMasts);
    const b = buildOvercastFixtureGeometry(sodiumLamps, floodlightMasts);
    for (const key of ['iron', 'enamel', 'lens'] as const) {
      const ga = a[key];
      const gb = b[key];
      expect(ga.attributes.position.count).toBeGreaterThan(100);
      expect(ga.attributes.position.count).toBe(gb.attributes.position.count);
      const pa = ga.attributes.position.array as Float32Array;
      const pb = gb.attributes.position.array as Float32Array;
      for (let i = 0; i < Math.min(pa.length, 600); i++) expect(pa[i]).toBe(pb[i]);
      for (let i = 0; i < pa.length; i++) expect(Number.isFinite(pa[i])).toBe(true);
      expect(ga.attributes.normal, key).toBeDefined();
      if (key === 'lens') {
        expect(ga.attributes.color, key).toBeDefined();
        expect(ga.attributes.color.count).toBe(ga.attributes.position.count);
      }
    }
    // Ljusa linser är HDR (> 1 i linjär rymd) och innehåller både varmt och rött.
    const colors = a.lens.attributes.color.array as Float32Array;
    let max = 0;
    for (let i = 0; i < colors.length; i++) max = Math.max(max, colors[i]);
    expect(max).toBeGreaterThan(2.5);
    const tris = (a.iron.index?.count ?? 0) + (a.enamel.index?.count ?? 0) + (a.lens.index?.count ?? 0);
    expect(tris).toBeGreaterThan(3000);
    expect(tris).toBeLessThan(40000);
    a.iron.dispose(); a.enamel.dispose(); a.lens.dispose();
    b.iron.dispose(); b.enamel.dispose(); b.lens.dispose();
  });

  it('är deterministiskt, äger bara nya filer och städar allt i dispose()', () => {
    for (const rel of [
      '/src/render/overcast-lamps.ts',
      '/src/render/overcast-lamp-fixtures.ts',
      '/src/render/overcast-lamp-glow.ts',
      '/src/render/overcast-rain.ts',
      '/src/data/maps/harbor-01/overcast-lamp-anchors.ts',
    ]) {
      const src = stripComments(read(rel));
      expect(src, rel).not.toMatch(/Math\.random\s*\(/);
      expect(src, rel).not.toMatch(/Date\.now|performance\.now/);
      expect(src, rel).not.toMatch(/data:(image|audio)\/[^;]+;base64,/);
      expect(src, rel).not.toMatch(/from ['"]\.\.\/sim|from ['"]\.\.\/\.\.\/sim/);
    }
    const lamps = stripComments(read('/src/render/overcast-lamps.ts'));
    expect(lamps).toContain('createOvercastLamps');
    expect(lamps).toContain("group.name = 'overcast-lamps'");
    expect(lamps).toContain('scene.add(group)');
    expect(lamps).toContain('group.removeFromParent()');
    expect(lamps).toContain('for (const item of disposables) item.dispose()');
    expect(lamps).toContain('new THREE.PointLight');
    expect(lamps).toContain('paintGlow');
    expect(lamps).toContain('AdditiveBlending');
    expect(lamps).toContain('depthWrite: false');
    // Glödbatchen (shader + Points) bor i overcast-lamp-glow.ts.
    const glow = stripComments(read('/src/render/overcast-lamp-glow.ts'));
    expect(glow).toContain('buildOvercastGlow');
    expect(glow).toContain("points.name = 'overcast-lamp-glow'");
    expect(glow).toContain('gl_PointSize');
    expect(glow).toContain('uPixelScale');
    expect(glow).toContain('onBeforeRender');
    expect(glow).toContain('AdditiveBlending');
    expect(glow).toContain('depthWrite: false');
    const rain = stripComments(read('/src/render/overcast-rain.ts'));
    expect(rain).toContain('createOvercastRain');
    expect(rain).toContain("group.name = 'overcast-rain'");
    expect(rain).toContain('LineSegments');
    expect(rain).toContain('onBeforeRender');
    expect(rain).toContain('group.removeFromParent()');
    expect(rain).toContain('for (const item of disposables) item.dispose()');
    // Ankardatan är ren och Three-fri.
    const data = stripComments(read('/src/data/maps/harbor-01/overcast-lamp-anchors.ts'));
    expect(data).not.toMatch(/from ['"]three/);
    expect(data).not.toMatch(/THREE\./);
    // Kulörer och intensiteter i den varma natriumramen bor i ankardatan.
    expect(data).toContain('0xffb066');
    expect(data).toContain('0xffa85c');
  });

  it('håller nere draw calls och regnet är subtilt (200–400 sträck, låg alfa)', () => {
    expect(OVERCAST_LAMP_STATS.drawCalls).toBe(5);
    expect(OVERCAST_RAIN_STATS.drawCalls).toBe(2);
    expect(OVERCAST_LAMP_STATS.drawCalls + OVERCAST_RAIN_STATS.drawCalls).toBeLessThanOrEqual(25);
    expect(OVERCAST_RAIN_STATS.streaks).toBeGreaterThanOrEqual(200);
    expect(OVERCAST_RAIN_STATS.streaks).toBeLessThanOrEqual(400);
    expect(OVERCAST_RAIN_STATS.mistPuffs).toBeGreaterThanOrEqual(16);
    expect(OVERCAST_RAIN_STATS.mistPuffs).toBeLessThanOrEqual(40);
    const rain = stripComments(read('/src/render/overcast-rain.ts'));
    expect(rain).toContain('0xc3ced6');
    const opacity = /uOpacity:\s*\{\s*value:\s*([0-9.]+)\s*\}/.exec(rain);
    expect(opacity).not.toBeNull();
    expect(Number(opacity![1])).toBeGreaterThan(0);
    expect(Number(opacity![1])).toBeLessThanOrEqual(0.16);
    // Glödbillboards + koner är additiva men skriver aldrig djup.
    expect(rain).toContain('AdditiveBlending');
    // Inga ljus i regnlagret (inga ytterligare PointLights).
    expect(rain).not.toContain('PointLight');
    expect(rain).not.toContain('Light(');
  });
});
