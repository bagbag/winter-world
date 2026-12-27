import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cycle, newJoints, strike, type Act, type Ctx, type Gait } from '../src/view/folk/acts.ts';
import { TUNES, beastCycle, legOf, solveBeast, tune, type BeastPose, type Species } from '../src/view/folk/beasts.ts';
import { ITEMS } from '../src/view/folk/items.ts';
import { CAST, invent, outfitOf } from '../src/view/folk/outfit.ts';
import { World } from '../src/sim/world.ts';
import { ANKLE, B, HIP, J, STRIDE, newGrip, solve } from '../src/view/folk/skeleton.ts';

const GAITS: Gait[] = ['munter', 'gemütlich', 'eilig', 'würdig', 'schlurft', 'hüpft', 'watschelt', 'stapft'];
const ACTS: Act[] = ['steh', 'geh', 'schau', 'sitz', 'wink', 'arbeit', 'reit', 'ski', 'singt', 'bläst', 'eis', 'renn', 'trag', 'schieb', 'zieh', 'iss', 'trink', 'plauder', 'tanz', 'lach', 'stolper', 'hinfall', 'wirf', 'jubel', 'strick', 'frier', 'schlaf'];
const SPECIES: Species[] = ['hund', 'dackel', 'spitz', 'katze', 'reh', 'hirsch', 'fuchs', 'pferd', 'schaf', 'bommelschaf', 'ziege'];
const ctx = (o: Partial<Ctx>): Ctx => ({ time: 5, seed: 0.3, gait: 'munter', mood: 'ruhig', hold: '', carry: false, step: 0, speed: 0, since: 1, spin: 0, ...o });
/** Punkt der Ruhelage nach der Haltung */
const at = (b: Float32Array, bone: number, x: number, y: number, z: number): [number, number] => {
  const i = bone * 12;
  return [b[i + 4]! * x + b[i + 5]! * y + b[i + 6]! * z + b[i + 7]!, b[i + 8]! * x + b[i + 9]! * y + b[i + 10]! * z + b[i + 11]!];
};

/** Größtes Rutschen einer Sohle am Boden. Verfolgt wird, was gerade aufliegt: Ferse, Mitte oder Ballen. */
function slip(speed: number, stride: number, pose: (step: number) => { points: () => [number, number][]; groups: number }): number {
  const dt = 1 / 240, last = new Map<number, number>();
  let worst = 0, x = 0, contacts = 0;
  for (let i = 0; i < 480; i++) {
    x += speed * dt;
    const { points, groups } = pose(x / stride), all = points(), per = all.length / groups;
    for (let f = 0; f < groups; f++) {
      let low = f * per;
      for (let k = low; k < (f + 1) * per; k++) if (all[k]![0] < all[low]![0]) low = k;
      for (let k = f * per; k < (f + 1) * per; k++) {
        const down = k === low && all[k]![0] < 0.004;
        if (!down) { last.delete(k); continue; }
        const world = all[k]![1] + x, first = last.get(k);
        if (first === undefined) { last.set(k, world); contacts++; } else worst = Math.max(worst, Math.abs(world - first));
      }
    }
  }
  assert.ok(contacts > 3, 'Kein Fuß berührt den Boden');
  return worst;
}

test('Füße der Bewohner rutschen in keiner Gangart', () => {
  const j = newJoints(), out = new Float32Array(STRIDE), grip = newGrip();
  for (const gait of GAITS) for (const v of [0.8, 1.2, 1.6, 2.1, 2.6, 3.4]) {
    const worst = slip(v, cycle(v, gait), (step) => {
      strike(j, 'geh', ctx({ step, speed: v, gait }));
      solve(j, { girth: 1, head: 1 }, out, 0, grip);
      return { groups: 2, points: () => [B.footL, B.footR].flatMap((b) => [-0.045, 0.085].map((z): [number, number] => {
        // Hüpfer heben die ganze Figur; gemessen wird das Standbein ohne diesen Hub.
        const [y, w] = at(out, b, b === B.footL ? 0.075 : -0.075, 0, z);
        return [y - j[J.rise]!, w];
      })) };
    });
    assert.ok(worst < 0.03, `${gait} bei ${v}: ${worst.toFixed(3)}`);
  }
});

