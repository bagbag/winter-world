import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { place } from '../../place.ts';
import { holzstapel, schlitten } from '../kleinteile.ts';
import { briefchen, kran, steig } from './halt.ts';
import { BRIEFCHEN, KRAN, LATERNEN, LOCKEN, SCHLITTEN, SPAN, STEIG, TAFELN, VORRAT, type Fuss } from './lage.ts';
import { locke, span } from './span.ts';
import { laterne, straßenlaterne, tafel } from './weg.ts';

/** Alles zwischen den Arealen, außer dem Kleinen aus ../plan.ts */
export const land: Scene = {
  build: (site) => {
    const foot = (p: Pick<Fuss, 'x' | 'z'>, up = 0) => [p.x, heightAt(p.x, p.z) + up, p.z] as const;
    place(site, span, foot(SPAN), SPAN.ry);
    place(site, steig, foot({ x: (STEIG.x0 + STEIG.x1) / 2, z: (STEIG.z0 + STEIG.z1) / 2 }), 0);
    place(site, briefchen, foot({ x: BRIEFCHEN.x, z: STEIG.z1 }).map((v, i) => (i === 2 ? BRIEFCHEN.z : v)) as unknown as V3, BRIEFCHEN.ry);
    place(site, kran, foot(KRAN), KRAN.ry);
    for (const [i, dz] of [-0.85, 0.85].entries()) site.near(VORRAT.x, VORRAT.z, (g) => g.at(VORRAT.x + i * 0.2, heightAt(VORRAT.x, VORRAT.z), VORRAT.z + dz, 0, () => holzstapel(g)));
    for (const l of LATERNEN) place(site, l.licht ? laterne : straßenlaterne, foot(l), l.ry);
    for (const [x, z, ry, text] of TAFELN) place(site, tafel(text), foot({ x, z }), ry);
    site.near(SCHLITTEN.x, SCHLITTEN.z, (g) => g.at(...foot(SCHLITTEN), SCHLITTEN.ry, () => schlitten(g)));
    for (const l of LOCKEN) site.g.at(...foot(l, -0.05), l.ry, () => locke(site.g, l.r, l.w));
    return null;
  },
};
