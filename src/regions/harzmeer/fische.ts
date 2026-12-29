import { TAU, lerp } from '../../core/math.ts';
import type { World } from '../../sim/world.ts';
import { ringe } from '../../view/wasser.ts';
import { SEA } from '../../world/table/shapes.ts';
import type { Site } from '../contract.ts';
import type { Model } from '../model.ts';
import { place } from '../place.ts';
import { spritzer } from './eiskante/schlange.ts';
import { HUE, area, moving, nothing, sheet } from './kit.ts';
import { FISCHE, RING_DAUER, SPRUNG_DAUER, platscher } from './platsch.ts';

/** Bemalter Holzfisch, 1,5 lang, Nase nach +z. Der Schneeball auf der Nase ist nur manchmal dabei. */
const fisch = (farbe: number, flosse: number): Model<{ readonly schlag: number; readonly ball: boolean }> => moving({
  name: 'Holzfisch', area: area(-0.4, 0.4, -0.9, 0.7, 0.8), base: nothing,
  // Auch der Rumpf ist ein bewegtes Teil, sonst bliebe er liegen.
  parts: [{ name: 'rumpf', at: [0, 0, 0], detail: nothing, base: (g) => {
    g.ball(0.34, 0, 0, 0, farbe, { sx: 0.62, sz: 1.75, snow: 0 }, 14);
    g.ball(0.3, 0, -0.07, 0.04, HUE.flour, { sx: 0.62, sz: 1.72, snow: 0 }, 12);
    for (const z of [-0.22, 0.02]) g.ball(0.345, 0, 0.012, z, flosse, { sx: 0.63, sy: 1.0, sz: 0.14, snow: 0 }, 12);
    sheet(g, 'rueckenflosse', 3, 1, (u, v) => [0, 0.24 + v * 0.26 * Math.sin(Math.PI * (0.15 + u * 0.8)), 0.28 - u * 0.58 - v * 0.1], flosse, { both: true, snow: 0 });
    for (const s of [-1, 1]) {
      sheet(g, 'bauchflosse' + s, 1, 1, (u, v) => [s * (0.17 + v * 0.26), -0.08 - v * 0.15, 0.16 - u * 0.22 - v * 0.12], flosse, { both: true, snow: 0 });
      g.ball(0.075, s * 0.165, 0.09, 0.36, HUE.flour, { sx: 0.5, snow: 0 }, 9);
      g.ball(0.04, s * 0.2, 0.09, 0.375, HUE.ink, { sx: 0.5, snow: 0 }, 7);
    }
  } },
    { name: 'schwanz', at: [0, 0, -0.5], base: (g) => sheet(g, 'schwanzflosse', 2, 4, (u, v) => [0, (v - 0.5) * (0.12 + u * 0.62), -u * (0.3 + 0.16 * Math.abs(v - 0.5) * 2)], flosse, { both: true, snow: 0 }), detail: nothing },
    { name: 'ball', at: [0, 0.12, 0.72], base: (g) => g.ball(0.17, 0, 0, 0, 0xf4f8ff, { snow: 0 }, 10), detail: nothing },
  ],
  pose: ({ schlag, ball }) => ({ schwanz: { ry: schlag }, ball: { show: ball } }),
});
/** Unter dem Tisch des Meeres sieht sie niemand. */
const FORT = SEA.level - 3;

export function fische(site: Site): (w: World) => void {
  const schwarm = ([[0xe07a2e, HUE.band], [HUE.paper, HUE.rule], [HUE.glass, HUE.salt]] as const).slice(0, FISCHE).map(([a, b]) => place(site, fisch(a, b), [0, FORT, 110]));
  return (w) => {
    const da = platscher(w), kreise: [number, number, number, number][] = [];
    for (const f of schwarm) f.group.position.y = FORT;
    for (const p of da) {
      kreise.push([...p.at, w.time - p.zeit, 0.8]);
      if (!p.sprung) continue;
      const { zeit, von, nach, fängt } = p.sprung, t = (w.time - zeit) / SPRUNG_DAUER, f = schwarm[p.fisch]!;
      kreise.push([...von, w.time - zeit - 0.08, 0.7], [...nach, w.time - zeit - SPRUNG_DAUER + 0.08, 1]);
      if (t < 0 || t > 1) continue;
      const hoch = fängt ? 2.5 : 1.9, dx = nach[0] - von[0], dz = nach[1] - von[1], weit = Math.hypot(dx, dz);
      f.group.rotation.order = 'YXZ';
      f.group.position.set(lerp(von[0], nach[0], t), SEA.level - 0.75 + (hoch + 0.75) * 4 * t * (1 - t), lerp(von[1], nach[1], t));
      f.group.rotation.set(-Math.atan2((hoch + 0.75) * 4 * (1 - 2 * t), weit), Math.atan2(dx, dz), Math.sin(t * TAU) * 0.25);
      f.pose({ schlag: Math.sin(w.time * 22) * 0.55, ball: fängt });
    }
    // Auch die Pinguine am Eis plumpsen hinein.
    for (const p of spritzer(w, RING_DAUER)) kreise.push([p.x, p.z, p.alter, p.stark]);
    const jung = kreise.filter(([, , alter]) => alter >= 0 && alter < RING_DAUER).slice(-ringe.value.length);
    ringe.value.forEach((v, i) => { const k = jung[i]; if (k) v.set(k[0], k[1], k[2] / RING_DAUER, k[3]); else v.w = 0; });
  };
}
