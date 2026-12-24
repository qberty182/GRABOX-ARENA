/**
 * Deklarativa ankare för det mulna hamnlagret (overcast-lamps.ts): varma
 * natriumarmaturer längs norra kajmuren, gatlyktor norr om stadsporten,
 * fasarlyktor på kajhotellet, låga amberlyktor på förtöjningspollare samt
 * höga floodlightmastar och långsamt blinkande varningsljus utanför muren.
 *
 * Rena data – inga Three.js-importer, ingen spellogik och ingen kollision.
 * Allt är dekorativt och får aldrig påverka waypoints, spawns eller skott.
 */

export type LampVec3 = readonly [number, number, number];
export type LampFacing = readonly [number, number];

/**
 * quay-wall = väggarmatur på norra kajmuren, street-post = stolplykta norr om
 * porten, facade-lantern = fasadlykta på kajhotellet, quay-marker = låg
 * amberlykta på en förtöjningspollare.
 */
export type SodiumLampKind = 'quay-wall' | 'street-post' | 'facade-lantern' | 'quay-marker';

export interface SodiumLampAnchor {
  id: string;
  kind: SodiumLampKind;
  /** Glödlinsens/lampkupans centrum i världskoordinater (m). */
  position: LampVec3;
  /** Riktning i XZ från fästet mot lampan; för stolpar mot gatan. */
  outward: LampFacing;
  /** Horisontell arm från väggfästet till lampan (m); 0 för stolpe/pollare. */
  arm: number;
  /** Fästets höjd över lampan (m); 0 för stolpe/pollare. */
  armRise: number;
  /** Färg på glöd, lins och ljus (0xRRGGBB). */
  color: number;
  /** Lokal PointLight-styrka i candela; 0 = ingen egen punktljuskälla. */
  intensity: number;
  /** Räckvidd för PointLight (m); 0 = ingen egen punktljuskälla. */
  distance: number;
  /** Diameter på den additiva glödbillboarden (m). */
  glow: number;
  /** 0..1 styrka på den nedåtriktade ljuskonen; 0 = ingen kon. */
  cone: number;
  /** Långsam natriumbrum: fas (rad) och relativ amplitud (0..1). */
  phase: number;
  hum: number;
}

/**
 * Åtta armaturer med var sin lokal PointLight (8 nya punktljus totalt):
 *  - fyra kajarmaturer (kind 'quay-wall', höjd ~4.9 m): de yttre två på de
 *    kvarvarande norra pirerna (x = ±33, z = -48) och de inre två på
 *    quay-edge.ts lampstolpar vid x = ±11, z ≈ -48,08,
 *  - två stolplyktor i gatan norr om stadsporten (z = -25.6),
 *  - två fasadlyktor på kajhotellets södra fasad (z = -23).
 * Därtill två låga amberlyktor på kajens förtöjningspollare (inga punktljus).
 */
export const sodiumLamps: readonly SodiumLampAnchor[] = [
  // --- Kajen: två på kvarvarande pirer, två på quay-edge-stolparna ---------
  {
    id: 'sodium-quay-west-outer', kind: 'quay-wall',
    position: [-33, 4.97, -47.08], outward: [0, 1], arm: 0.88, armRise: 0.4,
    color: 0xffb066, intensity: 42, distance: 18, glow: 2.2, cone: 1, phase: 0.6, hum: 0.045,
  },
  {
    id: 'sodium-quay-west-inner', kind: 'quay-wall',
    position: [-11, 4.9, -47.08], outward: [0, 1], arm: 0.88, armRise: 0.36,
    color: 0xffa85c, intensity: 38, distance: 17, glow: 2.0, cone: 1, phase: 2.1, hum: 0.04,
  },
  {
    id: 'sodium-quay-east-inner', kind: 'quay-wall',
    position: [11, 4.92, -47.08], outward: [0, 1], arm: 0.88, armRise: 0.38,
    color: 0xffa85c, intensity: 38, distance: 17, glow: 2.0, cone: 1, phase: 1.3, hum: 0.04,
  },
  {
    id: 'sodium-quay-east-outer', kind: 'quay-wall',
    position: [33, 4.97, -47.08], outward: [0, 1], arm: 0.88, armRise: 0.4,
    color: 0xffb066, intensity: 42, distance: 18, glow: 2.2, cone: 1, phase: 3.4, hum: 0.045,
  },

  // --- Gatan norr om stadsporten: två klassiska stolplyktor ----------------
  {
    id: 'sodium-street-west', kind: 'street-post',
    position: [-9.4, 4.34, -25.6], outward: [1, 0], arm: 0, armRise: 0,
    color: 0xffb066, intensity: 34, distance: 15, glow: 1.9, cone: 1, phase: 0.9, hum: 0.04,
  },
  {
    id: 'sodium-street-east', kind: 'street-post',
    position: [9.4, 4.34, -25.6], outward: [-1, 0], arm: 0, armRise: 0,
    color: 0xffb066, intensity: 34, distance: 15, glow: 1.9, cone: 1, phase: 2.9, hum: 0.04,
  },

  // --- Kajhotellets södra fasad: två fasadlyktor vid hörnen ------------------
  {
    id: 'sodium-hotel-west', kind: 'facade-lantern',
    position: [-38.35, 4.38, -22.34], outward: [0, 1], arm: 0.61, armRise: 0.46,
    color: 0xffb066, intensity: 28, distance: 14, glow: 1.8, cone: 0.85, phase: 1.7, hum: 0.04,
  },
  {
    id: 'sodium-hotel-east', kind: 'facade-lantern',
    position: [-20.65, 4.38, -22.34], outward: [0, 1], arm: 0.61, armRise: 0.46,
    color: 0xffb066, intensity: 28, distance: 14, glow: 1.8, cone: 0.85, phase: 3.9, hum: 0.04,
  },

  // --- Låga amberlyktor på de två förtöjningspollarna (endast glöd) ----------
  {
    id: 'amber-marker-west', kind: 'quay-marker',
    position: [-22.0, 1.02, -46.6], outward: [0, 1], arm: 0, armRise: 0,
    color: 0xffa24a, intensity: 0, distance: 0, glow: 0.8, cone: 0, phase: 0.3, hum: 0.05,
  },
  {
    id: 'amber-marker-east', kind: 'quay-marker',
    position: [22.0, 1.02, -46.6], outward: [0, 1], arm: 0, armRise: 0,
    color: 0xffa24a, intensity: 0, distance: 0, glow: 0.8, cone: 0, phase: 2.6, hum: 0.05,
  },
];

