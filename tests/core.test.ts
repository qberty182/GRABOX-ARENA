import { afterEach, describe, expect, it, vi } from 'vitest';
import { FixedStepEngine } from '../src/core/engine';
import { EventBus, type GameEventMap } from '../src/core/events';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('EventBus', () => {
  it('delivers payloads and stops after unsubscribe', () => {
    const bus = new EventBus<{ ping: { n: number }; finished: void }>();
    const seen: number[] = [];
    const off = bus.on('ping', ({ n }) => seen.push(n));

    bus.emit('ping', { n: 1 });
    bus.emit('finished');
    off();
    bus.emit('ping', { n: 2 });

    expect(seen).toEqual([1]);
  });

  it('isolates a throwing listener from the rest', () => {
    const bus = new EventBus<{ tick: number }>();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const seen: number[] = [];
    bus.on('tick', () => {
      throw new Error('boom');
    });
    bus.on('tick', (value) => seen.push(value));

    bus.emit('tick', 7);

    expect(seen).toEqual([7]);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });
});

interface EngineRig {
  engine: FixedStepEngine;
  updates: number[];
  renders: Array<{ alpha: number; delta: number }>;
  fps: number[];
  advanceTo(timeMs: number): void;
  pendingFrames(): number;
}

function createRig(
  options: { step?: number; maxFrameDelta?: number; maxSubSteps?: number; fpsIntervalMs?: number } = {},
): EngineRig {
  let now = 0;
  let nextId = 1;
  const callbacks = new Map<number, FrameRequestCallback>();

  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextId++;
    callbacks.set(id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    callbacks.delete(id);
  });

  const updates: number[] = [];
  const renders: Array<{ alpha: number; delta: number }> = [];
  const fps: number[] = [];
  const bus = new EventBus<GameEventMap>();
  bus.on('fps:update', ({ fps: measured }) => fps.push(measured));

  const engine = new FixedStepEngine({
    step: options.step ?? 0.01,
    maxFrameDelta: options.maxFrameDelta ?? 0.1,
    maxSubSteps: options.maxSubSteps ?? 12,
    fpsIntervalMs: options.fpsIntervalMs ?? 500,
    update: (dt) => updates.push(dt),
    render: (alpha, delta) => renders.push({ alpha, delta }),
    events: bus,
  });

  return {
    engine,
    updates,
    renders,
    fps,
    advanceTo(timeMs: number): void {
      now = timeMs;
      const current = [...callbacks.values()];
      callbacks.clear();
      for (const callback of current) callback(timeMs);
    },
    pendingFrames: () => callbacks.size,
  };
}

describe('FixedStepEngine', () => {
  it('runs the simulation in exact fixed steps and exposes the accumulator alpha', () => {
    const rig = createRig();
    rig.engine.start();

    rig.advanceTo(10); // 10 ms -> one step
    rig.advanceTo(25); // +15 ms -> one step, 5 ms left in the accumulator
    rig.advanceTo(40); // +15 ms -> two steps, accumulator empty

    expect(rig.updates).toEqual([0.01, 0.01, 0.01, 0.01]);
    expect(rig.renders).toHaveLength(3);
    expect(rig.renders[1]?.alpha).toBeCloseTo(0.5, 10);
    expect(rig.renders[2]?.alpha).toBeCloseTo(0, 10);
    rig.engine.stop();
    expect(rig.pendingFrames()).toBe(0);
  });

  it('keeps rendering but never simulates while paused, and resumes cleanly', () => {
    const rig = createRig();
    rig.engine.start();
    rig.advanceTo(10);
    expect(rig.updates).toHaveLength(1);

    rig.engine.setPaused(true);
    rig.advanceTo(1010); // a long pause must not produce a catch-up burst
    rig.advanceTo(1050);
    expect(rig.updates).toHaveLength(1);
    expect(rig.renders).toHaveLength(3);
    expect(rig.renders.at(-1)?.alpha).toBe(0);

    rig.engine.setPaused(false);
    rig.advanceTo(1060);
    expect(rig.updates).toEqual([0.01, 0.01]);
    rig.engine.stop();
  });

  it('clamps huge frame deltas and caps the number of catch-up steps', () => {
    const rig = createRig({ step: 0.02, maxFrameDelta: 0.1, maxSubSteps: 3 });
    rig.engine.start();

    rig.advanceTo(60_000);
    expect(rig.updates).toHaveLength(3);
    expect(rig.renders.at(-1)?.delta).toBeLessThanOrEqual(0.1);
    expect(rig.renders.at(-1)?.alpha).toBe(0);

    rig.advanceTo(60_020);
    expect(rig.updates).toHaveLength(4);
    rig.engine.stop();
  });

  it('reports measured animation-frame FPS to the event bus', () => {
    const rig = createRig({ fpsIntervalMs: 500 });
    rig.engine.start();

    for (let time = 25; time <= 500; time += 25) rig.advanceTo(time);

    expect(rig.fps).toEqual([40]);
    rig.engine.stop();
  });

  it('rejects a non-positive step', () => {
    expect(() => createRig({ step: 0 })).toThrow(RangeError);
  });
});
