import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { place } from '../../place.ts';
import { schlitten } from '../kleinteile.ts';
import { kran as bedient } from '../saegewerk/life.ts';
import { ausgabe } from './ausgabe.ts';
import { briefchen, fuhre, kran, steig, vorrat } from './halt.ts';
import { haltZeit } from '../../haltzeit.ts';
import { LOCKE } from './kugel.ts';
import { kugelbild } from './kugelbild.ts';
import { BRIEFCHEN, KRAN, LATERNEN, LOCKEN, SCHACHTEL, SCHLITTEN, SPAN, STEIG, TAFELN, VORRAT, type Fuss } from './lage.ts';
import { locke, span } from './span.ts';
import { laterne, straßenlaterne, tafel } from './weg.ts';

/** Sekunden des Halts, in denen der Kran eine Fuhre lädt. Der Holzwagen ist nach zwölf voll (sim/freight.ts), dann liegt auch die Fuhre darauf. */
const VON = 0.8, BIS = 13.6;

/** Alles zwischen den Arealen, außer dem Kleinen aus ../plan.ts */
export const land: Scene = {
  build: (site) => {
    const foot = (p: Pick<Fuss, 'x' | 'z'>, up = 0) => [p.x, heightAt(p.x, p.z) + up, p.z] as const;
    place(site, span, foot(SPAN), SPAN.ry);
    place(site, steig, foot({ x: (STEIG.x0 + STEIG.x1) / 2, z: (STEIG.z0 + STEIG.z1) / 2 }), 0);
    place(site, briefchen, foot({ x: BRIEFCHEN.x, z: STEIG.z1 }).map((v, i) => (i === 2 ? BRIEFCHEN.z : v)) as unknown as V3, BRIEFCHEN.ry);
    const ladekran = place(site, kran, foot(KRAN), KRAN.ry);
    // Auf der Höhe des Krans, damit sein Haken den obersten Stamm trifft
    site.g.at(VORRAT.x, foot(KRAN)[1], VORRAT.z, VORRAT.ry, () => vorrat(site.g));
    for (const l of LATERNEN) place(site, l.licht ? laterne : straßenlaterne, foot(l), l.ry);
    for (const [x, z, ry, text] of TAFELN) place(site, tafel(text), foot({ x, z }), ry);
    site.near(SCHLITTEN.x, SCHLITTEN.z, (g) => g.at(...foot(SCHLITTEN), SCHLITTEN.ry, () => schlitten(g)));
    site.near(SCHACHTEL.x, SCHACHTEL.z, (g) => g.at(...foot(SCHACHTEL), SCHACHTEL.ry, () => ausgabe(g)));
    // Die kleine vorn springt, sie steht in kugelbild.ts.
    for (const l of LOCKEN) if (l !== LOCKE) site.g.at(...foot(l, -0.05), l.ry, () => locke(site.g, l.r, l.w));
    const schnee = kugelbild(site);
    return {
      group: schnee.group,
      update: (w, _dt, eye) => {
        schnee.update(w, eye);
        const t = haltZeit(w, 'ort:span');
        const läuft = t >= VON && t < BIS && Math.abs(w.time - t - bedient(w).halt) < 0.5;
        ladekran.pose(fuhre(läuft ? (t - VON) / (BIS - VON) : 0));
      },
    };
  },
};