/* -------------------------------------------------------------------------- */
/* Varningsljus                                                               */
/* -------------------------------------------------------------------------- */

/** double = två snabba pulser per cykel (flyg-/kranfyr), breathe = mjuk andning. */
export type WarningPulse = 'double' | 'breathe';

export interface WarningBeaconAnchor {
  id: string;
  /** Fyrlinsens centrum (m); fästs på en kort stång ovanför `mountY`. */
  position: LampVec3;
  /** Ytan/stommen som fyrstången står på (m) – håller linsen fri från tak och balkar. */
  mountY: number;
  color: number;
  /** Pulsfrekvens i Hz (0.4–0.8 Hz = långsam, värdig). */
  rate: number;
  /** Fasförskjutning i rad så fyrarna inte blinkar i takt. */
  phase: number;
  /** Diameter på den additiva glödbillboarden (m). */
  size: number;
  pulse: WarningPulse;
  /** Lägsta ljusstyrka mellan pulserna (0..1). */
  floor: number;
}

/**
 * Långsamt blinkande fyrar på befintliga skyline-element (kranbom, kranbalk,
 * fyr) samt en mjuk amberlykta på Lotsutkikens spira. Mastfyrarna genereras
 * från floodlightMasts nedan så positionerna alltid matchar stolptopparna.
 */
export const warningBeacons: readonly WarningBeaconAnchor[] = [
  // Hero-kran A (GLB, harbor-hero-anchors: x = -25, z = -66, yaw 0.14, skala
  // 1.0; apex ≈ 28,6 m): röd fyr på kort stång vid kranens topp.
  {
    id: 'warning-crane-beam', position: [-25, 29.1, -66], mountY: 28.6, color: 0xff3d26,
    rate: 0.5, phase: 0, size: 2.0, pulse: 'double', floor: 0.06,
  },
  // Kran A:s bomspets (lokal x ≈ 32 → värld ≈ (6,7; 23,5; −70,5)): varm
  // orange-röd fyr på en kort stång ovanför bommen.
  {
    id: 'warning-crane-boom', position: [6.7, 24.1, -70.5], mountY: 23.5, color: 0xff5a2e,
    rate: 0.62, phase: 0.3, size: 1.65, pulse: 'double', floor: 0.06,
  },
  // Fyrens takkant (skyline-lighthouse, z = -63, lykthus ~25.6 m): långsam röd
  // fyr på kanten av koppartaket, vänd mot hamnen så den syns från kajen.
  {
    id: 'warning-lighthouse', position: [-47, 27.78, -61.32], mountY: 27.22, color: 0xff3a22,
    rate: 0.44, phase: 0.55, size: 2.9, pulse: 'double', floor: 0.05,
  },
  // Lotsutkikens spira inne i arenan: liten varm amberlykta som andas.
  {
    id: 'warning-pilot-lookout', position: [31.0, 11.55, 31.0], mountY: 11.05, color: 0xffa040,
    rate: 0.46, phase: 0.2, size: 1.15, pulse: 'breathe', floor: 0.16,
  },
];

