import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { puddleRipples } from '../src/data/maps/harbor-01/overcast-dressing-anchors';
import {
  PUDDLES,
  PUDDLE_ROUGHNESS,
  PUDDLE_WATER,
  QUAY_APPROACH_PUDDLES,
} from '../src/render/floor-puddles';
import {
  paintHarborMarkings,
  paintQuayHazardBand,
  QUAY_EDGE_LINE,
  QUAY_HAZARD_BAND,
  quayHazardStripes,
} from '../src/render/harbor-floor-markings';
import { createMarkTools, type MarkTools } from '../src/render/harbor-floor-tools';
import { PUDDLE_FRAG, PUDDLE_GLOSS } from '../src/render/overcast-puddle-fx';
import { QUAY_RIPPLE_OVERLAYS, WATER_VERT } from '../src/render/overcast-water';
import { mulberry, type Ctx } from '../src/render/paint-kit';
import {
  FINISH_WET_WEATHERING,
  SURFACE_WET_WEATHERING,
  WET_CONTACT_TUNING,
} from '../src/render/wet-weathering';
import {
  FLOOR_ROUGHNESS_TUNING,
  FLOOR_SPLASH_TUNING,
  finalFloorRoughness,
} from '../src/render/wet-floor';

/**
 * "Rå, våt novemberhamn" v2 — vaktar roughness-kontrasten, de nya kaj-/torghåll-
 * pölarna, det slitna varningsbandet, kontaktfukten och pöl-shaderns struktur.
 * Testerna är avsiktligt löst spärrade kring värdena (spann, inte exakta tal)
 * så att ytliga justeringar inte bryter dem men en återgång till platt, torr
 * asfalt eller neonfärgade ränder gör det.
 */

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');
const count = (source: string, token: string): number => source.split(token).length - 1;

interface PaintLog {
  fills: string[];
  rectFills: string[];
  dashes: number;
  polygons: number;
  composites: string[];
}

/** Liten, DOM-fri canvas-attrapp: räknar fyllningar, kompositering och diagonaler. */
function instrumentedCtx(): { mc: Ctx; log: PaintLog } {
  const log: PaintLog = { fills: [], rectFills: [], dashes: 0, polygons: 0, composites: [] };
  let fillStyle: unknown = '';
  const gradient = { addColorStop(): void { /* no-op */ } };
  const handler: ProxyHandler<Record<string, unknown>> = {
    get(_target, prop) {
      if (prop === 'fillStyle') return fillStyle;
      if (prop === 'measureText') return () => ({ width: 10 });
      if (prop === 'createRadialGradient' || prop === 'createLinearGradient') return () => gradient;
      if (prop === 'setLineDash') return () => { log.dashes += 1; };
      if (prop === 'closePath') return () => { log.polygons += 1; };
      if (prop === 'fill') return () => { log.fills.push(typeof fillStyle === 'string' ? fillStyle : 'gradient'); };
      if (prop === 'fillRect') return () => { log.rectFills.push(typeof fillStyle === 'string' ? fillStyle : 'gradient'); };
      return () => undefined;
    },
    set(_target, prop, value) {
      if (prop === 'fillStyle') fillStyle = value;
      if (prop === 'globalCompositeOperation') log.composites.push(String(value));
      return true;
    },
  };
  return { mc: new Proxy<Record<string, unknown>>({}, handler) as unknown as Ctx, log };
}

