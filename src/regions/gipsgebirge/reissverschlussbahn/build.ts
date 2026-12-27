import { Geo } from '../../../view/geo.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Level, Scene, Site } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { place, type Placed } from '../../place.ts';
import { figur, tageslauf } from '../leute.ts';
import { at, type Lage } from '../ort.ts';
import { stand } from './fahrplan.ts';
import { BODEN, FAHRERSTAND, HALT, fahrt, spots, strecke, stuckleuchte, wagen, zahnreihe } from './index.ts';
import { LAGE, LEUCHTEN } from './masse.ts';
import { C } from './kit.ts';

/** Vom Schieber bis zur Mitte des ersten Abteils */
const ABTEIL = -3.2;
const between = (from: number, to: number): Level => (w) => (w.daylight < 0.45 && w.hour > from && w.hour < to ? 1 : 0);
const inn = between(5.5, 22.5), parlour = between(5, 21), village = between(5.5, 23);

function put<S>(site: Site, { model, lage: [x, y, z, ry] }: { readonly model: Model<S>; readonly lage: Lage }, lit?: Level): Placed<S> {
  return place(site, model, [x, y, z], ry, lit);
}

/** Reißverschlussbahn mit beiden Stationen, Schutzhütte und Ortskern Oberputz. Die Trasse steht hier und nicht bei der Region, weil sie am Abstand zu diesem Areal hängt. */
export const scene: Scene = {
  build: (site) => {
    for (const s of [spots.talstation, spots.bergstation, spots.stuckbogen, spots.klecks]) put(site, s);
    put(site, spots.sackladen, village);
    const shop = put(site, spots.werkstatt, parlour), lodge = put(site, spots.huette, inn), fountain = put(site, spots.quirlbrunnen), tower = put(site, spots.spachtelturm);
    for (const [x, z] of LEUCHTEN) {
      const y = heightAt(x, z);
      site.g.at(x, y, z, 0, () => stuckleuchte(site.g));
      site.lamp({ x, z, r: 6, color: C.warm, power: 0.7 });
    }

    const line = strecke(heightAt), low = HALT.tal, high = line.len - HALT.vorBerg;
    place(site, line.model, [0, 0, 0]);
    const g = new Geo();
    g.q = site.q;
    const teeth = zahnreihe(line, g);
    const car = place(site, { ...wagen, lamps: [] }, [0, 0, 0]);
    const lamps = wagen.lamps.map((l) => ({ l, spot: site.lamp({ x: 0, z: 0, r: l.r, color: l.color, power: l.power }) }));

    const haken = figur(0.08, 0.6, 0.9), wirtin = figur(0.75, 0.33, 2.2), walk = (l: Lage, u: number, v: number, y: number, heading: number) => { const [x, z] = at(l, u, v); return [x, l[1] + y, z, l[3] + heading] as const; };
    const dienst = tageslauf(haken, [
      { from: 5.8, at: walk(LAGE.werkstatt, -1.2, -0.7, 0.17, Math.PI), pose: 'arbeit' }, { from: 6.9 },
      { from: 12.5, at: [21.9, 45, -195.4, -0.6], hold: 'becher' }, { from: 13.4 },
      { from: 18.7, at: walk(LAGE.werkstatt, 0.4, 0.2, 0.17, 0), hold: 'becher' }, { from: 21 },
    ]);
    const theke = tageslauf(wirtin, [{ from: 6, at: walk(LAGE.huette, 1.2, 0.2, 0.36, 0), pose: 'arbeit' }, { from: 10, at: walk(LAGE.huette, -2, 6.9, 0.24, 0), hold: 'becher' }, { from: 16, at: walk(LAGE.huette, 1.2, 0.2, 0.36, 0), pose: 'arbeit' }, { from: 22 }]);
    return {
      group: teeth.mesh,
      figures: [haken, wirtin],
      update: (w) => {
        const s = stand(w.hour), f = { at: low + (high - low) * s.weg, seite: s.seite }, { ort, state } = fahrt(line, f, s.bremse);
        car.group.position.set(ort.x, ort.y, ort.z);
        car.group.rotation.set(0, ort.ry, 0);
        car.pose(state);
        teeth.set([f]);
        const c = Math.cos(ort.ry), n = Math.sin(ort.ry);
        for (const { l, spot } of lamps) spot.x = ort.x + l.x * c + l.z * n, spot.z = ort.z - l.x * n + l.z * c;

        dienst(w);
        theke(w);
        if (s.faehrt) {
          const o = line.ort(f.at + ABTEIL, f.seite), a = Math.cos(o.ry), b = Math.sin(o.ry), [u, , v] = FAHRERSTAND;
          haken.x = o.x + u * a + v * b, haken.y = o.y + BODEN, haken.z = o.z - u * b + v * a;
          haken.heading = o.ry + (s.seite < 0 ? 0 : Math.PI);
          haken.pose = 'steh', haken.hold = '', haken.alpha = 1;
        }
        const wind = w.weather.wind;
        lodge.pose({ wind: Math.sin(w.time * 1.3) * (0.05 + wind * 0.3) });
        shop.pose({ pendel: Math.sin(w.time * 0.9) * (0.02 + wind * 0.12) });
        fountain.pose({ dreh: w.time * 0.35 });
        // Zur vollen Stunde läutet es, tagsüber
        const since = w.hour % 1, rings = w.hour >= 7 && w.hour < 21.5 && since < 0.2;
        tower.pose({ hour: w.hour, glocke: rings ? Math.sin(w.time * 5) * 0.5 * (1 - since / 0.2) : 0 });
      },
    };
  },
};
