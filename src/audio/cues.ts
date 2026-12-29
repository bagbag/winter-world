import { MARKET, houses, stalls, trafos } from '../world/layout.ts';
import { KOPF, hölzer } from '../world/wald.ts';
import { LATERNEN } from '../sim/loeschen/lichterketten.ts';
import { leise } from '../sim/loeschke.ts';
import { alle } from '../sim/streichholz.ts';
import { persona, type Mood } from './dsp.ts';
import { vorführung } from './feuerwerk.ts';
import type { SoundSource } from './kinds.ts';
import type { Scape } from './scape.ts';
import type { TakeName } from './takes.ts';

/** Klang zu einem Ereignis der Simulation (`w.emit`) */
export type Cue = (s: Scape, arg: number) => void;
type At = readonly [number, number, number];

/** Schlag an einem Ort; räumt sich selbst weg. */
export function strike(s: Scape, at: SoundSource['at'], near: number, reach: number, hits: readonly (readonly [name: TakeName, delay: number, gain: number, rate?: number])[]): boolean {
  const v = s.open({ at, near, reach, gain: 1 }, 'welt', true);
  if (!v) return false;
  for (const [name, delay, gain, rate] of hits) v.strip.hit(name, s.now + 0.02 + delay, gain, rate);
  v.once = true;
  return true;
}
/** Ein paar der nächsten Leute reagieren, jeder ein wenig anders. */
function murmur(s: Scape, mood: Mood, max: number, spread: number, laut = 1): void {
  const e = s.ear;
  const near = s.w.people.list.filter((p) => p.visible && p.kind !== 'fuchs' && Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) < 32).slice(0, max);
  near.forEach((p, i) => s.folk.say(p, mood, 0.25 + ((i * 0.618) % 1) * spread, undefined, laut));
}
const CHURCH: At = [-22, 13, -16], CHAPEL: At = [66.8, 16.2, -23.6], STATION: At = [-12, 3, 42.5];
const lastBell = new WeakMap<Scape, number>();
/** Läuten: die Kirche ruhig, die Kapelle eifriger und nie ganz gleichzeitig. */
export function ring(s: Scape, strokes: number, gain: number): void {
  strike(s, CHURCH, 34, 420, Array.from({ length: strokes }, (_, i) => ['kirchenglocke', i * 2.2, gain * (i ? 1 : 0.8)] as const));
  s.music.hush(s.now + strokes * 2.2 + 7);
}

const zuletzt = new WeakMap<Scape, number>();
/** Dieselben Schläge, nachts gedämpft */
const gedämpft = (s: Scape, hits: Parameters<typeof strike>[4]): Parameters<typeof strike>[4] => { const k = leise(s.w); return k === 1 ? hits : hits.map(([name, delay, gain, rate]) => [name, delay, gain * k, rate] as const); };
/** Wer beim Löschen zuschaut, ist nachts auch leiser. */
const raunt = (s: Scape, mood: Mood, max: number, spread: number): void => murmur(s, mood, max, spread, leise(s.w));
/** Schlag am Kopf eines Streichholzes. `voll`: Das darf man auch nachts laut hören. */
const amHolz = (s: Scape, i: number, near: number, reach: number, hits: Parameters<typeof strike>[4], voll = false): void => {
  const h = hölzer()[i], e = s.ear;
  // Brennen viele, klingt nur, was nah ist, und nie zwei im selben Augenblick.
  if (!h || Math.hypot(h.x - e.x, h.y - e.y, h.z - e.z) > reach || s.now - (zuletzt.get(s) ?? -9) < 0.09) return;
  zuletzt.set(s, s.now);
  strike(s, [h.x, h.y + KOPF * h.hoch, h.z], near, reach, voll ? hits : gedämpft(s, hits));
};

