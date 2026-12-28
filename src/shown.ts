import type { World } from './sim/world.ts';

/** Feste Schritte einer fremden Welt in Sekunden: fein genug, dass bei jeder Bildrate nichts ruckelt, und immer gleich, damit jeder Lauf gleich ausgeht. */
const STEP = 1 / 120;

/**
 * Welche Welt gezeigt wird, steht nur hier. Wer eine Welt über das laufende Bild hinaus braucht, fragt jedes Mal neu,
 * statt sie oder ihre Leute, Züge und Autos festzuhalten; alle anderen bekommen sie je Bild gereicht.
 */
export class Shown {
  /** Die Welt des Nutzers. Nur sie wird gespeichert, und sie steht still, solange eine andere gezeigt wird. */
  readonly own: World;
  private now: World;
  private each: ((w: World) => void) | undefined;
  private rest = 0;
  private turn = 0;

  constructor(own: World) {
    this.own = this.now = own;
  }
  get world(): World {
    return this.now;
  }
  /** Zeigt eine andere Welt, mit `shown.own` wieder die eigene. `each` läuft vor jedem Schritt einer fremden Welt, bis zum nächsten `show`. */
  show(w: World, each?: (w: World) => void): void {
    this.now = w;
    this.each = each;
    this.rest = 0;
    this.turn++;
  }
  /** Lässt die vergangene Zeit in der gezeigten Welt vergehen. */
  advance(dt: number): void {
    const w = this.now, { turn } = this;
    if (w === this.own) return w.advance(dt);
    this.rest = Math.min(this.rest + dt, 0.25);
    while (this.rest >= STEP) {
      this.rest -= STEP;
      this.each?.(w);
      if (turn !== this.turn) return;
      w.step(STEP);
    }
  }
}