describe('wet surface v2 — roughness-kontrast', () => {
  it('går från mattorr asfalt till spegelblanka pölar utan att plattas ut', () => {
    const t = FLOOR_ROUGHNESS_TUNING;
    const dry = finalFloorRoughness(t.dryPainted);
    const wet = finalFloorRoughness(t.wetPainted);
    const puddle = finalFloorRoughness(PUDDLE_ROUGHNESS.center / 255);
    const puddleMid = finalFloorRoughness(PUDDLE_ROUGHNESS.mid / 255);

    expect(t.dryPainted).toBeGreaterThanOrEqual(0.9);
    expect(dry).toBeGreaterThanOrEqual(t.dryRange[0]);
    expect(dry).toBeLessThanOrEqual(t.dryRange[1]);
    expect(wet).toBeGreaterThanOrEqual(t.wetRange[0]);
    expect(wet).toBeLessThanOrEqual(t.wetRange[1]);
    expect(puddle).toBeGreaterThanOrEqual(t.puddleRange[0]);
    expect(puddle).toBeLessThanOrEqual(t.puddleRange[1]);
    expect(puddleMid).toBeLessThanOrEqual(t.puddleRange[1]);
    // Tydlig kontrast: torr asfalt är minst 15× strävare än pölens mitt.
    expect(dry / puddle).toBeGreaterThan(15);
    expect(dry - puddle).toBeGreaterThan(0.8);
    expect(PUDDLE_ROUGHNESS.center).toBeLessThan(PUDDLE_ROUGHNESS.mid);
    expect(PUDDLE_ROUGHNESS.mid).toBeLessThan(PUDDLE_ROUGHNESS.inner);
  });

  it('behåller kontrasten efter asfaltstexturen (låg multiplikations-alfa, inte 0.82)', () => {
    const upgrade = read('src/render/material-texture-upgrade.ts');
    expect(upgrade).toContain('FLOOR_ROUGHNESS_TUNING.asphaltAlpha');
    expect(upgrade).toContain("import { FLOOR_ROUGHNESS_TUNING } from './wet-floor'");
    expect(upgrade).not.toMatch(/globalAlpha\s*=\s*0\.82/);
    const wetFloor = read('src/render/wet-floor.ts');
    expect(wetFloor).toContain('FLOOR_ROUGHNESS_TUNING');
    expect(wetFloor).toContain('globalAlpha = R.grainAlpha');
    const t = FLOOR_ROUGHNESS_TUNING;
    expect(t.asphaltAlpha).toBeLessThanOrEqual(0.4);
    expect(t.grainAlpha).toBeLessThanOrEqual(0.3);
    // Asfaltkakan är ljus (≈0.95): även med lägre alfa blir effekten kvar.
    expect(t.asphaltMean).toBeGreaterThanOrEqual(0.9);
  });

  it('har starkare, kallare fuktzoner vid murar och byggnadsfötter', () => {
    const s = FLOOR_SPLASH_TUNING;
    expect(s.dampRgb[0]).toBeLessThan(18);
    expect(s.dampRgb[2]).toBeGreaterThan(s.dampRgb[0]);
    const wallNear = [...s.wall].sort((a, b) => a.reach - b.reach)[0]!;
    const wallFar = [...s.wall].sort((a, b) => b.reach - a.reach)[0]!;
    expect(wallNear.alpha).toBeGreaterThanOrEqual(0.46);
    expect(wallNear.reach).toBeLessThanOrEqual(1.2);
    expect(wallFar.alpha).toBeGreaterThanOrEqual(0.5);
    expect(wallFar.reach).toBeGreaterThanOrEqual(5.5);
    const buildNear = [...s.building].sort((a, b) => a.spread - b.spread)[0]!;
    const buildFar = [...s.building].sort((a, b) => b.spread - a.spread)[0]!;
    expect(buildNear.alpha).toBeGreaterThanOrEqual(0.46);
    expect(buildNear.spread).toBeLessThanOrEqual(1.0);
    expect(buildFar.alpha).toBeGreaterThanOrEqual(0.46);
    expect(buildFar.spread).toBeGreaterThanOrEqual(3.8);
    const wetFloor = read('src/render/wet-floor.ts');
    expect(wetFloor).toContain('FLOOR_SPLASH_TUNING.wall');
    expect(wetFloor).toContain('FLOOR_SPLASH_TUNING.building');
  });
});

