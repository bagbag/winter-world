import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cycle, newJoints, strike, yawnOver, type Act, type Ctx, type Gait } from '../src/view/folk/acts.ts';
import * as THREE from 'three';
import { TUNES, beastCycle, beastLayers, legOf, solveBeast, tune, type BeastPose, type Species } from '../src/view/folk/beasts.ts';
import { ITEMS } from '../src/view/folk/items.ts';
import { CAST, JOBS, invent, outfitOf, type Beard, type Coat, type Extra, type Glasses, type Hair, type Hat, type Neck, type Nose, type Outfit } from '../src/view/folk/outfit.ts';
import { chunk, type Layer } from '../src/view/folk/cloth.ts';
import { FolkView, type Folk } from '../src/view/folk/folk.ts';
import { ROOM, dress, layersOf } from '../src/view/folk/wardrobe.ts';
import { World } from '../src/sim/world.ts';
import { ANKLE, B, HIP, J, STRIDE, newGrip, solve } from '../src/view/folk/skeleton.ts';

const GAITS: Gait[] = ['munter', 'gemütlich', 'eilig', 'würdig', 'schlurft', 'hüpft', 'watschelt', 'stapft'];
const ACTS: Act[] = ['steh', 'geh', 'schau', 'sitz', 'wink', 'arbeit', 'reit', 'ski', 'singt', 'bläst', 'eis', 'renn', 'schuh', 'schreck', 'horcht', 'hebel', 'krault', 'nachwink', 'seufz', 'trag', 'schieb', 'zieh', 'iss', 'trink', 'plauder', 'tanz', 'lach', 'stolper', 'hinfall', 'wirf', 'jubel', 'strick', 'frier', 'schlaf', 'gähn', 'speist', 'werkelt', 'liegt', 'daumen', 'steckt', 'beugt', 'angelehnt', 'hochschau', 'zuckt', 'fängt', 'beschaut', 'verneigt', 'zeigt', 'verdutzt'];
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
      solve(j, { girth: 1, head: 1, saum: 0.1, weite: 0.2 }, out, 0, grip);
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
  for (const act of ACTS) for (const hold of ['', 'lamm', ...Object.keys(ITEMS)]) for (const since of [0, 0.6, 1.3, 4]) {
    strike(j, act, ctx({ hold, since, time: 9 + since }));
    solve(j, { girth: 1.1, head: 1, saum: 0.1, weite: 0.2 }, out, 0, grip);
    assert.ok(out.every(Number.isFinite), `${act} mit ${hold}`);
    if (act !== 'hinfall' && act !== 'reit') for (const b of [B.footL, B.footR]) assert.ok(at(out, b, b === B.footL ? 0.075 : -0.075, ANKLE, 0)[0] > ANKLE - 0.03, `${act} mit ${hold}: Fuß im Boden`);
    assert.ok(at(out, B.hips, 0, HIP, 0)[0] > 0.08, `${act} mit ${hold}: Hüfte im Boden`);
  }
});

