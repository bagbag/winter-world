import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { smooth } from '../src/core/math.ts';
import type { XZ } from '../src/core/path.ts';
import { Erzähler, stumm } from '../src/folge/erzaehler.ts';
import type { Folge } from '../src/folge/typen.ts';
import { Shown } from '../src/shown.ts';
import type { Person } from '../src/sim/people.ts';
import { am, gerade, type Auftritt, type Halt } from '../src/sim/regie.ts';
import { snapshot } from '../src/sim/save.ts';
import { World } from '../src/sim/world.ts';

const zwirn = (w: World): Person => w.people.list.find((p) => p.name === 'Schäfer Zwirn')!;
const A: XZ = [-262, 189], B: XZ = [-262, 193], C: XZ = [-266, 193];
/** Sucht, findet etwas, trägt es fort. */
const sucher: readonly Auftritt[] = [
  { name: 'sucht', ort: A, schaut: B, bleibt: 1, dort: { hold: 'laterne', lift: 0.3 } },
  { name: 'nimmt', ort: B, schaut: C, bleibt: (w) => w.regie.ist('ding', 'arm'), dort: { pose: 'arbeit' } },
  { name: 'fort', ort: C, schaut: A },
];
/** Fliegt auf seinen Hut und von dort in den Arm. */
const flug = (p: Person): readonly Halt[] => [
  { name: 'nest', ort: () => ({ x: -250, y: 20, z: 190, ry: 0 }), bleibt: 1.5 },
  { name: 'hut', ort: am(p, 1.1), an: 'zwirn', dauer: 2, bleibt: 1, unterwegs: 'fliegt', haltung: 'liegt' },
  { name: 'arm', ort: am(p, 0.6, 0.3), an: 'zwirn', dauer: 0.5 },
];
const lauf = (w: World, sek: number, dt = 1 / 30, je?: () => void): void => {
  for (let i = 0; i < Math.round(sek / dt); i++) w.step(dt), je?.();
};
const probe = (ab?: string, ding?: string): { w: World; p: Person } => {
  const w = new World(), p = zwirn(w);
  w.regie.führe('zwirn', p, sucher, ab);
  w.regie.bewege('ding', flug(p), ding);
  return { w, p };
};
const weit = (a: { x: number; z: number }, [x, z]: XZ): number => Math.hypot(a.x - x, a.z - z);

test('Regie: Leute und Dinge gehen ihre Stationen, bei grobem und feinem Schritt gleich', () => {
  const einmal = (dt: number) => {
    const { w, p } = probe(), wann = new Map<string, number>();
    let alt = w.regie.lage('ding')!;
    lauf(w, 14, dt, () => {
      for (const n of ['zwirn', 'ding']) {
        const s = w.regie.stand(n)!;
        if (s.da && !wann.has(`${n}/${s.station}`)) wann.set(`${n}/${s.station}`, s.seit);
      }
      const l = w.regie.lage('ding')!;
      assert.ok(Math.hypot(l.x - alt.x, l.y - alt.y, l.z - alt.z) < 14 * dt + 0.01, 'Das Ding springt');
      alt = l;
    });
    assert.ok(weit(p, C) < 0.01);
    const hand = am(p, 0.6, 0.3)(w);
    assert.deepEqual([alt.x, alt.y, alt.z], [hand.x, hand.y, hand.z], 'Es hängt an ihm, wo er auch steht');
    assert.deepEqual([p.hold, p.lift, p.pose], ['', 0, 'steh']);
    return wann;
  };
  const grob = einmal(1 / 30), fein = einmal(1 / 120);
  assert.deepEqual([...grob.keys()].sort(), ['ding/arm', 'ding/hut', 'ding/nest', 'zwirn/fort', 'zwirn/nimmt', 'zwirn/sucht']);
  for (const [k, t] of grob) assert.ok(Math.abs(t - fein.get(k)!) < 0.1, `${k}: ${t} und ${fein.get(k)}`);
});

