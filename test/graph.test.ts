import assert from 'node:assert/strict';
import { test } from 'node:test';
import { routeTo, shortest, type Edges } from '../src/core/graph.ts';
import { makeRng } from '../src/core/math.ts';
import { lanes, walk } from '../src/world/layout.ts';
import { townSum } from './town-sum.ts';

const near = (a: number, b: number, what: string) => assert.ok(a === b || Math.abs(a - b) < 1e-3, `${what}: ${a} statt ${b}`);

/* Heutige Suchen, abgeschrieben aus people.ts und traffic.ts */
function flowToday(target: number): Int32Array {
  const f = new Int32Array(walk.length).fill(-1), dist = new Float32Array(walk.length).fill(Infinity), done = new Uint8Array(walk.length);
  dist[target] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < walk.length; i++) if (!done[i] && dist[i]! < Infinity && (u < 0 || dist[i]! < dist[u]!)) u = i;
    if (u < 0) return f;
    done[u] = 1;
    for (const l of walk[u]!.links) {
      const d = dist[u]! + l.len + (l.zebra >= 0 ? 4 : 0);
      if (d < dist[l.to]!) {
        dist[l.to] = d;
        f[l.to] = u;
      }
    }
  }
}
function lanesToday(starts: [number, number][]): { dist: Map<number, number>; prev: Map<number, number> } {
  const dist = new Map(starts), prev = new Map<number, number>(), open = starts.map(([l]) => l);
  while (open.length) {
    open.sort((a, b) => dist.get(b)! - dist.get(a)!);
    const l = open.pop()!;
    for (const n of lanes[l]!.next) {
      const d = dist.get(l)! + n.path.len;
      if (d < (dist.get(n.id) ?? Infinity)) {
        dist.set(n.id, d);
        prev.set(n.id, l);
        open.push(n.id);
      }
    }
  }
  return { dist, prev };
}
const walkEdges: Edges = (u, visit) => {
  for (const l of walk[u]!.links) visit(l.to, l.len + (l.zebra >= 0 ? 4 : 0));
};
const laneEdges: Edges = (u, visit) => {
  for (const n of lanes[u]!.next) visit(n.id, n.path.len);
};

test('Leute: gleiche Weglängen wie heute, von überall nach überall', () => {
  /** Reine Länge und Länge mit Aufschlag je Zebrastreifen */
  const along = (f: Int32Array, a: number, target: number): [number, number] => {
    let len = 0, cost = 0;
    while (a !== target) {
      const n = f[a]!;
      if (n < 0) return [Infinity, Infinity];
      const l = walk[a]!.links.find((q) => q.to === n)!;
      len += l.len;
      cost += l.len + (l.zebra >= 0 ? 4 : 0);
      a = n;
    }
    return [len, cost];
  };
  let islands = 0;
  for (let t = 0; t < walk.length; t++) {
    const old = flowToday(t), neu = shortest(walk.length, [[t, 0]], walkEdges);
    for (let a = 0; a < walk.length; a++) {
      const [len, cost] = along(old, a, t), [len2, cost2] = along(neu.prev, a, t);
      near(len2, len, `Länge ${a}→${t}`);
      near(cost2, cost, `Kosten ${a}→${t}`);
      near(neu.dist[a]!, cost, `dist ${a}→${t}`);
      if (cost === Infinity) islands++;
    }
  }
  assert.ok(islands > 0, 'das Bergdorf ist zu Fuß nicht erreichbar');
});

test('Verkehr: gleiche Weglängen wie heute, auch zurück auf die eigene Spur', () => {
  for (const from of lanes) {
    const all = lanesToday([[from.id, 0]]), neu = shortest(lanes.length, [[from.id, 0]], laneEdges);
    for (const to of lanes) near(neu.dist[to.id]!, all.dist.get(to.id) ?? Infinity, `distances ${from.id}→${to.id}`);

    const starts = from.next.map((n): [number, number] => [n.id, n.path.len]), plan = lanesToday(starts);
    for (const to of lanes) {
      const r = shortest(lanes.length, starts, laneEdges, to.id), route = routeTo(r, to.id);
      const want = plan.dist.get(to.id);
      if (want === undefined) {
        assert.equal(route, null);
        continue;
      }
      near(route!.reduce((s, l) => s + lanes[l]!.path.len, 0), want, `plan ${from.id}→${to.id}`);
      let at = from;
      for (const l of route!) {
        assert.ok(at.next.includes(lanes[l]!), 'der Weg folgt den Abbiegespuren');
        at = lanes[l]!;
      }
      assert.equal(at, to);
    }
  }
});

test('Halde: große zufällige Netze, geprüft gegen die Dreiecksungleichung', () => {
  const rng = makeRng(5), n = 3000;
  const out = Array.from({ length: n }, () => Array.from({ length: 4 }, () => [rng.int(n), rng.int(6)] as const));
  const r = shortest(n, [[7, 0], [9, 3]], (u, visit) => out[u]!.forEach(([v, c]) => visit(v, c)));
  assert.equal(r.dist[7], 0);
  for (let u = 0; u < n; u++) {
    if (r.dist[u] === Infinity) continue;
    for (const [v, c] of out[u]!) assert.ok(r.dist[v]! <= r.dist[u]! + c);
    const p = r.prev[u]!;
    if (p >= 0) assert.ok(out[p]!.some(([v, c]) => v === u && r.dist[p]! + c === r.dist[u]), 'jeder Vorgänger erklärt die Länge genau');
    else assert.ok(u === 7 || u === 9);
  }
});

test('Die Stadt bleibt stehen, wenn ringsum etwas wächst', () => {
  // Wer die Stadt absichtlich umbaut, trägt hier die neue Summe ein. Sonst ist etwas verrutscht.
  assert.deepEqual(townSum(), { houses: '48187323', roads: 'eaab35a7', heights: 'b3964b01' });
});
