import type { AnnouncerLineId } from './announcer-lines';
import type { AnnouncerFinalSixty, AnnouncerPhase } from './announcer-types';

/**
 * GRÅBOX — headless bookkeeping for the announcer: priority queue, cooldown
 * gate, named timers, tolerant HUD reading and the pure match tracker (streak,
 * strict lead, final 60 s). The tracker returns line ids to request; nothing
 * here knows about audio, DOM or the game loop.
 */

export interface AnnouncerPendingEntry {
  readonly lineId: AnnouncerLineId;
  readonly priority: number;
  /** Absolute time (same clock as `now()`) at which the request expires. */
  readonly expiresAt: number;
  /** Monotonic insertion order used as the FIFO tie-breaker. */
  readonly seq: number;
}

export type AnnouncerEnqueueResult = 'added' | 'duplicate' | 'full' | 'expired';

export class AnnouncerQueue {
  private readonly items: AnnouncerPendingEntry[] = [];
  private readonly maxSize: number;
  private nextSeq = 0;

  constructor(maxSize: number) {
    this.maxSize = maxSize;
  }

  get size(): number {
    return this.items.length;
  }

  /** Drop every entry whose TTL has elapsed (`now >= expiresAt`). */
  prune(now: number): number {
    let removed = 0;
    for (let index = this.items.length - 1; index >= 0; index -= 1) {
      const entry = this.items[index];
      if (entry && now >= entry.expiresAt) {
        this.items.splice(index, 1);
        removed += 1;
      }
    }
    return removed;
  }

  has(lineId: AnnouncerLineId): boolean {
    return this.items.some((entry) => entry.lineId === lineId);
  }

  /** Highest priority, oldest first. */
  peek(): AnnouncerPendingEntry | undefined {
    return this.items[0];
  }

  shift(): AnnouncerPendingEntry | undefined {
    return this.items.shift();
  }

  ids(now: number): AnnouncerLineId[] {
    this.prune(now);
    return this.items.map((entry) => entry.lineId);
  }

  /**
   * A duplicate line id is ignored. When full, the lowest-priority entry is
   * evicted only if the newcomer is strictly more important; an equal-priority
   * newcomer is the newest FIFO entry and is therefore the one dropped.
   */
  enqueue(lineId: AnnouncerLineId, priority: number, expiresAt: number, now: number): AnnouncerEnqueueResult {
    this.prune(now);
    if (now >= expiresAt) return 'expired';
    if (this.has(lineId)) return 'duplicate';
    if (this.items.length >= this.maxSize) {
      const worst = this.items[this.items.length - 1];
      if (!worst || priority <= worst.priority) return 'full';
      this.items.pop();
    }
    const entry: AnnouncerPendingEntry = { lineId, priority, expiresAt, seq: this.nextSeq };
    this.nextSeq += 1;
    let index = 0;
    while (index < this.items.length && (this.items[index]?.priority ?? 0) >= priority) index += 1;
    this.items.splice(index, 0, entry);
    return 'added';
  }

  removeWhere(predicate: (entry: AnnouncerPendingEntry) => boolean): number {
    let removed = 0;
    for (let index = this.items.length - 1; index >= 0; index -= 1) {
      const entry = this.items[index];
      if (entry && predicate(entry)) {
        this.items.splice(index, 1);
        removed += 1;
      }
    }
    return removed;
  }

  clear(): void {
    this.items.length = 0;
  }
}

export class CooldownGate {
  private readonly until = new Map<string, number>();

  /** True while a line in `group` must not start yet. */
  isCooling(group: string, now: number): boolean {
    return now < (this.until.get(group) ?? 0);
  }

  /** Called when a line actually starts (or is consumed silently). */
  start(group: string, cooldownMs: number, now: number): void {
    if (cooldownMs > 0) this.until.set(group, now + cooldownMs);
  }

  reset(): void {
    this.until.clear();
  }
}

export type AnnouncerTimerKind = 'end' | 'fade' | 'gap';
const TIMER_KINDS = ['end', 'fade', 'gap'] as const;

/** Tre namngivna timers (röstslut, fade, gap) med injicerbar klocka. */
export class AnnouncerTimers {
  private readonly setFn: (fn: () => void, ms: number) => unknown;
  private readonly clearFn: (handle: unknown) => void;
  private readonly handles: Record<AnnouncerTimerKind, unknown> = { end: null, fade: null, gap: null };

  constructor(setFn: (fn: () => void, ms: number) => unknown, clearFn: (handle: unknown) => void) {
    this.setFn = setFn;
    this.clearFn = clearFn;
  }

  arm(kind: AnnouncerTimerKind, ms: number, fn: () => void): void {
    this.clear(kind);
    try {
      const handle = this.setFn(() => {
        this.handles[kind] = null;
        try { fn(); } catch { /* ignorera */ }
      }, Math.max(0, ms));
      this.handles[kind] = handle ?? null;
    } catch { this.handles[kind] = null; }
  }

  clear(kind: AnnouncerTimerKind): void {
    const handle = this.handles[kind];
    this.handles[kind] = null;
    if (handle === null || handle === undefined) return;
    try { this.clearFn(handle); } catch { /* ignorera */ }
  }

  clearAll(): void {
    for (const kind of TIMER_KINDS) this.clear(kind);
  }
}

export interface LeaderReading {
  readonly playerKills: number;
  readonly bestOther: number;
}

