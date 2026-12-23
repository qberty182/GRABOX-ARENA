/**
 * Deklarativ layout för GRÅBOX egna Blender-byggda hamnprops (original, CC0).
 * Hålls skild från laddning/instansiering så att placeringarna kan granskas och
 * maskinellt kontrolleras mot kartans solida boxar, spawns och waypoint-nät.
 *
 * Kompassrosen ligger på (0, 32.4), startspawn på (0, 37) med blicken mot norr
 * (−Z). Alla props är rena dekorationer: kollisionsdatan är orörd och varje
 * instans är placerad i en ficka utanför botarnas raka waypoint-korridorer.
 * koordinater i meter; yaw i radianer (0 = framsidan mot +Z/söder, mot kameran).
 */

export type HarborPropKind = 'corrugatedBarrier' | 'supplyCrate' | 'cableDrum' | 'scrapPile';

export interface HarborPropSpec {
  file: string;
  /** Statusnyckel i window.__GRABOX__.getAssets(). */
  statusKey: string;
  /** Fotavtryck [bredd X, djup Z] i meter vid skala 1, för layout- och skuggkontroll. */
  footprint: readonly [number, number];
  /** Kontaktskuggans kärna [bredd, djup] i meter. */
  shadow: readonly [number, number];
  /** Ungefärlig höjd i meter (för läsbarhet i QA). */
  height: number;
}

export const HARBOR_AUTHORED_SPECS: Record<HarborPropKind, HarborPropSpec> = {
  corrugatedBarrier: {
    file: 'models/props/harbor/corrugated-barrier.glb',
    statusKey: 'model:harbor-prop:corrugated-barrier',
    footprint: [2.78, 1.0],
    shadow: [2.9, 0.95],
    height: 1.34,
  },
  supplyCrate: {
    file: 'models/props/harbor/supply-crate.glb',
    statusKey: 'model:harbor-prop:supply-crate',
    footprint: [1.1, 0.97],
    shadow: [1.16, 1.02],
    height: 0.93,
  },
  cableDrum: {
    file: 'models/props/harbor/cable-drum.glb',
    statusKey: 'model:harbor-prop:cable-drum',
    footprint: [1.32, 1.3],
    shadow: [1.3, 1.28],
    height: 0.975,
  },
  scrapPile: {
    file: 'models/props/harbor/scrap-pile.glb',
    statusKey: 'model:harbor-prop:scrap-pile',
    footprint: [2.1, 1.42],
    shadow: [2.05, 1.4],
    height: 1.02,
  },
};

export interface HarborPropPlacement {
  kind: HarborPropKind;
  x: number;
  z: number;
  yaw: number;
  /** Höjd över marken (m) – används för staplade lådor. */
  y?: number;
  /** Skalfaktor; 1 = authorad storlek (standard). */
  scale?: number;
}

/** Kompassrosens centrum och målade radie (samma som harbor-floor-markings). */
export const HARBOR_COMPASS = { x: 0, z: 32.4, radius: 2.55 } as const;

/**
 * 28 instanser (5 barriärer, 10 lådor varav 2 staplade, 8 kabeltrummor, 5
 * skrothögar) i fickorna kring torget. Kommentarerna anger varför platsen är fri.
 */
export const HARBOR_AUTHORED_LAYOUT: readonly HarborPropPlacement[] = [
  // --- Barriärer: ramar in kompassrosen och torgkanterna --------------------
  // Vänster om kompassrosen, mellan mittgången och den diagonala botrutten.
  { kind: 'corrugatedBarrier', x: -5.8, z: 30.9, yaw: 0.22, scale: 1.0 },
  // Höger om kompassrosen, speglad placering.
  { kind: 'corrugatedBarrier', x: 5.9, z: 30.7, yaw: -0.2, scale: 0.98 },
  // Västra kafékanten, mellan den diagonala botrutten och uteserveringen.
  { kind: 'corrugatedBarrier', x: -11.6, z: 30.5, yaw: 1.3, scale: 0.96 },
  // Östra torgkanten vid uteserveringen, utanför x = 9-rutten.
  { kind: 'corrugatedBarrier', x: 13.8, z: 28.4, yaw: -0.16, scale: 1.0 },
  // Lotsutkikens västsida, längs med torgkanten.
  { kind: 'corrugatedBarrier', x: 16.6, z: 33.0, yaw: 1.25, scale: 0.96 },

  // --- Trälådor: två staplar framför starten + klungor vid torgkanterna ----
  // Staplad låda till vänster om kompassrosen (bas).
  { kind: 'supplyCrate', x: -3.9, z: 32.9, yaw: 0.32, scale: 1.0 },
  { kind: 'supplyCrate', x: -3.86, z: 32.86, yaw: -0.16, y: 0.93, scale: 0.96 },
  // Staplad låda till höger om kompassrosen (bas).
  { kind: 'supplyCrate', x: 4.2, z: 32.6, yaw: -0.3, scale: 1.0 },
  { kind: 'supplyCrate', x: 4.16, z: 32.56, yaw: 0.2, y: 0.93, scale: 0.95 },
  // Innerfickorna söder om kompassrosen.
  { kind: 'supplyCrate', x: -7.0, z: 28.9, yaw: 0.45, scale: 1.02 },
  { kind: 'supplyCrate', x: 6.7, z: 27.5, yaw: -0.5, scale: 0.97 },
  // Utanför x = ±9-rutterna, nära bänkar och kiosker.
  { kind: 'supplyCrate', x: -11.4, z: 34.2, yaw: 0.36, scale: 0.96 },
  { kind: 'supplyCrate', x: 11.7, z: 34.15, yaw: -0.36, scale: 1.01 },
  // Östra torgkanten vid planteringen och södra vägklungan.
  { kind: 'supplyCrate', x: 16.2, z: 36.2, yaw: -0.3, scale: 0.95 },
  { kind: 'supplyCrate', x: -7.5, z: 40.1, yaw: 0.35, scale: 1.0 },

  // --- Kabeltrummor: klungor vid lådor, barriärer och torgkanter ------------
  { kind: 'cableDrum', x: -4.8, z: 28.6, yaw: 0.4, scale: 0.98 },
  { kind: 'cableDrum', x: 4.9, z: 28.2, yaw: -0.5, scale: 1.03 },
  { kind: 'cableDrum', x: -11.6, z: 24.3, yaw: 0.3, scale: 0.94 },
  { kind: 'cableDrum', x: 11.9, z: 32.2, yaw: -0.2, scale: 0.97 },
  { kind: 'cableDrum', x: 18.3, z: 34.1, yaw: 0.3, scale: 1.0 },
  { kind: 'cableDrum', x: 19.9, z: 31.7, yaw: 0.35, scale: 0.94 },
  { kind: 'cableDrum', x: 15.9, z: 30.4, yaw: 0.1, scale: 1.01 },
  { kind: 'cableDrum', x: -6.9, z: 24.4, yaw: 0.3, scale: 0.94 },

  // --- Skrot-/bråtehögar: södra torgfickorna och vägkanterna ----------------
  { kind: 'scrapPile', x: -5.0, z: 22.9, yaw: 0.35, scale: 0.96 },
  { kind: 'scrapPile', x: 5.0, z: 25.4, yaw: -0.35, scale: 1.0 },
  { kind: 'scrapPile', x: 19.8, z: 41.2, yaw: 0.3, scale: 0.92 },
  { kind: 'scrapPile', x: -10.2, z: 39.7, yaw: 0.1, scale: 0.94 },
  { kind: 'scrapPile', x: 16.4, z: 24.6, yaw: 0.35, scale: 0.94 },
];
