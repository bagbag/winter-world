import { aufSitz } from '../../../sim/sitz.ts';
import * as THREE from 'three';
import type { Folk } from '../../../view/folk/folk.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { C } from '../bergdorf/kit.ts';
import { Fahrgaeste, gondel } from './gondel.ts';
import { GAESTE, HUETTE, bergstation, huette, mittelstation, talstation } from './index.ts';
import { Schlepplift, liftBase, liftDetail } from './lift.ts';
import { BANDLAUF, PISTENSCHILDER, hasen, pisteBase, pisteDetail, skihasen, striche } from './piste.ts';
import { TALWAERTS } from './gipfel.ts';
import { besetzt } from './platz.ts';
import { raupe, raupeAt } from './raupe.ts';
import { COLORS, GIPFEL, MITTE, TAL, cabinAt, fluegel, seil } from './seil.ts';
import { STUETZEN } from './stuetze.ts';
import { WAERTER } from './tal.ts';

const figure = (name: string, over: Partial<Folk>): Folk => ({ x: 0, y: 0, z: 0, heading: 0, phase: 0, size: 1, coat: 0.4, hat: 0.6, pose: 'steh', hold: '', carry: false, alpha: 0, name, ...over });

export const scene: Scene = {
  build: (site) => {
    const tal = place(site, talstation, [TAL.x, 0, TAL.z]), mitte = place(site, mittelstation, [MITTE.x, MITTE.y, MITTE.z]), berg = place(site, bergstation, [GIPFEL.x, GIPFEL.y, GIPFEL.z], TALWAERTS);
    for (const s of STUETZEN) place(site, s.model, s.at);
    seil(site.g);
    // Das Feuer unter dem Kessel brennt auch ohne Netz.
    const at = [HUETTE.x, HUETTE.y, HUETTE.z] as const, c = Math.cos(HUETTE.ry), s = Math.sin(HUETTE.ry), hof = (x: number, z: number) => ({ x: at[0] + x * c + z * s, z: at[2] - x * s + z * c });
    place(site, { ...huette, lamps: huette.lamps.filter((l) => l.color !== C.feuer) }, at, HUETTE.ry, (w) => (w.hour > 7.5 && w.hour < 22 && w.daylight < 0.45 ? 1 : 0));
    for (const l of huette.lamps.filter((q) => q.color === C.feuer)) site.lamp({ ...hof(l.x, l.z), r: l.r, color: l.color, power: l.power, q: -1 });

    pisteBase(site.g);
    liftBase(site.g);
    site.near(92.5, -14, pisteDetail);
    site.near(98, -18, liftDetail);
    PISTENSCHILDER((q) => void site.sign(q));
    site.lamp({ x: 90.4, z: -1, r: 4, color: C.warm, power: 0.5 });
    site.lamp({ x: 97, z: -1.5, r: 4.5, color: C.warm, power: 0.6 });

    const gondeln = COLORS.map((_, i) => site.part((g) => gondel(g, i)));
    const lift = new Schlepplift(site.part);
    const wurm = site.part(raupe);
    wurm.rotation.order = 'YXZ';
    const band = new THREE.Group(), marken = site.part(striche);
    band.position.set(...BANDLAUF.at);
    band.rotation.set(BANDLAUF.rx, BANDLAUF.ry, 0, 'YXZ');
    band.add(marken);

    const gaeste = new Fahrgaeste(site.world);
    const waerter = figure('Bahnwärter', { x: TAL.x + WAERTER[0], y: WAERTER[1], z: TAL.z + WAERTER[2], size: 0.95 });
    const stamm = GAESTE.map((q, i) => figure('Hüttengast', { ...hof(q.x, q.z), y: aufSitz(at[1] + 0.575, 1), heading: HUETTE.ry + q.ry, pose: 'sitz', hold: 'becher', coat: [0.93, 0.6][i]!, hat: [0.1, 0.35][i]! }));
    const p = new THREE.Vector3();
    return {
      figures: [...gaeste.figures, waerter, ...stamm, ...skihasen],
      update: (w) => {
        const strom = w.power.level[site.q]!, lauf = { lauf: w.cable };
        let winkt = false;
        gaeste.reset();
        gondeln.forEach((o, i) => {
          const ry = cabinAt(w, i, p), gast = besetzt(w, i);
          o.position.copy(p);
          o.rotation.set(0, ry, gast ? 0 : Math.sin(w.time * 0.9 + i) * 0.02 * strom);
          gaeste.seat(w.people.cableway.cabins[i]!.riders, p, ry, strom < 0.5, gast, w.time);
          winkt ||= Math.hypot(p.x - TAL.x, p.z - TAL.z - 1.5) < 2;
        });
        tal.pose(lauf);
        berg.pose(lauf);
        mitte.pose({ frei: fluegel(w) });
        lift.update(w);
        const q = raupeAt(w);
        wurm.position.set(q.x, q.y, q.z);
        wurm.rotation.set(q.rx, q.ry, q.rz);
        marken.position.z = (w.cable * (0.62 / 1.9)) % BANDLAUF.step;
        hasen(w);
        waerter.alpha = w.hour > 5.5 && w.hour < 22.5 ? 1 : 0;
        waerter.pose = winkt && w.daylight > 0.2 ? 'wink' : 'schau';
        for (const f of stamm) f.alpha = w.hour > 10.5 && w.hour < 17.5 ? 1 : 0;
      },
    };
  },
};
