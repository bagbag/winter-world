import type { Scape } from '../../../audio/scape.ts';
import type { SoundPlan } from '../../contract.ts';
import { FAHRT, KUGEL, OBEN, PLATZT, STEHT, zeiten } from './kugel.ts';
import { SPAN } from './lage.ts';

/** Das Rollen wird mit der Kugel tiefer und lauter, dann Kissen, Landung und Platzen. */
function rollt(s: Scape, mal: number): void {
  const v = s.open({ at: [SPAN.x, 7, SPAN.z + 4], near: 16, reach: 85, gain: 1 }, 'welt', true), t = s.now + 0.03, rennen = mal % 3 === 0, dick = mal % 3 === 2;
  if (!v) return;
  v.once = true;
  v.strip.hit('schneeball', t, 0.4, 1.5);
  for (let i = 0; i < 13; i++) {
    const u = (i + 1) / 13, ab = FAHRT * u ** 0.72;
    v.strip.hit('schneeball', t + ab, 0.07 + 0.16 * u, (rennen ? 1.5 : 1.35) - (dick ? 0.85 : 0.65) * u);
    if (rennen) v.strip.hit('klopfen', t + ab + 0.08, 0.05 + 0.08 * u, 1.8 - 0.5 * u);
  }
  v.strip.hit('wumms', t + zeiten.PRALL, 0.3, dick ? 1.1 : 1.4);
  v.strip.hit('schneeball', t + zeiten.LANDET, 0.5, dick ? 0.6 : 0.8);
  if (rennen) {
    v.strip.hit('schneeball', t + OBEN, 0.5, 1);
    [76, 79, 84].forEach((m, i) => v.strip.tone('klangstab', m, t + OBEN + 0.15 + i * 0.12, 0.26));
    v.strip.hit('klopfen', t + OBEN + 1.1, 0.25, 1.6);
    v.strip.hit('schneeball', t + STEHT, 0.55, 0.7);
    return;
  }
  // „Huch!“, dann platzt sie.
  v.strip.tone('flöte', dick ? 76 : 79, t + PLATZT - 0.4, 0.2, 0.1);
  v.strip.tone('flöte', dick ? 72 : 84, t + PLATZT - 0.26, 0.2, 0.14);
  v.strip.hit('schneeball', t + PLATZT, 0.6, dick ? 0.55 : 0.75);
  if (dick) for (let i = 0; i < 4; i++) v.strip.hit('papier', t + PLATZT + 2 + i * 0.2, 0.16, 1.2);
}
export const sound: SoundPlan = { cues: { [KUGEL]: rollt } };
