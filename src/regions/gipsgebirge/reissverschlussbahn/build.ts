import { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Draw, InteriorPlan, Level, Scene, Site } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { before, place, type Placed } from '../../place.ts';
import type { Lage } from '../ort.ts';
import { HUETTE, glockenschwung, stand } from './fahrplan.ts';
import { huettenlicht, schlafFest, schlafNah, stubeFest, stubeHinten, stubeVorn } from './gaststube.ts';
import { gipsbild } from './gipsteile.ts';
import { fahrt, spots, strecke, stuckleuchte, wagen, zahnreihe } from './index.ts';
import { LEUCHTEN } from './masse.ts';
import { schieber } from './mitfahren.ts';
import { werkstattFest, werkstattNah, werkstattlicht } from './werkstattraum.ts';
import { C } from './kit.ts';

const between = (from: number, to: number): Level => (w) => (w.daylight < 0.45 && w.hour > from && w.hour < to ? 1 : 0);
const inn = between(...HUETTE), parlour = between(5, 21);

function put<S>(site: Site, { model, lage: [x, y, z, ry] }: { readonly model: Model<S>; readonly lage: Lage }, lit?: string | Level): Placed<S> {
  return place(site, model, [x, y, z], ry, lit);
}

/** Räume eines vorn offenen Hauses: `fest` ist von weitem zu sehen und trägt Leute, `nah` nur für den, der hineinschaut */
function raum(site: Site, [x, y, z, ry]: Lage, plans: readonly InteriorPlan[], fest: readonly Draw[], nah: readonly Draw[]): void {
  const at = [x, y, z] as const, licht = site.interior(plans.map((p) => ({ ...p, at, ry }))), hier = (draw: Draw): Draw => licht((g) => g.at(x, y, z, ry, () => draw(g)));
  for (const d of fest) hier(d)(site.g);
  for (const d of nah) site.near(x, z, hier(d), { seen: before(at, ry) });
}

/** Reißverschlussbahn mit beiden Stationen, Schutzhütte und Ortskern Oberputz. Die Trasse steht hier und nicht bei der Region, weil sie am Abstand zu diesem Areal hängt. */
export const scene: Scene = {
  build: (site) => {
    for (const s of [spots.talstation, spots.bergstation, spots.stuckbogen, spots.klecks]) put(site, s);
    put(site, spots.sackladen, 'sackladen');
    const shop = put(site, spots.werkstatt, parlour), lodge = put(site, spots.huette, inn), fountain = put(site, spots.quirlbrunnen), tower = put(site, spots.spachtelturm);
    raum(site, spots.huette.lage, huettenlicht(inn), [stubeFest, schlafFest], [stubeHinten, stubeVorn, schlafNah]);
    raum(site, spots.werkstatt.lage, [werkstattlicht(parlour)], [werkstattFest], [werkstattNah]);
    for (const [x, z] of LEUCHTEN) {
      const y = heightAt(x, z);
      site.g.at(x, y, z, 0, () => stuckleuchte(site.g));
      site.lamp({ x, z, r: 6, color: C.warm, power: 0.7 });
    }

    const spritzt = gipsbild(site);

    const line = strecke(heightAt);
    place(site, line.model, [0, 0, 0]);
    const g = new Geo();
    g.q = site.q;
    const teeth = zahnreihe(line, g);
    const car = place(site, { ...wagen, lamps: [] }, [0, 0, 0]);
    const lamps = wagen.lamps.map((l) => ({ l, spot: site.lamp({ x: 0, z: 0, r: l.r, color: l.color, power: l.power }) }));

    return {
      group: teeth.mesh,
      update: (w, _, eye) => {
        const f = schieber(w.hour), { ort, state } = fahrt(line, f, stand(w.hour).bremse);
        car.group.position.set(ort.x, ort.y, ort.z);
        car.group.rotation.set(0, ort.ry, 0);
        car.pose(state);
        teeth.set([f]);
        const c = Math.cos(ort.ry), n = Math.sin(ort.ry);
        for (const { l, spot } of lamps) spot.x = ort.x + l.x * c + l.z * n, spot.z = ort.z - l.x * n + l.z * c;

        const wind = w.weather.wind;
        lodge.pose({ wind: Math.sin(w.time * 1.3) * (0.05 + wind * 0.3) });
        shop.pose({ pendel: Math.sin(w.time * 0.9) * (0.02 + wind * 0.12) });
        fountain.pose({ dreh: w.time * 0.35 + spritzt(w, eye) });
        tower.pose({ hour: w.hour, glocke: glockenschwung(w.hour, w.time) });
      },
    };
  },
};
