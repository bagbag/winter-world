// Rechenzeit: 20 s
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PerspectiveCamera } from 'three';
import { Sound } from '../src/audio.ts';
import { ANTWORTEN } from '../src/audio/antworten.ts';
import { TOUCHES, istTipp, strike } from '../src/audio/cues.ts';
import { rakete, vorführung } from '../src/audio/feuerwerk.ts';
import type { Ear } from '../src/audio/hearing.ts';
import { Strip } from '../src/audio/kit.ts';
import { Scape } from '../src/audio/scape.ts';
import { TAKES, type Take, type TakeName } from '../src/audio/takes.ts';
import { griffe } from '../src/regions/all-griffe.ts';
import { sounds } from '../src/regions/all-sounds.ts';
import { Shown } from '../src/shown.ts';
import { PROGRAMM } from '../src/sim/feuerwerk.ts';
import { SimPort } from '../src/sim/port.ts';
import { World } from '../src/sim/world.ts';
import { citySetting } from '../src/view/camera/city.ts';

/* Node hat weder Web Audio noch eine langsame Leitung. Beides spielt sich hier in gedachter Zeit ab. */
class Knoten {
  constructor() {
    return new Proxy(this, { get: (_, k) => (k === 'connect' ? (n: unknown) => n : k === 'buffer' ? null : new Proxy(() => {}, { get: () => () => {} })), set: () => true });
  }
}
for (const k of ['GainNode', 'ConvolverNode', 'BiquadFilterNode', 'DynamicsCompressorNode', 'WaveShaperNode', 'StereoPannerNode']) Object.assign(globalThis, { [k]: Knoten });
const NAMEN = Object.keys(TAKES) as TakeName[], RATE = 1000;
type Puffer = { wer: TakeName; duration: number; length: number; numberOfChannels: 1; copyToChannel(d: Float32Array): void };
let gespielt: { wer: TakeName; um: number }[] = [], uhr = { currentTime: 0 };
class Quelle {
  loop = false;
  playbackRate = { setTargetAtTime() {} };
  private readonly buffer: Puffer;
  constructor(_: unknown, o: { buffer: Puffer; loop?: boolean }) {
    this.buffer = o.buffer;
    this.loop = !!o.loop;
  }
  connect<T>(n: T): T { return n; }
  start(um: number): void {
    if (!this.loop) gespielt.push({ wer: this.buffer.wer, um: Math.max(um, uhr.currentTime) });
  }
  stop(): void {}
}
/** Die Leitung: wie lange eine Aufnahme braucht, und was gerade unterwegs ist */
let dauert: (name: TakeName) => number = () => 0.2, bestellt: TakeName[] = [], leitung: { name: TakeName; um: number; an: () => void }[] = [];
Object.assign(globalThis, {
  AudioBufferSourceNode: Quelle,
  document: Object.assign(new EventTarget(), { baseURI: 'http://welt/', hidden: false }), addEventListener: () => {},
  fetch: (url: URL, { signal }: { signal: AbortSignal }) => new Promise((ja, nein) => {
    const name = NAMEN.find((n) => TAKES[n].file === decodeURIComponent(url.pathname.split('/').pop()!))!, bestellung = { name, um: uhr.currentTime + dauert(name), an: () => ja({ ok: true, arrayBuffer: async () => new Float32Array([NAMEN.indexOf(name)]).buffer }) };
    bestellt.push(name);
    leitung.push(bestellung);
    signal.addEventListener('abort', () => { leitung = leitung.filter((l) => l !== bestellung); nein(new Error('abgebrochen')); });
  }),
  OfflineAudioContext: class {
    async decodeAudioData(d: ArrayBuffer) {
      const nr = new Float32Array(d)[0]!, [at, sec] = (TAKES[NAMEN[nr]!] as Take).parts.at(-1)!;
      return { sampleRate: RATE, numberOfChannels: 1, getChannelData: () => new Float32Array(Math.ceil((at + sec) * RATE) + 1).fill(nr) };
    }
  },
});
const kontext = () => Object.assign(uhr, {
  sampleRate: RATE,
  createBuffer: (_: number, length: number, rate: number) => ({ wer: 'holz', duration: length / rate, length, numberOfChannels: 1, copyToChannel(d: Float32Array) { this.wer = NAMEN[d[0]!]!; } }) as Puffer,
});
performance.now = () => uhr.currentTime * 1000;
const ORT = [0, 1, -8] as const, NAH: Ear = { x: 0, y: 1, z: 0, rx: 1, ry: 0, rz: 0, fx: 0, fy: 0, fz: -1, dist: 10 };
/** Klanglandschaft ohne Dauerquellen, damit nur klingt, was der Test anschlägt */
const bühne = async () => {
  gespielt = [], bestellt = [], leitung = [], uhr = { currentTime: 1 };
  dauert = () => 0.2;
  const w = new World(), s = new Scape(kontext() as unknown as BaseAudioContext, w, { gesamt: 1, musik: 1, umgebung: 1 }, true);
  const still = { tick() {}, leave() {}, hush() {}, skip() {} };
  s.sources.clear();
  Object.assign(s, { folk: still, schwarm: still, interior: still, music: still });
  const lauf = async (sec: number): Promise<void> => {
    for (const bis = uhr.currentTime + sec; uhr.currentTime < bis - 1e-6;) {
      uhr.currentTime += 0.02;
      for (const l of leitung.filter((q) => q.um <= uhr.currentTime)) leitung.splice(leitung.indexOf(l), 1), l.an();
      await new Promise((r) => setImmediate(r));
      s.update(NAH);
    }
  };
  // Das Ohr geht an seinen Ort.
  await lauf(0.02);
  return { s, lauf };
};
const HORN = [['nebelhorn', 0, 0.5], ['möwe', 0.5, 0.3], ['möwe', 1.1, 0.25]] as const;
const tippe = (s: Scape, hits: Parameters<typeof strike>[4] = HORN, at: Parameters<typeof strike>[1] = ORT): void => s.tippe('horn', () => void strike(s, at, 16, 160, hits));
const wann = (wer: TakeName): number[] => gespielt.filter((g) => g.wer === wer).map((g) => g.um);
const nahe = (a: number, b: number, um = 0.03): void => assert.ok(Math.abs(a - b) < um, `${a} statt ${b}`);

