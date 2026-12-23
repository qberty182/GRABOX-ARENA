/**
 * GRÅBOX — sporadiska fiskmåsar över hamnen.
 *
 * En liten, tidsstyrd algörning ovanpå vind-/havsbädden: en ensam mås var
 * 6–15:e sekund, ibland följd av en andra efter ett kort svar. Ljudet spelas
 * genom samma provbank/master/reverb som resten av spelet och tystnar direkt
 * när matchen pausas eller slutar. Inga loopar och inga ljud före CTA-klicket –
 * `play`-callbacken gör inget när ljudkontexten inte är igång.
 */

type PlayGull = (gain: number, rate: number) => void;

export class GullAmbience {
  private readonly play: PlayGull;
  private timer: number | null = null;
  private active = false;
  private disposed = false;

  constructor(play: PlayGull) {
    this.play = play;
  }

  get running(): boolean {
    return this.active && this.timer !== null;
  }

  setActive(on: boolean): void {
    if (this.disposed || this.active === on) return;
    this.active = on;
    this.clear();
    if (on) this.arm(3.6 + Math.random() * 4.2, false);
  }

  dispose(): void {
    this.disposed = true;
    this.active = false;
    this.clear();
  }

  private clear(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private arm(seconds: number, followUp: boolean): void {
    this.clear();
    if (!this.active || this.disposed) return;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.active || this.disposed) return;
      this.fire();
      if (followUp) this.arm(0.9 + Math.random() * 0.9, false);
      else this.arm(6.2 + Math.random() * 8.6, Math.random() < 0.34);
    }, Math.max(0.2, seconds) * 1000);
  }

  private fire(): void {
    try {
      this.play(0.55 + Math.random() * 0.34, 0.88 + Math.random() * 0.22);
    } catch {
      /* en trasig mås får aldrig störa spelet */
    }
  }
}
