import { TAU } from '../../../core/math.ts';
import type { Draw, Scene } from '../../contract.ts';
import { before, place } from '../../place.ts';
import { indoors } from '../raum.ts';
import { basket, burning } from './dienst.ts';
import { keepersHut, lighthouse, stairwellSkin } from './lighthouse.ts';
import { HUT, TOWER, atHut } from './masse.ts';
import { ARMCHAIR, hutLoose, hutPlan, hutShell, stairwell, stairwellLoose, stairwellPlan } from './stuben.ts';

/** Sekunden je Umdrehung des Spiegels */
const ROUND = 20;
/** Stellung bei dunklem Turm: Der Löffel zeigt sich von hinten, sein Stiel steht vorn neben Quast, der ihn putzt. */
const REST = 0.33 - Math.PI;

export const scene: Scene = {
  build: (site) => {
    const tower = place(site, lighthouse, TOWER);
    place(site, keepersHut, HUT.at, HUT.ry, 'wärterhaus');
    const home = site.house('wärterhaus'), stube = site.interior({ ...hutPlan((w) => w.people.lit(home)), at: HUT.at, ry: HUT.ry }), here = (draw: Draw): Draw => stube((g) => g.at(...HUT.at, HUT.ry, () => draw(g)));
    here(hutShell)(site.g);
    site.near(HUT.at[0], HUT.at[2], here(hutLoose), { seen: before(HUT.at, HUT.ry) });
    const hall = site.interior({ ...stairwellPlan, at: TOWER }), inTower = (draw: Draw): Draw => hall((g) => g.at(...TOWER, 0, () => draw(g)));
    inTower(stairwellSkin)(site.g);
    inTower(stairwell)(site.g);
    site.near(TOWER[0], TOWER[2], inTower(stairwellLoose));
    // Tagsüber schläft er im Sessel. Das Bett gehört den Zeitungen.
    const quast = site.world.people.list.find((p) => p.home === home), [cx, cy, cz] = ARMCHAIR.at, [sx, sz] = atHut(cx, cz);
    const asleep = quast && indoors(quast, [sx, HUT.at[1] + cy, sz], HUT.ry + ARMCHAIR.ry, 'schlaf');
    let on = burning(site.world), flicker = 1;
    // Eine Kerze braucht kein Netz.
    const candle = site.lamp({ x: TOWER[0], z: TOWER[2], r: 17, color: 0xffb964, power: 0.8, q: -1, on: () => (on ? 1 : 0) });
    // Weiter Schein über dem Wasser. Er gehört zur Kerze und fehlt, solange der Turm dunkel ist.
    site.lamp({ x: TOWER[0], z: TOWER[2], r: 48, color: 0xffd08a, power: 0.55, q: -1, on: () => (on ? 1 : 0) });
    return {
      figures: asleep ? [asleep] : [],
      update: (w) => {
        const er = quast && w.people.list[quast.id]!;
        if (er && asleep) asleep.alpha = er.inside && !er.awake ? 1 : 0;
        on = burning(w);
        flicker = 1 + 0.05 * Math.sin(w.time * 7.3) + 0.04 * Math.sin(w.time * 11.9 + 1);
        candle.power = 0.8 * flicker;
        tower.pose({ turn: on ? ((w.time / ROUND) % 1) * TAU : REST, lit: on, flicker, basket: basket(w.hour) });
      },
    };
  },
};
