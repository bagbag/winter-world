import type { XZ } from '../../../core/path.ts';
import type { Beast } from '../../../view/folk/beasts.ts';
import { drawPrints, prints, type Trail } from '../../../view/winter/trails.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { place } from '../../place.ts';
import { bach, bachNah, durchlass, flasche, steg } from './bach.ts';
import { KEHLE, bau, rute } from './bau.ts';
import { schüttelbaum } from './schuettelbaum.ts';
import { hochsitz } from './hochsitz.ts';
import { klotz, stoss } from './holz.ts';
import { keimlinge } from './keimlinge.ts';
import { fuss, weich } from './kit.ts';
import { heu, krippe } from './krippe.ts';
import { BAU, DURCHLASS, FLASCHE, HOCHSITZ, KLOTZ, KRIPPE, LISTE, STEG, STOSS, TAFEL, type Lage } from './lage.ts';
import { SOHLE, STRICH, faehrte, gang, haltung, liste, stiefel, strich, tanne, warntafel, zuSehen, type Haltung } from './wanderer.ts';

/** Im Wald hängt nichts am Netz, deshalb meldet nicht `place` die Lampen an. */
const PETROLEUM = -1;
const BAUTEN: readonly (readonly [Model, Lage])[] = [
  [bau, BAU], [krippe, KRIPPE], [hochsitz, HOCHSITZ], [stoss, STOSS], [klotz, KLOTZ], [flasche, FLASCHE], [steg, STEG], [durchlass, DURCHLASS], [warntafel, TAFEL], [liste, LISTE],
];
/** Spuren, die eine Geschichte haben: Tann geht zum Hochsitz, ein Hase meidet ihn, ein Reh war am Bach trinken. Die unteren folgen dem Wildwechsel aus sim/wild.ts. */
const spur = (who: Trail['who'], ...p: XZ[]): Trail => {
  const w = weich(p);
  return { who, line: Array.from({ length: w.n }, (_, i): XZ => [w.xs[i]!, w.zs[i]!]) };
};
const SPUREN: readonly (readonly [XZ, readonly Trail[]])[] = [
  [[-89, -17], [spur('mensch', [-88.9, -13.7], [-89.4, -14.6], [-89.6, -15.6]), spur('mensch', [-89.6, -18.35], [-89.5, -18.9], [-89.35, -19.5])]],
  [[-90, -17], [spur('hase', [-83.6, -20.4], [-84.6, -18.9], [-85.2, -17], [-86.8, -16], [-88.6, -14.8]), spur('hase', [-95, -19.8], [-93.6, -18.6], [-92.6, -18.05], [-90.8, -18.05])]],
  [[-95, -21], [spur('reh', [-96.1, -24.2], [-95.4, -22.9], [-94.9, -21], [-94.4, -18.3])]],
  [[-75, 34], [spur('reh', [-79, 30.5], [-76.3, 30.7], [-74.2, 32.7], [-73.1, 34.7], [-72.4, 35.6], [-69.9, 35]), spur('reh', [-72.4, 35.6], [-70, 36.4], [-68.3, 35.9], [-68.1, 34.6])]],
];

export const scene: Scene = {
  build: (site) => {
    for (const [model, l] of BAUTEN) {
      place(site, { ...model, lamps: [] }, fuss(l), l.ry);
      const c = Math.cos(l.ry), s = Math.sin(l.ry);
      for (const p of model.lamps) site.lamp({ x: l.x + p.x * c + p.z * s, z: l.z - p.x * s + p.z * c, r: p.r, color: p.color, power: p.power, q: PETROLEUM });
    }
    bach(site.g);
    site.near(-92, -17, bachNah);
    keimlinge(site.g);
    for (const [[x, z], trails] of SPUREN) site.near(x, z, (g) => drawPrints(g, prints(trails)));

    const schüttelt = schüttelbaum(site);
    // Wandernde Tanne
    const baum = site.part(tanne), schuhe = [-1, 1].map(() => site.part(stiefel)), h: Haltung = { x: 0, z: 0, ry: 0, hub: 0, wank: 0, links: 0, rechts: 0 };
    const spuren = faehrte.map((s) => {
      const o = site.part(s.draw);
      o.position.set(s.at[0], 0, s.at[1]);
      return { s, o };
    });
    const extra = site.part(strich), [lx, ly, lz] = fuss(LISTE), c = Math.cos(LISTE.ry), n = Math.sin(LISTE.ry);
    extra.position.set(lx + STRICH[0] * c + STRICH[2] * n, ly + STRICH[1], lz - STRICH[0] * n + STRICH[2] * c);
    extra.rotation.y = LISTE.ry;

    const vorrat = site.part(heu), [kx, ky, kz] = fuss(KRIPPE);
    vorrat.position.set(kx, ky + 0.5, kz);
    vorrat.rotation.y = KRIPPE.ry;
    const schlaf = site.part(rute), [bx, by, bz] = fuss(BAU);
    schlaf.position.set(bx + KEHLE[0], by + KEHLE[1], bz + KEHLE[2]);

    // Rehe: Wege, Fressen und Horchen bestimmt die Simulation. Zwei der vier tragen ein Geweih.
    const beasts = [0, 1, 2, 3].map((i): Beast => ({ kind: i % 2 ? 'reh' : 'hirsch', x: 0, y: 0, z: 0, heading: 0, pose: 'steh', alpha: 0, seed: i / 4 }));
    return {
      beasts,
      update: (w, _dt, eye) => {
        schüttelt(w, eye.calm);
        beasts.forEach((b, i) => {
          const d = w.people.wild.deer[i];
          if (!d) return;
          b.x = d.x;
          b.y = d.y;
          b.z = d.z;
          b.heading = d.heading;
          b.alpha = 1;
          b.pose = d.speed > 0.06 ? 'geh' : d.alert ? 'schau' : d.graze > 0.5 ? 'frisst' : 'steh';
        });
        const { hay } = w.people.wild;
        vorrat.visible = hay > 0.02;
        vorrat.scale.set(0.9 + hay * 0.1, 0.25 + hay * 0.75, 0.55 + hay * 0.45);
        // Der Fuchs schläft im Bau. Fast ganz.
        schlaf.visible = !w.people.fox.visible;
        // Er liegt den Hang hinunter.
        schlaf.rotation.set(0.5 + Math.sin(w.time * 1.1) * 0.04, Math.max(0, Math.sin(w.time * 0.23) - 0.8) * Math.sin(w.time * 9) * 1.6, 0);

        const jetzt = gang(w.day, w.hour), y = heightAt(haltung(jetzt, h).x, h.z);
        baum.position.set(h.x, y + SOHLE + h.hub, h.z);
        baum.rotation.set(0, h.ry, h.wank);
        schuhe.forEach((o, i) => {
          const s = i ? 1 : -1, tritt = i ? h.rechts : h.links, vor = tritt * 0.13;
          o.position.set(h.x + Math.cos(h.ry) * s * 0.15 + Math.sin(h.ry) * vor, y + Math.max(0, tritt) * 0.07, h.z - Math.sin(h.ry) * s * 0.15 + Math.cos(h.ry) * vor);
          o.rotation.set(0, h.ry + s * 0.25, 0);
        });
        for (const { s, o } of spuren) o.visible = zuSehen(s, jetzt);
        // Vom Zählplatz aus ist sie nur an zwei von vier Tagen zu sehen.
        extra.visible = jetzt.weg === 0 || jetzt.weg === 2;
      },
    };
  },
};
