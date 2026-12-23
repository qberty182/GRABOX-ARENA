import { describe, expect, it } from 'vitest';
import {
  classifyState,
  easeInOut,
  easeOutCubic,
  equipProgress,
  evaluateReload,
  type LeftHandTarget,
} from '../src/render/viewmodel-animation';

/**
 * Kontrakt för den tidsstyrda förstapersonsanimationen: magasin ut/in,
 * handrörelser, mantel/slutstycke och vapenbyte ska följa reloadProgress
 * deterministiskt utan Three.js eller DOM.
 */
describe('viewmodel-animation — omladdningskurva', () => {
  it('är inaktiv utan omladdning och har en ren start/slutpunkt', () => {
    for (const r of [-1, -0.4, Number.NaN]) {
      const m = evaluateReload(r);
      expect(m.active).toBe(false);
      expect(m.stage).toBe('ready');
      expect(m.bodyPos).toEqual([0, 0, 0]);
      expect(m.bodyRot).toEqual([0, 0, 0]);
      expect(m.magDrop).toBe(0);
      expect(m.bolt).toBe(0);
      expect(m.leftTarget).toBe('support');
    }
    const start = evaluateReload(0);
    expect(start.active).toBe(true);
    expect(start.stage).toBe('ready');
    expect(start.magDrop).toBe(0);
    expect(start.magHidden).toBe(false);
    expect(start.leftTarget).toBe('support');
    const end = evaluateReload(1);
    expect(end.stage).toBe('settle');
    expect(end.magDrop).toBe(0);
    expect(end.magHidden).toBe(false);
    expect(end.grab).toBe(0);
    expect(end.charge).toBe(0);
    expect(end.bolt).toBe(0);
    expect(end.leftTarget).toBe('support');
    // Kroppen är tillbaka i viloläge exakt vid slutet.
    expect(Math.abs(end.bodyPos[0])).toBeLessThan(1e-9);
    expect(Math.abs(end.bodyRot[2])).toBeLessThan(1e-9);
  });

  it('följer en tydlig koreografi: grepp → magasin ut → nytt magasin in → mantel → tillbaka', () => {
    const samples = [0.02, 0.12, 0.28, 0.38, 0.48, 0.62, 0.72, 0.78, 0.87, 0.91, 0.97, 1];
    const stages = samples.map((r) => evaluateReload(r).stage);
    expect(stages).toEqual([
      'ready', 'reach', 'mag-out', 'mag-out', 'mag-in', 'mag-in',
      'mag-in', 'mag-in', 'rack', 'rack', 'settle', 'settle',
    ]);
    const targets: LeftHandTarget[] = samples.map((r) => evaluateReload(r).leftTarget);
    expect(targets[0]).toBe('support');
    expect(targets[1]).toBe('magazine');
    expect(targets[5]).toBe('magazine');
    expect(targets[8]).toBe('charge');
    expect(targets[10]).toBe('support');
  });

  it('tar ut det gamla magasinet, döljer det utanför ramen och sätter i det nya', () => {
    let prev = -1;
    for (let r = 0.17; r <= 0.44; r += 0.01) {
      const m = evaluateReload(r);
      expect(m.magDrop).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = m.magDrop;
    }
    expect(evaluateReload(0.44).magDrop).toBeCloseTo(1, 5);
    expect(evaluateReload(0.44).magHidden).toBe(true);
    expect(evaluateReload(0.5).magHidden).toBe(true);
    expect(evaluateReload(0.56).magHidden).toBe(false);
    expect(evaluateReload(0.62).magDrop).toBeGreaterThan(0.2);
    expect(evaluateReload(0.62).magDrop).toBeLessThan(0.9);
    expect(evaluateReload(0.76).magDrop).toBeCloseTo(0, 5);
    expect(evaluateReload(0.76).magHidden).toBe(false);

    // Handen greppar magasinet när det är ute och släpper först efter att det sitter.
    expect(evaluateReload(0.28).grab).toBeGreaterThan(0.95);
    expect(evaluateReload(0.38).leftTarget).toBe('magazine');
    expect(evaluateReload(0.76).grab).toBeGreaterThan(0.6);
    expect(evaluateReload(0.9).grab).toBe(0);
    expect(evaluateReload(0.9).charge).toBeGreaterThan(0.6);
  });

  it('drar manteln/slutstycket helt bakåt och stänger det igen under rack-fasen', () => {
    expect(evaluateReload(0.84).bolt).toBe(0);
    expect(evaluateReload(0.885).bolt).toBeGreaterThan(0.95);
    expect(evaluateReload(0.925).bolt).toBe(0);
    expect(evaluateReload(0.86).grab).toBe(0);
    expect(evaluateReload(0.87).charge).toBeGreaterThan(0.9);
    // Handen följer manteln bakåt under rackningen (charge-positionen ändras).
    const a = evaluateReload(0.858);
    const b = evaluateReload(0.884);
    expect(b.bolt).toBeGreaterThan(a.bolt);
  });

  it('skalar kroppens tilt per vapen men behåller tidpunkterna', () => {
    const carb = evaluateReload(0.3, { tilt: 1 });
    const heavy = evaluateReload(0.3, { tilt: 1.2 });
    expect(Math.abs(heavy.bodyRot[0])).toBeGreaterThan(Math.abs(carb.bodyRot[0]));
    expect(heavy.stage).toBe(carb.stage);
    expect(heavy.magDrop).toBe(carb.magDrop);
    // Alla värden är finita och rimliga för en kamera på 0,5 m avstånd.
    for (let r = 0; r <= 1.0001; r += 0.025) {
      const m = evaluateReload(Math.min(1, r), { tilt: 1.1 });
      for (const v of [...m.bodyPos, ...m.bodyRot, m.magDrop, m.grab, m.charge, m.bolt, m.seat]) {
        expect(Number.isFinite(v)).toBe(true);
      }
      expect(Math.abs(m.bodyPos[0])).toBeLessThan(0.15);
      expect(Math.abs(m.bodyPos[1])).toBeLessThan(0.22);
      expect(Math.abs(m.bodyRot[2])).toBeLessThan(0.6);
    }
  });
});

