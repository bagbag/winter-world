import { TAU, fbm } from '../../../core/math.ts';
import { heightAt } from '../../../world/layout.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { OFEN } from '../lage.ts';
import { frei } from './frei.ts';
import { fruehling } from './glocke.ts';
import { blumentopf, henkeltasse, teekanne } from './haeuser.ts';
import { bank, steig, wartetopf } from './halt.ts';
import { BANK, GLOCKE, LATERNEN, LEITUNG, STEIGE, STEIG_Y, STREUKISTE, TASSE, TEEKANNE, TOPF, WARTETOPF, WEGWEISER } from './lage.ts';
import { brocken, bueschel, laterne, leitung, leitungNah, streukiste, wegweiser } from './weg.ts';

/** Alles zwischen den Arealen: Halt, Geschirrhausen, Frühlingsglocke, Laternen, Schlacke und der getaute Saum am Ofen */
export const scene: Scene = {
  build: (site) => {
    const { g, rng } = site, foot = (p: { readonly x: number; readonly z: number }, up = 0) => [p.x, heightAt(p.x, p.z) + up, p.z] as const;
    for (const s of STEIGE) steig(g, s, heightAt((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2));
    place(site, wartetopf, foot(WARTETOPF, STEIG_Y), WARTETOPF.ry);
    place(site, bank, foot(BANK, STEIG_Y), BANK.ry);
    for (const [model, at, key] of [[teekanne, TEEKANNE, 'teekanne'], [henkeltasse, TASSE, 'henkeltasse'], [blumentopf, TOPF, 'blumentopf']] as const) place(site, model, foot(at), at.ry, key);
    place(site, fruehling, foot(GLOCKE), GLOCKE.ry);
    const [px, pz] = LEITUNG[1]!, ground = heightAt(px, pz);
    leitung(g, ground);
    site.near(px, pz, (q) => leitungNah(q, ground));
    for (const l of LATERNEN) place(site, laterne, foot(l), l.ry);
    place(site, wegweiser, foot(WEGWEISER), WEGWEISER.ry);
    place(site, streukiste, foot(STREUKISTE), STREUKISTE.ry);

    // Schlacke liegt in Haufen, dazwischen bleibt der Boden leer.
    const heaps: (readonly [number, number, number, number])[] = [], small: (readonly [number, number, number, number])[] = [];
    for (let i = 0; i < 900 && heaps.length < 30; i++) {
      const x = 236 + rng() * 128, z = -206 + rng() * 118, r = 0.45 + rng() ** 2 * 1.1, ry = rng() * TAU;
      if (fbm(x * 0.07 + 3, z * 0.07, 3) < 0.55 || !frei(x, z, r * 1.4)) continue;
      heaps.push([x, z, r, ry]);
      for (let k = 0; k < 4; k++) { const a = rng() * TAU, d = r * 1.3 + rng() * 1.6, u = x + Math.cos(a) * d, v = z + Math.sin(a) * d; if (frei(u, v, 0.3)) small.push([u, v, 0.12 + rng() * 0.2, rng() * TAU]); }
    }
    for (const [x, z, r, ry] of heaps) brocken(g, x, heightAt(x, z), z, r, ry);
    site.near(290, -130, (q) => { for (const [x, z, r, ry] of small) brocken(q, x, heightAt(x, z), z, r, ry); });

    // Krokusse auf dem getauten Boden, in Nestern
    const nests: (readonly [number, number, number])[] = [];
    for (let i = 0; i < 1500 && nests.length < 78; i++) {
      const a = rng() * TAU, d = 17.4 + rng() * 9, x = OFEN.x + Math.sin(a) * d, z = OFEN.z + Math.cos(a) * d;
      if (fbm(x * 0.24 + 9, z * 0.24, 2) > 0.47 && frei(x, z, 0.5, true)) nests.push([x, z, i]);
    }
    site.near(OFEN.x, OFEN.z, (q) => { for (const [x, z, kind] of nests) bueschel(q, x, heightAt(x, z), z, Math.floor(kind / 25), rng); });
    return null;
  },
};