test('Regie: An jeder Station lässt sich beginnen, sofort und ohne Reste', () => {
  for (const s of sucher) {
    const { w, p } = probe(s.name);
    assert.ok(w.regie.ist('zwirn', s.name));
    assert.ok(weit(p, s.ort) < 1e-9 && p.visible && !p.inside && !p.day);
    lauf(w, 0.1);
    assert.equal(p.hold, s.dort?.hold ?? '');
  }
});

test('Regie: Wer mittendrin versetzt wird, lässt nichts in der Hand, in der Luft oder besetzt zurück', () => {
  const w = new World(), p = zwirn(w), id = 'wollweiden/schafweide:zählen';
  const plan: readonly Auftritt[] = [
    { name: 'steht', ort: A, schaut: B },
    {
      name: 'sitzt', ort: B, schaut: C, frist: 60, unterwegs: { hold: 'laterne', rush: true },
      *weg(people, q) {
        const platz = people.visits.claim(q, id)!;
        people.float(q, q.y + 3);
        try {
          for (;;) yield;
        } finally {
          platz.free();
        }
      },
    },
  ];
  const frei = (): number => {
    let n = 0;
    for (const zu: (() => void)[] = []; ; n++) {
      const c = w.people.visits.claim(p, id);
      if (!c) return zu.forEach((f) => f()), n;
      zu.push(c.free);
    }
  };
  w.regie.führe('zwirn', p, plan);
  const vorher = frei();
  assert.ok(vorher > 0);
  w.regie.bewege('ding', flug(p), 'arm');
  w.regie.los('zwirn', 'sitzt');
  lauf(w, 1);
  assert.deepEqual([frei(), p.hold, p.rush, p.aloft], [vorher - 1, 'laterne', true, true]);
  assert.ok(w.regie.lage('ding'), 'Solange er geht, trägt er es mit');
  w.regie.stelle('zwirn', 'steht');
  assert.equal(w.regie.lage('ding'), null);
  lauf(w, 0.1);
  assert.deepEqual([frei(), p.hold, p.rush, p.aloft, p.lift], [vorher, '', false, false, 0]);
  assert.ok(weit(p, A) < 1e-9);
});

test('Regie: Kommt jemand nicht an oder tritt etwas nie ein, geht es nach der Frist trotzdem weiter', () => {
  const w = new World(), p = zwirn(w);
  let offen = true;
  w.regie.führe('zwirn', p, [
    { name: 'a', ort: A, schaut: B, bleibt: () => false, frist: 2 },
    { name: 'b', ort: B, schaut: C, frist: 3, bleibt: 0.5, *weg() { try { for (;;) yield; } finally { offen = false; } } },
    { name: 'c', ort: C, schaut: A },
  ]);
  lauf(w, 4.5);
  assert.deepEqual(w.regie.stand('zwirn')?.station, 'b');
  lauf(w, 1);
  assert.ok(!offen && p.alpha > 0 && p.visible);
  lauf(w, 8);
  assert.ok(w.regie.ist('zwirn', 'c') && weit(p, C) < 0.01 && p.alpha === 1);
});

test('Regie: Ein Ding löst sich ohne Ruck von einem Rennenden, und wird der versetzt, fliegt es ruhig weiter', () => {
  const w = new World(), p = zwirn(w), sanft: Halt['bahn'] = (u, a, b) => gerade(smooth(0, 1, u), a, b);
  w.regie.führe('zwirn', p, [{ name: 'a', ort: [-262, 189], schaut: B }, { name: 'b', ort: [-262, 215], schaut: B, tempo: 4, frist: 30 }]);
  w.regie.bewege('ding', [{ name: 'hut', ort: am(p, 1.1), an: 'zwirn' }, { name: 'nest', ort: () => ({ x: -250, y: 20, z: 190, ry: 0 }), dauer: 3, bahn: sanft }]);
  w.regie.los('zwirn', 'b');
  lauf(w, 2);
  w.regie.los('ding', 'nest');
  let alt = w.regie.lage('ding')!, v = 4;
  const ruhig = (): void => {
    const l = w.regie.lage('ding')!, neu = Math.hypot(l.x - alt.x, l.z - alt.z) * 30;
    assert.ok(Math.abs(neu - v) < 0.6, `ruckt von ${v.toFixed(2)} auf ${neu.toFixed(2)}`);
    [alt, v] = [l, neu];
  };
  lauf(w, 1, 1 / 30, ruhig);
  w.regie.stelle('zwirn', 'a');
  const l = w.regie.lage('ding')!;
  assert.ok(Math.hypot(l.x - alt.x, l.z - alt.z) < 1e-9);
  lauf(w, 2.2);
  assert.ok(w.regie.ist('ding', 'nest'));
});

