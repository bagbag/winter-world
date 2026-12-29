import type { Scape } from '../../../audio/scape.ts';
import { griff } from '../../../sim/griffe.ts';
import { bed, bell, seldom } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { net, spot } from '../../hear.ts';
import { pointeLäuft } from '../pointe.ts';
import { orte } from './index.ts';
import { FIGUREN, SALTO, SIEG } from './figurenspiel.ts';
import { BRIEF, FAHRT, HICKS, LUGT, kunst } from './kastenpost.ts';
import { läutet } from './schule.ts';

/** Der Wunschkasten schluckt, hickst und verschickt seinen Wichtel. */
function wunschkasten(s: Scape, mal: number): void {
  const v = s.open({ at: [12.6, 2.2, -3.5], near: 9, reach: 50, gain: 1 }, 'welt', true), t = s.now + 0.02, art = kunst(mal);
  if (!v) return;
  v.once = true;
  const { strip } = v, klappt = (ab: number): void => void strip.hit('relais', t + ab, 0.3, 0.8);
  // Je weiter im Rohr, desto höher; im Looping geht es auf und ab.
  const saust = (ab: number, an: number, laut: number): void => {
    for (let i = 0; i < 22; i++) { const u = i / 21; strip.tone('flöte', 62 + 14 * u + 5 * Math.sin(u * Math.PI * 2), t + ab + u * (an - ab), laut, 0.05); }
    for (let i = 0; i < 5; i++) strip.hit('zisch', t + ab + (i / 5) * (an - ab), 0.12, 0.8 + i * 0.12);
  };
  klappt(0);
  if (pointeLäuft(griff(s.w, 'ding:wunschkasten').tipps, FAHRT.ende)) return;
  if (art === 'brief') {
    strip.tone('tuba', 48, t + BRIEF.drin - 0.08, 0.3, 0.09), strip.tone('tuba', 41, t + BRIEF.drin + 0.04, 0.34, 0.12);
    saust(BRIEF.los, BRIEF.an, 0.11);
    return void [0, 0.07, 0.13].forEach((d, i) => strip.hit('papier', t + BRIEF.an + d, 0.4, 1 + i * 0.15));
  }
  if (art === 'hicks') {
    HICKS.forEach((h, i) => { strip.tone('flöte', 74 + i * 2, t + h, 0.26, 0.05), strip.tone('flöte', 83 + i * 2, t + h + 0.06, 0.24, 0.04), klappt(h), strip.hit('papier', t + h + 0.1, 0.3, 1.1); });
    klappt(LUGT.ab);
    return void [79, 84].forEach((m, i) => strip.tone('klangstab', m, t + LUGT.ab + 0.8 + i * 0.14, 0.18));
  }
  saust(FAHRT.los, FAHRT.plopp, 0.15);
  strip.tone('flöte', 60, t + FAHRT.plopp, 0.3, 0.04), strip.tone('flöte', 72, t + FAHRT.plopp + 0.04, 0.3, 0.05);
  strip.hit('schneeball', t + FAHRT.steckt, 0.6, 0.6), strip.hit('wumms', t + FAHRT.steckt, 0.25, 1.3);
  for (let i = 0; i < 9; i++) strip.hit('schneeball', t + FAHRT.steckt + 0.4 + i * 0.22, 0.16, 1.2 + 0.2 * (i % 2));
  strip.hit('schneeball', t + FAHRT.frei, 0.4, 0.9);
  [76, 79, 84].forEach((m, i) => strip.tone('klangstab', m, t + FAHRT.steht + 0.1 + i * 0.1, 0.2));
  for (let i = 0; i < 6; i++) strip.tone('flöte', 80 - i * 2.5, t + FAHRT.springt + i * 0.1, 0.14, 0.05);
  klappt(FAHRT.daheim);
}
/** Die Schneefiguren: Es blubbert, ploppt und stapft. Wer zu früh tippt, hört nur ein leises Klopfen. */
function figuren(s: Scape, mal: number): void {
  const v = s.open({ at: [-39.2, 0.8, -1.6], near: 7, reach: 45, gain: 1 }, 'welt', true), a = FIGUREN.durch(s.w, mal);
  if (!v) return;
  v.once = true;
  const { strip } = v;
  if (!a || a.ab > s.w.time) strip.hit('holz', s.now + 0.02, 0.15, 1.5);
  if (!a) return;
  const t = s.now + 0.02 + a.ab - s.w.time;
  const blubbert = (ab: number, auf: number): void => { for (let i = 0; i < 5; i++) strip.tone('flöte', 60 + auf * i * 3, t + ab + i * 0.08, 0.14, 0.04); };
  if (a.stufe === 0) {
    blubbert(0.05, 1);
    for (const [m, ab] of [[79, 0.6], [76, 1.1], [83, 1.95]] as const) strip.tone('klangstab', m, t + ab, 0.15);
    return blubbert(2.9, -1);
  }
  if (a.stufe === 1) {
    for (const [ab, an] of SALTO) { for (let i = 0; i < 7; i++) strip.tone('flöte', 67 + i * 3, t + ab + (i / 7) * (an - ab), 0.13, 0.06); strip.hit('schneeball', t + an, 0.4, 0.7), strip.hit('wumms', t + an, 0.18, 1.5); }
    // Schwindelig
    for (let i = 0; i < 6; i++) strip.tone('fagott', 55 + (i % 2) * 3, t + 1.3 + i * 0.26, 0.14, 0.2);
    return;
  }
  blubbert(SIEG.steigt, 1);
  strip.hit('schneeball', t + SIEG.steht, 0.35, 0.8);
  [[67, 0], [67, 0.12], [67, 0.24], [72, 0.36]].forEach(([m, d]) => strip.tone('trompete', m!, t + SIEG.steht + 0.2 + d!, 0.13, d === 0.36 ? 0.45 : 0.08));
  for (let i = 0; i < 8; i++) strip.tone('flöte', 79 - i * 2.5, t + SIEG.schmilzt + i * 0.15, 0.12, 0.12);
  strip.hit('zisch', t + SIEG.schmilzt, 0.08, 0.8);
}
/** Post und Schule. Das Gemurmel der Klasse kommt aus src/audio. */
export const sound: SoundPlan = {
  cues: { 'ding:wunschkasten': wunschkasten, [FIGUREN.id]: figuren },
  kinds: { pausenglocke: bell('gong', 0.6, 1.5), rohrpost: bed('wind', 0.35, 1.4, { type: 'bandpass', frequency: 900, Q: 1.2 }), briefe: seldom('papier', 0.2, [1.5, 7]) },
  sounds: () => [
    // Der volle Ausschlag zu dieser Zeit sagt, ob gerade geläutet wird. Im Zeitraffer bleibt sie still.
    { id: 'schule/glocke', kind: 'pausenglocke', at: spot({ x: orte.klasse.at[0], y: orte.klasse.at[1], z: orte.klasse.at[2], ry: 0 }, 1.37, 3.5, 1.36), near: 8, reach: 60, level: (w) => (w.dayRate < 1.5 && läutet(w.hour, Math.PI / 16) > 0 ? 1 : 0), drive: (w) => läutet(w.hour, w.time) },
    { id: 'post/rohrpost', kind: 'rohrpost', at: [13.5, 3.5, -4], near: 6, reach: 34, quarter: net('Ostufer') },
    { id: 'post/briefe', kind: 'briefe', at: [15.5, 1, -4.2], near: 6, reach: 30, level: hours(6, 22) },
  ],
};