/* -------------------------------------------------------------------------- */
/* Höga floodlightmastar utanför muren                                        */
/* -------------------------------------------------------------------------- */

export interface FloodlightHead {
  id: string;
  /** Linsens centrum i världskoordinater (m). */
  position: LampVec3;
  /** Målpunkt på marken inne i arenan som strålkastaren och ljuskonen pekar mot. */
  target: LampVec3;
  color: number;
  /** Halo-diameter (m). */
  glow: number;
  /** 0..1 relativ styrka på ljuskonen. */
  beam: number;
}

export interface FloodlightMastAnchor {
  id: string;
  /** Stolpens fot (x, z) utanför muren. */
  base: LampFacing;
  /** Stolpens topphöjd över marken (m). */
  height: number;
  /** Tvärbalkens höjd (m). */
  crossbarY: number;
  /** Tvärbalkens halvlängd (m). */
  armHalf: number;
  /** Tvärbalkens riktning: 'x' längs X-axeln, 'z' längs Z-axeln. */
  armAxis: 'x' | 'z';
  /** Markfästen för stagen (x, z). */
  stays: readonly LampFacing[];
  heads: readonly FloodlightHead[];
  /** Röd flygfyr högst upp på masten. */
  beacon: { rate: number; phase: number; size: number };
}

/**
 * Tre slanka stålmastar med tvärbalk, stag och tre natriumstrålkastare var:
 * två norr om kajmuren (i glappet framför magasinen, z ≈ -53) och en på den
 * östra udden (x ≈ 53.5). Topparna (19.6–23.6 m) syns väl över den 6,2 m höga
 * muren och läses som silhuetter i dimman. Inga kollisioner – allt ligger
 * utanför den spelbara ytan.
 */
export const floodlightMasts: readonly FloodlightMastAnchor[] = [
  {
    id: 'floodlight-west-quay',
    base: [-37, -53.2], height: 22.7, crossbarY: 21.45, armHalf: 1.6, armAxis: 'x',
    stays: [[-41.8, -54.6], [-32.2, -54.8]],
    heads: [
      { id: 'flood-west-quay-1', position: [-38.25, 21.13, -53.2], target: [-31, 0.5, -36], color: 0xffb066, glow: 4.4, beam: 0.055 },
      { id: 'flood-west-quay-2', position: [-37, 21.13, -53.2], target: [-24, 0.5, -38], color: 0xffa85c, glow: 4.2, beam: 0.05 },
      { id: 'flood-west-quay-3', position: [-35.75, 21.13, -53.2], target: [-32, 0.5, -28], color: 0xffb066, glow: 4.2, beam: 0.05 },
    ],
    beacon: { rate: 0.5, phase: 0.15, size: 2.2 },
  },
  {
    id: 'floodlight-east-quay',
    base: [38, -53.0], height: 23.6, crossbarY: 22.35, armHalf: 1.6, armAxis: 'x',
    stays: [[33.2, -54.4], [42.8, -54.6]],
    heads: [
      { id: 'flood-east-quay-1', position: [36.75, 22.03, -53.0], target: [31, 0.5, -36], color: 0xffb066, glow: 4.4, beam: 0.055 },
      { id: 'flood-east-quay-2', position: [38, 22.03, -53.0], target: [24, 0.5, -38], color: 0xffa85c, glow: 4.2, beam: 0.05 },
      { id: 'flood-east-quay-3', position: [39.25, 22.03, -53.0], target: [33, 0.5, -28], color: 0xffb066, glow: 4.2, beam: 0.05 },
    ],
    beacon: { rate: 0.56, phase: 0.5, size: 2.25 },
  },
  {
    id: 'floodlight-east-point',
    base: [53.5, -37.0], height: 19.6, crossbarY: 18.35, armHalf: 1.5, armAxis: 'z',
    stays: [[55.6, -41.6], [55.8, -32.4]],
    heads: [
      { id: 'flood-east-point-1', position: [53.5, 18.03, -38.25], target: [44.5, 0.5, -32], color: 0xffb066, glow: 4.0, beam: 0.05 },
      { id: 'flood-east-point-2', position: [53.5, 18.03, -37.0], target: [44.5, 0.5, -37], color: 0xffa85c, glow: 4.0, beam: 0.045 },
      { id: 'flood-east-point-3', position: [53.5, 18.03, -35.75], target: [44.5, 0.5, -42], color: 0xffb066, glow: 4.0, beam: 0.05 },
    ],
    beacon: { rate: 0.48, phase: 0.78, size: 1.95 },
  },
];

/** Röd färg för master och kranfyrar (flyg-/hinderljus). */
export const WARNING_RED = 0xff3d26;
