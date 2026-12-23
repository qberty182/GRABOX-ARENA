import type { HudSnapshot, WeaponSlotInfo } from '../sim/types';
import type { UiRefs } from './dom';
import { el } from './dom-util';
import { clamp01, formatClock, formatRespawn } from './format';
import { ReloadIndicator } from './reload-indicator';

function setText(node: HTMLElement, value: string): void {
  if (node.textContent !== value) node.textContent = value;
}

function setWidth(node: HTMLElement, fraction: number): void {
  node.style.width = `${(clamp01(fraction) * 100).toFixed(1)}%`;
}

/**
 * HUD:ns presentationslogik. Läser uteslutande HudSnapshot (+ player:died/
 * respawned för omedelbar dödsfeedback) och diffar texter mot DOM.
 */
export class HudView {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly refs: UiRefs;
  private snapshot: HudSnapshot | null = null;
  private playing = false;
  private dead = false;
  private deadBy = '';
  private suppressDeath = false;
  private respawnIn = 0;
  private slotsSignature = '';
  private flashTimer: number | null = null;
  private hitFlash = false;
  private hurt = 0;
  private readonly reload: ReloadIndicator;

  constructor(doc: Document, refs: UiRefs) {
    this.doc = doc;
    this.win = doc.defaultView ?? window;
    this.refs = refs;
    this.reload = new ReloadIndicator(doc, refs);
  }

  setPlaying(playing: boolean): void {
    this.playing = playing;
    if (!playing) this.reload.clearComplete();
    this.applyDeath();
    this.applyAliveVisibility();
  }

  setSnapshot(snapshot: HudSnapshot): void {
    this.snapshot = snapshot;
    if (snapshot.alive) {
      this.dead = false;
      this.suppressDeath = false;
    } else if (!this.suppressDeath) {
      this.dead = true;
    }
    this.respawnIn = snapshot.respawnIn;
    this.render(snapshot);
  }

  /** player:died – visa dödsöverlägget direkt, redan innan nästa snapshot. */
  onDied(respawnIn: number, byName: string): void {
    this.dead = true;
    this.deadBy = typeof byName === 'string' ? byName.trim() : '';
    this.respawnIn = respawnIn;
    this.suppressDeath = false;
    this.reload.clear();
    this.applyDeath();
    this.applyAliveVisibility();
  }

  /** player:respawned – dölj dödsöverlägget; hud:update är fortsatt sanningen. */
  onRespawned(): void {
    this.dead = false;
    this.suppressDeath = true;
    this.applyDeath();
    this.applyAliveVisibility();
  }

  /** weapon:reload-start – visa ringen direkt vid 0 % (20 Hz-snapshotet hinner inte med i ADS/scope). */
  onReloadStart(weaponId?: string): void {
    this.reload.clearComplete();
    if (this.playing && !this.dead) this.reload.start(weaponId);
  }
  /** weapon:reload-end – ringen bort + kort READY-puls; annars bara bort. */
  onReloadEnd(): void {
    if (this.playing && !this.dead) this.reload.end();
    else this.reload.hide();
  }
  /** Avbruten laddning (vapenbyte, död, paus): ringen bort direkt, ingen READY-puls. */
  onReloadAborted(): void { this.reload.hide(); }
  /** player:damaged – omedelbar röd kant + lätt skak; hud.hurt fortsätter sedan blekna. */
  onDamaged(health: number, maxHealth: number): void {
    const hud = this.refs.hud;
    const pct = clamp01(health / Math.max(1, maxHealth));
    this.hitFlash = true;
    hud.style.setProperty('--hit', '1');
    hud.classList.remove('is-hit');
    void hud.offsetWidth;
    hud.classList.add('is-hit');
    hud.classList.toggle('is-low', health > 0 && pct <= 0.3);
    this.applyVignette();
    if (this.flashTimer !== null) this.win.clearTimeout(this.flashTimer);
    this.flashTimer = this.win.setTimeout(() => {
      this.flashTimer = null;
      this.hitFlash = false;
      hud.style.setProperty('--hit', '0');
      hud.classList.remove('is-hit');
      this.applyVignette();
    }, 190);
  }

