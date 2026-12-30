import { clamp, smooth } from '../core/math.ts';
import { Events } from '../sim/events.ts';
import { BALL, FLIEGER, HUT, SZENEN, TAKT, flieger, landung, schneeball, type Szene, type SzenenName } from '../sim/szenen.ts';
import type { World } from '../sim/world.ts';
import type { Laut } from './dsp.ts';
import type { Frame, Kind, SoundSource } from './kinds.ts';
import { Loop, type Strip } from './kit.ts';

/** Die kleinen Schauspiele am Tag (sim/szenen.ts). Jeder Klang hängt an der Laufzeit des Schauspiels, wie sein Bild. */

/** Ruft `tu` in dem Bild, in dem die Laufzeit an `bei` vorbeikommt. Wer später dazukommt, hört nichts nach. */
type Marke = (bei: number, tu: () => void) => void;
const schauspiel = (was: SzenenName, bau: (s: Strip) => (f: Frame, t: number, marke: Marke) => void): Kind => (s) => {
  const spiel = bau(s);
  let vorher = Infinity;
  return (f) => {
    const t = f.w.events.szenen.get(was)?.t ?? -1;
    spiel(f, t, (bei, tu) => vorher < bei && t >= bei && tu());
    vorher = t < 0 ? Infinity : t;
  };
};
const laut = (s: Strip, art: Laut, stärke: number, tempo = 1): void => s.kit.fetch(art, { what: 'laut', art }, s.kit.ctx.currentTime + 1, (b) => b && s.play(b, s.kit.ctx.currentTime + 0.02, stärke, tempo));
const töne = (s: Strip, now: number, midi: readonly number[], abstand: number, stärke: number): void => midi.forEach((m, i) => s.tone('klangstab', m, now + 0.03 + i * abstand, stärke));

