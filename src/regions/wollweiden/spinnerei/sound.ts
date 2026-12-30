import { strike } from '../../../audio/cues.ts';
import type { Scape } from '../../../audio/scape.ts';
import { bed, counted, seldom } from '../../../audio/kinds.ts';
import type { World } from '../../../sim/world.ts';
import type { SoundPlan } from '../../contract.ts';
import { ANTWORT, HÄUSER, PLUMPS, mütze, type Haus } from './lupfen.ts';
import { SPINNRAD, ruehrt, tempo, webt } from './takt.ts';

const turning = (w: World): number => (tempo(w) > 0.05 ? 1 : 0);
/** Jedes Haus grüßt in seiner Tonlage: „Gu-ten Tag!“ */
const STIMME: Readonly<Record<Haus, readonly [ton: number, x: number, z: number]>> = { 'zwei-rechts': [72, -241, 140], 'zwei-links': [79, -220, 141.5], 'eine-fallen': [67, -245, 149.5] };
function grüßt(s: Scape, haus: Haus, mal: number): void {
  const v = s.open({ at: [-234, 4, 143], near: 16, reach: 75, gain: 1 }, 'welt', true), t = s.now + 0.03;
  if (!v) return;
  v.once = true;
  const tag = (h: Haus, ab: number, laut: number): void => [0, 0, 5].forEach((d, i) => v.strip.tone('flöte', STIMME[h][0] + d, t + ab + i * 0.16, laut, i === 2 ? 0.34 : 0.12));
  v.strip.hit('schneeball', t, 0.35, 0.8);
  if (mal % 3) {
    tag(haus, 0.06, 0.3);
    if (mal % 3 === 2) HÄUSER.filter((h) => h !== haus).forEach((h, i) => tag(h, ANTWORT[i]!, 0.22));
    return;
  }
  [0, 4, 7, 12].forEach((d, i) => v.strip.tone('flöte', STIMME[haus][0] + d, t + i * 0.07, 0.24, 0.07));
  v.strip.hit('wumms', t + PLUMPS, 0.3, 1.3);
  v.strip.hit('schneeball', t + PLUMPS, 0.5, 0.6);
  // Schütteln, dann ein erleichtertes „Ah!“
  for (let i = 0; i < 4; i++) v.strip.hit('papier', t + 1.05 + i * 0.34, 0.18, 0.7);
  v.strip.tone('flöte', STIMME[haus][0] + 7, t + 2.6, 0.26, 0.3);
}
/** Spinnerei: Rad und Webstuhl hängen an derselben Welle und gehen nur, wenn jemand sie bedient. Das Rad läuft auch auf einen Tipp. */
export const sound: SoundPlan = {
  kinds: {
    // Eine Umdrehung dauert 10,5 s, einmal je Runde knarzt die Achse.
    wasserrad: bed('mühle', 0.26, 0.8),
    radachse: counted(['knarren', 0, 0.16, 0.6]),
    stubenwebstuhl: bed('webstuhl', 0.3, 0.9, { type: 'lowpass', frequency: 1600 }),
    färbekessel: seldom('schneeball', 0.1, [0.5, 1.6], [0.45, 0.6]),
    garnbrunnen: seldom('papier', 0.08, [1.5, 5], [0.5, 0.65], { type: 'lowpass', frequency: 1500 }),
  },
  cues: {
    ...Object.fromEntries(HÄUSER.map((h) => [mütze(h), (s: Scape, mal: number) => grüßt(s, h, mal)])),
    [SPINNRAD]: (s, mal) => strike(s, [-231, 4.5, 129], 10, 70, [['knarren', 0, 0.4, 1.2], ['schelle', 0.1, 0.25, 1 + (mal % 3) * 0.2], ['knarren', 0.6, 0.3, 1.5]]),
  },
  sounds: () => {
    let turn = 0, at = 0;
    return [
      { id: 'spinnerei/rad', kind: 'wasserrad', at: [-231, 4.5, 129], near: 7, reach: 48, level: turning },
      { id: 'spinnerei/achse', kind: 'radachse', at: [-231, 4.5, 129], near: 7, reach: 48, level: turning, drive: (w) => { turn += tempo(w) * Math.max(0, Math.min(0.5, w.time - at)); at = w.time; return turn / (Math.PI * 2); } },
      { id: 'spinnerei/webstuhl', kind: 'stubenwebstuhl', at: [-236, 2, 123.5], near: 8, reach: 48, level: (w) => (webt(w) ? 1 : 0) },
      { id: 'spinnerei/färbekessel', kind: 'färbekessel', at: [-244.5, 1.2, 125], near: 6, reach: 38, level: (w) => (ruehrt(w) ? 1 : 0) },
      { id: 'spinnerei/leinen', kind: 'flattern', at: [-251, 2, 130], near: 8, reach: 49 },
      { id: 'spinnerei/brunnen', kind: 'garnbrunnen', at: [-230, 1, 138.5], near: 6, reach: 34 },
    ];
  },
};