describe('wet surface v2 — pölar, glans och regnringar', () => {
  it('lägger till större pölar på kajens tillfart och i start-/torghållet', () => {
    expect(PUDDLES.length).toBe(41);
    expect(QUAY_APPROACH_PUDDLES.length).toBeGreaterThanOrEqual(6);
    expect(QUAY_APPROACH_PUDDLES.length).toBeLessThanOrEqual(10);
    const quay = QUAY_APPROACH_PUDDLES.filter(([x, z, rx, rz]) => z <= -33 && z >= -43.5 && Math.abs(x) <= 22 && rx >= 2.5 && rz >= 0.85);
    expect(quay.length).toBeGreaterThanOrEqual(6);
    const central = QUAY_APPROACH_PUDDLES.filter(([, z, rx]) => z >= 20 && z <= 36 && rx >= 2.4);
    expect(central.length).toBeGreaterThanOrEqual(2);
    for (const [x, z] of QUAY_APPROACH_PUDDLES) {
      // Inte på NORTH QUAY-texten och inte på kompassrosen.
      expect(Math.abs(x) <= 6.5 && z >= -43.4 && z <= -41.0, `textkollision ${x},${z}`).toBe(false);
      expect(Math.hypot(x, z - 32.4), `kompasskollision ${x},${z}`).toBeGreaterThan(4.5);
    }
  });

  it('håller alla pölars fuktiga halos utanför hazardbandet och kompassrosen', () => {
    const compass = { x: 0, z: 32.4, r: 2.7 };
    for (const [x, z, rx, rz] of PUDDLES) {
      const haloX = rx * 1.45;
      const haloZ = rz * 1.45;
      expect(z - haloZ, `pöl ${x},${z} når hazardbandet`).toBeGreaterThan(QUAY_HAZARD_BAND.z1 + 0.5);
      expect(Math.abs(x) - haloX, `pöl ${x},${z} ligger i ytterkanten`).toBeLessThan(49);
      const dx = Math.max(Math.abs(x - compass.x) - haloX, 0);
      const dz = Math.max(Math.abs(z - compass.z) - haloZ, 0);
      expect(Math.hypot(dx, dz), `pöl ${x},${z} täcker kompassrosen`).toBeGreaterThan(compass.r);
    }
  });

  it('har mörkt, kallt pölvatten med himmelshinna och mjuk kant', () => {
    const w = PUDDLE_WATER;
    expect(w.bodyRgb[2]).toBeGreaterThan(w.bodyRgb[0]);
    expect(w.bodyRgb[0]).toBeLessThan(22);
    expect(Math.max(...w.bodyRgb)).toBeLessThan(40);
    expect(w.rimRgb[0]).toBeLessThan(w.bodyRgb[0]);
    expect(w.sheenAlpha).toBeGreaterThan(0.1);
    expect(w.sheenAlpha).toBeLessThan(0.3);
    expect(w.sheenBoost).toBeGreaterThan(40);
    const source = read('src/render/floor-puddles.ts');
    expect(source).toContain('PUDDLE_WATER.sheenAlpha');
    expect(source).toContain('PUDDLE_WATER.rimAlpha');
    expect(source).toContain('createLinearGradient');
    expect(source).toContain('QUAY_APPROACH_PUDDLES');
  });

  it('behåller tre ankare och lägger lokala regnringar över varje ny pöl', () => {
    expect(puddleRipples).toHaveLength(3);
    expect(QUAY_RIPPLE_OVERLAYS.length).toBe(QUAY_APPROACH_PUDDLES.length);
    for (const [x, z, rx, rz] of QUAY_APPROACH_PUDDLES) {
      const ring = QUAY_RIPPLE_OVERLAYS.find((r) => r.x === x && r.z === z);
      expect(ring, `regnring saknas vid ${x},${z}`).toBeDefined();
      expect(ring!.radiusX).toBeLessThan(rx);
      expect(ring!.radiusZ).toBeLessThan(rz);
      expect(ring!.radiusX).toBeGreaterThan(rx * 0.7);
      expect(ring!.radiusZ).toBeGreaterThan(rz * 0.7);
    }
    const water = read('src/render/overcast-water.ts');
    expect(water).toContain('[...puddleRipples, ...QUAY_RIPPLE_OVERLAYS]');
    expect(water.split(/\r?\n/).length).toBeLessThanOrEqual(300);
    expect(read('src/render/overcast-puddle-fx.ts').split(/\r?\n/).length).toBeLessThanOrEqual(300);
  });

  it('har en strukturellt sund pöl-shader med starkare himmelsreflex och natriumglitt', () => {
    expect(PUDDLE_GLOSS.peakAlpha).toBeGreaterThan(0.56);
    expect(PUDDLE_GLOSS.peakAlpha).toBeLessThanOrEqual(0.85);
    expect(PUDDLE_GLOSS.baseAlpha).toBeGreaterThan(0.2);
    expect(PUDDLE_GLOSS.skyMixMax).toBeGreaterThan(0.54);
    expect(PUDDLE_GLOSS.skyMixMax).toBeLessThanOrEqual(0.9);
    expect(PUDDLE_GLOSS.rippleGain).toBeGreaterThan(0.32);
    const frag = PUDDLE_FRAG;
    for (const token of [
      'void main()', 'gl_FragColor', 'uTime', 'uSky', 'uDark', 'uWarm', 'vUv', 'vWorld', 'vView',
      'graze', 'rim', 'glint', '#include <common>', '#include <fog_pars_fragment>',
      '#include <tonemapping_fragment>', '#include <colorspace_fragment>', '#include <fog_fragment>',
    ]) {
      expect(frag, `PUDDLE_FRAG saknar ${token}`).toContain(token);
    }
    // Balanserade klamrar/parenteser: inget trasigt block eller uttryck.
    expect(count(frag, '{')).toBe(count(frag, '}'));
    expect(count(frag, '(')).toBe(count(frag, ')'));
    // Alla u*-uniformer som används är deklarerade och skickas in från overcast-water.
    const declared = new Set([...frag.matchAll(/uniform\s+(?:float|vec[234]|mat[234])\s+(u\w+)/g)].map((m) => m[1]!));
    const used = new Set([...frag.matchAll(/\b(u[A-Z]\w*)/g)].map((m) => m[1]!));
    expect([...used].sort()).toEqual([...declared].sort());
    for (const u of ['uTime', 'uSky', 'uDark', 'uWarm']) expect(declared.has(u), `uniform ${u}`).toBe(true);
    for (const v of ['vUv', 'vWorld', 'vView']) {
      expect(frag).toMatch(new RegExp(`varying\\s+(?:vec2|vec3)\\s+${v}\\s*;`));
      expect(WATER_VERT).toMatch(new RegExp(`varying\\s+(?:vec2|vec3)\\s+${v}\\s*;`));
    }
    const water = read('src/render/overcast-water.ts');
    expect(water).toContain("import { PUDDLE_FRAG } from './overcast-puddle-fx'");
    expect(water).toContain('uDark: { value: new THREE.Color(0x0b1115) }');
    expect(count(water, 'uWarm: { value: warm.clone() }')).toBeGreaterThanOrEqual(3);
  });
});

