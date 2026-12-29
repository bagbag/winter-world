import type { Scape } from '../../../audio/scape.ts';
import { griff } from '../../../sim/griffe.ts';
import { HORSES } from '../../../sim/market.ts';
import { MARKET, TREE } from '../../../world/layout.ts';
import type { SoundPlan } from '../../contract.ts';
import { DUNKEL, HINAUF, STERN, kunst as lichterkunst, sternFort } from './lichterlauf.ts';
import { AUSRITT, kunst, sindFort, stürmt } from './ritt.ts';

const { x, z } = MARKET.carousel;
/** Markt, Kapelle und Karussellmusik stehen in src/audio. Hier klingt nur, was ein Tipp auslöst. */
function karussell(s: Scape, mal: number): void {
  const v = s.open({ at: [x, 2.4, z], near: 10, reach: 60, gain: 1 }, 'welt', true), t = s.now + 0.02, art = kunst(mal);
  if (!v) return;
  v.once = true;
  const { strip } = v, hufe = (ab: number, n: number, je: number, laut: number): void => {
    // Galopp: zwei kurz, einer lang
    for (let i = 0; i < n; i++) for (const [d, g] of [[0, 0.7], [0.1, 0.8], [0.2, 1]] as const) strip.hit('holz', t + ab + i * je + d, laut * g, 1.5 + 0.15 * (i % 2));
  };
  const wiehert = (ab: number, laut: number, hoch = 0): void => [0, 5, 3, 5, 2, 4, 0, -3].forEach((d, i) => strip.tone('flöte', 79 + hoch + d, t + ab + i * 0.065, laut * (1 - i * 0.07), 0.07));
  if (art === 'blick') {
    // Sechs Köpfe, sechs Schellen, ein fragendes Schnauben
    for (let i = 0; i < HORSES; i++) strip.hit('schelle', t + i * 0.07, 0.22, 1 + i * 0.08);
    strip.hit('zisch', t + 0.75, 0.12, 0.6), strip.hit('zisch', t + 1.15, 0.1, 0.7);
    return;
  }
  wiehert(0, 0.26);
  if (stürmt(s.w) || sindFort(griff(s.w, 'ding:karussell').tipps)) return;
  for (let i = 0; i < 4; i++) strip.hit('schelle', t + i * 0.13, 0.26, 1.1 + i * 0.1);
  if (art === 'schwung') return hufe(0.3, 6, 0.42, 0.22);
  wiehert(0.45, 0.2, 4), wiehert(0.85, 0.16, -3);
  hufe(0.5, 15, 0.42, 0.2);
  [72, 76, 79, 84, 88].forEach((m, i) => strip.tone('klangstab', m, t + 0.5 + i * 0.1, 0.2));
  strip.hit('schelle', t + AUSRITT, 0.3, 1.2), strip.hit('holz', t + AUSRITT + 0.1, 0.25, 1);
}
/** „O Tannenbaum, o Tannenbaum“ beim Hinaufklettern, „wie treu sind deine Blätter“ beim Tanz */
const ZEILE = { lauf: [[60, 0], [65, 0.5], [65, 1.25], [65, 1.5], [67, 2.5], [69, 3.5], [69, 4.25], [69, 4.5]], wirbel: [[69, 0], [67, 0.5], [69, 1], [70, 1.5], [64, 2.5], [67, 3.5], [65, 4.5]] } as const;
function baum(s: Scape, mal: number): void {
  const v = s.open({ at: [TREE[0], 6, TREE[1]], near: 14, reach: 80, gain: 1 }, 'welt', true), t = s.now + 0.02, art = lichterkunst(mal);
  if (!v) return;
  v.once = true;
  const { strip } = v, pling = (ab: number): void => [84, 88, 91, 96].forEach((m, i) => strip.tone('klangstab', m, t + ab + i * 0.05, 0.24));
  // Der Stern singt nicht zweimal zugleich.
  if (sternFort(griff(s.w, 'ding:markttanne').tipps)) return pling(0);
  if (art !== 'rutsch') {
    const ab = art === 'lauf' ? DUNKEL : 0.05;
    if (art === 'lauf') strip.hit('relais', t, 0.35);
    for (const [m, wann] of ZEILE[art]) strip.tone('klangstab', m + 12, t + ab + (wann / 4.5) * HINAUF, 0.34);
    return pling(ab + HINAUF + 0.2);
  }
  // Den Baum hinunter klingt jede Lichterreihe an, unten plumpst es, dann saust er hinauf.
  strip.hit('schelle', t, 0.25, 1.4);
  for (let i = 0; i < 18; i++) strip.tone('klangstab', 96 - i * 1.5, t + STERN.ab + 0.35 + ((i / 18) ** 0.8) * (STERN.unten - STERN.ab - 0.35), 0.17);
  strip.hit('wumms', t + STERN.unten, 0.35, 1.2), strip.hit('schneeball', t + STERN.unten, 0.55, 0.7);
  [88, 91, 88, 91, 88].forEach((m, i) => strip.tone('klangstab', m, t + STERN.unten + 0.35 + i * 0.22, 0.1));
  for (let i = 0; i < 10; i++) strip.tone('flöte', 67 + i * 2, t + STERN.los + i * 0.06, 0.2, 0.06);
  pling(STERN.sitzt);
}
export const sound: SoundPlan = { cues: { 'ding:karussell': karussell, 'ding:markttanne': baum } };
