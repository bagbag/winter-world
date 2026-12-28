import * as THREE from 'three';
import { smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { BUCHSAUM, buchrand } from '../../../world/table/index.ts';
import type { Draw, Scene } from '../../contract.ts';
import { grid, steps } from '../../flaechen.ts';
import type { V3 } from '../../model.ts';
import { yarn } from '../../wollweiden/schafweide/kit.ts';
import { neben, profil, züge, type Punkt, type Rand } from '../kante.ts';
import { BAND } from './lage.ts';

const LEINEN = 0xd8c6a2, HELL = 0xe4d6b8, TIEF = 0xb39d74;
const TUCH: readonly Rand[] = [
  { raus: -1.7, hoch: 0, farbe: LEINEN }, { raus: -1.1, hoch: 0.17, farbe: HELL }, { raus: -0.35, hoch: 0.24, farbe: LEINEN }, { raus: 0, hoch: 0.17, farbe: TIEF }, { raus: 0.05, hoch: -0.12, farbe: TIEF },
];
/** Lose Kettfäden, flach auf dem Schnee: zwei Dreiecke je Faden */
const fäden = (l: readonly Punkt[]): Draw => (g) => {
  const pos: number[] = [], nor: number[] = [], w = 0.035;
  l.slice(1).forEach((q, i) => {
    for (const längs of [-0.75, -0.45, -0.15]) {
      const n = Math.abs(Math.sin(i * 12.9 + längs * 78.2) * 43.7) % 1, lang = 0.35 + n * 0.75, schief = (n - 0.5) * 0.4;
      const a = neben(q, -0.02, längs, 0.12), b = neben(q, lang, längs + schief, 0.05), s = (p: V3, k: number): V3 => [p[0] + q.dx * w * k, p[1], p[2] + q.dz * w * k];
      for (const p of [s(a, -1), s(a, 1), s(b, 1), s(a, -1), s(b, 1), s(b, -1)]) pos.push(...p), nor.push(0, 1, 0);
    }
  });
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.add(b, 0, 0, 0, 1, 1, 1, HELL, { snow: 0.1 });
};
/** Lesezeichen, das aus dem Bücherstapel über die Naht ins Gipsgebirge reicht. */
function lesezeichen(g: Geo): void {
  const ROT = 0xa92f35, ROSA = 0xc44b4a, GOLD = 0xd9a94a, teile = züge(BAND, 0.8, 14), [d, e] = teile.at(-1)!.slice(-2) as [Punkt, Punkt], ende = { ...e, dx: d.dx, dz: d.dz };
  for (const q of teile) {
    const r = [-1.5, -1.28, -1.05, 1.05, 1.28, 1.5];
    grid(g, steps(q.length - 1), r, (i, v) => neben(q[i]!, v, 0, (Math.abs(v) === 1.5 ? 0.1 : 0.24) + 0.24 * (1 - smooth(1.6, 3.2, Math.abs(buchrand(q[i]!.p[0], q[i]!.p[2]))))), 0, { cell: (_, j) => (j === 1 || j === 3 ? GOLD : j === 2 ? ROT : ROSA), snow: 0.08, stuff: 'stoff' });
  }
  // Am Ende gebündelt, daran die Quaste
  g.ball(0.75, ...neben(ende, 0, 0.7, 0.5), GOLD, { snow: 0.2 }, 12);
  for (let i = 0; i < 11; i++) { const r = (i - 5) * 0.21; yarn(g, [neben(ende, r * 0.4, 1.1, 0.5), neben(ende, r * 1.1, 2.4, 0.28), neben(ende, r * 1.7, 4 + (i % 3) * 0.25, 0.12)], 0.12, i % 2 ? ROSA : ROT, { n: 4, sides: 4, snow: 0.15 }); }
}
/** Das Bücherland liegt als Leinendecke auf dem Schnee, am Rand ausgefranst. */
export const leinen: Scene = {
  build: (site) => {
    for (const l of züge(BUCHSAUM, 1, 20)) {
      profil(site.g, l, TUCH, { snow: 0.25, stuff: 'stoff' });
      const m = l[l.length >> 1]!.p;
      site.near(m[0], m[2], fäden(l), { until: 90 });
    }
    lesezeichen(site.g);
    return null;
  },
};
