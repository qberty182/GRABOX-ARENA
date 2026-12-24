import * as THREE from 'three';
import type { EventBus, GameEventMap, GamePhase } from '../core/events';
import { PLAYER } from '../data/config';
import type { MapDefinition } from '../data/types';
import type { RenderFrame } from '../sim/types';
import { BotStage } from './bot-stage';
import { Effects } from './effects';
import { buildMap, type BuiltMap } from './map-builder';
import { BASE_FOV, ViewMotion } from './motion';
import type { ViewModelInput } from './types';
import { createViewModel, type ViewModel, type ViewModelDebug } from './viewmodel';

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Shadow maps at or above this size refresh at 30 Hz instead of every frame. */
const SHADOW_STRIDE_THRESHOLD = 2048;

/**
 * Owns the WebGL context, world camera and per-frame presentation pass:
 * constructor(canvas, map, events), render(frame: RenderFrame), dispose().
 * Draws the world (map + bots + effects), then the viewmodel after clearDepth
 * only while playing and alive. Shadow maps update on demand (autoUpdate =
 * false, every second frame while playing, frozen paused/ended) so moving
 * soldiers get real sun shadows without a 2048/4096 shadow pass every frame.
 * Outside 'playing' every animation clock freezes (except menu ambience).
 */
export class GameRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly world: BuiltMap;
  private readonly view: ViewModel;
  private readonly motion = new ViewMotion();
  private readonly stage: BotStage;
  private readonly effects: Effects;
  private readonly cleanups: (() => void)[] = [];
  private readonly resizeObserver: ResizeObserver | null = null;
  private readonly motionQuery: MediaQueryList | null = null;

  private phase: GamePhase = 'menu';
  private contextLost = false; private disposed = false; private failed = false;
  private reducedMotion = false;
  private cssWidth = 0; private cssHeight = 0; private pixelRatio = 0;
  private animTime = 0; private worldTime = 0; private lastNow = 0;
  private lastFov = BASE_FOV; private shadowStride = 2;
  private frameIndex = 0; private shadowDirty = true;

  constructor(canvas: HTMLCanvasElement, map: MapDefinition, events: EventBus<GameEventMap>) {
    this.canvas = canvas;
    this.lastNow = performance.now();

    // --- WebGL context: friendly failure instead of a blank page ------------
    let creationMessage = '';
    const onCreateError = (event: Event): void => {
      creationMessage = (event as WebGLContextEvent).statusMessage || '';
    };
    canvas.addEventListener('webglcontextcreationerror', onCreateError);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas, antialias: true, alpha: false, depth: true, stencil: false,
        powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false,
      });
    } catch (error) {
      canvas.removeEventListener('webglcontextcreationerror', onCreateError);
      const detail = creationMessage || (error instanceof Error ? error.message : String(error));
      throw new Error(`WebGL could not be started in this browser. ${detail}`.trim());
    }
    canvas.removeEventListener('webglcontextcreationerror', onCreateError);
    this.renderer = renderer;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // Mulen nordisk hamn: rå, filmisk kontrast utan att skuggorna grötar ihop.
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = true;
    // three r188 har tagit bort PCFSoftShadowMap (varnar och faller tillbaka på
    // PCF). Vi kör därför PCF + stor shadow.radius + låg shadow.intensity i
    // atmosphere.ts, vilket ger mjuka, lågkontrastiga overcast-skuggor utan
    // varningar.
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.autoClear = false;
    renderer.setClearColor(map.theme.fog, 1);

    this.world = buildMap(renderer, map);

    // The world builder may tune the shadow state for the static arena; after it
    // returns the renderer owns the moving-soldier strategy: on-demand updates.
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    this.shadowStride = this.detectShadowStride();

    this.camera = new THREE.PerspectiveCamera(BASE_FOV, 16 / 9, 0.08, 520);
    this.camera.rotation.order = 'YXZ';
    const [sx, sy, sz] = map.spawn.position;
    this.camera.position.set(sx, sy + PLAYER.eyeHeight, sz);
    this.camera.rotation.set(0, map.spawn.yaw, 0);

    // Bots live in the world scene so they inherit its sun, fog and PMREM env.
    this.stage = new BotStage();
    this.stage.attachTo(this.world.scene);
    this.view = createViewModel(map.theme);
    this.view.setEnvironment(this.world.scene.environment);
    this.effects = new Effects(this.world.scene, events, this.stage);

    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('resize', this.onWindowResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(canvas);
    }
    if (typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.motionQuery = mq;
      this.reducedMotion = mq.matches;
      mq.addEventListener('change', this.onMotionPreference);
    }

    this.cleanups.push(
      events.on('player:jump', () => this.motion.jump()),
      events.on('player:land', (payload) => this.motion.land(payload?.impact ?? 6)),
      events.on('weapon:fired', (p) => this.motion.recoil(p?.recoilPitch ?? 0, p?.recoilYaw ?? 0, p?.viewKick ?? 1)),
      events.on('bot:fired', (p) => this.stage.fire(p.botId)),
      events.on('game:phase', this.onPhase),
      events.on('match:started', this.onMatchStarted),
      // Respawn teleports the camera anyway: cut to a level view instead of
      // easing out of the death tilt at the new spawn.
      events.on('player:respawned', () => {
        this.motion.reset();
        this.view.equip();
      }),
    );
    this.resize();
  }

  /** Biggest shadow-casting sun map in the built scene, used to pick the cadence. */
  private detectShadowStride(): number {
    let largest = 0;
    this.world.scene.traverse((object) => {
      const light = object as THREE.DirectionalLight;
      if (light.isDirectionalLight === true && light.castShadow === true) {
        const size = light.shadow?.mapSize;
        if (size) largest = Math.max(largest, size.x, size.y);
      }
    });
    return largest >= SHADOW_STRIDE_THRESHOLD ? 2 : 1;
  }

  private readonly onPhase = (payload: { phase: GamePhase }): void => {
    if (!payload || !payload.phase) return;
    const next = payload.phase;
    const previous = this.phase;
    this.phase = next;
    if (next === previous) return;
    this.shadowDirty = true;
    // Fresh match or back to the menu: drop leftover kicks/tracers and level the
    // camera. Resuming from pause keeps everything exactly where it was.
    if (next === 'menu' || (next === 'playing' && previous !== 'paused')) {
      this.motion.reset();
      this.effects.reset();
    }
  };

  private readonly onMatchStarted = (): void => {
    this.motion.reset(); this.effects.reset(); this.view.equip(); this.shadowDirty = true;
  };

  private readonly onWindowResize = (): void => this.resize();

  private readonly onMotionPreference = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches;
  };

  private readonly onContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    try {
      this.world.forgetEnvironment();
      this.view.setEnvironment(null);
    } catch (error) {
      console.warn('[GRÅBOX] Could not release rendering resources on context loss.', error);
    }
  };

  private readonly onContextRestored = (): void => {
    this.contextLost = false;
    try {
      // Three rebuilds its GL caches on restore; canvas textures (nameplates,
      // glow sprites) are re-uploaded on first use.
      this.shadowDirty = true;
      this.renderer.shadowMap.needsUpdate = true;
      this.world.refreshEnvironment(this.renderer);
      this.view.setEnvironment(this.world.scene.environment);
    } catch (error) {
      console.warn('[GRÅBOX] Could not restore rendering resources after context restore.', error);
    }
  };

  private resize(): void {
    if (this.disposed) return;
    const w = Math.max(1, Math.round(this.canvas.clientWidth || window.innerWidth || 1));
    const h = Math.max(1, Math.round(this.canvas.clientHeight || window.innerHeight || 1));
    const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    if (w === this.cssWidth && h === this.cssHeight && dpr === this.pixelRatio) return;
    this.cssWidth = w; this.cssHeight = h; this.pixelRatio = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.view.resize(w / h);
  }

  private fail(error: unknown): void {
    if (this.failed) return;
    this.failed = true;
    const message = error instanceof Error ? error.message : String(error);
    console.error('[GRÅBOX] Render error — drawing was stopped.', error);
    try {
      window.dispatchEvent(new CustomEvent('grabox:render-error', { detail: { message } }));
    } catch {
      /* CustomEvent saknas i någon mycket gammal miljö; felet är redan loggat. */
    }
  }

  /** Draw one frame for the simulated world. Safe to call every rAF. */
  render(frame: RenderFrame): void {
    if (this.disposed || this.failed) return;
    this.resize();
    if (this.contextLost) return;
    if (!frame || !frame.player) return;

    const now = performance.now();
    let dt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.05);

    const playing = this.phase === 'playing';
    if (playing) this.animTime += dt;
    // Menu ambience keeps drifting; pause/ended freeze the world clock.
    if (playing || this.phase === 'menu') this.worldTime += dt;

    try {
      const motion = this.motion.update(frame, dt, playing, this.reducedMotion);
      this.camera.position.set(motion.x, motion.y, motion.z);
      this.camera.rotation.set(motion.pitch, motion.yaw, motion.roll);
      if (Math.abs(this.lastFov - motion.fov) > 0.004) {
        this.lastFov = motion.fov;
        this.camera.fov = motion.fov;
        this.camera.updateProjectionMatrix();
      }

      // Bots + effects animate only while playing (dt = 0 freezes them).
      const animDt = playing ? dt : 0;
      this.stage.update(frame.bots ?? [], animDt, this.animTime, this.camera);
      this.effects.update(animDt, this.camera);

      const viewVisible = playing && frame.playerAlive !== false;
      const input: ViewModelInput = {
        bobPhase: motion.pose.bobPhase, bobAmount: motion.pose.bobAmount,
        swayX: motion.pose.swayX, swayY: motion.pose.swayY, kick: motion.pose.kick,
        weaponId: frame.weaponId,
        ads: clamp(motion.ads, 0, 1),
        sprint: clamp(motion.sprint, 0, 1),
        reload: typeof frame.reload === 'number' && Number.isFinite(frame.reload) ? frame.reload : -1,
        crouch: clamp(frame.stance?.crouchAmount ?? 0, 0, 1),
        fireKick: this.effects.fireKick,
        muzzleFlash: this.effects.muzzleFlash,
      };
      this.view.update(this.animTime, input, viewVisible);

      // Moving-soldier shadow cadence: every frame on small maps, 30 Hz on
      // 2048/4096 maps, plus forced refreshes after phase changes/restores.
      this.frameIndex += 1;
      const refreshShadows =
        this.shadowDirty || (playing && (this.shadowStride <= 1 || this.frameIndex % this.shadowStride === 0));
      if (refreshShadows) {
        this.renderer.shadowMap.needsUpdate = true;
        this.shadowDirty = false;
      }

      // World pass, then the first-person viewmodel over it.
      this.world.update(this.worldTime);
      this.renderer.clear(true, true, true);
      this.renderer.render(this.world.scene, this.camera);
      if (viewVisible) {
        this.renderer.clearDepth();
        this.renderer.render(this.view.scene, this.view.camera);
      }
    } catch (error) {
      this.fail(error);
    }
  }

  /** Read-only viewmodel diagnostics for browser QA (`window.__GRABOX__`). */
  getViewModelDebug(): ViewModelDebug {
    return { ...this.view.debug };
  }

  /** Read-only pooled combat-FX diagnostics (casings, decals, tracers). */
  getCombatFxDebug(): {
    casings: number;
    casingsCapacity: number;
    decals: number;
    decalsCapacity: number;
    tracers: number;
  } {
    return { ...this.effects.diagnostics };
  }

  /** Release all GPU resources, listeners and observers. Idempotent. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const cleanup of this.cleanups) cleanup();
    this.cleanups.length = 0;
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('resize', this.onWindowResize);
    this.resizeObserver?.disconnect();
    this.motionQuery?.removeEventListener('change', this.onMotionPreference);

    const release = (label: string, fn: () => void): void => {
      try { fn(); } catch (error) { console.warn(`[GRÅBOX] Could not clean up ${label}.`, error); }
    };
    // Effects and bots first (they leave the world scene), then viewmodel,
    // world (which clears the scene) and finally WebGL.
    release('effects', () => this.effects.dispose());
    release('bots', () => this.stage.dispose());
    release('viewmodel', () => this.view.dispose());
    release('world', () => this.world.dispose());
    release('WebGL', () => this.renderer.dispose());
  }
}
