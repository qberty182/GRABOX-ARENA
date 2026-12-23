/**
 * GRÅBOX — vapenbibliotek. All balans och presentation bor här; varken
 * simuleringen eller renderaren äger siffrorna. Tre distinkta roller:
 * automatkarbin (allround), SMG (hög eldhastighet, snabb) och marksman
 * (hög skada, stark zoom, enkelskott).
 */

export type WeaponId = 'carbine' | 'smg' | 'marksman';
export type WeaponClass = 'carbine' | 'smg' | 'marksman';

export interface Falloff {
  /** Full skada fram till detta avstånd (m). */
  start: number;
  /** Lägsta skadefaktor från detta avstånd (m). */
  end: number;
  minScale: number;
}

/**
 * Förstapersonspresentationen av ett vapen. När GLB-filen har laddats ersätter
 * den procedurella reservmodellen i `src/render/viewmodel.ts`. Alla mått är i
 * meter i kamerarummets rigg (kameran i origo, blick mot −Z).
 *
 * Modellen centreras kring sin bounding box, roteras så att mynningen pekar mot
 * −Z och skalas med `scale`. `position` är en eventuell efterjustering.
 * `adsPos` är framräknad så att vapnets sikte (järnsikte eller kikaraxel) hamnar
 * exakt på skärmens mitt; `adsRot` håller siktlinjen rak.
 */
export interface WeaponViewModelAsset {
  /** GLB-fil relativt `public/` (utan inledande snedstreck). */
  model: string;
  /** Uniform skala från modellens enheter till meter. */
  scale: number;
  /** Euler-rotation (rad) som vänder modellens +X-mynning mot −Z. */
  rotation: [number, number, number];
  /** Efterjustering (m) av den centrerade och skalade modellen i riggen. */
  position: [number, number, number];
  /** Höftposition: vapnet till höger och nedanför siktlinjen. */
  hipPos: [number, number, number];
  hipRot: [number, number, number];
  /** ADS-position: siktet/optikaxeln på skärmens mitt. */
  adsPos: [number, number, number];
  adsRot: [number, number, number];
  /** Mynningens position i riggens lokala rum (för mynningsflamma + ljus). */
  muzzle: [number, number, number];
  /** Skala för mynningsflamman (SMG liten, marksman stor). */
  flashScale: number;
  /** Rekylfaktor för viewmodel-kicken; fallback till `viewKick`. */
  kick?: number;
  /** Döljs från denna ADS-nivå (kikarsiktet tar över vid 0,55). */
  hideAtAds?: number | null;
}

