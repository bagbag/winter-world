import { BIRDS, type Bird } from '../sim/flock.ts';
import type { World } from '../sim/world.ts';
import type { Scape, Voice } from './scape.ts';

/** Flügelschläge, wenn der Vogelschwarm auffliegt: jeder Vogel in dem Augenblick, in dem er seinen Sitz verlässt. */
export class Schwarm {
  private readonly scape: Scape;
  private readonly vogel: Bird = { x: 0, y: 0, z: 0, heading: 0, flying: false, over: false, way: 0 };
  /** Wer beim letzten Mal schon flog oder angekommen war */
  private readonly fort = new Set<number>();
  private aufbruch: number | null = null;
  private stimme: Voice | null = null;

  constructor(scape: Scape) {
    this.scape = scape;
  }
  tick(w: World, now: number): void {
    const { since } = w.flock;
    if (since !== this.aufbruch) {
      this.aufbruch = since;
      this.fort.clear();
      this.stimme = null;
    }
    if (since === null) return;
    const s = this.scape, stumm = !(s.regie?.darf('schwarm') ?? true);
    for (let i = 0; i < BIRDS; i++) {
      if (this.fort.has(i)) continue;
      const { x, y, z, flying, way } = w.flock.at(i, this.vogel);
      if (way <= 0) continue;
      this.fort.add(i);
      // Wer schon länger unterwegs ist, flog vor diesem Bild auf.
      if (stumm || !flying || way > 0.03) continue;
      const tempo = s.kit.rng.range(0.85, 1.3), stärke = s.kit.rng.range(0.7, 1);
      s.kit.fetch('flügel', { what: 'laut', art: 'flügel' }, now + 0.5, (b) => b && this.schlage(b, [x, y, z], stärke, tempo));
    }
  }
  /** Kurz nacheinander teilen sie sich einen Mischpultzug. */
  private schlage(b: AudioBuffer, at: readonly [number, number, number], stärke: number, tempo: number): void {
    const s = this.scape;
    if (!this.stimme || this.stimme.strip.tail < s.now) this.stimme = s.open({ at, near: 7, reach: 48, gain: 1 }, 'welt', true);
    if (!this.stimme) return;
    this.stimme.strip.play(b, s.now + 0.02, stärke, tempo);
    this.stimme.once = true;
  }
}
