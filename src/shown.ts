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
  /** Die eigene Welt läuft gerade vor, niemand sieht oder hört dabei zu. */
  get eilt(): boolean {
    return this.vor;
  }
  private vor = false;
  /** Lässt die eigene Welt etwa `ms` lang so viel weiterlaufen, wie sich rechnen lässt, höchstens bis `bis` zutrifft. */
  eile(ms: number, bis?: () => boolean): void {
    if (this.now !== this.own) return;
    this.vor = true;
    // Die Uhr bleibt dabei stehen: Wer mittags kommt, soll mittags ankommen.
    const { own } = this, { dayRate } = own;
    own.dayRate = 0;
    for (const end = performance.now() + ms; performance.now() < end && !bis?.(); ) own.step(1 / 30);
    own.dayRate = dayRate;
    this.vor = false;
  }
  /** Lässt die vergangene Zeit in der gezeigten Welt vergehen. */
  advance(dt: number): void {
    const w = this.now, { turn } = this;
    if (w === this.own) return w.advance(dt);
    this.rest = Math.min(this.rest + dt, 0.25);
    // Auf den nächsten Schritt gerundet: Bei 60 und 120 Hz liegt die Bildzeit genau auf der Grenze, und jede Ungenauigkeit der Uhr ergäbe sonst mal keinen, mal zwei Schritte.
    while (this.rest >= STEP / 2) {
      this.rest -= STEP;
      this.each?.(w);
      if (turn !== this.turn) return;
      w.step(STEP);
    }
  }
}
