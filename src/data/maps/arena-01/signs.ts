import type { MapSign, Vec3Tuple } from '../../types';

type Tone = NonNullable<MapSign['tone']>;

function sign(
  id: string,
  text: string,
  subtext: string,
  position: Vec3Tuple,
  rotationY: number,
  width: number,
  height: number,
  tone: Tone,
): MapSign {
  return { id, text, subtext, position, rotationY, width, height, tone };
}

/**
 * Skyltar. rotationY 0 → normal mot +Z (läsbar söderifrån), π → mot -Z,
 * +π/2 → mot +X (västväggen), -π/2 → mot -X (östväggen).
 * Alla plan ligger 2–11 cm framför underlaget för att undvika z-fighting.
 */
export const signs: MapSign[] = [
  // Söder: startportalen (läses när man vänder sig om).
  sign('sign-start', 'START', 'GRÅBOX · TRAINING FACILITY', [0, 5.95, 14.93], Math.PI, 8.0, 0.8, 'title'),
  // Norr: huvudskylten över portalen, utgångsskylt och väggskyltar.
  sign('sign-arena', 'ARENA 01', 'TRAINING AREA · SECTOR NORTH', [0, 6.5, -15.28], 0, 10.4, 2.2, 'title'),
  sign('sign-exit', 'EXIT', 'SECTOR NORTH · FINISH', [0, 4.43, -17.4], 0, 4.4, 0.72, 'stencil'),
  sign('sign-north-w', 'TRAINING AREA', 'AUTHORIZED PERSONNEL ONLY', [-12.4, 4.0, -17.34], 0, 6.2, 1.5, 'stencil'),
  sign('sign-north-e', 'SECTOR NORTH', 'GRÅBOX · ARENA 01 · TRAINING', [13.5, 5.72, -17.34], 0, 5.2, 1.3, 'label'),
  // Hängande banderoll under andra gantrybalken (syns från spawn, höger om portalen).
  sign('sign-gantry', 'TRAINING AREA', 'GRÅBOX · ARENA 01', [8.1, 5.8, -8.75], 0, 5.4, 1.36, 'stencil'),
  // Sidoväggarna (z = -5.9: helt inom synfältet från spawn, fria från pilaster och förråd).
  sign('sign-west', 'KEEP CLEAR', 'SAFETY PERIMETER · WEST', [-17.39, 3.8, -5.9], Math.PI / 2, 5.2, 1.28, 'label'),
  sign('sign-east', 'TRAINING USE ONLY', 'GRÅBOX · SECTOR EAST', [17.39, 3.8, -5.9], -Math.PI / 2, 5.2, 1.28, 'stencil'),
  // Fasta objekt i arenan.
  sign('sign-core-s', 'POWER CELL 01', 'SECTOR CENTER', [-5.2, 1.45, -0.281], 0, 2.4, 0.62, 'label'),
  sign('sign-core-n', 'POWER CELL 01', 'SECTOR CENTER', [-5.2, 1.45, -3.319], Math.PI, 2.4, 0.62, 'label'),
  sign('sign-cabin', 'CONTROL', 'SECTOR EAST · OPERATIONS', [5.9, 2.62, -1.37], 0, 2.3, 0.52, 'label'),
  sign('sign-store-w', 'STORAGE 01', 'EQUIPMENT · SECTOR WEST', [-13.875, 1.45, -10.6], Math.PI / 2, 2.4, 0.62, 'label'),
  sign('sign-store-e', 'STORAGE 02', 'EQUIPMENT · SECTOR EAST', [13.875, 1.45, -10.6], -Math.PI / 2, 2.4, 0.62, 'label'),
  // Söder: stor väggbanderoll innanför startportalen + flanker.
  sign('sign-south-main', 'GRÅBOX', 'TRAINING FACILITY · ARENA 01', [0, 3.35, 17.4], Math.PI, 8.6, 2.6, 'title'),
  sign('sign-south-w', 'GRÅBOX', 'TRAINING FACILITY · ARENA 01', [-12.4, 3.6, 17.39], Math.PI, 6.2, 1.5, 'stencil'),
  sign('sign-south-e', 'SECURITY', 'REPORT DAMAGE TO OPERATIONS', [12.4, 3.6, 17.39], Math.PI, 6.2, 1.5, 'label'),
];
