import type { ArenaTheme } from '../../types';

/**
 * HAMNFRONT 01 — svensk kuststad i sen eftermiddag.
 * Låg, varm sol från sydväst, klarblå himmel med ljusa moln, svagt havsljus
 * i skuggorna och en varm sandsten/tegel-palett. Kontrasten mot mörka
 * fiender och orange accenter är medvetet hög.
 */
export const HARBOR_THEME: ArenaTheme = {
  // Sen eftermiddag: lägre, varmare sol från sydväst, längre skuggor och en
  // gyllene dimma vid horisonten. Himlen är fortfarande klarblå mitt på dagen.
  skyTop: 0x2a62a6,
  skyHorizon: 0xffd3a0,
  fog: 0xe3d2b8,
  fogDensity: 0.0042,
  sunColor: 0xffd7a2,
  sunIntensity: 3.25,
  sunPosition: [-47, 23, 26],
  ambientColor: 0xa7c6ff,
  ambientIntensity: 0.94,
  accent: 0xff7a34,
  surfaces: {
    concrete: 0xe3cfae,
    dark: 0x67717b,
    metal: 0xb7c2c6,
    grate: 0x8f9a9c,
    hazard: 0xffffff,
  },
  finishColors: {
    plaster: 0xf0c88c,
    brick: 0xb65a42,
    stone: 0xd9cfba,
    trimStone: 0xc7bda8,
    wood: 0xb98a58,
    slate: 0x3d4652,
    roofMetal: 0x7a5b4c,
    copper: 0x5f9b8e,
    tile: 0xb9573f,
    iron: 0x374248,
    bronze: 0x8d6b41,
    glass: 0x9fc5d9,
    bark: 0x70533d,
    foliage: 0x547b3b,
    awningRed: 0xc84f3f,
    awningTeal: 0x3d8b8f,
    awningOchre: 0xd9a448,
    containerRed: 0xb34533,
    containerTeal: 0x2f7c82,
    containerOchre: 0xc9913a,
    containerBlue: 0x396d9a,
    crate: 0x8a8a73,
    water: 0x4d9fc4,
    white: 0xf1ece0,
    teal: 0x3e8a8c,
    red: 0xb54435,
    ochre: 0xd49a3f,
    flag: 0xf2cf5a,
  },
};