test('Regie: `beginn` geschieht einmal je Ankunft', () => {
  const w = new World(), p = zwirn(w), da: string[] = [];
  const merkt = <T extends { name: string }>(l: readonly T[]) => l.map((s) => ({ ...s, beginn: () => void da.push(s.name) }));
  w.regie.führe('zwirn', p, merkt(sucher));
  w.regie.bewege('ding', merkt(flug(p)));
  lauf(w, 14);
  assert.deepEqual([...da].sort(), ['arm', 'fort', 'hut', 'nest', 'nimmt', 'sucht']);
  w.regie.stelle('zwirn', 'sucht');
  assert.equal(da.at(-1), 'sucht');
});

test('Regie im Film: Anhalten, Springen und Verlassen mitten im Flug lassen die eigene Welt, wie sie war, und jedes Kapitel beginnt sauber', () => {
  const folge: Folge = {
    id: 'probe', titel: 'Probe', bild: 'schuh', kapitel: [{
      id: '1', titel: '1', bild: 'schuh', einstieg: null, lage: (w) => void (w.hour = 9), vorlauf: 1,
      aufstellung: (w) => (w.regie.führe('zwirn', zwirn(w), sucher), w.regie.bewege('ding', flug(zwirn(w)))),
      einstellungen: [{ id: '1.1', dauer: 30, text: null, blick: { frame: (_, __, pos, look) => (pos.set(-250, 25, 210), look.set(-262, 12, 190)) } }],
    }],
  };
  const own = new World(), shown = new Shown(own), cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 500);
  lauf(own, 2);
  const bild = () => JSON.stringify([{ ...snapshot(own), at: 0 }, own.time, own.people.list.map((p) => [p.x, p.z, p.hold, p.lift, p.note, !!p.day])]), vorher = bild();
  const e = new Erzähler([folge], shown, { art: () => {}, kapitel: () => {}, text: () => {}, gesehen: () => {}, ende: () => {} }, stumm);
  const bis = (f: () => boolean) => {
    for (let i = 0; i < 900 && !f(); i++) {
      shown.advance(e.steht ? 0 : 1 / 30);
      if (e.läuft) e.update(1 / 30, cam);
    }
    assert.ok(f());
  };
  const fliegt = () => shown.world !== own && shown.world.regie.lage('ding')?.haltung === 'fliegt';
  e.springe('probe/1');
  bis(fliegt);
  const alt = shown.world, da = JSON.stringify(alt.regie.lage('ding'));
  e.halt(true);
  for (let i = 0; i < 60; i++) shown.advance(e.steht ? 0 : 1 / 30), e.update(1 / 30, cam);
  assert.equal(JSON.stringify(alt.regie.lage('ding')), da, 'Im Halt bleibt es in der Luft stehen');
  e.springe('probe/1');
  bis(() => shown.world !== alt && shown.world !== own && shown.world.regie.ist('ding', 'nest') && shown.world.regie.ist('zwirn', 'sucht'));
  bis(fliegt);
  e.beende(false);
  bis(() => shown.world === own);
  assert.equal(own.regie.lage('ding'), null);
  assert.equal(own.regie.stand('zwirn'), null);
  assert.equal(bild(), vorher);
});
