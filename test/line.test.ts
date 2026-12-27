import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Path, spline, type XZ } from '../src/core/path.ts';
import { Crossings, carLimit, meets, type OnRoute, type Track } from '../src/sim/crossing.ts';
import { Line, type Berths, type CarPose, type LineTrain, type LineVehicle } from '../src/sim/line.ts';

const DT = 1 / 30;
const carPose = (): CarPose => ({ x: 0, y: 0, z: 0, dx: 1, dz: 0, dy: 0 });
const ellipse = (rx: number, rz: number, cx = 0, cz = 0): Path => {
  const pts: XZ[] = Array.from({ length: 24 }, (_, i) => [cx + rx * Math.cos((i / 24) * Math.PI * 2), cz + rz * Math.sin((i / 24) * Math.PI * 2)]);
  return new Path(spline(pts, true), true);
};
const point = (p: Path, s: number): XZ => {
  const o = p.at(s, carPose());
  return [o.x, o.z];
};

/** Ring mit Steigung, drei Halten und drei verschieden schnellen Zügen */
function ring(): Line {
  const path = ellipse(160, 90);
  for (let i = 0; i < path.n; i++) path.ys[i] = 3 + 3 * Math.sin((i / (path.n - 1)) * Math.PI * 2);
  const L = path.len;
  const train = (id: string, speed: number, start: number): LineTrain => ({ id, name: id, speed, start, cars: [['dampflok', 5.6], ['tender', 2.6], ['wagen', 6.4], ['wagen', 6.4]] });
  return new Line(path, [['nord', 0.2, 17], ['west', 0.45, 9], ['süd', 0.8, 12]].map(([place, f, dwell]) => ({ place: place as string, at: point(path, L * (f as number)), dwell: dwell as number })),
    [train('schnell', 9, 0), train('mittel', 7, 60), train('langsam', 4, 120)]);
}

test('Ring: Züge halten Abstand, fahren ohne Ruck, folgen dem Weg und bedienen jeden Halt', () => {
  const line = ring(), L = line.path.len, halts = new Map<string, number>(), o = carPose(), q = carPose();
  let before = line.vehicles.map((v) => ({ v: v.v, s: v.s, state: v.state })), queued = 0;
  for (let i = 0; i < 1800 / DT; i++) {
    line.step(DT);
    line.vehicles.forEach((v, k) => {
      const b = before[k]!, lead = line.vehicles[(k + 1) % 3]!;
      const gap = ((lead.s - v.s + L) % L) - (v.len + lead.len) / 2;
      assert.ok(gap > 3.99 && gap < L, `${v.id} hält nur ${gap} Abstand`);
      if (gap < 5 && v.v < 0.05 && v.state === 'fährt') queued++;
      assert.ok(v.v - b.v <= 0.75 * DT + 1e-9 && b.v - v.v <= Math.max(1.6 * DT, 0.031), `Ruck bei ${v.id}: ${b.v} → ${v.v}`);
      assert.ok((v.s - b.s + L) % L <= 9 * DT + 0.031, 'kein Sprung');
      if (v.state === 'hält' && b.state !== 'hält') halts.set(v.id, (halts.get(v.id) ?? 0) + 1);
      if (i % 30) return;
      v.cars.forEach((c, w) => {
        line.carPose(v, w, o);
        const s = v.s + v.len / 2 - c.back - c.len / 2;
        line.path.at(s, q);
        assert.ok(Math.hypot(o.x - q.x, o.y - q.y, o.z - q.z) < 0.15, 'Wagen liegt auf dem Weg');
        assert.ok(Math.abs(Math.hypot(o.dx, o.dz) - 1) < 1e-6);
        assert.ok(Math.abs(o.dy - (line.path.at(s + 0.5, carPose()).y - line.path.at(s - 0.5, carPose()).y)) < 0.02, 'Neigung folgt der Steigung');
      });
    });
    before = line.vehicles.map((v) => ({ v: v.v, s: v.s, state: v.state }));
  }
  assert.ok(queued > 0, 'der schnelle Zug läuft auf');
  for (const v of line.vehicles) assert.ok(halts.get(v.id)! >= 6, `${v.id} hielt nur ${halts.get(v.id)}-mal`);
});

