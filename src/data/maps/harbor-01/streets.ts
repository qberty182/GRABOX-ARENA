import type { FinishKind, MapBox } from '../../types';
import { decor } from './helpers';

/**
 * Trottoarer, kantstenar och förhöjda gångytor. Allt är ren dekor
 * (solid: false) så spelare och botar aldrig blockeras – men de ger gatorna
 * tydliga kanter, skuggor och en läsbar stadssiluett.
 */
function walk(id: string, x0: number, z0: number, x1: number, z1: number, finish: FinishKind = 'trimStone', tone = 0.7, h = 0.07): MapBox {
  return decor(id, (x0 + x1) / 2, h / 2, (z0 + z1) / 2, Math.abs(x1 - x0), h, Math.abs(z1 - z0), finish, { tone });
}

/** Låg kantsten (något högre än trottoaren) längs en rak sträcka. */
function curb(id: string, x0: number, z0: number, x1: number, z1: number, tone = 0.82): MapBox {
  return decor(id, (x0 + x1) / 2, 0.065, (z0 + z1) / 2, Math.abs(x1 - x0), 0.13, Math.abs(z1 - z0), 'trimStone', { tone });
}

export const streets: MapBox[] = [
  // --- Södra torget: förhöjd förplats framför starten -----------------------
  walk('walk-plaza-s', -20.5, 35.2, 20.5, 38.0, 'trimStone', 0.64),
  curb('curb-plaza-s', -20.5, 38.06, 20.5, 38.18),
  decor('walk-plaza-s-edge-w', -20.62, 0.035, 36.6, 0.12, 0.07, 2.8, 'stone', { tone: 0.6 }),
  decor('walk-plaza-s-edge-e', 20.62, 0.035, 36.6, 0.12, 0.07, 2.8, 'stone', { tone: 0.6 }),

  // --- Norra torget / porten -------------------------------------------------
  walk('walk-plaza-nw', -20.2, -20.15, -9.2, -19.42, 'trimStone', 0.7),
  walk('walk-plaza-ne', 9.2, -20.15, 20.2, -19.42, 'trimStone', 0.7),
  curb('curb-plaza-nw', -20.2, -19.38, -9.2, -19.26),
  curb('curb-plaza-ne', 9.2, -19.38, 20.2, -19.26),

  // --- Kajhotellet -----------------------------------------------------------
  walk('walk-hotel-s', -40.1, -22.78, -19.3, -22.04, 'trimStone', 0.72),
  curb('curb-hotel-s', -40.1, -22.02, -19.3, -21.9),
  walk('walk-hotel-e', -19.8, -38.2, -19.02, -23.2, 'trimStone', 0.68),
  curb('curb-hotel-e', -19.0, -38.2, -18.88, -23.2),
  walk('walk-hotel-n', -40.1, -39.8, -19.4, -39.02, 'stone', 0.64),
  curb('curb-hotel-n', -40.1, -39.98, -19.4, -39.86),
  walk('walk-hotel-w', -40.5, -38.2, -39.5, -22.8, 'stone', 0.68),
  curb('curb-hotel-w', -40.64, -38.2, -40.52, -22.8),

  // --- Varvsverkstaden --------------------------------------------------------
  walk('walk-workshop-s', 19.3, -21.82, 41.7, -21.08, 'trimStone', 0.7),
  curb('curb-workshop-s', 19.3, -21.06, 41.7, -20.94),
  walk('walk-workshop-w', 19.0, -39.2, 19.82, -22.0, 'trimStone', 0.66),
  curb('curb-workshop-w', 18.88, -39.2, 19.0, -22.0),
  walk('walk-workshop-e', 41.18, -39.2, 41.94, -22.0, 'trimStone', 0.66),
  curb('curb-workshop-e', 41.96, -39.2, 42.08, -22.0),
  walk('walk-workshop-n', 19.3, -39.94, 41.7, -39.18, 'stone', 0.62),
  curb('curb-workshop-n', 19.3, -40.1, 41.7, -39.98),

  // --- Strandpaviljongen ------------------------------------------------------
  walk('walk-pavilion-n', -38.4, 22.0, -21.6, 22.82, 'trimStone', 0.74),
  curb('curb-pavilion-n', -38.4, 21.88, -21.6, 22.0),
  walk('walk-pavilion-e', -21.98, 23.0, -21.22, 37.3, 'trimStone', 0.7),
  curb('curb-pavilion-e', -21.2, 23.0, -21.08, 37.3),
  walk('walk-pavilion-s', -38.0, 37.0, -22.2, 37.72, 'trimStone', 0.7),
  curb('curb-pavilion-s', -38.0, 37.74, -22.2, 37.86),
  walk('walk-pavilion-w', -39.9, 23.0, -38.24, 37.4, 'stone', 0.68),
  curb('curb-pavilion-w', -40.04, 23.0, -39.92, 37.4),

  // --- Lotsutkiken -----------------------------------------------------------
  walk('walk-tower-n', 23.6, 23.06, 38.4, 23.82, 'trimStone', 0.72),
  curb('curb-tower-n', 23.6, 22.94, 38.4, 23.06),
  walk('walk-tower-w', 23.0, 23.8, 23.8, 38.4, 'trimStone', 0.68),
  curb('curb-tower-w', 22.88, 23.8, 23.0, 38.4),
  walk('walk-tower-s', 23.6, 38.2, 38.6, 38.98, 'trimStone', 0.7),
  curb('curb-tower-s', 23.6, 39.0, 38.6, 39.12),
  // Liten trappa/sockelkanter framför tornets södra ingång? (ren dekor)
  decor('tower-step-s', 31.4, 0.09, 38.86, 3.2, 0.18, 0.28, 'trimStone', { tone: 0.86 }),

  // --- Yttermurarna: trottoar längs öst-, väst- och södermuren --------------
  walk('walk-wall-e', 46.86, -40.0, 47.9, 39.0, 'stone', 0.66),
  curb('curb-wall-e', 46.74, -40.0, 46.86, 39.0),
  walk('walk-wall-w', -47.9, -40.0, -46.86, 39.0, 'stone', 0.66),
  curb('curb-wall-w', -46.86, -40.0, -46.74, 39.0),
  walk('walk-wall-s-1', -40.5, 46.82, -18.0, 47.9, 'stone', 0.68),
  walk('walk-wall-s-2', -17.8, 46.82, 17.8, 47.9, 'stone', 0.68),
  walk('walk-wall-s-3', 18.0, 46.82, 40.5, 47.9, 'stone', 0.68),
  curb('curb-wall-s-1', -40.5, 46.7, -18.0, 46.82),
  curb('curb-wall-s-2', -17.8, 46.7, 17.8, 46.82),
  curb('curb-wall-s-3', 18.0, 46.7, 40.5, 46.82),

  // --- Savkantsdetaljer: dräneringsrännor i gatan (mörka ränder) ------------
  decor('gutter-e', 45.6, 0.012, 0, 0.32, 0.024, 74, 'iron', { tone: 0.34 }),
  decor('gutter-w', -45.6, 0.012, 4, 0.32, 0.024, 66, 'iron', { tone: 0.34 }),
  decor('gutter-s', 0, 0.012, 45.9, 70, 0.024, 0.3, 'iron', { tone: 0.34 }),
];