export interface WeaponDef {
  id: WeaponId;
  /** 0-baserad plats; tangent 1–3 motsvarar slot + 1. */
  slot: 0 | 1 | 2;
  name: string;
  shortName: string;
  role: string;
  description: string;
  /** Kroppsskada per träff. */
  damage: number;
  headshotMultiplier: number;
  /** Skott per minut. */
  fireRate: number;
  automatic: boolean;
  magazineSize: number;
  startingReserve: number;
  reloadTime: number;
  /** Tid till full ADS (sekunder). */
  adsTime: number;
  /** Kamerans FOV i full ADS. Lägre = starkare zoom. */
  adsFov: number;
  spreadHip: number;
  spreadAds: number;
  /** Extra spridning (radianer) vid full gångfart. */
  moveSpread: number;
  recoilPitch: number;
  recoilYaw: number;
  /** Visuell vapenkick (0..~2). */
  viewKick: number;
  adsMoveScale: number;
  sprintBoost: number;
  switchTime: number;
  falloff: Falloff;
  maxRange: number;
  scope: boolean;
  fireModeLabel: string;
  /** Botarnas salvor och pauser. */
  botBurstMin: number;
  botBurstMax: number;
  botBurstPauseMin: number;
  botBurstPauseMax: number;
  /** Riktig CC0-modell + pose för förstapersonsvyn. */
  viewmodel: WeaponViewModelAsset;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  carbine: {
    id: 'carbine',
    slot: 0,
    name: 'VK-72 Carbine',
    shortName: 'VK-72',
    role: 'Assault Rifle',
    description: 'All-round. Steady recoil, controlled full-auto fire.',
    damage: 26,
    headshotMultiplier: 1.65,
    fireRate: 640,
    automatic: true,
    magazineSize: 30,
    startingReserve: 120,
    reloadTime: 2.05,
    adsTime: 0.19,
    adsFov: 52,
    spreadHip: 0.022,
    spreadAds: 0.0042,
    moveSpread: 0.018,
    recoilPitch: 0.017,
    recoilYaw: 0.008,
    viewKick: 0.9,
    adsMoveScale: 0.62,
    sprintBoost: 1,
    switchTime: 0.32,
    falloff: { start: 34, end: 72, minScale: 0.7 },
    maxRange: 140,
    scope: false,
    fireModeLabel: 'FULL AUTO',
    botBurstMin: 3,
    botBurstMax: 5,
    botBurstPauseMin: 0.42,
    botBurstPauseMax: 0.86,
    viewmodel: {
      model: 'models/weapons/carbine-assault-rifle.glb',
      scale: 0.1882,
      rotation: [0, Math.PI / 2, 0],
      position: [0, 0, 0],
      hipPos: [0.22, -0.15, -0.62],
      hipRot: [0.03, 0.12, -0.08],
      adsPos: [0, -0.166, -0.44],
      adsRot: [0.03, 0, 0],
      muzzle: [0, 0.104, -0.512],
      flashScale: 1,
      kick: 0.9,
      hideAtAds: null,
    },
  },
  smg: {
    id: 'smg',
    slot: 1,
    name: 'M9 Weasel',
    shortName: 'M9',
    role: 'Submachine Gun',
    description: 'High fire rate, fast ADS and quick sprint. Loses power at range.',
    damage: 15.5,
    headshotMultiplier: 1.55,
    fireRate: 920,
    automatic: true,
    magazineSize: 32,
    startingReserve: 160,
    reloadTime: 1.7,
    adsTime: 0.12,
    adsFov: 58,
    spreadHip: 0.028,
    spreadAds: 0.0075,
    moveSpread: 0.012,
    recoilPitch: 0.011,
    recoilYaw: 0.011,
    viewKick: 0.62,
    adsMoveScale: 0.72,
    sprintBoost: 1.06,
    switchTime: 0.26,
    falloff: { start: 14, end: 38, minScale: 0.45 },
    maxRange: 90,
    scope: false,
    fireModeLabel: 'FULL AUTO',
    botBurstMin: 6,
    botBurstMax: 10,
    botBurstPauseMin: 0.46,
    botBurstPauseMax: 0.82,
    viewmodel: {
      model: 'models/weapons/smg-submachine-gun.glb',
      scale: 0.1877,
      rotation: [0, Math.PI / 2, 0],
      position: [0, 0, 0],
      hipPos: [0.2, -0.145, -0.5],
      hipRot: [0.03, 0.11, -0.075],
      adsPos: [0, -0.181, -0.34],
      adsRot: [0.035, 0, 0],
      muzzle: [0, 0.095, -0.382],
      flashScale: 0.72,
      kick: 0.62,
      hideAtAds: null,
    },
  },
  marksman: {
    id: 'marksman',
    slot: 2,
    name: 'RX-7 Marksman',
    shortName: 'RX-7',
    role: 'Marksman Rifle',
    description: 'Single shot with high damage and strong scope zoom. Rewards keeping still.',
    damage: 70,
    headshotMultiplier: 1.8,
    fireRate: 260,
    automatic: false,
    magazineSize: 8,
    startingReserve: 32,
    reloadTime: 2.55,
    adsTime: 0.28,
    adsFov: 26,
    spreadHip: 0.012,
    spreadAds: 0.0007,
    moveSpread: 0.026,
    recoilPitch: 0.05,
    recoilYaw: 0.02,
    viewKick: 1.55,
    adsMoveScale: 0.48,
    sprintBoost: 0.97,
    switchTime: 0.42,
    falloff: { start: 110, end: 180, minScale: 0.85 },
    maxRange: 190,
    scope: true,
    fireModeLabel: 'SEMI-AUTO',
    botBurstMin: 1,
    botBurstMax: 1,
    botBurstPauseMin: 0.95,
    botBurstPauseMax: 1.6,
    viewmodel: {
      model: 'models/weapons/marksman-sniper-rifle.glb',
      scale: 0.1756,
      rotation: [0, Math.PI / 2, 0],
      position: [0.013, 0, 0],
      hipPos: [0.24, -0.16, -0.78],
      hipRot: [0.025, 0.1, -0.075],
      adsPos: [0, -0.103, -0.48],
      adsRot: [0, 0, 0],
      muzzle: [0.013, 0.063, -0.642],
      flashScale: 1.45,
      kick: 1.55,
      hideAtAds: 0.55,
    },
  },
};

export const WEAPON_ORDER: readonly WeaponId[] = ['carbine', 'smg', 'marksman'];

export const DEFAULT_WEAPON: WeaponId = 'carbine';

export function weaponForSlot(slot: number): WeaponId {
  const safe = ((Math.trunc(slot) % WEAPON_ORDER.length) + WEAPON_ORDER.length) % WEAPON_ORDER.length;
  return WEAPON_ORDER[safe] ?? DEFAULT_WEAPON;
}

/** Skadefaktor efter avstånd enligt vapnets falloff-kurva. */
export function damageAtDistance(def: WeaponDef, distance: number): number {
  const { start, end, minScale } = def.falloff;
  if (distance <= start) return def.damage;
  if (distance >= end) return def.damage * minScale;
  const t = (distance - start) / Math.max(0.001, end - start);
  return def.damage * (1 - (1 - minScale) * t);
}
