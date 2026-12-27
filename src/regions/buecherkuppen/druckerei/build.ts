import { damp } from '../../../core/math.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
import type { Scene } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { before } from '../../place.ts';
import { punkt, type Stand } from '../ort.ts';
import { lampen, setzen } from '../setzen.ts';
import { ARBEITSLICHT, hausNah, modelle } from './index.ts';
import { STAND } from './masse.ts';

/** Bis hierher erkennt man Walzen und Zeitungen in der offenen Halle. */
const NEAR = 120;
/** Zeitungen je Sekunde; so viele füllen den Stapelsenker. */
const TEMPO = 0.8, BUENDEL = 12;
/** Agathe arbeitet von 3 bis 6 und sitzt abends noch einmal am Schreibtisch. */
const arbeit = (h: number): boolean => (h >= 3 && h < 6) || (h >= 17 && h < 19);
const druckt = (h: number): boolean => h >= 4.5 && h < 5.75;
/** Lupe ruft um 3:40 Uhr an, drei Doppeltöne von je zwei Sekunden. */
const ANRUF = 3 + 40 / 60, LAEUTEN = 3;
const klingeln = (w: World): number => {
  const n = ((w.hour - ANRUF) * DAY_SECONDS) / 24 / 2;
  return n > 0 && n < LAEUTEN ? n : 0;
};
const steht = ({ at: [x, y, z], ry }: { readonly at: V3; readonly ry: number }): Stand => {
  const [wx, wz] = punkt(STAND, x, z);
  return { x: wx, y: STAND.y + y, z: wz, ry: STAND.ry + ry };
};

/** Die Druckerei am Tisch */
export const scene: Scene = {
  build: (site) => {
    const { world, q } = site, strom = (w: World): number => w.power.level[q]!;
    const licht = (w: World): number => (arbeit(w.hour) ? 1 - w.daylight : 0);
    const m = modelle, ganz = m.haus.model, innen = { until: NEAR, seen: before([STAND.x, STAND.y, STAND.z], STAND.ry) };
    const haus = setzen(site, { ...ganz, lamps: ganz.lamps.slice(ARBEITSLICHT) }, steht(m.haus), { nah: hausNah, lit: licht });
    lampen(site, STAND, ganz.lamps.slice(0, ARBEITSLICHT), { on: () => licht(world) });
    const presse = setzen(site, m.presse.model, steht(m.presse), { sight: innen }), falzwerk = setzen(site, m.falzwerk.model, steht(m.falzwerk), { sight: innen });
    // Klappe und Glocke warten auf Leute, die sie bedienen.
    setzen(site, m.briefkasten.model, steht(m.briefkasten)).pose({ klappe: 0 });
    setzen(site, m.botenplatz.model, steht(m.botenplatz)).pose({ glocke: 0 });
    let tempo = 0, run = 0;
    return {
      update: (w, dt) => {
        tempo = damp(tempo, druckt(w.hour) ? TEMPO * strom(w) : 0, 3, dt);
        run += tempo * dt;
        presse.pose({ run });
        falzwerk.pose({ run, stapel: (run / BUENDEL) % 1 });
        haus.pose({ licht: licht(w) > 0.3 && strom(w) > 0.5, klingeln: klingeln(w) });
      },
    };
  },
};
