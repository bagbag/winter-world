import { spline } from '../../../core/path.ts';
import { smooth } from '../../../core/math.ts';
import { griff, type Lage } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { U } from '../../../view/material.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { dusk, place } from '../../place.ts';
import { strom } from './griffe.ts';
import { HALT, halt, wegweiser } from './halt.ts';
import { BODEN, DOSE, KABEL_BERG, KABEL_TAL, LAMPE, LEUCHTEN, SCHALTER, STEIG, STEIGLEUCHTEN } from './lage.ts';
import { brocken, kabel, leuchte, salzlampe, schalter, schelle, steckdose } from './salzlampe.ts';

/** So lange läuft das Licht im Kabel den Berg hinauf. */
const HINAUF = 1.2;
/** Zurück in die alte Stellung nach dem letzten Tipp */
const ZURÜCK = 7;
/** Steht der Schalter andersherum als gewohnt? Beim dritten Tipp wackelt der Kontakt, langsam genug für die Augen. */
function andersrum({ tipps, mal }: Lage, jetzt: number, calm: boolean): boolean {
  const q = tipps.at(-1);
  if (!q || jetzt - q.zeit > ZURÜCK) return false;
  const t = jetzt - q.zeit;
  return (mal + (mal % 3 || calm || t > 1.8 ? 0 : Math.floor(t / 0.3))) % 2 === 1;
}

export const scene: Scene = {
  build: (site) => {
    const { g } = site;
    place(site, halt, [HALT.x, BODEN, HALT.z]);
    for (const x of STEIGLEUCHTEN) place(site, leuchte, [x, BODEN + STEIG.y, STEIG.z1 - 0.3]);
    for (const [x, z] of LEUCHTEN) place(site, leuchte, [x, heightAt(x, z), z]);
    place(site, wegweiser([['Zur Lampe', 0.9], ['Zum Schalter', 0.05], ['Zum Wetteramt', 1.5]]), [50.6, heightAt(50.6, -158.6), -158.6]);
    place(site, wegweiser([['Zum Drahtfenster', -0.2], ['Zurück ins Tal', 2.9]]), [90, heightAt(90, -194.2), -194.2]);

    let umgelegt = false;
    // Umgelegt leuchtet sie auch bei Tag, und nachts ist sie dunkel. Dafür liegt eine zweite Haut knapp über der ersten.
    const an = (w: World): boolean => dusk(w) > 0 !== umgelegt;
    place(site, { ...salzlampe, lamps: salzlampe.lamps.map((l) => ({ ...l, on: () => (umgelegt ? 1 - U.uNight.value : U.uNight.value) })) }, [LAMPE.x, LAMPE.y, LAMPE.z]);
    const [hell, dunkel] = [-0.95, 0].map((glow) => {
      const o = site.part((g) => {
        g.at(0, 1.55, 0, 0.4, () => brocken(g, 7.3, 17.75, glow));
        g.at(5.7, 2.55, 3.4, 1.2, () => brocken(g, 1.78, 5.55, glow));
        g.at(-5.2, 2.55, 4.2, 2.6, () => brocken(g, 1.38, 3.95, glow));
      });
      o.position.set(LAMPE.x, LAMPE.y, LAMPE.z);
      return o;
    });
    const funke = site.part((g) => { g.ball(0.55, 0, 0, 0, 0xffd9a0, { glow: -3, snow: 0 }, 10); });
    place(site, steckdose, [DOSE.x, BODEN, DOSE.z]);
    kabel(g, KABEL_BERG, heightAt);
    kabel(g, KABEL_TAL, heightAt);
    const l = spline(KABEL_BERG, false, 6);
    for (let i = 9; i < l.length - 2; i += 7) { const [x, z] = l[i]!, [a, b] = l[i + 1]!; g.at(x, heightAt(x, z) + 0.12, z, Math.atan2(a - x, b - z), () => schelle(g)); }
    const wippe = place(site, schalter, [SCHALTER.x, SCHALTER.y, SCHALTER.z]);
    // Er klickt in dem Augenblick um, in dem überall die Lampen angehen.
    let war = -1;
    return {
      update: (w, _dt, eye) => {
        const tipp = griff(w, 'ding:bergschalter'), letzter = tipp.tipps.at(-1), t = letzter ? w.time - letzter.zeit : Infinity;
        // Am Schalter getippt, braucht das Licht bis zum Gipfel einen Augenblick.
        const weg = letzter && letzter.wo.y < LAMPE.y ? HINAUF : 0;
        const unten = andersrum(tipp, w.time, eye.calm), oben = weg ? andersrum({ ...tipp, tipps: tipp.tipps.filter((q) => w.time - q.zeit > weg).map((q) => ({ ...q, zeit: q.zeit + weg })), mal: tipp.tipps.findLast((q) => w.time - q.zeit > weg)?.nr ?? 0 }, w.time, eye.calm) : unten;
        umgelegt = oben && strom(w);
        hell!.visible = umgelegt && an(w);
        dunkel!.visible = umgelegt && !an(w);
        funke.visible = weg > 0 && t < weg && strom(w) && !eye.calm;
        if (funke.visible) {
          const [x, z] = l[Math.min(l.length - 1, Math.floor(smooth(0, 1, t / weg) * l.length))]!;
          funke.position.set(x, heightAt(x, z) + 0.4, z);
        }
        const lage = (dusk(w) > 0) !== unten ? 1 : 0;
        if (lage !== war) wippe.pose({ an: (war = lage) });
      },
    };
  },
};