  /** match:started – nollställ transienta delar inför en ny match. */
  resetForMatch(killLimit: number, durationSeconds: number): void {
    this.clearFlash();
    this.reload.clear();
    this.dead = false;
    this.deadBy = '';
    this.suppressDeath = true;
    this.respawnIn = 0;
    this.slotsSignature = '';
    const r = this.refs;
    this.hurt = 0;
    r.hud.classList.remove('is-low');
    r.hud.style.setProperty('--hurt', '0');
    const limit = Math.max(1, Math.round(Number.isFinite(killLimit) ? killLimit : 25));
    setText(r.objective, `0 / ${limit} KILLS`);
    r.objective.dataset.kills = '0';
    r.objective.dataset.limit = String(limit);
    r.killBar.setAttribute('aria-valuemax', String(limit));
    r.killBar.setAttribute('aria-valuenow', '0');
    setWidth(r.killFill, 0);
    setText(r.timer, formatClock(durationSeconds));
    r.timer.classList.remove('is-urgent');
    const max = this.snapshot ? Math.max(1, Math.round(this.snapshot.maxHealth)) : 100;
    setText(r.healthValue, String(max));
    setText(r.healthMax, String(max));
    setWidth(r.healthFill, 1);
    setText(r.healthState, 'STABLE');
    this.applyDeath();
    this.applyAliveVisibility();
    this.applyVignette();
  }

  dispose(): void {
    this.clearFlash();
    this.reload.dispose();
  }

  private isAlive(): boolean {
    if (this.dead) return false;
    if (this.suppressDeath) return true;
    return this.snapshot ? this.snapshot.alive : true;
  }

  private applyDeath(): void {
    const r = this.refs;
    const alive = this.isAlive();
    const visible = this.playing && !alive && !this.suppressDeath;
    r.deathScreen.hidden = !visible;
    r.hud.dataset.alive = alive ? 'true' : 'false';
    setText(r.deathBy, this.deadBy.length > 0 ? this.deadBy : 'UNKNOWN');
    setText(r.respawnTimer, formatRespawn(this.respawnIn));
  }

  private applyAliveVisibility(): void {
    const r = this.refs;
    const s = this.snapshot;
    const alive = this.isAlive();
    const adsHidden = s ? s.adsProgress > 0.2 : false;
    const scopeActive = !!s && alive && s.scope === true && s.adsProgress > 0.55;
    r.scopeOverlay.hidden = !scopeActive;
    r.crosshair.hidden = !alive || adsHidden || scopeActive;
    if (alive && s) {
      const stance = s.crouching ? 'CROUCH' : s.sprinting ? 'SPRINT' : '';
      setText(r.stance, stance);
      r.stance.hidden = stance.length === 0;
    } else {
      r.stance.hidden = true;
    }
  }

