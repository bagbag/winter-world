import { Loop } from '../kit.ts';
import type { Scape, Voice } from '../scape.ts';
import type { TakeName } from '../takes.ts';

/** Was unter einer Einstellung liegt, wo in der Welt keine Quelle dafür steht: Wind in den Seiten, Feuer hinter der Kamera. `tief`: Tiefpass in Hz */
export type Grund = readonly [take: TakeName, laut: number, tempo?: number, tief?: number];

/** Leise Dauerklänge. Nennt die nächste Einstellung denselben, läuft er durch. */
export class Untergrund {
  private readonly scape: Scape;
  private will: readonly Grund[] = [];
  private readonly da = new Map<TakeName, { readonly stimme: Voice; readonly loop: Loop }>();
  constructor(scape: Scape) {
    this.scape = scape;
  }
  stelle(will: readonly Grund[]): void {
    this.will = will;
    for (const [take, { stimme }] of this.da) if (!will.some(([n]) => n === take)) {
      this.scape.close(stimme, 0.35);
      this.da.delete(take);
    }
  }
  tick(now: number): void {
    for (const [take, laut, tempo = 1, tief = 2400] of this.will) {
      let q = this.da.get(take);
      if (!q) {
        const stimme = this.scape.roomVoice(1, 0, 9000, 0.2, 'raum');
        this.da.set(take, (q = { stimme, loop: new Loop(stimme.strip, take, { type: 'lowpass', frequency: tief }) }));
      }
      q.loop.set(now, laut, tempo, 0.6);
      q.loop.tune(now, tief);
    }
  }
}
