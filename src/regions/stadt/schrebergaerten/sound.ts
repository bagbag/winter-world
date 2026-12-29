import { counted, mixed, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { Cue } from '../../../audio/cues.ts';
import type { Scape, Voice } from '../../../audio/scape.ts';
import type { SoundPlan } from '../../contract.ts';
import type { Bühne } from '../auftritte.ts';
import { bahngarten } from './bahn.ts';
import { ELEFANT, NIES, PRUST, TANZ } from './eisspiel.ts';
import { lage } from './index.ts';
import { FLIEGT, GARTENBAHN, flug } from './meisenzug.ts';
import { GEWUSEL, JE, REIHE, STÖSST, TIPPELT, ZWERGE } from './zwergenspiel.ts';

const yard = lage.find((l) => l.model === bahngarten)!.at;
/** Auch im Stand entweicht ein wenig Dampf. */
const steam = seldom('zisch', 0.05, [3, 9], [1.8, 2.2]);
const lid = [hours(11.5, 14), hours(17, 21)] as const;
/** Klang ab dem Beginn des Auftritts. Wer zu früh tippt, hört nur ein leises Klopfen: angenommen, aber noch nicht dran. */
const spielt = (b: Bühne, at: readonly [number, number, number], laut: (v: Voice, t: number, stufe: 0 | 1 | 2, s: Scape, ab: number) => void): Cue => (s, mal) => {
  const v = s.open({ at, near: 7, reach: 45, gain: 1 }, 'welt', true), a = b.durch(s.w, mal);
  if (!v) return;
  v.once = true;
  if (!a || a.ab > s.w.time) v.strip.hit('holz', s.now + 0.02, 0.15, 1.5);
  if (a) laut(v, s.now + 0.02 + a.ab - s.w.time, a.stufe, s, a.ab);
};
const zwerge = spielt(ZWERGE, [26.5, 0.8, 72], ({ strip }, t, stufe) => {
  // Getrappel, dann ein Ton wie ein Punkt: Keiner war es.
  for (let i = 0; i < 12; i++) strip.hit('schneeball', t + (i / 12) * GEWUSEL, 0.13, 1.5 + 0.25 * (i % 3));
  strip.tone('klangstab', 84, t + GEWUSEL, 0.16);
  if (stufe === 0) return void [79, 76].forEach((m, i) => strip.tone('fagott', m - 24, t + 1.9 + i * 0.12, 0.2, 0.08));
  if (stufe === 1) return void [72, 76, 79, 84].forEach((m, i) => strip.tone('klangstab', m, t + 0.3 + i * 0.1, 0.12));
  for (let i = 0; i < 7; i++) strip.hit('schneeball', t + TIPPELT + (i / 7) * (STÖSST - TIPPELT), 0.16, 1.7);
  REIHE.forEach((_, i) => strip.hit('holz', t + STÖSST + 0.2 + i * JE, 0.22, 1.7 - i * 0.05));
  strip.hit('wumms', t + STÖSST + 0.3 + REIHE.length * JE, 0.2, 1.6);
});
const elefant = spielt(ELEFANT, [20.35, 1.2, 72.2], ({ strip }, t, stufe, s) => {
  if (stufe === 0) {
    for (const ab of [0.35, 0.85]) for (let i = 0; i < 4; i++) strip.tone('flöte', 60 + i * 4, t + ab + i * 0.07, 0.13, 0.05);
    strip.tone('trompete', 65, t + PRUST.ab, 0.16, 0.5);
    for (let i = 0; i < 4; i++) strip.hit('zisch', t + PRUST.ab + i * 0.2, 0.16, 1.1 + i * 0.1);
    return void strip.hit('schneeball', t + PRUST.bis, 0.35, 0.9);
  }
  if (stufe === 1) {
    // Hum-ta im Takt der Füße
    for (let i = 0; TANZ.ab + (i + 0.5) * TANZ.takt < TANZ.bis - 0.2; i++) strip.tone('tuba', i % 2 ? 48 : 41, t + TANZ.ab + (i + 0.5) * TANZ.takt, 0.26, 0.12), strip.tone('piccolo', [84, 88, 91, 88, 86, 89, 93, 89][i % 8]!, t + TANZ.ab + (i + 1) * TANZ.takt, 0.07, 0.09);
    return void strip.hit('wumms', t + TANZ.bis + 0.35, 0.25, 1.2);
  }
  [0.05, 0.45, 0.85].forEach((ab, i) => strip.tone('trompete', 60 + i * 3, t + ab, 0.09, 0.2));
  s.kit.fetch('niesen', { what: 'laut', art: 'niesen' }, t + NIES.ab, (b) => b && strip.play(b, Math.max(s.now, t + NIES.ab - 0.05), 0.4, 0.8));
  strip.tone('trompete', 77, t + NIES.ab, 0.2, 0.25), strip.hit('eisriss', t + NIES.ab, 0.3, 1.2);
  for (let i = 0; i < 8; i++) strip.tone('flöte', 72 + i * 2, t + NIES.ab + i * 0.13, 0.1, 0.09), strip.tone('flöte', 86 - i * 2, t + NIES.ab + 1.2 + i * 0.13, 0.1, 0.09);
  strip.hit('wumms', t + NIES.landet, 0.4, 0.9);
});
const zug = spielt(GARTENBAHN, [-16.5, 1, 72], ({ strip }, t, stufe, s, ab) => {
  for (const d of [0, 0.3]) strip.hit('dampfpfeife', t + d, 0.1, 1.9);
  if (stufe < 2) return void Array.from({ length: stufe + 1 }, (_, i) => (strip.hit('meise', t + FLIEGT + i * 0.22, 0.25, 1), strip.hit('holz', t + FLIEGT + i * 0.22, 0.14, 1.8)));
  // Geflatter, solange sie ziehen; eine Leiter hinauf, wenn der Zug abhebt, und wieder hinunter.
  const { auf, ab: an } = flug(ab), hoch = t + auf - ab, da = t + an - ab;
  // Gleich viele Schläge, wie lange es auch dauert: Sie sollen anderen keinen Platz wegnehmen.
  for (let i = 0; i < 22; i++) strip.hit('papier', t + 0.1 + (i / 22) * (da - t), 0.08, 1.7 + 0.1 * (i % 3));
  [67, 71, 74, 79, 83, 86].forEach((m, i) => { strip.tone('harfe', m, hoch + i * 0.12, 0.16), strip.tone('harfe', m, da - 0.2 - i * 0.16, 0.12); });
  strip.hit('holz', da, 0.3, 1.2), strip.hit('dampfpfeife', da + 0.4, 0.1, 2);
});
/** Schrebergärten. Die Meisen wohnen in src/audio unter „gärten“. */
export const sound: SoundPlan = {
  cues: { [ZWERGE.id]: zwerge, [ELEFANT.id]: elefant, [GARTENBAHN.id]: zug },
  kinds: { gartenbahn: mixed(steam, counted(['auspuff', 0, 0.1, 2])), schranke: counted(['schelle', 0, 0.12, 1.3]) },
  sounds: () => {
    let x = 0, z = 0, way = 0, shut = 0, rings = 0;
    return [
      {
        id: 'gärten/bahn', kind: 'gartenbahn', near: 5, reach: 25,
        at: (w, out) => {
          const o = bahngarten.pose(w)['lok']!;
          out.x = yard[0] + (o.x ?? 0);
          out.y = 0.7;
          out.z = yard[2] + (o.z ?? 0);
          way += Math.hypot(out.x - x, out.z - z);
          x = out.x;
          z = out.z;
        },
        drive: () => way / 0.35,
      },
      {
        id: 'gärten/schranke', kind: 'schranke', at: [yard[0], 1, 67.1], near: 5, reach: 27,
        drive: (w) => {
          const now = (bahngarten.pose(w)['pforte']?.rz ?? 1) < 0.7 ? 1 : 0;
          if (now > shut) rings++;
          shut = now;
          return rings;
        },
      },
      { id: 'gärten/glut', kind: 'öfchen', at: [31.65, 1.2, 71.55], near: 6, reach: 27 },
      { id: 'gärten/grill', kind: 'bratfett', at: [31.65, 1.2, 71.55], near: 7, reach: 38, level: (w) => lid[0](w) + lid[1](w) },
    ];
  },
};