test('der erste Tipp klingt, auch wenn die Aufnahme erst nach 200 ms da ist, und die Abstände bleiben', async () => {
  const { s, lauf } = await bühne();
  // Die Möwen liegen schon bereit, das Horn noch nicht.
  dauert = () => 0.02;
  s.kit.bank.take('möwe');
  await lauf(0.2);
  dauert = () => 0.2;
  const t = s.now;
  tippe(s);
  await lauf(3);
  assert.equal(wann('nebelhorn').length, 1);
  nahe(wann('nebelhorn')[0]!, t + 0.22, 0.05);
  assert.deepEqual(wann('möwe').map((m) => Math.round((m - wann('nebelhorn')[0]!) * 100) / 100), [0.5, 1.1]);
  await lauf(10);
  assert.equal(s.voices.extras, 0, 'räumt sich danach weg');
});

test('kommt die Aufnahme zu spät, bleibt es still, und der nächste Tipp klingt sofort', async () => {
  const { s, lauf } = await bühne();
  dauert = () => 3;
  tippe(s);
  await lauf(4);
  assert.deepEqual(gespielt, []);
  assert.equal(s.voices.extras, 0);
  const t = s.now;
  tippe(s);
  await lauf(1);
  nahe(wann('nebelhorn')[0]!, t + 0.02);
});

