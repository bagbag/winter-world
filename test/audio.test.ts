import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { Shown } from '../src/shown.ts';
import { Sound } from '../src/audio.ts';
import { impulse, mumble, persona } from '../src/audio/dsp.ts';
import { hear, type Ear, type Heard } from '../src/audio/hearing.ts';
import { KINDS } from '../src/audio/kinds.ts';
import { Conductor, townVenues } from '../src/audio/music.ts';
import { Scape } from '../src/audio/scape.ts';
import { PIECES, arrange, parseChords, parseNotes } from '../src/audio/scores.ts';
import { SOURCES, TAKES, type Take } from '../src/audio/takes.ts';
import type { PlaceId } from '../src/contract.ts';
import { makeRng } from '../src/core/math.ts';
import { plans } from '../src/regions/all-plans.ts';
import { sounds as heard } from '../src/regions/all-sounds.ts';
import type { SoundPlan } from '../src/regions/contract.ts';
import { World } from '../src/sim/world.ts';
import { REGIONS, boundsOf, type RegionKey } from '../src/world/table/regions.ts';

const DIR = new URL('../public/audio/', import.meta.url), list = Object.entries(TAKES) as [string, Take][];

test('jede Tondatei hat einen Nachweis und jeder Nachweis seine Datei', () => {
  const files = readdirSync(DIR).filter((f) => !f.startsWith('.'));
  assert.deepEqual(files.toSorted(), list.map(([, t]) => t.file).toSorted());
  for (const [name, t] of list) assert.equal(createHash('sha256').update(readFileSync(new URL(t.file, DIR))).digest('hex'), t.sha256, `${name}: Datei passt nicht zum Nachweis`);
  const size = files.reduce((n, f) => n + statSync(new URL(f, DIR)).size, 0);
  assert.ok(size < 15e6, `${(size / 1e6).toFixed(1)} MB Ton`);
});