/** Töne der Sternbilder ab dem fertigen Bild (+0,5 s), in der Reihenfolge von `FIGUREN`. Zeiten wie in view/sternbild */
const AUFTRITT: readonly (readonly (readonly [name: TakeName, t: number, gain: number, rate: number])[])[] = [
  // Gähnt, trifft die Sternschnuppe, maunzt
  [['miau', 1.1, 0.26, 0.8], ['schelle', 4.6, 0.3, 1.3], ['schelle', 4.75, 0.24, 1.6], ['miau', 6.3, 0.3, 1.2]],
  // Tutet zweimal, dampft los, tutet daheim noch einmal
  [['dampfpfeife', 0.6, 0.2, 1.25], ['dampfpfeife', 1.3, 0.2, 1.4], ['auspuff', 2.1, 0.2, 1.2], ['auspuff', 2.7, 0.2, 1.3], ['auspuff', 3.1, 0.18, 1.4], ['schelle', 4, 0.2, 1.4], ['schelle', 5, 0.2, 1.6], ['schelle', 6, 0.18, 1.5], ['dampfpfeife', 8, 0.18, 1.3]],
  // Luft holen, noch einmal, Hatschi. Dann ploppt die Wolle zurück.
  [['mäh', 1, 0.2, 1.2], ['zisch', 2.6, 0.08, 1.5], ['zisch', 3.5, 0.12, 1.3], ['mäh', 4.42, 0.34, 1.9], ['schneeball', 4.5, 0.4, 0.8], ['zisch', 4.5, 0.26, 0.9], ['schneeball', 6.6, 0.36, 1.5], ['mäh', 7.2, 0.28, 1]],
];

