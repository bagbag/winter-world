import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { XZ } from '../src/core/path.ts';
import { COILS, GOODS, HOOKS } from '../src/regions/harzmeer/hafen/harbour.ts';
import { ROUND } from '../src/regions/harzmeer/hafen/life.ts';
import { CRANE, EDGE, LANTERNS, PLANK, QUAY, SITZE, WURF } from '../src/regions/harzmeer/hafen/masse.ts';
import { drop } from '../src/regions/harzmeer/hafen/dienst.ts';
import { plan } from '../src/regions/harzmeer/hafen/plan.ts';
import { VOEGEL } from '../src/regions/harzmeer/moewen.ts';
import type { Seat } from '../src/regions/harzmeer/kit.ts';
import { World } from '../src/sim/world.ts';
import { aufSitz } from '../src/sim/sitz.ts';
import { PLÄTZE, SOFA, SOFAPLÄTZE, polster } from '../src/view/feuerwerk/publikum.ts';
import { newJoints, strike } from '../src/view/folk/acts.ts';
import { bake } from '../src/view/folk/cloth.ts';
import { outfitOf } from '../src/view/folk/outfit.ts';
import { STRIDE, newGrip, solve } from '../src/view/folk/skeleton.ts';
import { layersOf, shapeOf } from '../src/view/folk/wardrobe.ts';
import { walk } from '../src/world/layout.ts';

/* Das Publikum des Feuerwerks kommt nur für den Abend an den Kai. Kein Plan kennt es, darum prüft es sich hier. */
type Kasten = { readonly was: string; readonly x: number; readonly z: number; readonly ry: number; readonly w: number; readonly d: number };
const rund = (was: string, x: number, z: number, r: number): Kasten => ({ was, x, z, ry: 0, w: r * 2, d: r * 2 });
const kai = (was: string, [x, , z, ry = 0]: Seat, w: number, d: number): Kasten => ({ was, x: EDGE[0] + x, z: EDGE[2] + z, ry, w, d });
const am = (p: { readonly x: number; readonly z: number }): boolean => Math.abs(p.x) < 21 && p.z > EDGE[2] - QUAY.depth && p.z < EDGE[2] + 1;

const FEST: readonly Kasten[] = [
  ...plan.blocks!.filter(am).map((b, i) => ({ was: `Block ${i}`, x: b.x, z: b.z, ry: b.ry, w: b.w, d: b.d })),
  ...GOODS.map(([, s]) => kai('Kiste', s, 0.95, 0.75)),
  ...HOOKS.map((s) => kai('Poller', s, 0.72, 0.72)),
  ...COILS.map((s) => kai('Tauring', s, 0.95, 0.95)),
  ...LANTERNS.map(([x, , z]) => rund('Laterne', x, z, 0.25)),
  ...SITZE.map(([x, , z]) => rund('Möwe', x, z, 0.45)), ...VOEGEL.filter((v) => v.art !== 'gast').map(({ ruht: [x, , z] }) => rund('Möwe', x, z, 0.45)),
  ...(['links', 'rechts'] as const).map((s) => rund('Last am Kran', CRANE[0] + drop(s)[0], CRANE[2] + drop(s)[1], 0.75)),
  rund('Würfel', WURF[0], WURF[2], 0.8), { was: 'Planke', x: PLANK.x, z: 85.9, ry: 0, w: 1, d: 1 },
];

/** Wo Hafenleute stehen und gehen, alle 0,2 ein Punkt */
const LEUTE: readonly { readonly was: string; readonly at: XZ }[] = (() => {
  const out: { was: string; at: XZ }[] = [], linie = (was: string, l: readonly XZ[]): void => {
    for (let i = 1; i < l.length; i++) for (let [a, b] = [l[i - 1]!, l[i]!], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2)), k = 0; k <= n; k++) out.push({ was, at: [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n] });
  };
  for (const n of walk) for (const l of n.links) if (l.to > n.id) linie('Weg', l.pts);
  for (const { offer, nodes } of new World().people.visits.rooms.values()) for (const s of typeof offer.room === 'number' ? [] : offer.room) {
    const erst = s.via?.[0] ?? s.at, ab = nodes.map((i) => walk[i]!).reduce((a, b) => (Math.hypot(a.x - erst[0], a.z - erst[1]) <= Math.hypot(b.x - erst[0], b.z - erst[1]) ? a : b));
    linie(offer.id, [[ab.x, ab.z], ...(s.via ?? []), s.at]);
  }
  for (const s of ROUND) out.push({ was: s.note, at: s.at });
  return out.filter((p) => am({ x: p.at[0], z: p.at[1] }));
})();

const abstand = (k: Kasten, [x, z]: XZ): number => {
  const c = Math.cos(k.ry), s = Math.sin(k.ry), a = (x - k.x) * c - (z - k.z) * s, b = (x - k.x) * s + (z - k.z) * c;
  return Math.hypot(Math.max(0, Math.abs(a) - k.w / 2), Math.max(0, Math.abs(b) - k.d / 2));
};
/** Ecken und Kanten, alle 0,1 ein Punkt */
const umriss = (k: Kasten): XZ[] => {
  const out: XZ[] = [], c = Math.cos(k.ry), s = Math.sin(k.ry);
  for (let a = 0; a <= 1.0001; a += 0.05) for (const [u, v] of [[a, 0], [a, 1], [0, a], [1, a]] as const) {
    const p = (u - 0.5) * k.w, q = (v - 0.5) * k.d;
    out.push([k.x + p * c + q * s, k.z - p * s + q * c]);
  }
  return out;
};
const zwischen = (a: Kasten, b: Kasten): number => Math.min(...umriss(a).map((p) => abstand(b, p)), ...umriss(b).map((p) => abstand(a, p)), abstand(a, [b.x, b.z]));

