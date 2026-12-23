import { FIXED_DT } from '../src/data/config';
import type { MapBox, SurfaceKind } from '../src/data/types';
import { events } from '../src/core/events';
import { PlayerController } from '../src/sim/player';
import type { PlayerInputFrame, PlayerState } from '../src/sim/types';

/** The simulation step used by the game loop. Tests advance in exact ticks. */
export const DT = FIXED_DT;

/** A 40 x 40 m concrete floor whose top surface is y = 0. */
export const FLOOR: MapBox = {
  id: 'floor',
  position: [0, -0.5, 0],
  size: [40, 1, 40],
  role: 'floor',
  surface: 'concrete',
};

/** Builds a MapBox from center, full extents and surface. `solid` is omitted by default. */
export function box(
  id: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  surface: SurfaceKind = 'concrete',
  solid?: boolean,
): MapBox {
  return {
    id,
    position: [x, y, z],
    size: [w, h, d],
    role: 'structure',
    surface,
    ...(solid === undefined ? {} : { solid }),
  };
}

/** A neutral input frame; override only the fields a test cares about. */
export function input(overrides: Partial<PlayerInputFrame> = {}): PlayerInputFrame {
  return { forward: 0, strafe: 0, jump: false, sprint: false, lookX: 0, lookY: 0, ...overrides };
}

export function create(
  boxes: readonly MapBox[],
  position: [number, number, number] = [0, 0, 0],
  yaw = 0,
): PlayerController {
  return new PlayerController({ spawn: { position, yaw }, boxes });
}

/** Advances `ticks` fixed steps with the same input frame and returns the final state. */
export function tick(
  controller: PlayerController,
  ticks: number,
  overrides: Partial<PlayerInputFrame> = {},
): PlayerState {
  const frame = input(overrides);
  for (let i = 0; i < ticks; i++) controller.update(DT, frame);
  return controller.getState();
}

export interface LandEvent {
  x: number;
  y: number;
  z: number;
  impact: number;
}

export interface StepEvent {
  x: number;
  y: number;
  z: number;
  surface: SurfaceKind;
}

export interface EventLog {
  jumps: Array<{ x: number; y: number; z: number }>;
  lands: LandEvent[];
  steps: StepEvent[];
  /** Event names in the order they were emitted. */
  order: string[];
}

const cleanups: Array<() => void> = [];

/** Records everything the controller emits on the shared `events` singleton. */
export function listen(): EventLog {
  const log: EventLog = { jumps: [], lands: [], steps: [], order: [] };
  cleanups.push(
    events.on('player:jump', (payload) => {
      log.jumps.push(payload);
      log.order.push('jump');
    }),
    events.on('player:land', (payload) => {
      log.lands.push(payload);
      log.order.push('land');
    }),
    events.on('player:step', (payload) => {
      log.steps.push(payload);
      log.order.push('step');
    }),
  );
  return log;
}

/** Unsubscribes every listener created by `listen()`; call from afterEach. */
export function cleanupEvents(): void {
  for (const off of cleanups.splice(0)) off();
}