  private render(s: HudSnapshot): void {
    const r = this.refs;
    const alive = this.isAlive();

    // --- Hälsa ---
    const max = Math.max(1, s.maxHealth);
    const health = Math.max(0, Math.min(s.maxHealth, s.health));
    const pct = clamp01(health / max);
    setText(r.healthValue, String(Math.max(0, Math.round(health))));
    setText(r.healthMax, String(Math.round(max)));
    setWidth(r.healthFill, pct);
    r.healthBar.setAttribute('aria-valuemax', String(Math.round(max)));
    r.healthBar.setAttribute('aria-valuenow', String(Math.max(0, Math.round(health))));
    const low = alive && pct <= 0.3;
    r.hud.classList.toggle('is-low', low);
    this.hurt = clamp01(s.hurt);
    r.hud.style.setProperty('--hurt', this.hurt.toFixed(2));
    let healthState = 'STABLE';
    if (!alive) healthState = 'DOWN';
    else if (low) healthState = 'CRITICAL';
    else if (s.health < s.maxHealth) healthState = s.hurt <= 0.12 ? 'REGENERATING' : 'DAMAGED';
    setText(r.healthState, healthState);

    // --- Mål & timer ---
    setText(r.timer, formatClock(s.timeRemaining));
    r.timer.classList.toggle('is-urgent', alive && s.timeRemaining > 0 && s.timeRemaining <= 30);
    const kills = Math.max(0, Math.round(s.playerKills));
    const limit = Math.max(1, Math.round(s.killLimit));
    setText(r.objective, `${kills} / ${limit} KILLS`);
    r.objective.dataset.kills = String(kills);
    r.objective.dataset.limit = String(limit);
    r.killBar.setAttribute('aria-valuemax', String(limit));
    r.killBar.setAttribute('aria-valuenow', String(Math.min(kills, limit)));
    setWidth(r.killFill, kills / limit);
    setText(r.rank, `#${Math.max(1, Math.round(s.playerRank))}`);

    // --- Vapen & ammo ---
    setText(r.weaponName, s.weaponName);
    setText(r.weaponRole, s.weaponRole);
    setText(r.weaponMode, s.weaponMode);
    const mag = Math.max(0, Math.trunc(s.ammoMag));
    setText(r.ammoMag, String(mag));
    setText(r.ammoReserve, String(Math.max(0, Math.trunc(s.ammoReserve))));
    setText(r.magazineSize, String(Math.max(0, Math.trunc(s.magazineSize))));
    const reloading = s.reloading === true;
    const empty = mag <= 0 && !reloading;
    const ammoState = reloading ? 'RELOADING…' : empty ? 'EMPTY · R' : '';
    setText(r.ammoState, ammoState);
    r.ammoState.hidden = ammoState.length === 0;
    r.ammoState.classList.toggle('is-reload', reloading);
    r.weaponPanel.classList.toggle('is-empty', mag <= 0);
    r.weaponPanel.classList.toggle('is-reloading', reloading);
    r.reloadWrap.hidden = !reloading;
    const progress = clamp01(s.reloadProgress);
    setWidth(r.reloadFill, progress);
    r.reloadTrack.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
    this.reload.update(reloading && alive, progress, s.weaponId);
    this.renderSlots(Array.isArray(s.slots) ? s.slots : []);

    // --- State-attribut för CSS/QA ---
    r.hud.dataset.ads = s.ads ? 'true' : 'false';
    r.hud.dataset.reloading = reloading ? 'true' : 'false';
    r.hud.dataset.sprinting = s.sprinting ? 'true' : 'false';
    r.hud.dataset.crouching = s.crouching ? 'true' : 'false';
    r.hud.dataset.weapon = s.weaponId;

    // --- Crosshair: gapet styrs av spridningen i px ---
    const spread = Number.isFinite(s.spreadPx) ? Math.max(2, Math.min(64, s.spreadPx)) : 8;
    r.crosshair.style.setProperty('--spread', `${Math.round(spread * 100) / 100}px`);

    this.applyDeath();
    this.applyAliveVisibility();
    this.applyVignette();
  }

  private renderSlots(slots: readonly WeaponSlotInfo[]): void {
    const signature = slots
      .map((slot) => `${slot.slot}:${slot.id}:${slot.shortName}:${slot.active ? 1 : 0}`)
      .join('|');
    if (signature === this.slotsSignature) return;
    this.slotsSignature = signature;
    const fragment = this.doc.createDocumentFragment();
    for (const slot of slots) {
      const item = el(this.doc, 'li', 'slot');
      item.dataset.slot = String(slot.slot);
      item.dataset.weapon = slot.id;
      item.dataset.active = slot.active ? 'true' : 'false';
      if (slot.active) {
        item.classList.add('is-active');
        item.setAttribute('aria-current', 'true');
      }
      item.append(
        el(this.doc, 'span', 'slot__key', String(slot.slot + 1)),
        el(this.doc, 'span', 'slot__name', slot.shortName),
      );
      fragment.append(item);
    }
    this.refs.weaponSlots.replaceChildren(fragment);
  }

  private clearFlash(): void {
    if (this.flashTimer !== null) {
      this.win.clearTimeout(this.flashTimer);
      this.flashTimer = null;
    }
    this.hitFlash = false;
    const hud = this.refs.hud;
    hud.style.setProperty('--hit', '0');
    hud.classList.remove('is-hit');
    this.applyVignette();
  }

  /** Vignetten syns bara när den behövs: träff, pågående hurt eller låg hälsa. */
  private applyVignette(): void {
    const low = this.refs.hud.classList.contains('is-low');
    this.refs.damageVignette.hidden = !(this.hitFlash || this.hurt > 0.015 || low);
  }
}