/** Die Mütze schaukelt an ihrem Glöckchen herab, sitzt, und wird wieder abgeholt. */
const mütze = schauspiel('mütze', (s) => {
  const luft = new Loop(s, 'wind', { type: 'bandpass', frequency: 520, Q: 0.6 });
  let seite = 0;
  return (f, t, marke) => {
    const fliegt = Math.max(smooth(0, 2, t) * (1 - smooth(HUT.sitzt - 2, HUT.sitzt, t)), smooth(HUT.hebt, HUT.hebt + 2, t) * (1 - smooth(HUT.fort - 2, HUT.fort, t)));
    luft.set(f.now, 0.13 * fliegt, 0.9, 0.5);
    // Sie pendelt mit sin(1,5·t); an jedem Umkehrpunkt klingelt es.
    const k = Math.floor((t * 1.5) / Math.PI + 0.5);
    if (k !== seite && fliegt > 0.2) s.hit('schelle', f.now + 0.02, 0.2, 1.05 + (k % 2) * 0.12);
    seite = k;
    marke(HUT.sitzt, () => (laut(s, 'plopp', 0.24, 0.8), töne(s, f.now + 0.15, [72, 76, 79], 0.16, 0.11)));
    marke(HUT.hebt, () => töne(s, f.now, [79, 76, 72], 0.16, 0.1));
  };
});
/** Er rumpelt, je größer, desto tiefer. Unten zerplatzt er zu Pulver. */
const ball = schauspiel('schneeball', (s) => {
  const rumpeln = new Loop(s, 'rollen', { type: 'lowpass', frequency: 300 });
  let rolle = -1, davor = 0;
  return (f, t, marke) => {
    const { r, roll } = schneeball(t), tempo = f.dt > 0 ? clamp(((roll - davor) / f.dt) * 0.8) : 0, groß = clamp(r / 6.4);
    davor = roll;
    rumpeln.set(f.now, 0.85 * tempo * (0.25 + 0.75 * groß), 0.85 - 0.4 * groß, 0.25);
    rumpeln.tune(f.now, 520 - 260 * groß);
    // Jede halbe Umdrehung ein weicher Tritt im Schnee
    const n = Math.floor(roll / Math.PI * 2);
    if (rolle >= 0 && n > rolle) (s.hit('schneeball', f.now + 0.02, 0.2 + 0.16 * groß, 0.95 - 0.45 * groß), s.hit('wumms', f.now + 0.03, 0.3 * groß, 0.62));
    rolle = n;
    marke(BALL.platzt, () => (s.hit('schneeball', f.now, 0.4, 0.42), s.hit('knirsch', f.now + 0.25, 0.3, 0.5)));
  };
});
/** Dünn wie Glas. Am Ende macht es nur „plopp“. */
const blase = schauspiel('blase', (s) => {
  const hauch = new Loop(s, 'wind', { type: 'bandpass', frequency: 1300, Q: 1.4 }), leiter = [84, 88, 91, 93, 96] as const;
  let nächster = 0;
  return (f, t, marke) => {
    hauch.set(f.now, 0.2 * smooth(0, 1, t) * (1 - smooth(4, 6.5, t)), 1 + 0.05 * t, 0.3);
    if (t > 4 && t < 36.5 && f.now >= nächster) {
      s.tone('klangstab', s.kit.rng.pick(leiter), f.now + 0.02, 0.1 + 0.07 * s.kit.rng());
      nächster = f.now + s.kit.rng.range(0.6, 1.5);
    }
    marke(38, () => (laut(s, 'plopp', 0.4, 1.15), töne(s, f.now + 0.22, [96, 91, 88, 84], 0.07, 0.12)));
  };
});
/** Achtzehnmal Papier und Wind */
const schwarm = schauspiel('flieger', (s) => {
  const wind = new Loop(s, 'wind', { type: 'bandpass', frequency: 900, Q: 0.5 });
  let los = -1, flattert = 0;
  return (f, t) => {
    let n = 0;
    for (let i = 0; i < FLIEGER; i++) if (t < landung(i) && flieger(t, i).da > 0.5) n++;
    wind.set(f.now, 0.26 * (n / FLIEGER), 1.1 + 0.1 * Math.sin(t * 0.7), 0.5);
    // Einer nach dem anderen geht von der Rampe.
    const k = Math.min(FLIEGER, Math.floor(1 + t / TAKT));
    if (los >= 0 && k > los) s.hit('papier', f.now + 0.02, 0.2, s.kit.rng.range(1.2, 1.6));
    los = k;
    if (n > 4 && f.now >= flattert) {
      s.hit('papier', f.now + 0.02, 0.1 + 0.08 * s.kit.rng(), s.kit.rng.range(1.3, 1.9));
      flattert = f.now + s.kit.rng.range(0.25, 0.8);
    }
  };
});
export const SCHAUSPIELE: Readonly<Record<`schauspiel/${SzenenName}`, Kind>> = { 'schauspiel/mütze': mütze, 'schauspiel/schneeball': ball, 'schauspiel/blase': blase, 'schauspiel/flieger': schwarm };

/** So weit und so laut hört man sie: Sie sind groß, und man schaut meist von weit weg hin. */
const WEITE: Readonly<Record<SzenenName, readonly [near: number, reach: number, gain: number]>> = { mütze: [24, 170, 1.3], schneeball: [40, 300, 1.7], blase: [28, 190, 1.4], flieger: [45, 330, 5.5] };
const mitte = (was: SzenenName, t: number, w: World) => (was === 'flieger' ? flieger(t, FLIEGER >> 1) : (SZENEN[was] as Szene).wo(t, Events.balloon(w.hour)));
export const schauspiele: readonly SoundSource[] = (Object.keys(SZENEN) as SzenenName[]).map((was) => ({
  id: `schauspiel/${was}`, kind: `schauspiel/${was}`, near: WEITE[was][0], reach: WEITE[was][1], gain: WEITE[was][2],
  level: (w) => (w.events.szenen.has(was) ? 1 : 0),
  at: (w, out) => {
    const { x, y, z } = mitte(was, w.events.szenen.get(was)?.t ?? 0, w);
    Object.assign(out, { x, y, z });
  },
}));