test('Ein Zug mit einem einzigen Halt fährt ganze Runden', () => {
  const path = ellipse(40, 30);
  const line = new Line(path, [{ place: 'a', at: point(path, 50), dwell: 4 }], [{ id: 't', name: 't', cars: [['triebwagen', 7]], speed: 6, start: 50 }]);
  const v = line.vehicles[0]!;
  let halts = 0, way = 0, last = v.s, was: string = v.state;
  for (let i = 0; i < 300 / DT; i++) {
    line.step(DT);
    way += (v.s - last + path.len) % path.len;
    if (v.state === 'hält' && was !== 'hält') {
      halts++;
      assert.ok(Math.abs(way - path.len * halts) < 0.5);
    }
    last = v.s;
    was = v.state;
  }
  assert.ok(halts >= 5);
});

/** Vergleicht jede Schätzung mit der wirklichen Ankunft. */
function checkEta(line: Line, v: LineVehicle, places: readonly string[], seconds: number): void {
  const open: { place: string; at: number; eta: number }[] = [];
  let checked = 0;
  for (let i = 0; i < seconds / DT; i++) {
    if (i % 200 === 0) for (const place of places) open.push({ place, at: i * DT, eta: line.eta(v, place) });
    line.step(DT);
    for (let k = open.length - 1; k >= 0; k--) {
      const e = open[k]!;
      if (line.eta(v, e.place) !== 0) continue;
      const real = (i + 1) * DT - e.at;
      if (e.eta > 0) {
        assert.ok(Math.abs(real - e.eta) < 1 + real * 0.03, `${e.place}: geschätzt ${e.eta.toFixed(1)}, wirklich ${real.toFixed(1)}`);
        checked++;
      }
      open.splice(k, 1);
    }
  }
  assert.ok(checked > 20);
}
test('Ankunft wird auf wenige Sekunden genau geschätzt', () => {
  const p = ellipse(160, 90);
  const solo = new Line(p, [['a', 100], ['b', 130], ['c', 600]].map(([place, s]) => ({ place: place as string, at: point(p, s as number), dwell: 10 })), [{ id: 't', name: 't', cars: [['elok', 5]], speed: 7, start: 0 }]);
  checkEta(solo, solo.vehicles[0]!, ['a', 'b', 'c'], 600);
  assert.equal(solo.eta(solo.vehicles[0]!, 'nirgends'), Infinity);
  const b = boat();
  checkEta(b, b.vehicles[0]!, ['kai', 'insel', 'riff'], 600);
});

/** Kai (Anfang), Insel (unterwegs), Riff (Ende) */
function boat(berths: Berths | null = null, id = 'nussschale', start = 0): Line {
  const path = new Path(spline([[0, 90], [40, 110], [70, 150], [120, 160]]));
  const at = [0, path.len * 0.4, path.len].map((s) => point(path, s));
  return new Line(path, ['kai', 'insel', 'riff'].map((place, i) => ({ place, at: at[i]!, dwell: 8 })), [{ id, name: id, cars: [['boot', 5]], speed: 4, start }], berths);
}
test('Boot: pendelt, wendet weich an beiden Enden und hält unterwegs in beiden Richtungen', () => {
  const line = boat(), v = line.vehicles[0]!, o = carPose();
  line.carPose(v, 0, o);
  let last = { ...o }, was: string = v.state;
  const visits: string[] = [];
  for (let i = 0; i < 400 / DT; i++) {
    line.step(DT);
    line.carPose(v, 0, o);
    assert.ok(Math.hypot(o.x - last.x, o.z - last.z) < 0.17, 'das Boot springt nicht');
    assert.ok(o.dx * last.dx + o.dz * last.dz > Math.cos(0.06), 'das Boot dreht nicht ruckartig');
    if (v.v > 0.5) assert.ok((o.x - last.x) * o.dx + (o.z - last.z) * o.dz > 0, 'der Bug zeigt voraus');
    if (v.state === 'hält' && was !== 'hält') visits.push(['kai', 'insel', 'riff'].find((p) => line.eta(v, p) === 0)!);
    last = { ...o };
    was = v.state;
  }
  assert.deepEqual(visits.slice(0, 5), ['insel', 'riff', 'insel', 'kai', 'insel']);
});

