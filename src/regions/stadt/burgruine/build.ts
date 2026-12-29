import { clamp } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import { before, place } from '../../place.ts';
import type { Draw, Scene } from '../../contract.ts';
import { besuch } from './laden.ts';
import { BRUNNEN, ORTE, RUHE, TURM, folge, kammerfront, kammerhaut, kammerlicht, kammerzeug, modelle, schein, zisterne, type Stand } from './index.ts';

const { feuer, herd, becher, kammer, rohr, traufe } = ORTE;
/** So nah muss man sein, um den Becher dampfen zu sehen. */
const DAMPF = 22;
/** Von weitem glüht das Feuer orange. Wer daran sitzt, soll Gesichter und Kleider in ihren Farben sehen. */
const GLUT = 0xff8a3c, NAH = 0xffd2ae;

export const scene: Scene = {
  build: (site) => {
    let s: Stand = RUHE, rauch = 0, geknallt = -1;
    const orte = modelle.map((m) => place(site, m.model, m.at, m.ry));
    const brunnen = place(site, zisterne, BRUNNEN.at, BRUNNEN.ry), cos = Math.cos(BRUNNEN.ry), sin = Math.sin(BRUNNEN.ry);
    // Das Feuer hängt an keinem Netz, ebenso wenig die Glut im Kamin.
    const licht = site.lamp({ x: feuer[0], z: feuer[2], r: 6, color: GLUT, power: 0.9, q: -1 }), glut = licht.color.clone(), hell = licht.color.clone().set(NAH);
    site.lamp({ x: herd[0], z: herd[2], r: 2.4, color: 0xff7a34, power: 0.35, q: -1 });
    // Kammer im Turm: ein heller Raum hinter dem Fenster, von weitem wie von nahem
    const stube = site.interior(kammerlicht(TURM, () => s)), hier = (d: Draw): Draw => stube((g) => g.at(...TURM, 0, () => d(g)));
    hier(kammerhaut)(site.g);
    site.near(TURM[0], TURM[2], hier(kammerzeug), { seen: before(...kammerfront(TURM)) });
    return {
      update: (w, dt, eye) => {
        const laden = griff(w, 'ding:turmladen').tipps, v = w.viewer, abstand = v.present ? Math.hypot(v.x - kammer[0], v.y - kammer[1], v.z - kammer[2]) : Infinity;
        s = folge(s, { zeit: w.time, stunde: w.hour, tag: w.day, tageslicht: w.daylight, ruhig: eye.calm, besuch: besuch(laden, w.time) }, abstand, dt);
        for (const o of orte) o.pose(s);
        // Der Knall schüttelt Schnee von der Traufe.
        const knall = laden.at(-1)?.zeit ?? -1;
        if (knall !== geknallt && knall >= 0 && w.time - knall < 0.5) for (const [x, y, z] of eye.calm ? traufe.slice(1, 3) : traufe) site.puff(x, y, z, 0.16, 1, 1.1, -0.9, 0, 0.12, 0.5);
        geknallt = knall;
        const dx = eye.x - BRUNNEN.at[0], dz = eye.z - BRUNNEN.at[2];
        brunnen.pose({ tipps: griff(w, 'ding:zisterne').tipps, t: w.time, von: [dx * cos - dz * sin, eye.y - BRUNNEN.at[1] - 1, dx * sin + dz * cos], ruhig: eye.calm });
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