describe('wet surface v2 — varningsband längs kajkanten', () => {
  it('har diagonal geometri i rätt band, med gap och en hel kantlinje', () => {
    const b = QUAY_HAZARD_BAND;
    expect(b.x0).toBe(-32);
    expect(b.x1).toBe(32);
    expect(b.z0).toBeCloseTo(-46.62, 2);
    expect(b.z1).toBeCloseTo(-46.02, 2);
    expect(b.yellow).toMatch(/^#[0-9a-f]{6}$/i);
    expect(b.black).toMatch(/^#[0-9a-f]{6}$/i);
    // Mättad men inte neon: gul kanal dominerar men håller sig under 220.
    const yr = parseInt(b.yellow.slice(1, 3), 16);
    const yg = parseInt(b.yellow.slice(3, 5), 16);
    const yb = parseInt(b.yellow.slice(5, 7), 16);
    expect(yr).toBeGreaterThan(yg);
    expect(yg).toBeGreaterThan(yb);
    expect(yr).toBeLessThan(220);
    expect(b.yellowAlpha * 0.86).toBeLessThan(0.8);
    expect(b.sections.length).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < b.sections.length; i++) {
      const gap = b.sections[i]![0] - b.sections[i - 1]![1];
      expect(gap, `gap ${i}`).toBeGreaterThanOrEqual(0.6);
      expect(gap, `gap ${i}`).toBeLessThanOrEqual(1.6);
    }
    expect(b.sections[0]![0]).toBeLessThanOrEqual(b.x0 + 0.3);
    expect(b.sections[b.sections.length - 1]![1]).toBeGreaterThanOrEqual(b.x1 - 0.3);
    const stripes = quayHazardStripes();
    expect(stripes.length).toBeGreaterThan(50);
    for (const s of stripes) {
      expect(s.topLeftX - s.bottomLeftX).toBeCloseTo(b.slant, 8);
      expect(s.topRightX - s.bottomRightX).toBeCloseTo(b.slant, 8);
      expect(s.bottomRightX - s.bottomLeftX).toBeCloseTo(b.stripeWidth, 8);
      expect(s.section).toBeGreaterThanOrEqual(0);
      expect(s.section).toBeLessThan(b.sections.length);
    }
    expect(b.slant).toBeGreaterThan(0.25);
    expect(b.stripeWidth).toBeGreaterThan(0.3);
    expect(b.stripeWidth).toBeLessThan(b.period);
    expect(QUAY_EDGE_LINE.z).toBeCloseTo(-46.75, 2);
    expect(QUAY_EDGE_LINE.width).toBeLessThan(0.2);
    expect(QUAY_EDGE_LINE.x0).toBeLessThanOrEqual(-40);
    expect(QUAY_EDGE_LINE.x1).toBeGreaterThanOrEqual(40);
    expect(b.z0 - QUAY_EDGE_LINE.z).toBeGreaterThan(0.05);
  });

  it('målar gula och svarta diagonaler via MarkTools (destination-out-slitage, hel linje)', () => {
    const { mc, log } = instrumentedCtx();
    const tools: MarkTools = createMarkTools(mc, (x) => x * 10, (z) => z * 10, 10);
    paintQuayHazardBand(tools, mulberry(521));
    const b = QUAY_HAZARD_BAND;
    const stripes = quayHazardStripes();
    expect(log.rectFills.filter((c) => c === b.yellow).length).toBe(b.sections.length);
    expect(log.fills.filter((c) => c === b.black).length).toBe(stripes.length);
    expect(log.polygons).toBeGreaterThanOrEqual(stripes.length);
    expect(log.composites).toContain('destination-out');
    // Kantlinjen ritas hel (inga setLineDash-anrop i bandets målare).
    expect(log.dashes).toBe(0);
  });

  it('anropas från markeringarna och krockar inte med kajens pilar', () => {
    const { mc, log } = instrumentedCtx();
    paintHarborMarkings(createMarkTools(mc, (x) => x * 10, (z) => z * 10, 10));
    const b = QUAY_HAZARD_BAND;
    expect(log.rectFills.filter((c) => c === b.yellow).length).toBe(b.sections.length);
    expect(log.fills.filter((c) => c === b.black).length).toBe(quayHazardStripes().length);
    expect(log.composites).toContain('destination-out');
    const markings = read('src/render/harbor-floor-markings.ts');
    expect(markings).toContain('paintQuayHazardBand(t, mulberry(521))');
    const floor = read('src/render/harbor-floor.ts');
    expect(floor).toContain('[-44.2, -45.2]');
    expect(floor).not.toContain('[-44.5, -46.1]');
    expect(floor).not.toContain('[-46.4, -46.8]');
  });
});

describe('wet surface v2 — kontaktfukt vid väggar och containrar', () => {
  it('har starkare, kallare kontaktvärden och en lägre, blankare fuktzon', () => {
    const t = WET_CONTACT_TUNING;
    // Slutlig multiplikator vid foten (damp 1, contact 1) för containrar.
    const foot = t.dampTint.map((d, i) => (1 - t.dampStrength * (1 - d)) * (1 - t.contactStrength * (1 - t.contactTint[i]!)));
    expect(foot[0]).toBeGreaterThanOrEqual(0.29);
    expect(foot[0]).toBeLessThanOrEqual(0.38);
    expect(foot[2]).toBeGreaterThan(foot[0]);
    expect(foot[2]).toBeLessThanOrEqual(0.45);
    expect(t.contactHeight).toBeGreaterThanOrEqual(0.8);
    expect(t.contactHeight).toBeLessThanOrEqual(1.0);
    expect(t.contactRoughness).toBeGreaterThanOrEqual(0.2);
    expect(t.contactRoughness).toBeLessThanOrEqual(0.3);
    expect(t.dampRoughness).toBeGreaterThanOrEqual(0.2);
    expect(t.dampRoughness).toBeLessThanOrEqual(0.3);
    expect(t.contactTint[0]).toBeLessThan(0.6);
  });

  it('gör container*-finishema starkast och ger alla väggar en kontaktzon', () => {
    const containers = ['containerRed', 'containerTeal', 'containerOchre', 'containerBlue'] as const;
    for (const key of containers) {
      const o = FINISH_WET_WEATHERING[key];
      expect(o, `saknar ${key}`).toBeDefined();
      expect(o!.contact).toBe(1);
      expect(o!.damp).toBe(1);
      expect(o!.contactHeight).toBeGreaterThanOrEqual(0.8);
      expect(o!.contactHeight).toBeLessThanOrEqual(1.0);
      expect(o!.dampHeight).toBeLessThanOrEqual(1.1);
      expect(o!.grime).toBeGreaterThanOrEqual(0.65);
    }
    for (const [key, o] of Object.entries(FINISH_WET_WEATHERING)) {
      if (key.startsWith('container') || (o.damp ?? 0) < 0.7) continue;
      expect(o.contact, `${key} saknar kontaktzon`).toBeGreaterThanOrEqual(0.5);
      expect(o.contact, `${key} får inte vara starkare än containrarna`).toBeLessThan(1);
      expect(o.contactHeight, `${key} kontaktzon`).toBeGreaterThanOrEqual(0.8);
      expect(o.contactHeight, `${key} kontaktzon`).toBeLessThanOrEqual(1.0);
    }
    for (const [key, o] of Object.entries(SURFACE_WET_WEATHERING)) {
      expect(o.contact, `${key} saknar kontaktzon`).toBeGreaterThanOrEqual(0.8);
      expect(o.contactHeight, `${key} kontaktzon`).toBeGreaterThanOrEqual(0.85);
      expect(o.contactHeight, `${key} kontaktzon`).toBeLessThanOrEqual(1.0);
    }
  });

  it('har kontaktzon, tidvattenkant, rivuleter och stänk i shadern', () => {
    const src = read('src/render/wet-weathering.ts');
    for (const token of [
      'uniform float uWetContact;', 'uniform float uWetContactHeight;', 'uWetContact: { value: contact }',
      'WET_CONTACT_TUNING.contactTint', 'WET_CONTACT_TUNING.contactRoughness', 'grabox-wet-weathering-v2',
      'wetContactBand', 'wetContactNoise', 'wetSplash', 'wetContactRun', 'wetContact *',
    ]) {
      expect(src, `wet-weathering saknar ${token}`).toContain(token);
    }
    expect(src).toContain('smoothstep(0.02, uWetContactHeight, wetTide)');
    expect(src).toContain('contactHeight ?? WET_CONTACT_TUNING.contactHeight');
  });
});