test('nur Lizenzen, die Weitergabe und Bearbeitung erlauben, mit Urheber und Fundstelle', () => {
  const used = new Set(list.flatMap(([, t]) => t.from));
  for (const [id, s] of Object.entries(SOURCES)) {
    assert.match(s.licence, /^(CC0 1\.0|CC BY [34]\.0|Public Domain( Mark 1\.0)?)$/, id);
    assert.match(s.page, /^https:\/\//, id);
    assert.ok(s.title && s.author, id);
    if (s.licence.startsWith('CC BY')) assert.match(s.licenceUrl ?? '', /^https:\/\/creativecommons\.org\/licenses\/by\/[34]\.0\//, id);
    assert.ok(used.has(id as keyof typeof SOURCES), `${id}: Quelle ohne Klang`);
  }
  for (const [name, t] of list) {
    assert.ok(t.edit && t.parts.length > 0, name);
    if (t.tones) assert.equal(t.tones.length, t.parts.length, name);
    t.parts.forEach(([at, sec], i) => assert.ok(sec > 0 && at >= (i ? t.parts[i - 1]![0] + t.parts[i - 1]![1] : 0), `${name}: Fassungen überlappen`));
  }
});

test('Gemurmel und Räume sind endlich, ausgesteuert und enden bei null', () => {
  for (const mood of ['plaudern', 'frage', 'gruß', 'ruf', 'staunen', 'seufzer'] as const) {
    const d = mumble(24000, persona('Herr Eilig', 'mensch'), mood, 1), p = d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(d.every(Number.isFinite) && p > 0.3 && p <= 1.0001, `${mood}: Spitze ${p}`);
    assert.ok(Math.abs(d[0]!) < 0.01 && Math.abs(d.at(-1)!) < 0.002, mood);
  }
  for (const d of impulse(48000, 0.6, 5000, [[0.006, 0.6]], 9)) assert.ok(d.every(Number.isFinite) && Math.abs(d.at(-1)!) < 0.002);
});

test('Noten: Melodie, Akkorde und Einzelstimmen sind gleich lang, Herkunft ist vermerkt', () => {
  for (const p of PIECES) {
    const { beats, notes } = parseNotes(p.melody);
    assert.equal(parseChords(p.chords).beats, beats, p.id);
    for (const v of p.parts ?? []) assert.equal(parseNotes(v).beats, beats, `${p.id}: Stimme`);
    assert.ok(Math.abs(((beats % p.bar) + p.bar) % p.bar) < 1e-6 || p.pickup > 0, `${p.id}: unvollständiger Takt`);
    assert.ok(p.free.length > 10, p.id);
    for (const full of [0, 0.5, 1]) assert.ok(arrange(p, full, 0).events.filter((e) => e.part === 'melodie').length === notes.length, p.id);
  }
  assert.throws(() => parseNotes("h'4"));
});

test('jeder Musikort hat etwas zu spielen', () => {
  for (const v of townVenues()) {
    for (const r of v.records ?? []) assert.ok((TAKES[r] as Take).piece && (TAKES[r] as Take).title, `${v.id}: ${r}`);
    assert.ok(v.records?.length || PIECES.some((p) => v.play && v.feels?.includes(p.feel)), v.id);
  }
});

test('wer in der Kirche sitzt, hört gleich die Orgel, auch wenn sonst Pause ist, und danach wieder nicht', () => {
  const w = new World(), strip = new Proxy({}, { get: () => () => {} }), offen = new Set<object>();
  w.hour = 14;
  const scape = {
    regie: null, platz: null as PlaceId | null, far: 0, loud: () => 0.3, offGaze: () => 0,
    kit: { rng: makeRng(3), bank: { take: () => [{}] } },
    open: () => { const v = { strip, gain: 1 }; offen.add(v); return v; },
    roomVoice: () => { const v = { strip, gain: 1 }; offen.add(v); return v; },
    close: (v: object) => void offen.delete(v),
  };
  const c = new Conductor(scape as unknown as Scape, townVenues().filter((v) => v.id === 'kirche'));
  let t = 0, orgel = 0;
  const lauf = (sec: number): void => {
    for (const bis = t + sec; t < bis; t += 0.05) {
      c.tick(w, t, t + 0.26, 0.05);
      if (c.now?.venue === 'kirche') orgel += 0.05;
    }
  };
  lauf(3);
  assert.equal(orgel, 0);
  scape.platz = 'ort:kirche';
  lauf(3);
  assert.equal(c.now?.venue, 'kirche');
  lauf(300);
  assert.ok(orgel > 0.7 * 303, `${orgel} s Orgel`);
  scape.platz = null;
  lauf(4);
  assert.notEqual(c.now?.venue, 'kirche');
  // Glocken gehen vor.
  c.hush(t + 10);
  scape.platz = 'ort:kirche';
  lauf(9);
  assert.equal(c.now, null);
  lauf(3);
  assert.equal((c.now as { venue: string } | null)?.venue, 'kirche');
});

test('wer den Chor ruft, hört ihn gleich, auch wenn gerade das Radio oder das Karussell spielt', () => {
  for (const andere of ['stube', 'karussell']) {
    const w = new World();
    // Nimmt alles hin und klingt nicht.
    const stumm: object = new Proxy(function () {}, { get: () => stumm, apply: () => stumm, construct: () => stumm }), strip = { kit: { ctx: {} }, input: {}, sources: [], tone: () => {} };
    Object.assign(globalThis, { GainNode: stumm, AudioBufferSourceNode: stumm });
    let da = false;
    const band = { duration: 90 };
    const scape = {
      w, regie: null, platz: null, far: 0, offGaze: () => 0, loud: (v: { id?: string }) => (v.id === 'marktchor' ? (da ? 0.3 : 0.01) : andere === 'karussell' && v.id === 'karussell' ? 0.5 : 0),
      kit: { rng: makeRng(3), bank: { take: () => [band] } },
      open: () => ({ strip, gain: 1 }), roomVoice: () => ({ strip, gain: 1 }), close: () => {},
    };
    const c = new Conductor(scape as unknown as Scape, townVenues());
    w.market.carousel.phase = 'fahrt';
    w.market.carousel.v = 0.62;
    let t = 0;
    const lauf = (sec: number): void => { for (const bis = t + sec; t < bis; t += 0.05) c.tick(w, t, t + 0.26, 0.05); };
    lauf(8);
    assert.equal(c.now?.venue, andere);
    // Eben hat es noch geläutet.
    c.hush(t + 13);
    assert.ok(w.market.singt());
    w.market.music = 'chor';
    lauf(1);
    assert.equal(c.now?.venue, andere, 'von fern bleibt alles, wie es ist');
    // Die Kamera kommt an.
    da = true;
    lauf(2);
    assert.equal((c.now as { venue: string } | null)?.venue, 'marktchor', andere);
  }
});

test('Chor und Kapelle lösen Radio und Karussell auch nach Spielplan ab, nach einem Sturm wieder, und danach ist Platz für anderes', () => {
  for (const andere of ['stube', 'karussell']) for (const [music, ort] of [['chor', 'marktchor'], ['bläser', 'marktkapelle']] as const) {
    const w = new World(), fall = `${andere}, ${ort}`;
    const stumm: object = new Proxy(function () {}, { get: () => stumm, apply: () => stumm, construct: () => stumm }), strip = { kit: { ctx: {} }, input: {}, sources: [], tone: () => {} };
    Object.assign(globalThis, { GainNode: stumm, AudioBufferSourceNode: stumm });
    // Das Karussell ist näher und lauter als die Bühne.
    const pegel: Record<string, number> = { marktchor: 0.3, marktkapelle: 0.3, karussell: andere === 'karussell' ? 0.5 : 0 };
    const scape = {
      w, regie: null, platz: null, far: 0, offGaze: () => 0, loud: (v: { id: string }) => pegel[v.id] ?? 0,
      kit: { rng: makeRng(3), bank: { take: () => [{ duration: 900 }] } },
      open: () => ({ strip, gain: 1 }), roomVoice: () => ({ strip, gain: 1 }), close: () => {},
    };
    const c = new Conductor(scape as unknown as Scape, townVenues()), jetzt = (): string | undefined => c.now?.venue;
    w.market.carousel.phase = 'fahrt';
    w.market.carousel.v = 0.62;
    w.market.music = '';
    let t = 0;
    const lauf = (sec: number): void => { for (const bis = t + sec; t < bis; t += 0.05) c.tick(w, t, t + 0.26, 0.05); };
    lauf(8);
    assert.equal(jetzt(), andere, fall);
    // Der Auftritt beginnt, ein Sturm unterbricht ihn, danach geht es weiter, bis er aus ist.
    for (let mal = 0; mal < 2; mal++) {
      w.market.music = music;
      lauf(3);
      assert.equal(jetzt(), ort, `${fall}, Beginn ${mal}`);
      lauf(30);
      assert.ok(jetzt() === ort || jetzt() === undefined, `${fall}: ${jetzt()} spielt dazwischen`);
      w.market.music = '';
      lauf(4);
      assert.notEqual(jetzt(), ort, `${fall}, Ende ${mal}`);
      lauf(20);
      assert.equal(jetzt(), andere, `${fall}, danach ${mal}`);
    }
    // Es läutet noch: Erst die Glocken, dann die Bühne. Das Radio schweigt gleich.
    c.hush(t + 8);
    w.market.music = music;
    lauf(6);
    assert.equal(jetzt(), undefined, fall);
    lauf(4);
    assert.equal(jetzt(), ort, fall);
  }
});

test('In der echten Welt: Die Karussellplatte weicht, wenn Kapelle und Chor nach Spielplan beginnen, und kommt erst wieder, wenn sie fertig sind', () => {
  // Nach dem Sturm spielt die Kapelle erst am Nachmittag wieder, der Chor noch am selben Abend.
  for (const [stunde, music, ort, schluss] of [[10.2, 'bläser', 'marktkapelle', 16.7], [17.9, 'chor', 'marktchor', 21]] as const) {
    const w = new World(), stumm: object = new Proxy(function () {}, { get: () => stumm, apply: () => stumm, construct: () => stumm }), strip = { kit: { ctx: {} }, input: {}, sources: [], tone: () => {} };
    Object.assign(globalThis, { GainNode: stumm, AudioBufferSourceNode: stumm });
    w.weather.auto = false;
    w.weather.set('klar', 1e9);
    w.hour = stunde;
    // Halb so schnelle Tage: Sonst ist der Abend vorbei, ehe der Chor nach dem Sturm wieder auf der Bühne steht.
    w.dayRate = 0.5;
    const pegel: Record<string, number> = { marktchor: 0.3, marktkapelle: 0.3, karussell: 0.5 };
    const scape = { w, regie: null, platz: null, far: 0, offGaze: () => 0, loud: (v: { id: string }) => pegel[v.id] ?? 0, kit: { rng: makeRng(3), bank: { take: () => [{ duration: 900 }] } }, open: () => ({ strip, gain: 1 }), roomVoice: () => ({ strip, gain: 1 }), close: () => {} };
    let c: Conductor | null = null, t = 0;
    const jetzt = (): string | undefined => c?.now?.venue, schritt = (): void => { w.step(0.05); c?.tick(w, t, t + 0.26, 0.05); t += 0.05; };
    const bis = (was: string, fertig: () => boolean, höchstens = 120): void => { const ab = t; while (!fertig()) { schritt(); assert.ok(t - ab < höchstens, `${ort}: ${was} bleibt aus, ${w.hour.toFixed(2)} Uhr, es spielt ${jetzt()}`); } };
    // Erst wenn die Kinder schon fahren, wird zugehört.
    bis('die Fahrt', () => w.market.carousel.phase === 'fahrt' && w.market.carousel.v > 0.3);
    c = new Conductor(scape as unknown as Scape, townVenues());
    bis('die Platte', () => jetzt() === 'karussell', 10);
    bis('der Auftritt', () => w.market.music === music);
    bis('die Bühne', () => jetzt() === ort, 2);
    w.weather.set('sturm', 1e9);
    bis('das Ende im Sturm', () => w.market.music === '');
    bis('die Stille', () => jetzt() !== ort, 4);
    w.weather.set('klar', 1e9);
    bis('die Fortsetzung', () => w.market.music === music, 240);
    bis('die Bühne nach dem Sturm', () => jetzt() === ort, 2);
    bis('das Ende', () => w.hour > schluss && w.market.music === '', 240);
    bis('die Stille danach', () => jetzt() !== ort, 4);
    bis('andere Musik', () => jetzt() === 'karussell' || jetzt() === 'stube', 30);
  }
});

test('eine Dauerquelle, die niemand mehr hören soll, wird ausgeblendet und angehalten', () => {
  // Node hat kein Web Audio. Der Klanggraph nimmt hier nur entgegen, was er tun soll.
  class Knoten {
    constructor() {
      return new Proxy(this, { get: (_, k) => (k === 'connect' ? (n: unknown) => n : k === 'buffer' ? null : new Proxy(() => {}, { get: () => () => {} })), set: () => true });
    }
  }
  for (const k of ['GainNode', 'ConvolverNode', 'BiquadFilterNode', 'DynamicsCompressorNode', 'WaveShaperNode', 'StereoPannerNode']) Object.assign(globalThis, { [k]: Knoten });
  const nah: Ear = { x: 0, y: 1, z: 0, rx: 1, ry: 0, rz: 0, fx: 0, fy: 0, fz: -1, dist: 10 };
  const wege: Record<string, (s: Scape, q: { laut: number; ab: () => void }) => Ear | void> = {
    'andere Welt': (s) => s.show(new World()),
    'Kamera zieht weiter': () => ({ ...nah, x: 500 }),
    'Quelle schweigt': (_, q) => void (q.laut = 0),
    'Region meldet ab': (_, q) => q.ab(),
    'Folge übernimmt': (s) => void (s.regie = { darf: () => false, pegel: () => 0, hell: () => 1, schritte: () => 0 }),
  };
  for (const [weg, geh] of Object.entries(wege)) {
    const ctx = { currentTime: 0, sampleRate: 8000, createBuffer: () => ({ copyToChannel() {} }) }, s = new Scape(ctx as unknown as BaseAudioContext, new World(), { gesamt: 1, musik: 1, umgebung: 1 }, true);
    const blenden: number[] = [];
    let läuft = 0;
    Scape.kind('probe', (strip) => {
      läuft++;
      strip.sources.push({ stop: () => läuft-- } as unknown as AudioScheduledSourceNode);
      const fade = strip.fade.bind(strip);
      strip.fade = (t, tc) => (blenden.push(t), fade(t, tc));
      return () => {};
    });
    const q = { laut: 1, ab: () => {} };
    q.ab = s.add([{ id: 'probe', kind: 'probe', at: [0, 1, 0], reach: 40, level: () => q.laut }]);
    const lauf = (sec: number, ohr: Ear): void => {
      for (const bis = ctx.currentTime + sec; ctx.currentTime < bis; ctx.currentTime += 0.05) s.update(ohr);
    };
    lauf(1, nah);
    assert.ok(s.sounding.includes('probe') && läuft === 1, weg);
    const ohr = geh(s, q) ?? nah;
    if (weg === 'andere Welt') q.laut = 0;
    lauf(3, ohr);
    assert.ok(!s.sounding.includes('probe'), weg);
    assert.equal(blenden.length, 1, `${weg}: nicht ausgeblendet`);
    assert.equal(läuft, 0, `${weg}: läuft weiter`);
  }
});

test('Gehör: stetig, an der Reichweite genau still, Seite stimmt', () => {
  const ear: Ear = { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0, fx: 0, fy: 0, fz: -1, dist: 30 }, h: Heard = { gain: 0, pan: 0, cut: 0, wet: 0 };
  let last = Infinity;
  for (let d = 0; d < 60; d += 0.5) {
    const g = hear(ear, { x: 0, y: 0, z: -d, muffle: 0 }, 8, 50, 0.3, h).gain;
    assert.ok(g <= last && last - g < 0.09 || d === 0, `Sprung bei ${d}`);
    if (d >= 50) assert.equal(g, 0);
    last = g;
  }
  // Tunnel: von draußen dumpf, für Mitfahrende nicht
  const cut = (z: number, muffle: number) => hear(ear, { x: 0, y: 0, z, muffle }, 8, 50, 0, h).cut;
  assert.ok(cut(-30, 0.9) < cut(-30, 0) * 0.2);
  assert.equal(cut(-4, 0.9), cut(-4, 0));
  assert.ok(hear(ear, { x: 12, y: 0, z: -5, muffle: 0 }, 8, 50, 0, h).pan > 0.4);
  assert.ok(hear(ear, { x: -12, y: 0, z: -5, muffle: 0 }, 8, 50, 0, h).pan < -0.4);
});

test('Klänge der Areale: Arten bekannt, Namen eindeutig, Orte in ihrer Region, Werte zu jeder Stunde brauchbar', async () => {
  const parts = await Promise.all(REGIONS.map(async (r) => ((await import(`../src/regions/${r.key}/sound.ts`)) as { sounds: Record<string, SoundPlan> }).sounds)), sounds = Object.assign({}, ...parts) as Record<string, SoundPlan>;
  const w = new World(), ids = new Set<string>();
  for (const [area, plan] of Object.entries(sounds)) {
    const known = new Set([...Object.keys(KINDS), ...Object.keys(plan.kinds ?? {})]), b = boundsOf(area.split('/')[0] as RegionKey), list = plan.sounds?.(w) ?? [];
    assert.ok(list.length || plan.venues || plan.cues, area);
    for (const s of list) {
      assert.ok(known.has(s.kind), `${s.id}: Art „${s.kind}“`);
      assert.ok(!ids.has(s.id), `${s.id} doppelt`);
      ids.add(s.id);
    }
    for (const kind of ['klar', 'sturm', 'nebel'] as const) {
      Object.assign(w.weather, { kind, wind: { klar: 0.15, sturm: 0.95, nebel: 0.02 }[kind] });
      for (w.hour = 0.05; w.hour < 24; w.hour += 0.31) for (const s of list) {
        const at = { x: 0, y: 0, z: 0, muffle: 0 };
        if (typeof s.at === 'function') s.at(w, at);
        else [at.x, at.y, at.z] = s.at;
        const l = s.level?.(w) ?? 1;
        assert.ok(l >= 0 && l <= 1.001 && Number.isFinite(s.drive?.(w) ?? 0), `${s.id} um ${w.hour}: Pegel ${l}`);
        assert.ok(Number.isFinite(at.y) && at.x > b.x0 - 12 && at.x < b.x1 + 12 && at.z > b.z0 - 12 && at.z < b.z1 + 25, `${s.id} liegt bei ${at.x}, ${at.z}`);
      }
    }
  }
});

test('Es klingen genau die Regionen, die stehen', () => {
  assert.deepEqual([...new Set(Object.keys(heard).map((a) => a.split('/')[0]))].toSorted(), Object.keys(plans).toSorted());
});

test('Sound läuft ohne Browser mit, nimmt Anmeldungen vor dem ersten Ton an und weist Unbekanntes ab', () => {
  const w = new World(), s = new Sound(new Shown(w));
  const off = s.add({ id: 'test', kind: 'windmühle', at: [0, 0, 0], reach: 40 });
  s.volume({ gesamt: 0.5, musik: 1, umgebung: 0 });
  assert.throws(() => s.add({ id: 'falsch', kind: 'gibtsnicht', at: [0, 0, 0], reach: 40 }), /unbekannte Art/);
  assert.throws(() => s.touch('gibtsnicht', 0, 0, 0));
  w.emit('abfahrt', 0);
  s.burst(0, 0, 0);
  off();
  assert.equal(s.on, false);
});
