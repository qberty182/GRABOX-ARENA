import type { ArenaTheme } from '../../types';

/**
 * HAMNFRONT 01 — mulen nordisk hamn i november.
 *
 * Tungt skiffergrå molnhimmel, blek dis vid horisonten och djup kall havsdimma.
 * Dagsljuset är mjukt och riktningslöst (låg kontrast, mjuka skuggor) och allt
 * byggnadsmaterial är nedkylt och regnvått: grå betong, mörk blöt asfalt,
 * sjöblå plåt och rödbrunt tegel. Värme kommer nästan uteslutande från
 * natrium-/amberlampor (accent) som bryter av mot det kalla grå.
 *
 * Kontrasten mot fiender och orange HUD-accenter hålls medvetet hög: himlen och
 * kulissen är dämpade, medan spelbara ytor och fiender behåller ljusstyrka.
 */
export const HARBOR_THEME: ArenaTheme = {
  // Mulen himmel: mörk skifferblå topp, blek varmgrå dis vid horisonten.
  // skyHorizon === fog så att kulissen smälter sömlöst in i FogExp2.
  skyTop: 0x515d69,
  skyHorizon: 0x99a5af,
  fog: 0x99a5af,
  fogDensity: 0.0072,
  // Dämpad, hög och lätt snedställd "sol" bakom molntäcket: ger mjuka skuggor
  // och en svag riktning, aldrig hårda tropiska kontraster.
  sunColor: 0xdfe6eb,
  sunIntensity: 1.55,
  sunPosition: [-34, 46, 20],
  // Kallt molnljus uppifrån, dämpad mörk betong/fukt nerifrån.
  ambientColor: 0xb3c4d1,
  ambientIntensity: 1.25,
  // Natrium-/amber-accent (ca 2800 K) för lampor, fyrar och fokaldetaljer.
  accent: 0xffa14a,
  surfaces: {
    concrete: 0x8f969a,
    dark: 0x5d666d,
    metal: 0x8e9ba2,
    grate: 0x6f7a80,
    hazard: 0xffffff,
  },
  finishColors: {
    // Fasadmaterial: nedkylt, regnblött och lätt solkigt.
    plaster: 0x9d9a92,
    brick: 0x7a4a41,
    stone: 0x8b8d86,
    trimStone: 0x7f817c,
    wood: 0x6e5a45,
    slate: 0x39424a,
    roofMetal: 0x4d565b,
    copper: 0x4f6e66,
    tile: 0x6e4039,
    iron: 0x2c3439,
    bronze: 0x5f5340,
    glass: 0x6b8592,
    bark: 0x4a4138,
    foliage: 0x3f5440,
    // Färgade textilier och containrar: blekta, smutsiga och kalla.
    awningRed: 0x7a3c36,
    awningTeal: 0x35595c,
    awningOchre: 0x8d7441,
    containerRed: 0x8a3f34,
    containerTeal: 0x2c5658,
    containerOchre: 0x9a7a3c,
    containerBlue: 0x364f66,
    crate: 0x7b7a68,
    water: 0x22343c,
    white: 0xb9bbb7,
    teal: 0x3a5c5f,
    red: 0x8e3c32,
    ochre: 0xa08345,
    flag: 0xb99a4a,
  },
};