test('wer beim Warten noch zweimal tippt, hört ein Horn und nicht drei zugleich', async () => {
  const { s, lauf } = await bühne();
  dauert = () => 0.7;
  // Es fährt, darum liegt jeder Tipp woanders.
  for (let i = 0; i < 3; i++) {
    tippe(s, HORN, [i * 2, 1, -8]);
    await lauf(0.2);
  }
  await lauf(3);
  assert.equal(wann('nebelhorn').length, 1);
  assert.equal(wann('möwe').length, 2);
});

test('ein Tipp, der an zwei Orten klingt, klingt an beiden', async () => {
  const { s, lauf } = await bühne();
  s.tippe('würfel', () => { strike(s, ORT, 16, 160, [HORN[0]]); strike(s, [9, 1, -8], 16, 160, [HORN[0]]); });
  await lauf(1);
  assert.equal(wann('nebelhorn').length, 2);
});

test('was kein Tipp ist, etwa die Stundenglocke, kommt nicht zu spät und hält nichts auf', async () => {
  const { s, lauf } = await bühne();
  dauert = () => 0.3;
  s.kit.bank.take('wind');
  await lauf(0.1);
  strike(s, ORT, 16, 160, [['kirchenglocke', 0, 0.4]]);
  await lauf(0.1);
  assert.ok(leitung.some((l) => l.name === 'wind'));
  await lauf(2);
  assert.deepEqual(gespielt, []);
  assert.equal(bestellt.filter((n) => n === 'wind').length, 1);
});

test('hängt ein angetippter Klang in der Leitung, laden die anderen nach zwei Sekunden weiter, und später gelingt er doch', async () => {
  const { s, lauf } = await bühne();
  dauert = (n) => (n === 'nebelhorn' ? 1e9 : 0.1);
  tippe(s, [HORN[0]]);
  await lauf(1);
  s.kit.bank.take('wind');
  await lauf(0.5);
  assert.equal(s.kit.bank.take('wind'), null);
  await lauf(1);
  assert.ok(s.kit.bank.take('wind'));
  dauert = () => 0.1;
  await lauf(52);
  tippe(s, [HORN[0]]);
  await lauf(1);
  assert.equal(wann('nebelhorn').length, 1);
});

test('nach einem Funkloch geht der Vorrat von selbst weiter', async () => {
  const { lauf } = await bühne(), { fetch } = globalThis;
  globalThis.fetch = async () => { throw new Error('kein Netz'); };
  await lauf(1);
  globalThis.fetch = fetch;
  bestellt = [];
  dauert = () => 0.05;
  await lauf(20);
  assert.equal(bestellt.length, 0);
  await lauf(20);
  // Die erste war schon vor dem Funkloch bestellt.
  assert.deepEqual(bestellt.toSorted(), ANTWORTEN.slice(1).toSorted());
});

test('zum Feuerwerk laden Pfeifen und Knall zuerst, und der Knall wartet auf seine Aufnahme', async () => {
  const { s, lauf } = await bühne();
  dauert = () => 1;
  vorführung(s);
  await lauf(0.04);
  assert.deepEqual(new Set(leitung.map((l) => l.name)), new Set(['rakete', 'feuerwerk']));
  await lauf(0.76);
  rakete(s, PROGRAMM[0]!, { x: 0, y: 40, z: -8 }, 0);
  await lauf(3);
  assert.ok(wann('feuerwerk').length > 0);
});

test('Schritte und Uhren kommen nie zu spät', async () => {
  const { s, lauf } = await bühne();
  dauert = () => 0.2;
  const v = s.open({ at: ORT, near: 6, reach: 60 })!;
  s.add([{ id: 'uhr', kind: 'uhr', at: ORT, reach: 60, drive: () => (uhr.currentTime < 1.5 ? 0 : 1) }]);
  await lauf(0.4);
  v.strip.hit('knirsch', s.now + 0.01, 0.4);
  await lauf(2);
  assert.deepEqual(gespielt, []);
  v.strip.hit('knirsch', s.now + 0.01, 0.4);
  assert.equal(gespielt.length, 1);
});

