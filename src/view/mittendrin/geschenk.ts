import { clamp } from '../../core/math.ts';
import { griff } from '../../sim/griffe.ts';
import { FARBTOPF, RAD } from '../../sim/wunsch.ts';
import type { Source } from '../cabin/types.ts';
import { POT } from '../workshop-rooms.ts';
import { amGeschenk } from './paket.ts';
import { daneben, schau, type Bühne } from './quelle.ts';

/*
 * Geschenk aussuchen: dicht vor dem Wunschrad. Jeder Tipp dreht es weiter, der Farbtopf links wechselt die Farbe.
 * Steht das Rad, fliegt der Brief los, und man geht mit: gleich mit dem nächsten Tipp oder von selbst. Regeln in sim/wunsch.ts.
 */
const RADMITTE = { x: -72.9, z: 67.6 } as const;
const DUNKEL = 0.45;
/** So lange sieht man noch, dass der Wunsch losfliegt. */
const NACHSEHEN = 2.5;

export function amWunschrad(b: Bühne): Source {
  let mit: Source | null = null, da = false, seit = -1, wechsel = -1;
  return (w, out) => {
    const { wunsch } = w.workshop, hoch = b.hoch(), y = POT[1] + 0.75;
    // Wer kommt, während sein Geschenk unterwegs ist, will zum Geschenk.
    if (!da) [da, mit] = [true, wunsch.gift && amGeschenk(b)];
    if (wechsel >= 0 && w.time - wechsel > DUNKEL) mit ??= amGeschenk(b);
    if (mit) return mit(w, out);
    out.after = { x: RADMITTE.x, y, z: RADMITTE.z, yaw: 0, pitch: 0.05, dist: 20 };
    out.look = { side: 0.8, up: 0.4, down: 0.35 };
    if (wunsch.gift) {
      if (seit < 0) seit = w.time;
      if (wechsel < 0 && w.time - seit > NACHSEHEN) wechsel = w.time;
    }
    schau(out, RADMITTE.x + (hoch ? 0 : 0.15), y, RADMITTE.z + (hoch ? 5.3 : 3.5), RADMITTE.x - (hoch ? 0.1 : 0.05), y - 0.05, RADMITTE.z);
    out.veil = wechsel >= 0 ? clamp((w.time - wechsel) / (DUNKEL * 0.7)) : 0;
    out.rat = wunsch.gift ? 'Dein Wunsch fliegt los! Tipp und flieg mit.' : 'Tipp auf das Rad.';
    out.ziel = { x: RADMITTE.x, y, z: RADMITTE.z };
    out.tipp = (s) => {
      if (wunsch.gift) {
        if (wechsel < 0) wechsel = w.time;
        return { ok: true, when: 'sofort', text: 'Los, hinterher!' };
      }
      const topf = daneben(s, POT[0], POT[1] + 0.3, POT[2], 0.42) < 0.03, a = b.bitte({ kind: 'berühren', thing: topf ? FARBTOPF : RAD });
      // Jedes fünfte Mal klingelt es dazu.
      if (a.ok && griff(w, RAD).mal % 5 === 0) b.klang('glöckchen', { x: RADMITTE.x, y, z: RADMITTE.z });
      return a;
    };
    return out;
  };
}
