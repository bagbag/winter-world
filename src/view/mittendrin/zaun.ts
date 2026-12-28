import { pose } from '../../core/path.ts';
import { RAILS, heightAt } from '../../world/layout.ts';
import { Geo } from '../geo.ts';

/*
 * Ausgucke an der Strecke: ein Holzzaun mit klarem Abstand zum Gleis. Dahinter wartet man auf den Zug.
 */
export type Stelle = readonly [strecke: keyof typeof RAILS, s: number];
/** Alle liegen in Fahrtrichtung rechts, dort sitzt der Lokführer am Fenster. Einzeln angesehen: freier Blick das Gleis entlang, kein Baum davor, kein zweites Gleis in der Nähe. */
export const STELLEN: readonly Stelle[] = [['front', 41], ['lake', 35], ['lake', 134], ['town', 104]];
/** Abstand des Zauns zur Gleismitte. Ein Wagen ist 0,8 breit nach jeder Seite. */
export const ZAUN = 2.95;
/** Oberkante der obersten Latte */
const OBEN = 0.56;
/** Laternen hinter dem Zaun, neben den Wartenden */
export const LATERNEN = STELLEN.map(([e, s]) => {
  const o = RAILS[e].at(s - 4.1, pose(), ZAUN + 0.25);
  return { x: o.x, z: o.z, y: heightAt(o.x, o.z) };
});
const VON = -7, BIS = 3, FELD = 1.25;

export function zäune(): Geo {
  const g = new Geo(), a = pose(), b = pose(), HOLZ = 0x8a6038, HELL = 0xa87a4a;
  for (const [e, s] of STELLEN) {
    for (let d = VON, i = 0; d < BIS - 0.01; d += FELD, i++) {
      RAILS[e].at(s + d, a, ZAUN);
      RAILS[e].at(s + d + FELD, b, ZAUN);
      const ya = heightAt(a.x, a.z), yb = heightAt(b.x, b.z), len = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(-(b.z - a.z), b.x - a.x), rz = Math.atan2(yb - ya, len);
      for (const [h, dick, dreh] of [[0.24, 0.09, 0.012], [OBEN - 0.045, 0.1, -0.01]] as const)
        g.at((a.x + b.x) / 2, (ya + yb) / 2 + h, (a.z + b.z) / 2, ry, () => g.box(len + 0.06, dick, 0.045, 0, -dick / 2, 0, i % 2 ? HOLZ : HELL, { rz: rz + (i % 2 ? dreh : -dreh) }));
      pfosten(a.x, ya, a.z);
      if (d + FELD > BIS - 0.01) pfosten(b.x, yb, b.z);
    }
  }
  // Eine Laterne am Zaun, damit man abends sieht, wer da wartet und was vorbeifährt
  for (const { x, z, y } of LATERNEN) {
    g.cyl(0.05, 0.065, 1.75, x, y, z, 0x34373d, {}, 8);
    g.box(0.2, 0.26, 0.2, x, y + 1.75, z, 0xffd08a, { glow: 1.3, snow: 0 });
    g.cone(0.2, 0.16, x, y + 2.01, z, 0x34373d, {}, 4);
  }
  return g;
  function pfosten(x: number, y: number, z: number): void {
    g.cyl(0.065, 0.075, OBEN + 0.3, x, y - 0.2, z, HOLZ, {}, 7);
    g.ball(0.085, x, y + OBEN + 0.1, z, 0xf2f6fc, { sy: 0.6 }, 7);
  }
}
