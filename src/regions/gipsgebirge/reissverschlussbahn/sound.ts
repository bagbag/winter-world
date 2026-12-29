import { strike } from '../../../audio/cues.ts';
import { bed, bell, counted } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { ANTWORT, ANTWORT_JE, KLAPPE } from '../../../world/fundstuecke.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { HUETTE, glockenschwung, stand } from './fahrplan.ts';
import { BRUNNEN, SCHÜTTELN } from './gips.ts';
import { LAGE } from './masse.ts';
import { schieber } from './mitfahren.ts';
import { strecke } from './strecke.ts';

/** Bis wann (Sekunden seit dem ersten Klopfen an die Klappe) schon geantwortet ist */
const beantwortet = new WeakMap<World, { beginn: number; bis: number }>();

/** Reißverschlussbahn: Je schneller der Schieber, desto höher das Ratschen. */
export const sound: SoundPlan = {
  cues: {
    [BRUNNEN]: (s, mal) => strike(s, spot(LAGE.quirlbrunnen, 0, 1.8, 0), 10, 70, [
      ['mühle', 0, 0.5, 1.7], ['schneeball', 0.12, 0.4, 0.7], ['schneeball', 0.72, 0.6, 0.6], ['schneeball', 0.8, 0.5, 0.75], ['schneeball', 0.9, 0.5, 0.55],
      ...(mal % 3 ? [] : ([['knirsch', SCHÜTTELN.ab, 0.35, 1.5], ['schneeball', SCHÜTTELN.an, 0.7, 0.6], ['schelle', SCHÜTTELN.an + 0.1, 0.2, 1.3]] as const)),
    ]),
    // Erst das eigene Klopfen, dann die Antwort von innen, dumpfer und im Takt der Klappe. Wer weiterklopft, bekommt weitere Runden.
    'ding:bergklappe': (s) => {
      const { seit } = griff(s.w, 'ding:bergklappe'), beginn = s.w.time - seit, alt = beantwortet.get(s.w);
      let bis = alt && Math.abs(alt.beginn - beginn) < 0.01 ? alt.bis : 0;
      const hits: ['klopfen', number, number, number][] = [['klopfen', 0, 0.3, 1.1], ['klopfen', 0.17, 0.26, 1.12]];
      for (let runde = 0; runde * ANTWORT_JE < seit + 2.4; runde++) for (const a of ANTWORT) {
        const t = runde * ANTWORT_JE + a;
        if (t > bis && t > seit && t < seit + 2.4) hits.push(['klopfen', t - seit, 0.42, 0.62]), (bis = t);
      }
      beantwortet.set(s.w, { beginn, bis });
      strike(s, [KLAPPE.x, KLAPPE.y, KLAPPE.z], 14, 90, hits);
    },
  },
  kinds: {
    reißverschluss: counted(['zahn', 0, 0.16, 1.7], ['zahn', 0.05, 0.12, 1.9], ['zahn', 0.1, 0.14, 1.8]),
    fahrgeräusch: bed('rollen', 0.2, 1.7, { type: 'bandpass', frequency: 1800, Q: 0.6 }),
    abfahrtsglocke: counted(['schelle', 0, 0.3, 0.8]),
    blechglocke: bell('gong', 0.6, 1.8),
    quirl: bed('mahlwerk', 0.2, 0.5, { type: 'lowpass', frequency: 600 }),
  },
  sounds: () => {
    const line = strecke(), car = (hour: number) => line.ort(schieber(hour).at, schieber(hour).seite);
    const rides = (w: { hour: number }) => (stand(w.hour).faehrt ? 1 : 0);
    let trips = 0, was = 1;
    return [
      { id: 'reißverschluss/schieber', kind: 'reißverschluss', near: 7, reach: 55, at: (w, out) => { const o = car(w.hour); out.x = o.x, out.y = o.y + 0.5, out.z = o.z; }, level: rides, drive: (w) => -schieber(w.hour).seite * schieber(w.hour).at * 1.4 },
      { id: 'reißverschluss/wagen', kind: 'fahrgeräusch', near: 7, reach: 48, at: (w, out) => { const o = car(w.hour); out.x = o.x, out.y = o.y + 0.5, out.z = o.z; }, level: (w) => rides(w) * (1 - stand(w.hour).bremse) },
      {
        id: 'reißverschluss/abfahrt', kind: 'abfahrtsglocke', near: 7, reach: 48, at: (w, out) => { const o = car(w.hour); out.x = o.x, out.y = o.y + 1.5, out.z = o.z; },
        drive: (w) => {
          const now = rides(w);
          if (now > was) trips++;
          was = now;
          return trips;
        },
      },
      { id: 'reißverschluss/hütte', kind: 'öfchen', at: spot(LAGE.huette, -3.6, 1.2, -1.9), near: 6, reach: 34, level: hours(...HUETTE) },
      { id: 'gipsmarkt/quirl', kind: 'quirl', at: spot(LAGE.quirlbrunnen, 0, 1.4, 0), near: 8, reach: 46 },
      // Der volle Ausschlag zu dieser Zeit sagt, ob gerade geläutet wird.
      { id: 'gipsmarkt/glocke', kind: 'blechglocke', at: spot(LAGE.spachtelturm, 0, 11, 0), near: 10, reach: 80, level: (w) => (w.dayRate < 1.5 && glockenschwung(w.hour, Math.PI / 10) > 0 ? 1 : 0), drive: (w) => glockenschwung(w.hour, w.time) },
    ];
  },
};
