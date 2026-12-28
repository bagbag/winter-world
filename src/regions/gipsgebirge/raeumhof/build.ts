import type { Scene } from '../../contract.ts';
import { heightAt } from '../../../world/layout.ts';
import { tanne } from '../../../view/flora/conifers.ts';
import { before, place } from '../../place.ts';
import { griff } from '../../../sim/griffe.ts';
import { smooth } from '../../../core/math.ts';
import { SCHOLLE_R, haut, kanne, knopf, mast, rodelspur, scholle, spuren, stube, watte } from './kanne.ts';
import { BODEN, DECKEL, LAGE, MAST, P, R, TOR } from './masse.ts';

export const scene: Scene = {
  build: (site) => {
    const [x, y, z, ry] = LAGE, fuß: [number, number, number] = [x, y, z];
    place(site, kanne, fuß, ry);
    const raum = site.interior({ at: fuß, ry, box: { x0: -R, x1: R, y0: BODEN - 0.02, y1: TOR, z0: -R, z1: R }, lights: [{ kind: 'lampe', at: [0, 2.5, 0.3], power: 2.6 }, { kind: 'ofen', at: [-1.5, 0.8, 0.6], power: 1.2 }, { kind: 'fenster', at: [0, 1.7, 2.5], size: [4, 3], ry: Math.PI, power: 1 }] });
    raum((g) => g.at(x, y, z, ry, () => haut(g)))(site.g);
    site.near(x, z, raum((g) => g.at(x, y, z, ry, () => stube(g))), { seen: before(fuß, ry) });
    const boden = (u: number, v: number): [number, number, number] => { const [a, b] = P(u, v); return [a, heightAt(a, b), b]; };
    site.near(x, z, (g) => {
      g.at(...boden(MAST[0], MAST[1]), ry, () => mast(g));
      spuren(g, boden);
    });
    // Der Hang dahinter wäre von weitem sonst leer.
    for (const [u, v, s, dreh] of [[13.4, -9.4, 1.15, 0.4], [15.6, -7.6, 0.8, 2.1], [6.2, -17.4, 1.3, 1.2]] as const) { const p = boden(u, v); site.g.at(...p, dreh, () => tanne(site.g, 1), s); }
    { const [a, , b] = boden(10, -12); site.near(a, b, (g) => rodelspur(g, boden)); }
    const taste = site.part(knopf);
    taste.position.set(x, y + DECKEL, z);
    // Drei Schollen rutschen nach rechts, hinten und links herunter, nicht auf die Markise.
    const schollen = [1.35, 3.2, -1.95].map((a) => ({ a: a + ry, teil: site.part(scholle) }));
    // Woran man den Hof von weitem erkennt: Aus dem Ausgießer dampft es immer.
    const [tx, tz] = P(1.75, 1.9), wolken = Array.from({ length: 9 }, () => site.part(watte));
    let zuletzt = 0, pfff = 0;
    return {
      update: (w, _dt, eye) => {
        const g = griff(w, 'ding:thermosdeckel'), ruhig = eye.calm;
        taste.position.y = y + DECKEL - 0.24 * g.schwung;
        schollen.forEach(({ a, teil }, i) => {
          const t = g.seit - 0.5 - i * 0.28, rutscht = smooth(0, 0.8, t), fall = Math.max(0, t - 0.55), liegt = fall > 1.25;
          // Erst gleitet sie über den Rand, dann fällt sie. Unten zergeht sie, und oben wächst mit dem letzten Dampf neuer Schnee.
          const neu = liegt && t > 4 || ruhig, k = neu ? 1 - smooth(0, 0.55, g.schwung) : liegt ? 1 - smooth(2.4, 4, t) : 1, r = neu ? SCHOLLE_R : SCHOLLE_R + 2.5 * rutscht;
          teil.position.set(x + Math.sin(a) * r, y + DECKEL - (neu ? 0 : Math.min(DECKEL - 0.05, 7 * fall * fall)), z + Math.cos(a) * r);
          teil.rotation.set(neu || liegt ? 0 : 0.7 * rutscht, a, 0, 'YXZ');
          teil.scale.setScalar(Math.max(0.001, k));
        });
        if (g.schwung > 0.35 && Math.abs(w.time - pfff) > (ruhig ? 0.3 : 0.07)) {
          pfff = w.time;
          const a = w.time * 7.3;
          site.puff(x + Math.sin(a) * 1.7, y + 10.9, z + Math.cos(a) * 1.7, 0.9, 1.12, 2.4, 0.7, Math.sin(a) * 1.6, Math.cos(a) * 1.6, 0.5);
        }
        const wind = 1 + 1.6 * w.weather.wind;
        wolken.forEach((teil, i) => {
          const f = (w.time / (ruhig ? 30 : 11) + i / wolken.length) % 1, s = (0.4 + 1.15 * f ** 0.7) * smooth(0, 0.07, f) * (1 - smooth(0.6, 1, f));
          teil.position.set(tx + (0.1 + 3.6 * f ** 1.4) * wind, y + 11.1 + 7.6 * f ** 0.85, tz + 0.25 * Math.sin(i * 2.4 + f * 3));
          teil.rotation.y = i * 1.9 + f;
          teil.scale.setScalar(Math.max(0.001, s));
        });
        if (Math.abs(w.time - zuletzt) < 0.3) return;
        zuletzt = w.time;
        site.puff(tx, y + 11.2, tz, 0.95, 0.9, 6, 1.3, 0.45, 0.05, 0.4);
      },
    };
  },
};