describe('viewmodel-animation — tillstånd och övergångar', () => {
  const base = { reloading: false, switching: false, equipKind: 'swap' as const, fire: 0, ads: 0, sprint: 0, walk: 0 };

  it('prioriterar reload > byte > eld > ADS > sprint > gång > idle', () => {
    expect(classifyState({ ...base, reloading: true, ads: 1, fire: 1 })).toBe('reload');
    expect(classifyState({ ...base, switching: true, equipKind: 'swap', fire: 1 })).toBe('swap');
    expect(classifyState({ ...base, switching: true, equipKind: 'equip', fire: 1 })).toBe('equip');
    expect(classifyState({ ...base, fire: 0.6, ads: 1 })).toBe('fire');
    expect(classifyState({ ...base, ads: 1, sprint: 1 })).toBe('ads');
    expect(classifyState({ ...base, sprint: 1, walk: 1 })).toBe('sprint');
    expect(classifyState({ ...base, walk: 0.8 })).toBe('walk');
    expect(classifyState(base)).toBe('idle');
  });

  it('har en mjuk, avtagande equip/swap-kurva', () => {
    expect(equipProgress(-1, 0.4)).toBe(0);
    expect(equipProgress(0, 0.4)).toBe(0);
    expect(equipProgress(0.2, 0.4)).toBeGreaterThan(0.5);
    expect(equipProgress(0.4, 0.4)).toBe(1);
    expect(equipProgress(5, 0.4)).toBe(1);
    expect(equipProgress(0.1, 0)).toBe(1); // skyddad mot nollduration
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 6);
    expect(easeInOut(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
    expect(easeOutCubic(1)).toBe(1);
  });
});