export const CUES: Record<string, Cue> = {
  // Eine Weltstunde dauert keine halbe Minute. Volles Läuten nur viermal am Tag, sonst ein einzelner leiser Schlag.
  stunde: (s, h) => {
    if (s.w.dayRate > 1.5 || s.now - (lastBell.get(s) ?? -99) < 20) return;
    lastBell.set(s, s.now);
    if (h % 6 === 0) {
      ring(s, 3, h === 0 ? 0.3 : 0.42);
      strike(s, CHAPEL, 20, 190, [0, 0.86, 1.72, 2.6, 3.44].map((t, i) => ['kirchenglocke', 1.5 + t, 0.17 - i * 0.012, 1.68] as const));
    } else if (h > 6 && h < 22) strike(s, CHURCH, 30, 260, [['kirchenglocke', 0, 0.16]]);
  },
  abfahrt: (s, id) => {
    const w = s.w, t = w.rail.trains[id], loco = s.sources.get(`zug${id}/lok`);
    strike(s, [-8.6, 1.4, 44.9], 11, 70, [['trillerpfeife', 0, 0.13]]);
    if (!t || !loco) return;
    const steam = t.cars[0]!.kind === 'dampflok';
    strike(s, loco.at, 15, 230, steam ? [['dampfpfeife', 1.1, 0.34], ['zisch', 0.7, 0.2]] : [['horn', 1.1, 0.24, t.cars[0]!.kind === 'elok' ? 0.84 : 1]]);
  },
  // Die Lautsprecherdurchsage versteht hier so wenig jemand wie anderswo.
  ankunft: (s) => {
    if (s.w.power.level[2]! < 0.5) return;
    const who = { ...persona('Durchsage', 'mensch'), pitch: 178, pace: 1.05, breath: 0.2 }, n = s.kit.rng.int(3), at = s.now + 1.2;
    s.kit.fetch(`~durchsage${n}`, { what: 'mumble', who, mood: 'plaudern', seed: n + 40 }, at + 1, (b) => {
      const v = b && s.open({ at: STATION, near: 9, reach: 60, gain: 1 }, 'welt', true), t = Math.max(at, s.now + 0.05);
      if (!v) return;
      v.once = true;
      v.strip.tone('klangstab', 76, t, 0.16);
      v.strip.tone('klangstab', 72, t + 0.4, 0.16);
      v.strip.play(b, t + 1.2, 0.4, 1, { type: 'bandpass', frequency: 1300, Q: 1.3 });
    });
  },
  geliefert: (s, id) => {
    const h = houses[id];
    if (h) strike(s, [h.door[0], h.y + 1.6, h.door[1]], 7, 44, [['türglocke', 0, 0.24]]);
  },
  stromausfall: (s) => {
    murmur(s, 'staunen', 6, 1.4);
    s.music.hush(s.now + 12);
  },
  /** Ein Viertel wird dunkel. Kommt nicht aus der Simulation, sondern aus dem beobachteten Netzzustand. */
  dunkel: (s, q) => {
    const t = trafos.find((k) => k.q === q);
    if (t) strike(s, [t.x, 1, t.z], 34, 420, [['schütz', 0, 0.36, 1 - (q % 5) * 0.03]]);
  },
  strom: (s, q) => {
    const t = trafos.find((k) => k.q === q);
    if (t) strike(s, [t.x, 1, t.z], 22, 260, [['relais', 0, 0.2], ['schütz', 0.12, 0.2, 1.12]]);
    murmur(s, 'staunen', 3, 0.8);
  },
  polarlicht: (s) => {
    const v = s.roomVoice(0.12, 0.1, 5000, 0.8, 'raum');
    for (let i = 0; i < 9; i++) v.strip.tone('klangstab', [84, 79, 91, 86][i % 4]!, s.now + 0.5 + i * 3.1, 0.4, Infinity, 0.5);
    v.once = true;
  },
  sternschnuppe: (s) => {
    const v = s.roomVoice(0.2, -0.3, 6000, 0.9, 'raum');
    [91, 88, 86, 84, 81, 79, 76].forEach((m, i) => v.strip.tone('klangstab', m, s.now + 0.05 + i * 0.085, 0.24 - i * 0.02));
    v.once = true;
  },
  // Ein Ton je Stern, fünf Töne, die in jeder Reihenfolge zusammenpassen
  stern: (s, nr) => {
    const v = s.roomVoice(0.1, 0, 6000, 0.7, 'raum');
    v.strip.tone('klangstab', [72, 76, 79, 81, 84, 88, 91][nr % 7]!, s.now + 0.02, 0.4);
    v.once = true;
  },
  // Das Bild ist fertig: ein Lauf hinauf, dann sein Auftritt
  sternbild: (s, nr) => {
    const v = s.roomVoice(0.1, 0, 7000, 0.6, 'raum'), at = s.now + 0.5;
    [72, 76, 79, 84].forEach((m, i) => v.strip.tone('klangstab', m, at + i * 0.09, 0.3));
    for (const [name, t, gain, rate] of AUFTRITT[nr] ?? []) v.strip.hit(name, at + t, gain, rate);
    if (nr === 2) [96, 91, 88, 84, 81, 79].forEach((m, i) => v.strip.tone('klangstab', m, at + 4.7 + i * 0.13, 0.2));
    v.once = true;
  },
  // Das Rohr dreht sich um, dann schlägt das Große Auge die Lider auf.
  großesauge: (s) => {
    const v = s.roomVoice(0.1, 0, 6000, 0.7, 'raum');
    for (let i = 0; i < 6; i++) v.strip.hit('zahn', s.now + 0.1 + i * 0.22, 0.22, 1 + i * 0.04);
    [60, 67, 72, 76, 79].forEach((m, i) => v.strip.tone('harfe', m, s.now + 1.8 + i * 0.16, 0.3));
    v.once = true;
  },
  augenblinzeln: (s) => {
    const v = s.roomVoice(0.1, 0, 6000, 0.6, 'raum');
    v.strip.tone('klangstab', 84, s.now + 0.05, 0.26);
    v.strip.tone('klangstab', 88, s.now + 0.2, 0.26);
    v.once = true;
  },
  wolkenpusten: (s) => {
    const v = s.roomVoice(0.1, 0, 3000, 0.6, 'raum');
    v.strip.hit('zisch', s.now + 0.02, 0.24, 0.6);
    v.once = true;
  },
  zeitung: (s) => {
    const v = s.roomVoice(0.3, 0.4, 5000, 0.5, 'raum');
    v.strip.hit('papier', s.now + 0.05, 0.3);
    v.once = true;
  },
  wink: (s, id) => {
    const p = s.w.people.list[id];
    if (p) s.folk.greet(p);
  },
  karussell: (s, on) => {
    if (on) strike(s, [MARKET.carousel.x, 2.4, MARKET.carousel.z], 8, 40, [['gong', 0, 0.12, 1.25], ['gong', 0.34, 0.12, 1.25]]);
  },
  verkauf: (s, i) => {
    const b = stalls[i];
    if (b) strike(s, [b.x, 1.2, b.z], 5, 24, [['becher', 0, 0.12, 1.35], ['becher', 0.09, 0.09, 1.5]]);
  },
  feuerwerk: vorführung,
  'holz-aus': (s, i) => amHolz(s, i, 14, 90, [['zisch', 0, 0.32, 0.85], ['schneeball', 0, 0.3, 0.8]]),
  // Sie wird klein: ein kurzes Pffft.
  'holz-klein': (s, i) => amHolz(s, i, 12, 70, [['zisch', 0, 0.2, 1.15]]),
  'holz-lodert': (s, i) => amHolz(s, i, 14, 90, [['zisch', 0, 0.22, 0.5], ['papier', 0.02, 0.3, 0.6]]),
  // Der Schneeball prallt ab, und sie prustet ihn zurück: Pffft!
  'holz-prustet': (s, i) => amHolz(s, i, 14, 90, [['schneeball', 0, 0.3, 1.2], ['zisch', 0.3, 0.3, 0.75], ['zisch', 0.55, 0.22, 1.1], ['schelle', 0.8, 0.14, 1.7]]),
  // Auch mitten in der Nacht darf der Schluss laut sein. Die Schere rasselt auf, er saust hinab und sitzt, es ist ganz still, er hebt sich mit einem Plopp und rastet auf dem Turm wieder ein.
  'löscher-los': (s, i) => amHolz(s, i, 24, 130, [['gong', 0.3, 0.3, 0.8], ['gong', 0.9, 0.24, 0.8], ...Array.from({ length: 9 }, (_, n) => ['becher', 1.9 + n * 0.24, 0.12, 1 + n * 0.06] as const), ['knarren', 1.7, 0.16, 1.4], ['zisch', 5.3, 0.16, 0.45]], true),
  'löscher-sitzt': (s, i) => amHolz(s, i, 24, 130, [['gong', 0, 0.34, 0.55], ['wumms', 0, 0.4, 1], ['becher', 0.02, 0.2, 0.5], ['wumms', 2.6, 0.2, 2], ['knarren', 2.9, 0.12, 1.5], ...Array.from({ length: 9 }, (_, n) => ['becher', 3.6 + n * 0.28, 0.08, 1.5 - n * 0.06] as const), ['gong', 7, 0.12, 0.7]], true),
  'holz-verpufft': (s, i) => amHolz(s, i, 10, 60, [['zisch', 0, 0.12, 1.5]]),
  'holz-hüpft': (s, i) => amHolz(s, i, 10, 60, [['schelle', 0.95, 0.12, 1.9]]),
  'schlauch-marsch': (s, i) => amHolz(s, i, 10, 60, [['zisch', 0, 0.12, 0.45]]),
  // Runter vom Schlauch: Es ploppt, und das Wasser schießt los.
  'schlauch-platzt': (s, i) => amHolz(s, i, 10, 60, [['wumms', 0, 0.22, 1.6], ['zisch', 0.12, 0.3, 0.7]]),
  'schlauch-strahl': (s, i) => amHolz(s, i, 10, 60, [['zisch', 0, 0.2, 0.6], ['zisch', 0.9, 0.14, 0.65]]),
  // Der Krug klirrt, der Halm ratscht heraus, es blubbert, und der Eiswürfel ploppt.
  'schnee-legt': (s, i) => amHolz(s, i, 10, 60, [['holz', 0.3, 0.3, 0.6], ['knarren', 0.6, 0.12, 1.2], ['holz', 1.35, 0.3, 0.8]]),
  'schnee-lädt': (s, i) => amHolz(s, i, 10, 60, [['knirsch', 0.3, 0.26, 0.9], ['schneeball', 0.8, 0.3, 0.7], ['knirsch', 0.95, 0.24, 1], ['schneeball', 1.45, 0.32, 0.65]]),
  'schnee-hopp': (s, i) => amHolz(s, i, 14, 80, [['holz', 0, 0.45, 0.7], ['wumms', 0, 0.22, 1.6], ['knarren', 0.05, 0.16, 1.9]]),
  'schnee-plumps': (s, i) => amHolz(s, i, 16, 90, [['schneeball', 0, 0.55, 0.45], ['wumms', 0.02, 0.36, 1], ['zisch', 0.1, 0.14, 0.7], ['schneeball', 0.35, 0.2, 0.9]]),
  'schnee-schneemann': (s, i) => amHolz(s, i, 12, 70, [['schneeball', 0, 0.16, 1.6], ['schelle', 0.3, 0.14, 1.6]]),
  'schnee-juckt': (s, i) => amHolz(s, i, 12, 70, [['zisch', 0.05, 0.06, 1.7], ['zisch', 0.65, 0.09, 2], ['zisch', 1.3, 0.13, 2.4]]),
  'schnee-niest': (s, i) => amHolz(s, i, 16, 90, [['zisch', 0, 0.3, 1.9], ['schneeball', 0.02, 0.6, 0.6], ['wumms', 0.04, 0.3, 1.2], ['schneeball', 0.95, 0.5, 0.5], ['wumms', 1, 0.24, 1.2]]),
  'schnee-schüttelt': (s, i) => amHolz(s, i, 10, 60, [0.12, 0.3, 0.5].map((t, n) => ['schneeball', t, 0.24, 1.2 + n * 0.2])),
  'schnee-holtaus': (s, i) => amHolz(s, i, 10, 60, [['knirsch', 0.05, 0.2, 1.2], ['schneeball', 0.35, 0.18, 1.1]]),
  'schnee-kleckst': (s, i) => amHolz(s, i, 10, 60, [['holz', 0, 0.26, 1.1], ['knarren', 0.05, 0.1, 2.2]]),
  'schnee-klecks': (s, i) => amHolz(s, i, 14, 80, [['schneeball', 0, 0.34, 1.3], ['wumms', 0, 0.12, 2.4]]),
  // Blecheimer von Hand zu Hand, Schnee hinein, Wasser hinaus, und eine Flamme, die mitfährt
  'eimer-stellt': (s, i) => amHolz(s, i, 10, 60, [['holz', 0.1, 0.32, 0.6], ['holz', 0.35, 0.2, 0.9], ['knirsch', 0.7, 0.24, 0.9], ['knirsch', 1.2, 0.24, 1]]),
  'eimer-reicht': (s, i) => amHolz(s, i, 8, 45, [['becher', 0, 0.09, 0.75], ['becher', 0.07, 0.06, 0.95]]),
  'eimer-schöpft': (s, i) => amHolz(s, i, 8, 45, [['knirsch', 0, 0.16, 1.1], ['schneeball', 0.12, 0.12, 1.1]]),
  'eimer-schüttet': (s, i) => amHolz(s, i, 12, 70, [['schneeball', 0, 0.26, 0.6], ['zisch', 0.03, 0.16, 0.6], ['schneeball', 0.62, 0.3, 0.8], ['zisch', 0.66, 0.2, 0.8]]),
  'eimer-hüpft': (s, i) => amHolz(s, i, 12, 70, [['zisch', 0, 0.12, 1.7], ['becher', 0.72, 0.24, 1.1], ['schelle', 0.76, 0.12, 1.8]]),
  'eimer-lugt': (s, i) => { amHolz(s, i, 12, 70, [['schelle', 0.45, 0.16, 1.5], ['zisch', 0.5, 0.18, 1.5], ['becher', 1, 0.2, 0.9]]); raunt(s, 'staunen', 3, 0.8); },
  'eimer-entdeckt': (s, i) => { amHolz(s, i, 12, 70, [['schelle', 0, 0.16, 1.5]]); raunt(s, 'staunen', 4, 0.5); },
  'eimer-eilt': (s, i) => amHolz(s, i, 10, 60, [0, 0.16, 0.32].map((t, n) => ['becher', t, 0.16, 0.8 + n * 0.12])),
  'eimer-wirft': (s, i) => amHolz(s, i, 12, 70, [['zisch', 0, 0.2, 1.3], ['zisch', 0.25, 0.14, 1.7]]),
  'eimer-sitzt': (s, i) => amHolz(s, i, 12, 70, [['papier', 0, 0.26, 0.7], ['schelle', 0.15, 0.1, 1.3], ['schelle', 0.42, 0.08, 1.15]]),
  'eimer-hurra': (s) => raunt(s, 'ruf', 5, 0.7),
  // Holz auf Holz, jeder Stoß ein Schwall, und je schneller, desto heller
  'pumpe-baut': (s, i) => amHolz(s, i, 10, 60, [['knarren', 0.1, 0.16, 0.8], ['holz', 0.5, 0.3, 0.7], ['holz', 0.75, 0.22, 0.9]]),
  'pumpe-klemmt': (s, i) => amHolz(s, i, 10, 60, [['knarren', 0.2, 0.2, 0.7], ['knarren', 1.3, 0.2, 0.85], ['becher', 1.9, 0.08, 2.8], ['knarren', 2.5, 0.22, 0.75], ['becher', 3.1, 0.08, 2.6], ['knarren', 3.6, 0.24, 0.95]]),
  'pumpe-stoß': (s, i) => amHolz(s, i, 12, 70, [['holz', 0, 0.24, 0.65], ['knarren', 0.02, 0.1, 1.3], ['zisch', 0.08, 0.14, 0.7]]),
  'pumpe-schnell': (s, i) => amHolz(s, i, 12, 70, [['holz', 0, 0.26, 0.85], ['zisch', 0.03, 0.18, 0.95]]),
  'pumpe-freut': (s) => raunt(s, 'ruf', 4, 0.6),
  'pumpe-huch': (s) => raunt(s, 'staunen', 4, 0.6),
  'pumpe-fontäne': (s, i) => { amHolz(s, i, 14, 80, [['zisch', 0, 0.26, 0.8], ['schelle', 0.3, 0.14, 1.5], ['schelle', 0.75, 0.14, 1.8]]); raunt(s, 'staunen', 5, 0.8); },
  'pumpe-plumpst': (s, i) => amHolz(s, i, 12, 70, [['zisch', 0, 0.16, 1.6]]),
  'pumpe-platsch': (s, i) => amHolz(s, i, 14, 80, [['schneeball', 0, 0.4, 0.55], ['zisch', 0.04, 0.3, 0.75]]),
  'tee-stellt': (s, i) => amHolz(s, i, 10, 60, [['becher', 0.35, 0.24, 0.7], ['becher', 0.45, 0.14, 2.3], ['becher', 0.55, 0.12, 2.7]]),
  'tee-streckt': (s, i) => amHolz(s, i, 10, 60, [0, 0.22, 0.44, 0.68, 0.95, 1.25].map((t, n) => ['zahn', t, 0.2, 0.9 + n * 0.14])),
  'tee-nippt': (s, i) => amHolz(s, i, 10, 60, [0.5, 1.4, 2.5, 3.6, 4.8, 6].map((t) => ['zisch', t, 0.07, 2.1])),
  'tee-hicks': (s, i) => amHolz(s, i, 12, 70, [0.15, 0.85, 1.75].map((t, n) => ['becher', t, 0.22, 2.6 + n * 0.3])),
  'tee-pustet': (s, i) => amHolz(s, i, 12, 70, [['luftpumpe', 0, 0.2, 0.8], ...[0.1, 0.24, 0.4, 0.52, 0.7, 0.86].map((t, n) => ['wumms', t, 0.09, 2.6 + (n % 3) * 0.5] as const), ['zisch', 0.5, 0.2, 0.75]]),
  'tee-leer': (s, i) => amHolz(s, i, 10, 60, [['becher', 0.1, 0.18, 2.4], ['becher', 0.3, 0.14, 2.8]]),
  'tee-ploppt': (s, i) => amHolz(s, i, 12, 70, [['wumms', 0, 0.24, 3], ['becher', 0.4, 0.2, 2.6]]),
  // Alle Flammen schlafen: Es klingelt fröhlich.
  'holz-geschafft': (s, i) => amHolz(s, i, 20, 120, [['schelle', 0.1, 0.3, 1], ['schelle', 0.3, 0.3, 1.25], ['schelle', 0.5, 0.34, 1.5], ['schelle', 0.85, 0.3, 2]], alle(s.w) !== null),
  // Eine Kette ist im Bett: Jede Laterne hat ihren eigenen Ton.
  'funke-schläft': (s, i) => { const q = LATERNEN[i]!; strike(s, [q.x, q.y, q.z], 25, 140, gedämpft(s, [['klangstab', 0, 0.26, [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25, 0.75][i]!]])); },
  'holz-mütze': (s, i) => amHolz(s, i, 12, 60, [['schelle', 0.75, 0.2, 1.4]]),
};