test('nach einem Weltwechsel und in einer Folge wird nichts nachgeholt', async () => {
  for (const was of ['Weltwechsel', 'Folge'] as const) {
    const { s, lauf } = await bühne();
    dauert = () => 0.2;
    if (was === 'Folge') s.regie = { darf: () => true, pegel: () => 0, hell: () => 1, schritte: () => 0 };
    tippe(s, [HORN[0]]);
    await lauf(0.1);
    if (was === 'Weltwechsel') s.show(new World());
    await lauf(2);
    assert.deepEqual(gespielt, [], was);
  }
});

test('Geladenes kommt auch in einer Folge und im Betrieb rechtzeitig, und niemand wartet auf einen Fehlenden', async () => {
  for (const folge of [true, false]) {
    const { s, lauf } = await bühne();
    if (folge) s.regie = { darf: () => true, pegel: () => 0, hell: () => 1, schritte: () => 0 };
    // Alle Antworten sind geholt, aber noch gepackt.
    dauert = () => 0;
    s.kit.bank.take('wumms');
    await lauf(3);
    dauert = () => 0.5;
    const v = s.open({ at: ORT, near: 6, reach: 60 }, 'welt', true)!, t = s.now;
    v.strip.hit('kufe', t + 0.02, 0.4);
    v.strip.hit('holz', t + 0.02, 0.4);
    if (folge) v.once = true;
    await lauf(1);
    assert.deepEqual(gespielt.map((g) => g.wer), ['holz'], `Folge: ${folge}`);
    nahe(wann('holz')[0]!, t + 0.02, 0.07);
  }
});

test('ein Tipp hat Vorfahrt in der Leitung, was er unterbricht, kommt danach', async () => {
  const { s, lauf } = await bühne();
  dauert = (n) => (n === 'nebelhorn' ? 0.1 : 0.5);
  for (const n of ['wind', 'meer', 'chor_ros'] as const) s.kit.bank.take(n);
  await lauf(0.1);
  tippe(s, [HORN[0]]);
  await lauf(0.04);
  assert.deepEqual(leitung.map((l) => l.name), ['nebelhorn']);
  await lauf(3);
  for (const n of ['wind', 'meer', 'chor_ros'] as const) assert.ok(s.kit.bank.take(n), n);
});

test('die Antworten liegen bald bereit, eine nach der anderen, außer wer Daten spart', async () => {
  for (const spart of [false, true]) {
    Object.defineProperty(navigator, 'connection', { value: { saveData: spart, effectiveType: '4g' }, configurable: true });
    const { s, lauf } = await bühne();
    dauert = () => 0.05;
    // Das zweite ist zugleich das nächste im Vorrat.
    for (const n of ['knirsch', 'schneeball'] as const) s.kit.bank.take(n);
    let zugleich = 0;
    for (let i = 0; i < 200; i++) {
      await lauf(0.02);
      zugleich = Math.max(zugleich, leitung.length);
    }
    assert.deepEqual(new Set(bestellt), new Set(spart ? ['knirsch', 'schneeball'] : ANTWORTEN));
    assert.equal(bestellt.length, new Set(bestellt).size, 'nichts zweimal');
    assert.ok(zugleich <= 3);
  }
  Reflect.deleteProperty(navigator, 'connection');
});