/**
 * Läs spelarens och övrigas kills ur HUD:en. `playerKills` används om det är
 * ett giltigt tal, annars spelarens rad i `standings`. Ogiltiga rader ignoreras.
 */
export function readLeader(raw: { readonly playerKills?: unknown; readonly standings?: unknown }): LeaderReading | null {
  const standings: unknown = raw.standings;
  let bestOther = 0;
  let fromStandings: number | null = null;
  if (Array.isArray(standings)) {
    for (const entry of standings) {
      if (!entry || typeof entry !== 'object') continue;
      const kills = (entry as { kills?: unknown }).kills;
      if (typeof kills !== 'number' || !Number.isFinite(kills) || kills < 0) continue;
      if ((entry as { isPlayer?: unknown }).isPlayer === true) {
        if (fromStandings === null) fromStandings = kills;
      } else {
        bestOther = Math.max(bestOther, kills);
      }
    }
  }
  const stated = raw.playerKills;
  const playerKills = typeof stated === 'number' && Number.isFinite(stated) && stated >= 0 ? stated : fromStandings;
  if (playerKills === null) return null;
  return { playerKills, bestOther };
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Ren matchlogik: matchstart/slut, killstreak 3/5, strikt ledning (första HUD =
 * baslinje) och final-60 (en gång, bara om matchen startade > 60 s). Metoderna
 * returnerar lineIds att köa — de vet inget om volym, cooldown eller kö.
 */
export class AnnouncerMatchTracker {
  phase: AnnouncerPhase = 'idle';
  streak = 0;
  private leadInit = false;
  private wasLeader = false;
  private finalEligible = false;
  private finalFired = false;
  private lastTime = 0;

  get active(): boolean {
    return this.phase === 'active';
  }

  /** null = ingen HUD-baslinje ännu. */
  get leader(): boolean | null {
    return this.leadInit ? this.wasLeader : null;
  }

  get finalSixty(): AnnouncerFinalSixty {
    return this.finalFired ? 'fired' : this.finalEligible ? 'armed' : 'inactive';
  }

  /** Ny match; ogiltig/saknad duration tolkas som 0 (final-60 kan då aldrig trigga). */
  start(durationSeconds: unknown): void {
    const raw = finiteNumber(durationSeconds);
    const duration = raw !== null && raw > 0 ? raw : 0;
    this.phase = 'active';
    this.streak = 0;
    this.leadInit = false;
    this.wasLeader = false;
    this.finalEligible = duration > 60;
    this.finalFired = false;
    this.lastTime = duration;
  }

  reset(): void {
    this.phase = 'idle';
    this.streak = 0;
    this.leadInit = false;
    this.wasLeader = false;
    this.finalEligible = false;
    this.finalFired = false;
    this.lastTime = 0;
  }

  /** true = övergången till ended gjordes; false om redan ended (dubblett ignoreras). */
  end(): boolean {
    if (this.phase === 'ended') return false;
    this.phase = 'ended';
    return true;
  }

  /** Läs HUD: uppdaterar final-60/ledare och returnerar eventuella triggers i ordning. */
  hud(state: { readonly timeRemaining?: unknown; readonly playerKills?: unknown; readonly standings?: unknown } | null | undefined): AnnouncerLineId[] {
    const triggers: AnnouncerLineId[] = [];
    if (this.phase !== 'active' || !state || typeof state !== 'object') return triggers;
    try {
      const time = finiteNumber(state.timeRemaining);
      if (time !== null) {
        if (this.finalEligible && !this.finalFired && this.lastTime > 60 && time <= 60 && time > 0) {
          this.finalFired = true;
          triggers.push('final-60');
        }
        this.lastTime = time;
      }
      const lead = readLeader(state);
      if (!lead) return triggers;
      // Strikt ledning: delad ledning räknas som icke-ledare. Första HUD = baslinje.
      const isLeader = lead.playerKills > 0 && lead.playerKills > lead.bestOther;
      if (!this.leadInit) {
        this.leadInit = true;
        this.wasLeader = isLeader;
        return triggers;
      }
      if (isLeader !== this.wasLeader) {
        this.wasLeader = isLeader;
        triggers.push(isLeader ? 'lead-taken' : 'lead-lost');
      }
    } catch {
      /* ignorera */
    }
    return triggers;
  }

  /** Ökar streak; returnerar killstreak-3/5 vid exakt 3/5 kills, annars null. */
  kill(): AnnouncerLineId | null {
    if (this.phase !== 'active') return null;
    this.streak += 1;
    if (this.streak === 3) return 'killstreak-3';
    if (this.streak === 5) return 'killstreak-5';
    return null;
  }

  died(): void {
    if (this.phase === 'active') this.streak = 0;
  }

  /** low-ammo när 0 < ammoMag <= max(1, floor(magazineSize * 0.2)); ogiltiga tal ignoreras. */
  weaponFired(ammoMag: unknown, magazineSize: unknown): AnnouncerLineId | null {
    if (this.phase !== 'active') return null;
    const ammo = finiteNumber(ammoMag);
    const size = finiteNumber(magazineSize);
    if (ammo === null || size === null || ammo <= 0 || size <= 0) return null;
    return ammo <= Math.max(1, Math.floor(size * 0.2)) ? 'low-ammo' : null;
  }

  weaponEmpty(): AnnouncerLineId | null {
    return this.phase === 'active' ? 'low-ammo' : null;
  }
}
