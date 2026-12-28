import { clamp } from '../../core/math.ts';
import { griff } from '../../sim/griffe.ts';
import { FARBTOPF, RAD } from '../../sim/wunsch.ts';
import type { Source } from '../cabin/types.ts';
import { LEGS } from '../../sim/workshop.ts';
import { POT } from '../workshop-rooms.ts';
import { Neben } from './neben.ts';
import { daneben, schau, type Bühne } from './quelle.ts';

/*
 * Geschenk aussuchen: dicht vor dem Wunschrad. Jeder Tipp dreht es weiter, der Farbtopf links wechselt die Farbe.
 * Ist der Brief losgeflogen, folgt man dem goldenen Stern bis zur Haustür: gleich mit dem nächsten Tipp oder von selbst, sobald der Karton losrollt. Regeln in sim/wunsch.ts.
 */
const RADMITTE = { x: -72.9, z: 67.6 } as const;
/** In der Fabrik fährt man vor den Bändern mit, draußen etwas höher und weiter weg. */
const DRIN = { weit: 3.6, hoch: 0.7 } as const, DRAUSSEN = { weit: 4.6, hoch: 1.7 } as const;
const DUNKEL = 0.45;

export function amWunschrad(b: Bühne): Source {
  let folgt = false, da = false, wechsel = -1, neben = new Neben(), zuletzt = -1;
  return (w, out) => {
    const { wunsch } = w.workshop, hoch = b.hoch(), y = POT[1] + 0.75, dt = zuletzt < 0 ? 0 : clamp(w.time - zuletzt, 0, 0.1);
    zuletzt = w.time;
    // Wer kommt, während sein Geschenk unterwegs ist, will zum Geschenk.
    if (!da) [da, folgt] = [true, !!wunsch.gift];
    out.after = { x: RADMITTE.x, y, z: RADMITTE.z, yaw: 0, pitch: 0.05, dist: 20 };
    out.look = { side: 0.8, up: 0.4, down: 0.35 };
    if (wechsel >= 0 && w.time - wechsel > DUNKEL) [folgt, wechsel, neben] = [true, -1, new Neben()];
    if (folgt) {
      const { ort } = wunsch;
      if (!ort) return null;
      const drin = wunsch.gift?.state === 'werk';
      out.veil = neben.folge(b, out, ort, drin ? 0 : null, drin ? DRIN.weit : DRAUSSEN.weit, drin ? DRIN.hoch : DRAUSSEN.hoch, dt);
      if (drin) schau(out, ort.x, ort.y + DRIN.hoch, ort.z + DRIN.weit + (hoch ? 0.8 : 0), ort.x, ort.y, ort.z);
      out.after = { ...ort, yaw: 0.2, pitch: 0.4, dist: 16 };
      out.rat = 'Tipp auf dein Geschenk.';
      out.ziel = ort;
      out.tipp = () => {
        // Es freut sich: ein paar Funken und ein Glöckchen.
        for (let i = 0; i < 6; i++) b.puff(ort.x + 0.3 * Math.sin(i * 2.4), ort.y + 0.25, ort.z + 0.3 * Math.cos(i * 2.4), 0.1, 1, 0.8, 0.8, 0.5 * Math.sin(i * 2.4), 0.5 * Math.cos(i * 2.4), 0.6);
        b.klang('glöckchen', ort);
        return { ok: true, when: 'sofort', text: 'Es klingelt und funkelt.' };
      };
      return out;
    }
    // Ist der Brief gelesen und rollt der Karton los, geht man von selbst mit.
    if (wunsch.gift && wechsel < 0 && (wunsch.gift.state !== 'werk' || wunsch.gift.leg > LEGS.findIndex((l) => l.id === 'd1'))) wechsel = w.time;
    schau(out, RADMITTE.x + (hoch ? 0 : 0.15), y, RADMITTE.z + (hoch ? 5.3 : 3.5), RADMITTE.x - (hoch ? 0.1 : 0.05), y - 0.05, RADMITTE.z);
    out.veil = wechsel >= 0 ? clamp((w.time - wechsel) / (DUNKEL * 0.7)) : 0;
    out.rat = wunsch.gift ? 'Tipp noch einmal, dann gehst du mit.' : 'Tipp auf das Rad.';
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
