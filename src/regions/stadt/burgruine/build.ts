import { clamp } from '../../../core/math.ts';
import { before, place } from '../../place.ts';
import type { Draw, Scene } from '../../contract.ts';
import { ORTE, RUHE, TURM, folge, kammerfront, kammerhaut, kammerlicht, kammerzeug, modelle, schein, type Stand } from './index.ts';

const { feuer, herd, becher, kammer, rohr } = ORTE;
/** So nah muss man sein, um den Becher dampfen zu sehen. */
const DAMPF = 22;
/** Von weitem glüht das Feuer orange. Wer daran sitzt, soll Gesichter und Kleider in ihren Farben sehen. */
const GLUT = 0xff8a3c, NAH = 0xffd2ae;

export const scene: Scene = {
  build: (site) => {
    let s: Stand = RUHE, rauch = 0;
    const orte = modelle.map((m) => place(site, m.model, m.at, m.ry));
    // Das Feuer hängt an keinem Netz, ebenso wenig die Glut im Kamin.
    const licht = site.lamp({ x: feuer[0], z: feuer[2], r: 6, color: GLUT, power: 0.9, q: -1 }), glut = licht.color.clone(), hell = licht.color.clone().set(NAH);
    site.lamp({ x: herd[0], z: herd[2], r: 2.4, color: 0xff7a34, power: 0.35, q: -1 });
    // Kammer im Turm: ein heller Raum hinter dem Fenster, von weitem wie von nahem
    const stube = site.interior(kammerlicht(TURM, () => s)), hier = (d: Draw): Draw => stube((g) => g.at(...TURM, 0, () => d(g)));
    hier(kammerhaut)(site.g);
    site.near(TURM[0], TURM[2], hier(kammerzeug), { seen: before(...kammerfront(TURM)) });
    return {
      update: (w, dt, eye) => {
        const v = w.viewer, abstand = v.present ? Math.hypot(v.x - kammer[0], v.y - kammer[1], v.z - kammer[2]) : Infinity;
        s = folge(s, { zeit: w.time, stunde: w.hour, tag: w.day, tageslicht: w.daylight, ruhig: eye.calm }, abstand, dt);
        for (const o of orte) o.pose(s);
        licht.power = 0.88 * schein(w.time, eye.calm);
        licht.color.lerpColors(hell, glut, clamp((Math.hypot(eye.x - feuer[0], eye.y - feuer[1], eye.z - feuer[2]) - 4) / 8));
        rauch += dt;
        if (rauch < 0.7) return;
        rauch = 0;
        const wind = w.weather.wind * 0.6;
        site.puff(feuer[0], feuer[1] + 1.1, feuer[2], 0.2, 0.75, 3.6, 0.7, wind + 0.05, 0.04);
        if (s.licht) site.puff(rohr[0], rohr[1], rohr[2], 0.12, 0.95, 2.6, 0.4, wind, 0.03);
        if (eye.distance < DAMPF) site.puff(becher[0], becher[1], becher[2], 0.045, 1, 1.4, 0.16);
      },
    };
  },
};
