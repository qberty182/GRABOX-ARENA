import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { HARBOR_01 } from '../src/data/maps/harbor-01';
import { HARBOR_THEME } from '../src/data/maps/harbor-01/theme';
import { SKY_FRAG, SKY_VERT } from '../src/render/sky-shader';

/**
 * "Mulen nordisk hamn" — invariantvakt för tema, himmel, dimma och ljus.
 * Värdena är avsiktligt spärrade så att en återgång till varm eftermiddagssol
 * eller en hård, tropisk ljussättning upptäcks direkt av testsviten.
 */

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8');
const rgb = (hex: number): { r: number; g: number; b: number } => ({
  r: (hex >> 16) & 255,
  g: (hex >> 8) & 255,
  b: hex & 255,
});
const isCold = (hex: number): boolean => {
  const c = rgb(hex);
  return c.b >= c.r; // blå kanal minst lika stark som röd -> ingen varm eftermiddagston
};

describe('Mulen nordisk hamn — tema och atmosfär', () => {
  it('har kall blågrå dimma, tung skifferhimmel och varm natriumaccent', () => {
    const t = HARBOR_THEME;
    const fog = rgb(t.fog);
    expect(fog.b).toBeGreaterThan(fog.r);
    expect(fog.b - fog.r).toBeGreaterThanOrEqual(8);
    // Låg mättnad: gråblå, inte klarblå eller gul.
    expect(Math.max(fog.r, fog.g, fog.b) - Math.min(fog.r, fog.g, fog.b)).toBeLessThanOrEqual(60);
    // Dimman ligger i det specificerade kalla spannet #8c9aa6–#9aa6b0.
    expect(fog.r).toBeGreaterThanOrEqual(0x8c);
    expect(fog.r).toBeLessThanOrEqual(0x9a);
    expect(fog.b).toBeGreaterThanOrEqual(0xa6);
    expect(fog.b).toBeLessThanOrEqual(0xb0);

    // Horisonten är identisk med dimman -> sömlös övergång mellan skybox och FogExp2.
    expect(t.skyHorizon).toBe(t.fog);
    const top = rgb(t.skyTop);
    expect(top.b).toBeGreaterThan(top.r);
    expect(top.r).toBeLessThan(0x60);

    // Djup men inte blind havsdimma: fiender på 30–70 m ska fortfarande synas.
    expect(t.fogDensity).toBeGreaterThanOrEqual(0.006);
    expect(t.fogDensity).toBeLessThanOrEqual(0.009);
    const fogAt = (metres: number): number => 1 - Math.exp(-((t.fogDensity * metres) ** 2));
    expect(fogAt(30)).toBeLessThan(0.12);
    expect(fogAt(60)).toBeLessThan(0.25);
    expect(fogAt(90)).toBeGreaterThan(0.3);

    // Natrium/amber (ca 2800 K) som varm kontrast.
    const accent = rgb(t.accent);
    expect(accent.r).toBeGreaterThan(200);
    expect(accent.r - accent.b).toBeGreaterThan(80);
    expect(accent.g).toBeGreaterThan(accent.b + 20);

    // Mjukt, dämpat dagsljus: hög och lätt sned "sol", ingen tropisk styrka.
    expect(t.sunPosition[1]).toBeGreaterThan(30);
    expect(t.sunIntensity).toBeGreaterThan(0.8);
    expect(t.sunIntensity).toBeLessThan(2.2);
    expect(t.ambientIntensity).toBeGreaterThan(0.7);
    expect(t.ambientIntensity).toBeLessThan(1.4);
    expect(isCold(t.sunColor)).toBe(true);
    expect(isCold(t.ambientColor)).toBe(true);
  });

  it('nedkyler mark, metall, tegel och containrar men behåller läsbar kontrast', () => {
    const t = HARBOR_THEME;
    for (const key of ['concrete', 'dark', 'metal', 'grate'] as const) {
      expect(isCold(t.surfaces[key]), `surface ${key}`).toBe(true);
    }
    const f = t.finishColors!;
    // Byggnadsmaterial: nedtonade, dammiga/regnblöta nyanser (ingen gyllene
    // sandsten, klarblå himmel eller mättat röd tegelsten).
    for (const key of ['plaster', 'brick', 'stone', 'trimStone', 'wood', 'slate', 'roofMetal', 'iron', 'glass', 'white'] as const) {
      const c = rgb(f[key]!);
      expect(Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b), `finish ${key}`).toBeLessThanOrEqual(70);
      expect(Math.max(c.r, c.g, c.b), `finish ${key}`).toBeLessThan(200);
    }
    // Mättade färger är nedtonade och kalla/mulliga (regnblöta, blekta).
    for (const key of ['containerRed', 'containerTeal', 'containerOchre', 'containerBlue', 'awningRed', 'awningTeal', 'awningOchre'] as const) {
      const c = rgb(f[key]!);
      expect(Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b), key).toBeLessThanOrEqual(110);
      expect(Math.max(c.r, c.g, c.b), key).toBeLessThan(0xb0);
    }
    // Mörk vintergrönska, mörkt vatten och dämpad flagga.
    expect(rgb(f.foliage!).g).toBeLessThan(100);
    expect(rgb(f.foliage!).r).toBeLessThan(rgb(f.foliage!).g);
    expect(Math.max(rgb(f.water!).r, rgb(f.water!).g, rgb(f.water!).b)).toBeLessThan(70);
    expect(rgb(f.flag!).r).toBeLessThan(210);
    // Kartans tema är samma objekt som modulens.
    expect(HARBOR_01.theme).toBe(HARBOR_THEME);
  });

  it('bygger himlen av overcast-gradient, moln/regnslöjor och en diffus ljusöppning – ingen solskiva', () => {
    expect(SKY_VERT).toContain('varying vec3 vDir;');
    expect(SKY_FRAG).toContain('uniform vec3 uHaze;');
    expect(SKY_FRAG).toContain('uniform vec3 uCloudDark;');
    expect(SKY_FRAG).toContain('uniform float uTime;');
    expect(SKY_FRAG).toContain('float fbm(vec2 p)');
    // Molnlagret och horisontdisen ska finnas kvar.
    expect(SKY_FRAG).toContain('float deck');
    expect(SKY_FRAG).toContain('float veil');
    expect(SKY_FRAG).toContain('col = mix(col, uHorizon');
    // Den gamla klara solskivan (pow(sd, 220.0) * 0.85) är borta.
    expect(SKY_FRAG).not.toContain('220.0');
    // Tonemapping + färgrymd ska fortfarande appliceras på himlen.
    expect(SKY_FRAG).toContain('#include <tonemapping_fragment>');
    expect(SKY_FRAG).toContain('#include <colorspace_fragment>');
  });

  it('använder FogExp2, mjukt hemi-ljus och lågkontrastiga skuggor med rätt bounds/bias', () => {
    const atmo = read('src/render/atmosphere.ts');
    expect(atmo).toContain('new THREE.FogExp2(theme.fog, theme.fogDensity)');
    expect(atmo).toContain('new THREE.HemisphereLight(theme.ambientColor, 0x3b4248, theme.ambientIntensity)');
    expect(atmo).toContain('new THREE.DirectionalLight(theme.sunColor, theme.sunIntensity)');
    // PCF + stor radie + låg skuggtäthet = mjuk overcast-skugga i three r188.
    expect(atmo).toContain('sun.shadow.radius = 5.2');
    expect(atmo).toContain('sun.shadow.intensity = 0.56');
    expect(atmo).toMatch(/sun\.shadow\.bias = -0\.0004\d/);
    expect(atmo).toMatch(/sun\.shadow\.normalBias = 0\.0\d/);
    const left = Number(/sun\.shadow\.camera\.left = -(\d+)/.exec(atmo)?.[1] ?? 0);
    const right = Number(/sun\.shadow\.camera\.right = (\d+)/.exec(atmo)?.[1] ?? 0);
    const top = Number(/sun\.shadow\.camera\.top = (\d+)/.exec(atmo)?.[1] ?? 0);
    const bottom = Number(/sun\.shadow\.camera\.bottom = -(\d+)/.exec(atmo)?.[1] ?? 0);
    expect(left).toBeGreaterThanOrEqual(60);
    expect(right).toBeGreaterThanOrEqual(60);
    expect(top).toBeGreaterThanOrEqual(60);
    expect(bottom).toBeGreaterThanOrEqual(60);
    expect(Number(/sun\.shadow\.camera\.far = (\d+)/.exec(atmo)?.[1] ?? 0)).toBeGreaterThanOrEqual(220);
    // Uppdaterar himmelns klocka (långsam molndrift).
    expect(atmo).toContain('skyMat.uniforms.uTime!.value = time');
  });

  it('kör ACESFilmic med filmisk exponering och undviker den borttagna PCFSoftShadowMap-varningen', () => {
    const renderer = read('src/render/renderer.ts');
    expect(renderer).toContain('THREE.ACESFilmicToneMapping');
    const exposure = Number(/toneMappingExposure = ([\d.]+)/.exec(renderer)?.[1] ?? 0);
    expect(exposure).toBeGreaterThanOrEqual(1.0);
    expect(exposure).toBeLessThanOrEqual(1.25);
    // three r188 varnar och faller tillbaka om PCFSoftShadowMap sätts; vi kör PCF
    // med radius/intensity i atmosphere.ts i stället.
    expect(renderer).toContain('THREE.PCFShadowMap');
    expect(renderer).not.toMatch(/shadowMap\.type\s*=\s*THREE\.PCFSoftShadowMap/);
  });

  it('behåller kartans spawns och waypoints orörda i övercast-passet', () => {
    expect(HARBOR_01.spawn.position).toEqual([0, 0, 37]);
    expect(HARBOR_01.spawns?.length).toBe(16);
    expect(HARBOR_01.waypoints?.length).toBeGreaterThanOrEqual(36);
    expect(HARBOR_01.subtitle).toBe('GRÅBOX · north sea harbor in November overcast');
  });
});
