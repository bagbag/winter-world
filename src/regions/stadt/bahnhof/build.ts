import * as THREE from 'three';
import type { World } from '../../../sim/world.ts';
import { Clock } from '../../../view/clock.ts';
import { KIND } from '../../../view/windows.ts';
import type { Level, Scene } from '../../contract.ts';
import { facing } from '../../place.ts';
import { SNOW, WARM, WOOD } from '../farben.ts';
import { gruss } from './gruss.ts';

const open: Level = (w) => (w.hour > 15.5 || w.hour < 8 ? 1 : 0);
/** Anzeigetafel am Bahnsteig */
function departures(w: World): string {
  const { q, eta } = w.rail.trains.filter((t) => t.kind !== 'güter').map((t) => ({ q: t, eta: w.rail.eta(t) })).sort((a, b) => a.eta - b.eta)[0]!;
  const when = eta === 0 ? 'abfahrbereit' : eta < 60 ? 'in Kürze' : 'pünktlich, später';
  return `${q.name}: ${when}\nHerr Eilig: ${w.people.misses} × knapp`;
}

export const scene: Scene = {
  build: (site) => {
    const g = site.g;
    g.at(-12, 0, 41.6, 0, () => {
      const brick = 0xa8553d, trim = 0xe0d0b2;
      g.box(17.4, 0.5, 4.2, 0, -0.18, 0, 0x837c74);
      for (const [x, w, h] of [[-5.9, 5, 3.6], [0, 6.6, 5], [5.9, 5, 3.6]] as const) {
        g.box(w, h, 3.7, x, 0.1, 0, brick);
        g.box(w + 0.16, 0.2, 3.86, x, h - 0.1, 0, trim);
        g.box(w + 0.1, 0.16, 3.8, x, 1.9, 0, trim);
        g.roof(w + 0.6, 1.7, 4.4, x, h + 0.1, 0, 0x4c5560);
        g.roof(w + 0.45, 1.7, 4.1, x, h + 0.27, 0, SNOW);
      }
      g.box(1.5, 1.9, 0.14, 0, 0.1, -1.86, 0x5c3a26, { snow: 0 });
      g.box(1.5, 1.9, 0.14, 0, 0.1, 1.86, 0x5c3a26, { snow: 0 });
    });
    for (const x of [-19.2, -16.6, -14.2, -9.8, -7.4, -4.8]) for (const s of [-1, 1]) site.window({ m: facing(x, 1.25, 41.6 + s * 1.9, s > 0 ? 0 : Math.PI), w: 1.1, h: 1.15, kind: KIND.regal }, open);
    for (const x of [-13.8, -12, -10.2]) for (const s of [-1, 1]) site.window({ m: facing(x, 3.5, 41.6 + s * 1.9, s > 0 ? 0 : Math.PI), w: 0.9, h: 1.2, kind: KIND.zufall }, open);
    const clocks = [new Clock(-12, 5.35, 43.95, 0, 0.62, site.q), new Clock(-12, 5.35, 39.25, Math.PI, 0.62, site.q)];
    // Bahnsteig und Dach
    g.box(38, 0.42, 2.2, -12, -0.12, 45.55, 0x9b938a);
    g.box(38, 0.05, 0.18, -12, 0.3, 46.45, 0xe9e2d2, { snow: 0 });
    for (let x = -27; x <= 3; x += 5) {
      g.cyl(0.08, 0.1, 2.7, x, 0.3, 44.7, 0x33493f, {}, 6);
      g.beam([x, 2.6, 44.7], [x, 3, 46], 0.05, 0x33493f);
    }
    g.box(33, 0.12, 2.3, -12, 3, 45.3, 0x3f5b4f);
    g.box(32.8, 0.16, 2.2, -12, 3.12, 45.3, SNOW);
    for (let x = -25; x <= 1; x += 6.5) {
      g.box(1.5, 0.08, 0.42, x, 0.75, 44.75, WOOD);
      g.box(1.5, 0.4, 0.06, x, 0.85, 44.55, WOOD);
      for (const s of [-0.6, 0.6]) g.box(0.08, 0.45, 0.4, x + s, 0.3, 44.75, 0x2c2c30);
      g.ball(0.11, x + 2.4, 2.84, 45.3, WARM, { glow: 5, snow: 0 }, 6);
      site.lamp({ x: x + 2.4, z: 45.6, r: 5, color: WARM, power: 0.6 });
    }
    const banner = site.sign({ text: gruss.text, w: 7.4, h: 1, o: { bg: '#7d1f27', fg: '#ffe9bd', px: 128, lamp: 2.6 }, at: [-12, 3.62, 46.42], ry: 0 });
    g.box(7.6, 1.16, 0.08, -12, 3.04, 46.34, 0x4a2a1c, { snow: 0.6 });
    const board = site.sign({ text: '', w: 2.6, h: 1, o: { bg: '#10243d', fg: '#ffe08a', border: '#d7dde6', px: 128 }, at: [-6.6, 2.3, 46.02], ry: 0 });
    for (const x of [-28.5, 4.5]) {
      site.sign({ text: 'Tellerrand', w: 2.6, h: 0.62, o: { bg: '#1c3f66', fg: '#ffffff' }, at: [x, 1.7, 45.1], ry: 0 });
      g.box(2.7, 0.7, 0.06, x, 1.35, 45.05, 0xe8e8e8, { snow: 0.4 });
      for (const k of [-1.1, 1.1]) g.cyl(0.05, 0.05, 1.5, x + k, 0.3, 45.03, 0x55585f, {}, 6);
    }

    const group = new THREE.Group();
    group.add(...clocks.map((c) => c.group));
    let shown = '', greeting = gruss.text;
    return {
      group,
      update: (w) => {
        for (const c of clocks) c.set(w.hour);
        const s = departures(w);
        if (s !== shown) board.write((shown = s));
        if (gruss.text !== greeting) banner.write((greeting = gruss.text));
      },
    };
  },
};
