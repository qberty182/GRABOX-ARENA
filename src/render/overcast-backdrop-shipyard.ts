import * as THREE from 'three';
import type { Parts } from './overcast-backdrop-structures';

/**
 * Fartyg och skorstenar för overcast-backdrop: ett lastfartyg i nordväst med
 * skrov, däck, brygga, skorsten, mast och lanternor samt två tegelpipor med
 * pannhus. Ren kuliss långt utanför spelplanen (|x| > 75 eller |z| > 55).
 */

/** Två skorstenar: västra kajens pannhus med rökfång och en östlig tegelpipa. */
export function addChimneys(P: Parts): void {
  P.box('brick', 10, 8.6, 10, -90, 3.6, -56);
  P.box('roof', 10.5, 0.4, 10.5, -90, 8.1, -56);
  P.cyl('brick', 1.5, 2.0, 37, -89, 17.6, -57, 10);
  P.cyl('steel', 1.75, 1.75, 0.7, -89, 35.4, -57, 10);
  P.cyl('steel', 1.62, 1.62, 0.3, -89, 27.5, -57, 10);
  for (let k = 0; k < 4; k++) P.warm(-84.94, 4.9 + (k % 2) * 1.7, -57.6 + Math.floor(k / 2) * 2.6, 0.12, 0.8, 1.2, 0.82);
  P.cyl('brick', 1.3, 1.8, 30, 80, 14.0, -28, 9);
  P.cyl('steel', 1.55, 1.55, 0.6, 80, 28.6, -28, 9);
  P.cyl('steel', 1.44, 1.44, 0.28, 80, 23.0, -28, 9);
}

/** Lastfartyg i nordväst: skrov, däck, luckor, brygga, skorsten, mast och lanternor. */
export function addShip(P: Parts): void {
  const x = -80;
  P.box('hull', 9, 5.6, 34, x, 1.7, -76);
  P.box('accent', 9.12, 1.7, 34.12, x, -0.2, -76);
  P.box('hull', 6.6, 5.4, 5.5, x, 1.6, -95.2);
  P.box('accent', 6.72, 1.7, 5.6, x, -0.2, -95.2);
  P.box('hull', 3.4, 4.8, 4.0, x, 1.35, -99.2);
  P.box('accent', 3.5, 1.7, 4.1, x, -0.2, -99.2);
  P.box('steelLight', 9.4, 0.26, 34.4, x, 4.62, -76);
  for (const sx of [-4.55, 4.55]) P.box('steel', 0.22, 0.72, 33.6, x + sx, 5.02, -76);
  P.box('steel', 9.3, 0.72, 0.22, x, 5.02, -93.4);
  for (const z of [-70.3, -77.2, -84.5]) {
    P.box('steelLight', 5.3, 0.85, 6.0, x, 5.2, z);
    P.box('steel', 5.6, 0.16, 6.3, x, 5.68, z);
  }
  P.box('accent', 2.4, 2.45, 4.6, x - 2.2, 6.95, -89.8);
  P.box('steelLight', 2.4, 2.45, 4.6, x + 2.2, 6.95, -89.8);
  P.box('steelLight', 2.4, 2.45, 4.6, x - 2.2, 6.95, -84.4);
  // Brygga och styrhus.
  P.box('white', 7.2, 4.2, 5.8, x, 7.2, -64.2);
  P.box('white', 8.0, 2.2, 3.2, x, 10.4, -63.6);
  P.box('steel', 8.3, 0.22, 3.5, x, 11.6, -63.6);
  P.box('white', 2.2, 1.5, 2.2, x - 1.0, 9.4, -65.6);
  for (let k = 0; k < 5; k++) P.warm(x + 4.06, 10.55, -64.9 + k * 0.68, 0.1, 0.55, 0.55, 0.95);
  for (let k = 0; k < 3; k++) P.warm(x - 0.78 + k * 0.78, 10.55, -61.95, 0.6, 0.55, 0.1, 0.92);
  for (let row = 0; row < 2; row++) {
    for (let k = 0; k < 6; k++) P.warm(x + 3.64, 6.85 + row * 1.4, -66.4 + k * 0.85, 0.1, 0.46, 0.55, 0.82);
  }
  // Skorsten med band, mast och lanternor.
  P.cyl('steel', 0.85, 0.95, 3.4, x - 0.8, 12.6, -66.2, 10);
  P.cyl('accent', 0.92, 0.94, 0.8, x - 0.8, 13.7, -66.2, 10);
  P.cyl('steel', 0.78, 0.78, 0.25, x - 0.8, 14.4, -66.2, 10);
  P.beam('steel', x, 11.6, -63.0, x, 20.5, -63.0, 0.38);
  P.beam('steel', x - 2.3, 17.0, -63.0, x + 2.3, 17.0, -63.0, 0.22);
  P.beam('steel', x, 19.3, -63.0, x, 19.3, -64.4, 0.18);
  P.box('steel', 1.0, 0.7, 0.8, x, 15.4, -63.0);
  P.add('beacon', new THREE.SphereGeometry(0.24, 8, 6), x, 20.8, -63.0);
  P.add('beacon', new THREE.SphereGeometry(0.2, 8, 6), x - 0.8, 14.65, -66.2);
  for (let k = 0; k < 5; k++) P.warm(x + 4.42, 6.5, -88 + k * 5.0, 0.18, 0.2, 0.18, 1.0);
  for (let k = 0; k < 3; k++) P.warm(x - 4.42, 6.5, -88 + k * 8.0, 0.18, 0.2, 0.18, 1.0);
}