/** Schulterbreite einer Figur der Größe 1, und so viel Luft bleibt zu einem, der vorbeigeht */
const SCHULTER = 0.34, LUFT = 0.25;
const sofaKasten = (): Kasten => ({ was: 'Sofa', x: SOFA.x + Math.sin(SOFA.ry) * SOFA.mitte, z: SOFA.z + Math.cos(SOFA.ry) * SOFA.mitte, ry: SOFA.ry, w: SOFA.w, d: SOFA.d });
const stößt = (k: Kasten, r: number): string[] => [
  ...FEST.filter((f) => zwischen(k, f) < r).map((f) => f.was),
  ...new Set(LEUTE.filter((p) => abstand(k, p.at) < r + SCHULTER + LUFT).map((p) => p.was)),
  ...(umriss(k).some(([x, z]) => Math.abs(x) + r > QUAY.length / 2 || z + r * 0.6 > EDGE[2] || z - r < EDGE[2] - QUAY.depth) ? ['Kante'] : []),
];

test('das Sofa am Kai steht frei: nicht in Kisten, Pollern und Möwen, nicht unter der Last am Kran und niemandem im Weg', () => {
  assert.ok(FEST.length > 30 && LEUTE.length > 200, 'die Prüfung kennt den Kai');
  assert.deepEqual(stößt(sofaKasten(), 0.03), []);
});

test('wer am Kai zusieht, steht frei: in keinem Ding, in keinem anderen und auf dem Kai', () => {
  const sofa = sofaKasten();
  for (const [i, [x, z, size]] of PLÄTZE.entries()) {
    const r = SCHULTER * size, wer = `Platz ${i} bei ${x}, ${z}`;
    assert.deepEqual(stößt(rund(wer, x, z, 0), r), [], wer);
    assert.ok(abstand(sofa, [x, z]) >= r, `${wer} steht im Sofa`);
    for (const [a, b, s] of PLÄTZE.slice(i + 1)) assert.ok(Math.hypot(a - x, b - z) >= r + SCHULTER * s, `${wer} steht in dem bei ${a}, ${b}`);
  }
});

test('auf dem Sofa liegen Schenkel und Mantel auf dem Polster, der Rücken lehnt an, und die Füße reichen zum Boden', () => {
  for (const act of ['sitz', 'sitzjubel'] as const) for (const [seit, vor, size, coat, hat] of SOFAPLÄTZE) {
    const o = outfitOf(`Jemand ${Math.round(coat * 997)} ${Math.round(hat * 991)}`, { coat, hat }), j = newJoints(), m = new Float32Array(STRIDE), wer = `${act}, Größe ${size}`;
    strike(j, act, { time: 1, seed: 0.3, gait: o.gait, mood: 'froh', hold: '', carry: false, step: 0, speed: 0, since: 2, spin: 0, size });
    solve(j, shapeOf(o), m, 0, newGrip());
    /** Jede Ecke des Netzes im Rahmen des Sofas, so wie der Grafikchip sie setzt */
    const ecken = (hang: RegExp): (readonly [number, number, number])[] => {
      const g = bake(layersOf(o).filter((l) => hang.test(l.hang)), {}, 0, shapeOf(o)), p = g.getAttribute('position'), s = g.getAttribute('aSkin');
      return Array.from({ length: p.count }, (_, i) => {
        const w = s.getZ(i) / 255, zeile = (b: number, k: number): number => m[b * 12 + k * 4]! * p.getX(i) + m[b * 12 + k * 4 + 1]! * p.getY(i) + m[b * 12 + k * 4 + 2]! * p.getZ(i) + m[b * 12 + k * 4 + 3]!;
        const [x, y, z] = [0, 1, 2].map((k) => (1 - w) * zeile(s.getX(i), k) + w * zeile(s.getY(i), k)) as [number, number, number];
        return [seit + x * size, aufSitz(SOFA.oben - 0.02, size) + y * size, vor + z * size];
      });
    };
    const über = (e: readonly (readonly [number, number, number])[]): number => Math.min(...e.filter(([x, , z]) => polster(x, z) > 0).map(([x, y, z]) => y - polster(x, z)));
    const beine = über(ecken(/^leg/)), mantel = über(ecken(/^torso/)), rücken = Math.min(...ecken(/^torso/).filter(([, y]) => y < 0.55).map(([, , z]) => z - SOFA.hinten)), sohle = Math.min(...ecken(/^foot/).map(([, y]) => y));
    assert.ok(beine > -0.015 && beine < 0.03, `${wer}: Schenkel ${beine.toFixed(3)} über dem Polster`);
    assert.ok(mantel > -0.015, `${wer}: Mantel ${mantel.toFixed(3)} über dem Polster`);
    assert.ok(rücken > -0.02 && rücken < 0.06, `${wer}: Rücken ${rücken.toFixed(3)} vor der Lehne`);
    assert.ok(sohle > -0.01 && sohle < 0.03, `${wer}: Sohle ${sohle.toFixed(3)} über dem Boden`);
  }
});