/** Klang für Handgriffe der Bedienung: Name → Schläge */
export const TOUCHES: Record<string, readonly (readonly [TakeName, number, number, number?])[]> = {
  hebel: [['relais', 0, 0.5, 0.8], ['holz', 0.03, 0.25, 0.8]],
  weiche: [['weiche', 0, 0.5]],
  schneeball: [['schneeball', 0, 0.55]],
  platsch: [['schneeball', 0, 0.35, 0.6], ['wumms', 0.02, 0.12, 2]],
  tanne: [['knirsch', 0, 0.25, 1.4], ['schneeball', 0.25, 0.5, 0.7]],
  haustür: [['türglocke', 0, 0.35]],
  'haus-schläft': [['wumms', 0.5, 0.12, 0.7]],
  'haus-lawine': [['wumms', 0.1, 0.4, 0.8], ['schneeball', 0, 0.5, 0.5], ['schneeball', 0.4, 0.6, 0.6], ['schneeball', 0.8, 0.5, 0.45]],
  'haus-katzen': [['miau', 0, 0.35, 1.05], ['miau', 0.8, 0.3, 1.3], ['miau', 1.5, 0.3, 0.85]],
  'haus-rauch': [['zisch', 0, 0.14, 0.6], ['zisch', 0.7, 0.14, 0.7], ['zisch', 1.4, 0.14, 0.8]],
  'haus-niest': [['schneeball', 0, 0.6, 0.6], ['wumms', 0.03, 0.3, 1.2]],
  'hupe-dampf': [['dampfpfeife', 0, 0.4], ['zisch', 0.3, 0.2]],
  'hupe-horn': [['horn', 0, 0.35]],
  'hupe-auto': [['horn', 0, 0.22, 1.9], ['horn', 0.42, 0.22, 1.9]],
  'hupe-glocke': [['schelle', 0, 0.35, 1.1], ['schelle', 0.16, 0.3, 1.3], ['schelle', 0.32, 0.3, 1.5]],
  funken: [['holz', 0, 0.3, 1.5], ['zisch', 0.03, 0.12, 1.4], ['holz', 0.16, 0.18, 1.9]],
  'hupe-ballon': [['zisch', 0, 0.4, 0.6]],
  'holz-raucht': [['zisch', 0, 0.12, 0.7]],
  'holz-glüht': [['zisch', 0, 0.2, 1.1], ['holz', 0.1, 0.15, 1.6]],
  'holz-brennt': [['papier', 0, 0.3, 1.8], ['zisch', 0.05, 0.4, 1.4]],
  'holz-mütze': [['schelle', 0, 0.2, 1.4], ['schneeball', 0.5, 0.25, 1.3]],
  // Herunter damit: Sie saust davon und plumpst nach ihrem Flug (`FLUG`) in den Schnee.
  'holz-fort': [['schelle', 0, 0.2, 1.8], ['zisch', 0.05, 0.1, 0.8], ['schneeball', 1.15, 0.3, 0.8]],
  signal: [['weiche', 0, 0.4, 1.2]],
  laterne: [['relais', 0, 0.35, 1.2]],
  briefkasten: [['becher', 0, 0.2, 0.6], ['papier', 0.1, 0.25]],
  angel: [['schelle', 0, 0.35], ['schelle', 0.18, 0.25]],
  krümel: [['schneeball', 0, 0.4, 0.8], ['wumms', 0.36, 0.2, 0.7]],
  papier: [['papier', 0, 0.3]],
  halteknopf: [['relais', 0, 0.2, 1.6], ['schelle', 0.04, 0.4, 1.2], ['schelle', 0.3, 0.3, 0.95]],
  scharf: [['relais', 0, 0.2, 2]],
  ausgelöst: [['relais', 0, 0.45, 1.5], ['relais', 0.09, 0.35, 1.1], ['schelle', 0.3, 0.15, 1.4]],
  'baum-eule': [['schneeball', 0.35, 0.5, 0.6], ['eule', 0.7, 0.5]],
  'baum-zapfen': [['schneeball', 0.35, 0.5, 0.6], ['holz', 1.5, 0.4, 1.5]],
  'baum-mütze': [['schneeball', 0.35, 0.5, 0.6], ['schelle', 1.25, 0.25]],
  'baum-eulenmütze': [['schneeball', 0.35, 0.5, 0.6], ['eule', 0.6, 0.5, 1.12]],
  'baum-lawine': [['wumms', 0.5, 0.5, 0.8], ['schneeball', 0.3, 0.7, 0.45], ['schneeball', 0.6, 0.7, 0.5]],
  'bau-glocke': [['kirchenglocke', 0.02, 0.2, 2.6]],
  'bau-eis': [['becher', 0, 0.2, 2.1], ['becher', 0.11, 0.17, 2.5], ['becher', 0.2, 0.15, 2.8], ['becher', 0.36, 0.1, 3.2]],
  'bau-dach': [['becher', 0, 0.2, 2.1], ['becher', 0.12, 0.16, 2.6], ['knirsch', 0.1, 0.3, 1.2], ['schneeball', 0.75, 0.6, 0.6]],
  'bau-niest': [['schneeball', 0, 0.6, 0.6], ['wumms', 0.05, 0.25, 1.2], ['schneeball', 0.18, 0.5, 0.5]],
  'bau-fertig': [['schelle', 0.2, 0.25, 1.1], ['schelle', 5.4, 0.3, 1.1], ['schelle', 5.56, 0.25, 1.3]],
  'bau-wackelt': [['holz', 0.05, 0.2, 1.4]],
  glöckchen: [['schelle', 0, 0.3, 1.1], ['schelle', 0.16, 0.25, 1.3]],
  'weiche-vogel': [['meise', 0.1, 0.3]],
  // Kleine Akkorde, reihum
  'orgel-1': [['orgel', 0, 0.3], ['orgel', 0.04, 0.24, 1.26], ['orgel', 0.08, 0.24, 1.498]],
  'orgel-2': [['orgel', 0, 0.3, 0.841], ['orgel', 0.04, 0.24, 1.06], ['orgel', 0.08, 0.24, 1.335]],
  'orgel-3': [['orgel', 0, 0.3, 1.122], ['orgel', 0.22, 0.26, 1.335], ['orgel', 0.44, 0.26, 1.682]],
  maus: [['meise', 0.25, 0.12, 1.7]],
  'katze-da': [['wumms', 0, 0.3, 0.6], ['miau', 0.45, 0.5, 0.95]],
  'katze-schmust': [['miau', 0.05, 0.3, 1.25]],
  'katze-ruft': [['miau', 0.35, 0.28, 1.12]],
};