test('Boote verschiedener Linien teilen sich einen Anleger nacheinander', () => {
  const berths: Berths = new Map();
  const one = boat(berths, 'eins', 0), two = boat(berths, 'zwei', 60);
  const a = one.vehicles[0]!, b = two.vehicles[0]!, o = carPose(), q = carPose();
  const visits = { eins: 0, zwei: 0 };
  let waited = 0;
  for (let i = 0; i < 2400 / DT; i++) {
    const was = [a.state, b.state];
    // Das zweite Boot trödelt, damit sich alle Lagen zueinander ergeben.
    one.step(DT);
    two.step(DT, () => (i % 4000 < 900 && b.v === 0 ? 0 : Infinity));
    [a, b].forEach((v, k) => {
      if (v.state === 'hält' && was[k] !== 'hält') visits[v.id as 'eins' | 'zwei']++;
    });
    one.carPose(a, 0, o);
    two.carPose(b, 0, q);
    for (const [x, y] of [[a, b], [b, a]] as const) if (x.state !== 'fährt' && y.state !== 'fährt') assert.ok(Math.hypot(o.x - q.x, o.z - q.z) > 5, 'zwei Boote an einem Anleger');
    if ([a, b].some((v) => v.state === 'fährt' && v.v < 0.01 && Math.abs(v.left - 8) < 0.1)) waited++;
  }
  assert.ok(waited > 0, 'mindestens einmal wartet eines');
  assert.ok(visits.eins > 20 && visits.zwei > 15, JSON.stringify(visits));
});

test('Speichern und Laden: danach läuft alles genau gleich weiter', () => {
  const setups: (() => Line)[] = [ring, () => boat(new Map())];
  const seen = new Set<string>();
  for (const make of setups) {
    const line = make();
    for (let i = 0; i < 400 / DT; i++) {
      line.step(DT);
      if (i % 211) continue;
      line.vehicles.forEach((v) => seen.add(v.state));
      const saved = JSON.parse(JSON.stringify(line.save())) as ReturnType<Line['save']>, copy = make();
      assert.ok(copy.load(saved));
      assert.deepEqual(copy.save(), line.save());
      const twin = make();
      twin.load(saved);
      for (let k = 0; k < 300; k++) {
        copy.step(DT);
        twin.step(DT);
      }
      assert.deepEqual(copy.save(), twin.save());
    }
    // Der letzte geladene Stand gegen das Original
    const copy = make();
    copy.load(line.save());
    for (let k = 0; k < 3000; k++) {
      copy.step(DT);
      line.step(DT);
    }
    assert.deepEqual(copy.save(), line.save());
  }
  assert.deepEqual([...seen].sort(), ['abfahrbereit', 'fährt', 'hält', 'wendet']);
});

test('Ein unpassender Speicherstand wird abgelehnt und ändert nichts', () => {
  const line = ring();
  for (let i = 0; i < 900; i++) line.step(DT);
  const good = line.save();
  for (const bad of [[], good.slice(1), good.map((g) => ({ ...g, id: 'x' })), good.map((g) => ({ ...g, left: g.left + 5 })), good.map((g) => ({ ...g, s: NaN })), good.map((g) => ({ ...good[0]!, id: g.id }))]) {
    assert.equal(line.load(bad), false);
    assert.deepEqual(line.save(), good);
  }
});

test('Unmögliche Linien brechen beim Aufbau ab', () => {
  const p = ellipse(40, 30), open = new Path([[0, 0], [50, 0]]);
  const t = (id: string, start: number): LineTrain => ({ id, name: id, cars: [['elok', 5]], speed: 5, start });
  const stop = { place: 'a', at: point(p, 90), dwell: 5 };
  assert.throws(() => new Line(p, [stop], [t('a', 0), t('b', 6)]), /zu dicht/);
  assert.throws(() => new Line(p, [], [t('a', 0)]), /Halt/);
  assert.throws(() => new Line(open, [], [t('a', 0), t('b', 30)]), /genau ein/);
});

/* --------------------------------------------------------------- Übergänge */

type Box = { x: number; z: number; dx: number; dz: number; l: number; w: number };
const hit = (a: Box, b: Box): boolean => {
  const pts = (q: Box) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([u, v]) => [q.x + (q.dx * q.l * u!) / 2 - (q.dz * q.w * v!) / 2, q.z + (q.dz * q.l * u!) / 2 + (q.dx * q.w * v!) / 2] as const);
  const A = pts(a), B = pts(b);
  for (const [ax, az] of [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]] as const) {
    const pa = A.map(([x, z]) => x * ax + z * az), pb = B.map(([x, z]) => x * ax + z * az);
    if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
  }
  return true;
};

