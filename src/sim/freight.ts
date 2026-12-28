import type { Line } from './line.ts';

/** Waren des Langen Samstags in der Reihenfolge seiner Wagen, siehe CONSISTS in view/rolling/fleet.ts, und wo sie geladen werden */
export const GOODS = [
  { good: 'holz', from: 'ort:span' }, { good: 'salz', from: 'ort:oberputz' }, { good: 'papier', from: 'ort:eselsohr' }, { good: 'mehl', from: 'ort:masche' }, { good: 'glas', from: 'ort:glutwinkel' },
] as const;
export type SavedFreight = { readonly wagon: readonly number[]; readonly pile: readonly number[] };

const HALL = 'ort:kragenknopf';
/** In diesen Sekunden des Halts wird umgeladen, davor und danach steht der Zug still. */
const FROM = 2, TILL = 12;
/** So viel nimmt der Päckchenzug je Sekunde seines Halts mit, gut die Hälfte eines Stapels. Danach lohnt sich der nächste Halt erst nach einer neuen Lieferung, und die Päckchen der Stadt kommen kaum später an. */
const AWAY = 0.065;
const LEAST = 0.1;

/** Fracht des Rings, alles von 0 bis 1. Nur zu sehen, sie hält keinen Zug auf und fehlt niemandem. */
export class Freight {
  /** Füllstand je Wagen und Höhe des Stapels in der Umladehalle, beide in der Reihenfolge von GOODS */
  readonly wagon: number[] = GOODS.map(() => 1);
  readonly pile: number[] = GOODS.map((_, i) => 0.3 + 0.07 * i);

  /** Es liegt so viel in der Halle, dass sich ein Halt lohnt. */
  get ready(): boolean {
    return this.pile.some((p) => p > 0.6);
  }
  /** `leaving`: Der Päckchenzug steht gerade an der Halle. */
  step(dt: number, line: Line, leaving: boolean): void {
    if (leaving) this.pile.forEach((p, i) => (this.pile[i] = Math.max(Math.min(p, LEAST), p - AWAY * dt)));
    const train = line.vehicles.find((v) => v.id === 'fahrzeug:samstag');
    if (train?.state !== 'hält' || train.timer < FROM || train.timer > TILL) return;
    const place = line.stopOf(train)?.place, some = dt / (TILL - FROM);
    GOODS.forEach(({ from }, i) => {
      if (place === from) this.wagon[i] = Math.min(1, this.wagon[i]! + some);
      if (place !== HALL) return;
      const move = Math.min(some, this.wagon[i]!, 1 - this.pile[i]!);
      this.wagon[i]! -= move;
      this.pile[i]! += move;
    });
  }
  save(): SavedFreight {
    return { wagon: [...this.wagon], pile: [...this.pile] };
  }
  /** Übernimmt nur einen vollständigen Stand, sonst bleibt alles, wie es ist. */
  load(s: SavedFreight): void {
    if (![s.wagon, s.pile].every((l) => Array.isArray(l) && l.length === GOODS.length && l.every((v) => typeof v === 'number' && v >= 0 && v <= 1))) return;
    s.wagon.forEach((v, i) => (this.wagon[i] = v));
    s.pile.forEach((v, i) => (this.pile[i] = v));
  }
}
