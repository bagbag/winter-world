import { spline } from '../../../core/path.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { dusk, place } from '../../place.ts';
import { HALT, halt, wegweiser } from './halt.ts';
import { BODEN, DOSE, KABEL_BERG, KABEL_TAL, LAMPE, LEUCHTEN, SCHALTER, STEIG, STEIGLEUCHTEN } from './lage.ts';
import { kabel, leuchte, salzlampe, schalter, schelle, steckdose } from './salzlampe.ts';

export const scene: Scene = {
  build: (site) => {
    const { g } = site;
    place(site, halt, [HALT.x, BODEN, HALT.z]);
    for (const x of STEIGLEUCHTEN) place(site, leuchte, [x, BODEN + STEIG.y, STEIG.z1 - 0.3]);
    for (const [x, z] of LEUCHTEN) place(site, leuchte, [x, heightAt(x, z), z]);
    place(site, wegweiser([['Zur Lampe', 0.9], ['Zum Schalter', 0.05], ['Zum Wetteramt', 1.5]]), [50.6, heightAt(50.6, -158.6), -158.6]);
    place(site, wegweiser([['Zum Drahtfenster', -0.2], ['Zurück ins Tal', 2.9]]), [90, heightAt(90, -194.2), -194.2]);

    place(site, salzlampe, [LAMPE.x, LAMPE.y, LAMPE.z]);
    place(site, steckdose, [DOSE.x, BODEN, DOSE.z]);
    kabel(g, KABEL_BERG, heightAt);
    kabel(g, KABEL_TAL, heightAt);
    const l = spline(KABEL_BERG, false, 6);
    for (let i = 9; i < l.length - 2; i += 7) { const [x, z] = l[i]!, [a, b] = l[i + 1]!; g.at(x, heightAt(x, z) + 0.12, z, Math.atan2(a - x, b - z), () => schelle(g)); }
    const wippe = place(site, schalter, [SCHALTER.x, SCHALTER.y, SCHALTER.z]);
    // Er klickt in dem Augenblick um, in dem überall die Lampen angehen.
    let war = -1;
    return { update: (w) => { const an = dusk(w); if (an !== war) wippe.pose({ an: (war = an) }); } };
  },
};