test('jedes Ding zum Antippen klingt beim ersten Tipp, und seine Aufnahmen gehören zum Vorrat', () => {
  const w = new World(), shown = new Shown(w), spot = { x: 384, y: -4, z: 33 };
  const s = new Scape(kontext() as unknown as BaseAudioContext, w, { gesamt: 1, musik: 1, umgebung: 1 }, true);
  for (const p of Object.values(sounds)) for (const [k, c] of Object.entries(p.cues ?? {})) s.cues.set(k, c);
  let namen: TakeName[] = [], ab: number[] = [], gerechnet = 0;
  const { hit, tone } = Strip.prototype, extras = (s as unknown as { extras: Set<unknown> }).extras;
  Strip.prototype.hit = (n, t) => void (namen.push(n), ab.push(t));
  Strip.prototype.tone = (n, _, t) => void (namen.push(n), ab.push(t));
  s.kit.fetch = () => void gerechnet++;
  const port = new SimPort(shown, { touch: (n, p) => void strike(s, [p.x, p.y, p.z], 26, 260, TOUCHES[n]!), puff() {} }, { panel: spot, levers: Array(5).fill(spot), view: citySetting(shown).view });
  let hört = false;
  w.on((k, a) => hört && s.event(k, a));
  const stumm = new Set<string>(), spät = new Set<string>(), fremd = new Set<string>(Object.values(TOUCHES).flatMap((h) => h.map(([n]) => n)).filter((n) => !ANTWORTEN.includes(n))), geprüft = new Set<string>();
  try {
    for (const stunde of [3, 10, 19.5]) {
      w.hour = stunde;
      for (let i = 0; i < 400; i++) w.step(1 / 20);
      for (const t of port.atlas.things) {
        const darf = !griffe.get(t.id)?.nein?.(w);
        for (let mal = 1; mal <= 6; mal++) {
          namen = [], ab = [], gerechnet = 0;
          extras.clear();
          Object.assign(s.ear, { x: t.at.x, y: t.at.y + 4, z: t.at.z + 8 });
          hört = true;
          port.ask({ kind: 'berühren', thing: t.id, at: t.at });
          hört = false;
          for (const n of namen) if (!ANTWORTEN.includes(n)) fremd.add(n);
          if (mal > 1) continue;
          // Gerade geht es nicht: Dann zählt, was der Klang täte, wenn es ginge.
          if (!darf) hört = true, w.emit(t.id, 1), hört = false;
          geprüft.add(t.id);
          if (!namen.length && !gerechnet) stumm.add(t.id);
          else if (!gerechnet && Math.min(...ab) - s.now > 0.5) spät.add(t.id);
        }
      }
    }
  } finally {
    Object.assign(Strip.prototype, { hit, tone });
  }
  assert.deepEqual([...stumm], []);
  assert.deepEqual([...spät], []);
  assert.deepEqual([...fremd], [], 'fehlt in audio/antworten.ts');
  assert.deepEqual(geprüft, new Set(port.atlas.things.map((t) => t.id)));
  assert.ok(geprüft.size > 40);
  for (const id of griffe.keys()) assert.ok(istTipp(id), id);
});

test('der Tipp, der den Ton erst aufweckt, klingt selbst mit', async () => {
  gespielt = [], bestellt = [], leitung = [], uhr = { currentTime: 1 };
  dauert = () => 0;
  let wecken = (): void => {};
  const ctx = Object.assign(new EventTarget(), kontext(), { state: 'suspended', destination: {}, resume: () => new Promise<void>((r) => (wecken = () => { ctx.state = 'running'; r(); })), suspend: async () => {} });
  Object.assign(globalThis, { AudioContext: function () { return ctx; }, Worker: undefined });
  uhr = ctx;
  const sound = new Sound(new Shown(new World())), e = new Float32Array(16);
  e[0] = e[5] = e[10] = 1;
  const bild = async (): Promise<void> => {
    ctx.currentTime += 0.02;
    sound.update({ matrixWorld: { elements: e }, position: { x: 0, y: 4, z: 8 } } as unknown as PerspectiveCamera, { x: 0, z: 0 });
    for (const l of leitung.splice(0)) l.an();
    await new Promise((r) => setImmediate(r));
  };
  void sound.toggle(true);
  sound.touch('hebel', 0, 1, 0);
  await bild();
  assert.deepEqual(gespielt, []);
  wecken();
  for (let i = 0; i < 20; i++) await bild();
  assert.equal(wann('relais').length, 1);
  // Ausgeschaltet lädt nichts Neues mehr.
  void sound.toggle(false);
  bestellt = [];
  for (let i = 0; i < 20; i++) await bild();
  assert.deepEqual(bestellt, []);
});
