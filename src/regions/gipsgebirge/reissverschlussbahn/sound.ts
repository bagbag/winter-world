import { bed, bell, counted } from '../../../audio/kinds.ts';
import { hours } from '../../../audio/sources.ts';
import type { SoundPlan } from '../../contract.ts';
import { spot } from '../../hear.ts';
import { stand } from './fahrplan.ts';
import { HALT, LAGE } from './masse.ts';
import { strecke } from './strecke.ts';

/** Ausschlag wie `glocke` in build.ts: zur vollen Stunde, tagsüber */
const swing = (hour: number, time: number): number => (hour >= 7 && hour < 21.5 && hour % 1 < 0.2 ? Math.sin(time * 5) * 0.5 * (1 - (hour % 1) / 0.2) : 0);
/** Reißverschlussbahn: Je schneller der Schieber, desto höher das Ratschen. */
export const sound: SoundPlan = {
  kinds: {
    reißverschluss: counted(['zahn', 0, 0.16, 1.7], ['zahn', 0.05, 0.12, 1.9], ['zahn', 0.1, 0.14, 1.8]),
    fahrgeräusch: bed('rollen', 0.2, 1.7, { type: 'bandpass', frequency: 1800, Q: 0.6 }),
    abfahrtsglocke: counted(['schelle', 0, 0.3, 0.8]),
    blechglocke: bell('gong', 0.6, 1.8),
    quirl: bed('mahlwerk', 0.2, 0.5, { type: 'lowpass', frequency: 600 }),
  },
  sounds: () => {
    const line = strecke(), low = HALT.tal, high = line.len - HALT.vorBerg, car = (hour: number) => line.ort(low + (high - low) * stand(hour).weg, stand(hour).seite);
    const rides = (w: { hour: number }) => (stand(w.hour).faehrt ? 1 : 0);
    let trips = 0, was = 1;
    return [
      { id: 'reißverschluss/schieber', kind: 'reißverschluss', near: 7, reach: 55, at: (w, out) => { const o = car(w.hour); out.x = o.x, out.y = o.y + 0.5, out.z = o.z; }, level: rides, drive: (w) => (1 - 2 * Number(stand(w.hour).seite > 0)) * (high - low) * stand(w.hour).weg * 1.4 },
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
      { id: 'reißverschluss/hütte', kind: 'öfchen', at: spot(LAGE.huette, -3.6, 1.2, -1.9), near: 6, reach: 34, level: hours(6, 22) },
      { id: 'gipsmarkt/quirl', kind: 'quirl', at: spot(LAGE.quirlbrunnen, 0, 1.4, 0), near: 8, reach: 46 },
      { id: 'gipsmarkt/glocke', kind: 'blechglocke', at: spot(LAGE.spachtelturm, 0, 11, 0), near: 10, reach: 80, level: (w) => (w.dayRate < 1.5 && w.hour >= 7 && w.hour < 21.5 && w.hour % 1 < 0.2 ? 1 : 0), drive: (w) => swing(w.hour, w.time) },
    ];
  },
};