test('Zwei Übergänge dicht hintereinander: ein Hindernis, keine Berührung, kein Stillstand', { timeout: 120_000 }, () => {
  // Zwei Bahnen kreuzen die Straße 14 Einheiten auseinander, wie Stadtbahn und Ring im Westen.
  const road = new Path([[-70, 0], [70, 0]]);
  const tracks = [ellipse(45, 60, -52, 5), ellipse(60, 45, 66, -8)];
  const trains = (name: string, len: number, starts: number[]): LineTrain[] => starts.map((start, i) => ({ id: name + i, name, start, speed: 6 + i, cars: [['elok', 5.6], ['güter', 5], ['güter', 5]].slice(0, len) as [['elok', number]] }));
  // Der erste Halt liegt kurz vor dem Übergang: Während der Zug dort steht, bleibt die Schranke offen.
  const sa = meets(tracks[0]!, road).find((m) => m.x > -20)!, sb = meets(tracks[1]!, road).find((m) => m.x < 20)!;
  assert.ok(Math.abs(sb.x - sa.x - 14) < 1, `Abstand ${sb.x - sa.x}`);
  const lines = [
    new Line(tracks[0]!, [{ place: 'vor', at: point(tracks[0]!, sa.sa - 16), dwell: 10 }], trains('stadt', 3, [120, 240])),
    new Line(tracks[1]!, [{ place: 'fern', at: point(tracks[1]!, sb.sa + 150), dwell: 5 }], trains('ring', 2, [60, 170])),
  ];
  const x = new Crossings([{ track: lines[0]!, s: sa.sa }, { track: lines[1]!, s: sb.sa }]);
  const at = [sa.x, sb.x];

  type Car = { dir: 1 | -1; s: number; v: number; vmax: number; len: number; still: number; rounds: number };
  const cars: Car[] = ([1, -1] as const).flatMap((dir) => [0, 14, 28, 42].map((s, i) => ({ dir, s, v: 0, vmax: dir < 0 && i === 3 ? 1.6 : 4.6, len: [2.7, 3.6, 3.1, 3.4][i]!, still: 0, rounds: 0 })));
  const route = (c: Car): OnRoute[] => (c.dir > 0 ? [0, 1] : [1, 0]).map((i) => ({ gate: x.gates[i]!, d: (c.dir > 0 ? at[i]! + 70 : 70 - at[i]!) - c.s }));
  const o = carPose(), trainStill = lines.map((l) => l.vehicles.map(() => 0));
  const stat = { mayDrive: 0, bothClosed: 0, openWhileHalt: 0, jam: 0, trainWaits: 0 };

  for (let i = 0; i < 5400 / DT; i++) {
    const t = i * DT;
    // Ab und zu trödelt jemand zu Fuß auf den Gleisen, dann muss auch der Zug warten.
    x.gates.forEach((g, k) => (g.peds = (t + k * 70) % 140 < 25 && (g.peds || g.bar === 0) ? 1 : 0));
    x.step(DT, cars.map((c) => ({ len: c.len, route: route(c) })));
    lines.forEach((l) => l.step(DT, (v) => x.trainLimit(l, (s) => l.ahead(v, s))));
    for (const c of cars) {
      let free = Infinity;
      for (const q of cars) if (q !== c && q.dir === c.dir) free = Math.min(free, ((q.s - c.s + 170) % 170) - q.len - 1.5);
      // Stau: Kurz hinter dem zweiten Übergang ist zeitweise dicht.
      const block = 70 + 7 + 6 - c.s;
      if (t % 90 < 40 && block > -0.5) free = Math.min(free, Math.max(0, block));
      const limit = Math.max(0, Math.min(free, carLimit(route(c), c.len, free)));
      if (free < 1 && c.v < 0.05) stat.jam++;
      const want = Math.min(c.vmax, Math.sqrt(5.2 * limit));
      c.v = want < c.v ? Math.max(want, c.v - 7 * DT) : Math.min(want, c.v + 1.9 * DT);
      const d = Math.min(limit, c.v * DT);
      c.still = d > 0.001 ? 0 : c.still + DT;
      c.s += d;
      // Hinter der Straße beginnt die Runde von vorn; der Weg zurück liegt außerhalb des Bilds.
      if (c.s > 170) {
        c.s -= 170;
        c.rounds++;
      }
      const first = c.dir > 0 ? at[0]! + 70 : 70 - at[1]!, last = c.dir > 0 ? at[1]! + 70 : 70 - at[0]!;
      if (c.s > first - 2.9 && c.s - c.len < last + 2.2) {
        assert.ok(c.still < 0.5, `t=${t.toFixed(1)}: Auto steht zwischen den Schranken`);
        stat.mayDrive++;
      }
      for (const { gate, d: q } of route(c)) if (q < 1 && q + c.len > -1) assert.ok(gate.bar <= 0.15, `t=${t.toFixed(1)}: die Schranke senkt sich auf ein Auto`);
      assert.ok(c.still < 180, `t=${t.toFixed(1)}: Auto kommt nicht mehr weiter`);
    }
    if (x.gates.every((g) => g.bar === 1)) stat.bothClosed++;
    if (lines[0]!.vehicles.some((v) => v.state === 'hält') && !x.gates[0]!.closed) stat.openWhileHalt++;
    lines.forEach((l, k) => l.vehicles.forEach((v, n) => {
      trainStill[k]![n] = v.state === 'fährt' && v.v < 0.05 ? trainStill[k]![n]! + DT : 0;
      assert.ok(trainStill[k]![n]! < 60, `t=${t.toFixed(1)}: ${v.id} steht fest`);
      if (trainStill[k]![n]! > 1 && x.gates[k]!.peds && l.ahead(v, x.gates[k]!.s) < 4) stat.trainWaits++;
      // Unter einem Zug ist die Schranke zu.
      if (Math.abs(l.ahead(v, x.gates[k]!.s) + v.len / 2) < v.len / 2) assert.ok(x.gates[k]!.bar === 1 && !x.gates[k]!.peds, `t=${t.toFixed(1)}: ${v.id} fährt über einen offenen Übergang`);
    }));
    if (i % 2) continue;
    const boxes = cars.filter((c) => c.s < 140).map((c): Box => ({ x: (c.s - c.len / 2 - 70) * c.dir, z: 1.2 * c.dir, dx: 1, dz: 0, l: c.len, w: 1.5 }));
    for (const l of lines) for (const v of l.vehicles) v.cars.forEach((w, n) => {
      l.carPose(v, n, o);
      if (Math.abs(o.z) > 12) return;
      const train: Box = { x: o.x, z: o.z, dx: o.dx, dz: o.dz, l: w.len, w: 2 };
      for (const b of boxes) assert.ok(!hit(train, b), `t=${t.toFixed(1)}: ${v.id} trifft ein Auto bei ${b.x.toFixed(1)}`);
    });
  }
  console.log({ ...stat, rounds: cars.map((c) => c.rounds) });
  for (const [k, n] of Object.entries(stat)) assert.ok(n > 0, `Lage kam nicht vor: ${k}`);
  for (const c of cars) assert.ok(c.rounds > 15, `Auto schaffte nur ${c.rounds} Runden`);
});