test('Hufe und Pfoten rutschen nicht', () => {
  const o = new Float32Array(TUNES), out = new Float32Array(STRIDE);
  for (const kind of SPECIES) for (const v of [1.5, 3, 6]) {
    const leg = legOf(kind);
    const worst = slip(v * leg, beastCycle(kind, v), (step) => {
      tune(o, kind, 'geh', { time: 4, seed: 0.2, step, speed: v, since: 3 });
      return { groups: 4, points: () => [0, 1, 2, 3].map((i) => [o[13 + i * 2]!, o[14 + i * 2]!]) };
    });
    assert.ok(worst < 0.016, `${kind} bei ${v}: ${worst.toFixed(3)}`);
    solveBeast(o, kind, out, 0);
    assert.ok(out.every(Number.isFinite));
  }
});

test('Jede Haltung mit jeder Handsache ergibt ein heiles Gerippe über dem Boden', () => {
  const j = newJoints(), out = new Float32Array(STRIDE), grip = newGrip();
  for (const act of ACTS) for (const hold of ['', ...Object.keys(ITEMS)]) for (const since of [0, 0.6, 1.3, 4]) {
    strike(j, act, ctx({ hold, since, time: 9 + since }));
    solve(j, { girth: 1.1, head: 1 }, out, 0, grip);
    assert.ok(out.every(Number.isFinite), `${act} mit ${hold}`);
    if (act !== 'hinfall') for (const b of [B.footL, B.footR]) assert.ok(at(out, b, b === B.footL ? 0.075 : -0.075, ANKLE, 0)[0] > ANKLE - 0.03, `${act} mit ${hold}: Fuß im Boden`);
    assert.ok(at(out, B.hips, 0, HIP, 0)[0] > 0.08, `${act} mit ${hold}: Hüfte im Boden`);
  }
});

test('Tiere bleiben in jeder Haltung über dem Boden', () => {
  const o = new Float32Array(TUNES), out = new Float32Array(STRIDE);
  for (const kind of SPECIES) for (const pose of ['steh', 'sitz', 'liegt', 'frisst', 'schau', 'bettelt', 'putzt'] as BeastPose[]) for (let i = 0; i < 12; i++) {
    tune(o, kind, pose, { time: i * 1.7, seed: 0.2, step: 0, speed: 0, since: 3 });
    solveBeast(o, kind, out, 0);
    assert.ok(out.every(Number.isFinite), `${kind} ${pose}`);
    for (let f = 0; f < 4; f++) assert.ok(o[13 + f * 2]! >= -1e-6, `${kind} ${pose}: Fuß im Boden`);
  }
});

test('Namen führen zu ihrer Figur, Unbekannte bekommen immer dieselbe', () => {
  for (const [said, who] of [['Bäcker Krume', 'Krume'], ['Oma Masche', 'Masche'], ['Herr Eilig', 'Eilig']] as const) {
    const o = outfitOf(said), c = CAST[who]!;
    assert.deepEqual([o.age, o.hair, o.skin, o.nose], [c.age, c.hair, c.skin, c.nose], said);
  }
  assert.deepEqual(invent('Jemand 7'), invent('Jemand 7'));
  assert.notDeepEqual(invent('Jemand 7'), invent('Jemand 8'));
});

test('Jeder Bewohner der Anlage bekommt ein Aussehen in seinem Alter, benannte Figuren gibt es nur einmal', () => {
  const seen = new Map<string, string>();
  for (const p of new World().people.list) {
    if (p.kind === 'fuchs') continue;
    const o = outfitOf(p.name, { kid: p.kind === 'kind', coat: p.coat, hat: p.hat });
    assert.equal(o.age === 'kind', p.kind === 'kind', p.name);
    const look = JSON.stringify(o);
    assert.ok(!seen.has(look) || seen.get(look) === p.name, `${p.name} sieht aus wie ${seen.get(look)}`);
    seen.set(look, p.name);
  }
});