test('Gähnt nebenbei: Kopf zurück, Mund auf, und nur eine freie Hand geht davor', () => {
  const j = newJoints(), ruhig = newJoints(), hand = (o: Float32Array): number => Math.max(o[J.handLY]!, o[J.handRY]!);
  for (const [act, hold, carry, frei] of [['steh', '', false, true], ['sitz', '', false, true], ['trag', 'paket', true, false]] as const) {
    const c = { ...ctx({ hold, time: 9 }), carry };
    strike(ruhig, act, c);
    strike(j, act, c);
    yawnOver(j, c, act, 1);
    assert.ok(j[J.open]! > 0.9 && j[J.eyes]! < 0.1 && j[J.nod]! < ruhig[J.nod]!, act);
    assert.equal(hand(j) > hand(ruhig) + 0.1, frei, `${act}: Hand`);
    strike(j, act, c);
    yawnOver(j, c, act, 0);
    assert.deepEqual([...j].map((v) => v.toFixed(5)), [...ruhig].map((v) => v.toFixed(5)), `${act}: ohne Gewicht ändert sich nichts`);
  }
  strike(ruhig, 'schlaf', ctx({}));
  j.set(ruhig);
  yawnOver(j, ctx({}), 'schlaf', 1);
  assert.deepEqual(j, ruhig, 'Wer schläft, gähnt nicht mit');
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

test('Das Aussehen passt zur Anrede', () => {
  for (const n of ['Oma Ottilie', 'Frau Fröstel', 'Tante Kapitel', 'Wirtin Sprotte', 'Leimrührerin Zäh', 'Brater Käthe']) assert.ok(outfitOf(n).beard === '' && !['glatze', 'kranz'].includes(outfitOf(n).hair), n);
  for (const n of ['Opa Henkel', 'Herr Umlauf', 'Hauer Grob', 'Kranführer Löffler']) assert.ok(outfitOf(n).coat !== 'kleid' && !['dutt', 'bob', 'lang', 'zöpfe', 'schwanz'].includes(outfitOf(n).hair), n);
  assert.equal(outfitOf('Opa Henkel').age, 'alt');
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

/** Alle Zutaten. Als Record, damit die Typprüfung eine neue Zutat hier einfordert. */
const all = <K extends string>(o: Record<K, 1>): K[] => Object.keys(o) as K[];
const HAIR = all<Hair>({ glatze: 1, kranz: 1, kurz: 1, wuschel: 1, locken: 1, bob: 1, lang: 1, dutt: 1, zöpfe: 1, schwanz: 1 });
const BEARD = all<Beard>({ '': 1, schnauzer: 1, kinnbart: 1, backenbart: 1, vollbart: 1, rauschebart: 1 });
const NOSE = all<Nose>({ knopf: 1, knolle: 1, spitz: 1 });
const HAT = all<Hat>({ '': 1, bommel: 1, schieber: 1, zylinder: 1, melone: 1, kapitän: 1, schaffner: 1, bäcker: 1, förster: 1, helm: 1, stirnlampe: 1, kopftuch: 1, stirnband: 1, zipfel: 1, fell: 1, barett: 1, südwester: 1, krempe: 1, topfhut: 1, ohrenwärmer: 1, turban: 1 });
const COAT = all<Coat>({ mantel: 1, jacke: 1, stepp: 1, kleid: 1, uniform: 1, latz: 1, kittel: 1, talar: 1, poncho: 1, pulli: 1 });
const NECK = all<Neck>({ '': 1, schal: 1, schlauch: 1, kragen: 1, pelz: 1, beffchen: 1, fliege: 1, halstuch: 1 });
const GLASSES = all<Glasses>({ '': 1, rund: 1, eckig: 1, dick: 1, schutz: 1, monokel: 1, sonne: 1 });
const EXTRA = all<Extra>({ tasche: 1, rucksack: 1, schürze: 1, werkzeug: 1, leiter: 1, seil: 1, umhang: 1, orden: 1, kelle: 1, fernglas: 1, postsack: 1, wichtel: 1, streifen: 1, bänder: 1, schlüssel: 1, maßband: 1, stifte: 1, flicken: 1, weihnachtsmann: 1 });

test('Auch das größte mögliche Aussehen passt in seinen Platz', () => {
  const base: Outfit = { ...invent('Niemand'), hair: 'glatze', beard: '', nose: 'knopf', hat: '', coat: 'mantel', neck: '', glasses: '', extras: [], freckles: false };
  for (const d of [0, 1] as const) {
    const size = (l: readonly Layer[]) => l.reduce((s, q) => { const c = chunk(q, d); return { v: s.v + c.n, i: s.i + c.index.length }; }, { v: 0, i: 0 });
    const of = (o: Partial<Outfit>) => size(layersOf({ ...base, ...o }, d)), none = of({});
    for (const k of ['v', 'i'] as const) {
      const more = (l: Partial<Outfit>[]) => l.map((o) => of(o)[k] - none[k]).sort((a, b) => b - a);
      // Haare, Bart und Hut hängen voneinander ab, alles andere kommt einzeln dazu.
      const head = Math.max(...HAT.flatMap((hat) => HAIR.flatMap((hair) => BEARD.map((beard) => of({ hat, hair, beard })[k]))));
      // Umhang und Ähnliches richten sich nach dem Mantel, also Extras je Mantel.
      const body = Math.max(...COAT.map((coat) => {
        const plain = of({ coat })[k];
        return plain - none[k] + EXTRA.map((e) => of({ coat, extras: [e] })[k] - plain).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0);
      }));
      const most = head + body + more(NOSE.map((nose) => ({ nose })))[0]! + more(NECK.map((neck) => ({ neck })))[0]! + more(GLASSES.map((glasses) => ({ glasses })))[0]! + more([{ freckles: true }])[0]!;
      assert.ok(most <= ROOM[d][k], `Fassung ${d}, ${k}: ${most} von ${ROOM[d][k]}`);
      for (const s of SPECIES) assert.ok(size(beastLayers(s))[k] <= ROOM[d][k], `${s} in Fassung ${d}`);
    }
  }
  for (const c of [...Object.values(CAST), ...Object.values(JOBS)]) assert.ok((c.extras?.length ?? 0) <= 3, 'Mehr als drei Extras: Annahme hinter ROOM prüfen');
});

test('Ausgewürfelte Leute passen in ihren Platz, Überladene bekommen die gröbere Fassung statt eines Absturzes', () => {
  for (let i = 0; i < 1500; i++) for (const d of [0, 1] as const) {
    const g = dress(outfitOf(`Jemand ${i}`, { kid: i % 4 === 0, elf: i % 9 === 0 }), d);
    assert.ok(g.getAttribute('position').count <= ROOM[d].v && g.index!.count <= ROOM[d].i, `Jemand ${i}, Fassung ${d}`);
  }
  const view = new FolkView({ near: 2, mid: 2 }), camera = new THREE.PerspectiveCamera(40, 1.5, 0.1, 100), w = new World();
  w.people.list.length = 0;
  camera.position.set(0, 1, 4);
  camera.updateMatrixWorld();
  const packed: Folk = { x: 0, y: 0, z: 0, heading: 0, phase: 0, size: 1, coat: 0, hat: 0, pose: 'steh', hold: '', carry: false, alpha: 1, name: 'Lastesel', outfit: { ...invent('Lastesel'), extras: [...EXTRA, ...EXTRA, ...EXTRA] } };
  for (let i = 0; i < 30; i++) {
    w.time += 1 / 30;
    view.update(w, [packed], () => 0, { camera, height: 1200 }, []);
  }
  assert.deepEqual([view.stats.near, view.stats.mid, view.stats.far], [0, 0, 1]);
});

test('Teile mit demselben Namen sehen gleich aus, sonst trüge jeder die Ärmel dessen, der zuerst gebaut wurde', () => {
  const base = invent('Niemand'), bild = new Map<string, string>(), falsch = new Set<string>();
  let nr = 0;
  for (const coat of COAT) for (const neck of NECK) for (const e of [null, 'streifen', 'flicken', 'weihnachtsmann', 'wichtel', 'schürze'] as const) {
    for (const l of layersOf({ ...base, coat, neck, extras: e ? [e] : [] }, 0)) {
      if (!l.hang.startsWith('arm') && l.hang !== 'torso') continue;
      const c = chunk({ ...l, key: `${l.key}#${nr++}` }, 0), name = `${l.hang}/${l.key}`, jetzt = `${c.n} ${c.index.length}`;
      if ((bild.get(name) ?? jetzt) !== jetzt) falsch.add(name);
      bild.set(name, jetzt);
    }
  }
  assert.deepEqual([...falsch], []);
});