test('Auto: Einfahrt in die Gruppe nur bei Platz dahinter und lauter offenen Schranken', () => {
  const quiet: Track = { margin: () => Infinity };
  const x = new Crossings([{ track: quiet, s: 0 }, { track: quiet, s: 0 }, { track: quiet, s: 0 }]);
  const [a, b, far] = x.gates as [OnRoute['gate'], OnRoute['gate'], OnRoute['gate']];
  const pair = (d: number) => [{ gate: a, d }, { gate: b, d: d + 14 }];
  assert.equal(carLimit(pair(10), 3.6, Infinity), Infinity);
  assert.ok(Math.abs(carLimit(pair(10), 3.6, 20) - 6.8) < 1e-9, 'Platz zwischen den Schranken genügt nicht');
  b.closed = true;
  assert.ok(Math.abs(carLimit(pair(10), 3.6, Infinity) - 6.8) < 1e-9, 'die hintere Schranke hält schon vor der vorderen auf');
  assert.equal(carLimit(pair(2), 3.6, Infinity), Infinity, 'wer darin ist, fährt hinaus');
  assert.equal(carLimit(pair(-6), 3.6, Infinity), Infinity, 'zwischen den Schranken geht es weiter, auch wenn die hintere schließt');
  assert.equal(carLimit([{ gate: a, d: 10 }, { gate: b, d: 40 }], 3.6, Infinity), 40 - 3.2, 'weit auseinander: jeder für sich');
  b.closed = false;
  x.step(DT, [{ len: 3.6, route: [...pair(-6), { gate: far, d: 40 }] }]);
  assert.deepEqual(x.gates.map((g) => g.busy), [false, true, false], 'der verlassene Übergang ist frei, der nächste gehört noch dem Auto');
});

test('Freier Übergang: der Zug fährt ohne zu bremsen durch', () => {
  const path = ellipse(160, 90);
  for (const speed of [4, 7, 9]) {
    const line = new Line(path, [{ place: 'a', at: point(path, 0), dwell: 3 }], [{ id: 't', name: 't', cars: [['elok', 5], ['güter', 5]], speed, start: 0 }]);
    const v = line.vehicles[0]!, x = new Crossings([{ track: line, s: 400 }]);
    let full = false;
    while (v.s < 420) {
      x.step(DT, []);
      line.step(DT, (t) => x.trainLimit(line, (s) => line.ahead(t, s)));
      if (full) assert.equal(v.v, speed, `bremst bei ${v.s.toFixed(1)}`);
      full ||= v.v === speed;
    }
    assert.ok(full);
  }
});
