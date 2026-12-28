import { clamp, makeRng, smooth } from '../core/math.ts';
import type { World } from '../sim/world.ts';
import { persona, type Mood } from './dsp.ts';
import type { Spot } from './hearing.ts';
import { Loop, type Strip } from './kit.ts';
import { SCHAUSPIELE } from './schauspiele.ts';
import type { TakeName } from './takes.ts';
import { RADTAPP, TURMTAPP } from '../regions/klemmenau/katzenwarte/tapp.ts';
import { RUMMS } from '../regions/klemmenau/katzenwarte/tischgang.ts';
import { AUFTRITTE } from '../regions/klemmenau/katzenwarte/auftritte.ts';
import { BESUCH, SCHRITT } from '../regions/klemmenau/katzenwarte/haltungen.ts';
import { versteckspiel } from '../sim/versteck.ts';
import { besuchsart } from '../sim/stories/katze.ts';

/**
 * Eine Klangquelle der Welt. Reine Daten: Ort, Art, Reichweite, Zustand.
 * Nur die hörbaren nächsten bekommen eine Stimme, der Rest kostet nichts.
 */
export type SoundSource = {
  /** Eindeutig; ein zweites Anmelden unter demselben Namen ersetzt die Quelle. */
  id: string;
  kind: string;
  /** Fester Ort oder bewegter Ort, der `out` füllt */
  at: readonly [x: number, y: number, z: number] | ((w: World, out: Spot) => void);
  /** Entfernung, ab der sie sicher still ist */
  reach: number;
  /** Bis zu dieser Entfernung volle Lautstärke; ohne Angabe ein Fünftel der Reichweite */
  near?: number;
  gain?: number;
  /** 0…1: wie aktiv sie gerade ist. 0 gibt die Stimme frei. Ohne Angabe immer aktiv. */
  level?: (w: World) => number;
  /** Antrieb für die Art: Fahrt in Einheiten je Sekunde, Drehzahl, Betriebsamkeit … */
  drive?: (w: World) => number;
  /** Stromviertel, an dem sie hängt: verstummt mit ihm */
  quarter?: number;
  /** Zug, zu dem sie gehört (nur für Arten der Bahn) */
  train?: number;
  /** Wagen eines Zugs, der nicht auf dem Stadtgleis fährt; daraus folgen die Schienenstöße */
  readonly cars?: readonly { readonly back: number; readonly len: number }[];
  seed?: number;
};
export type Frame = { w: World; now: number; until: number; dt: number; drive: number; level: number };
/** Baut die Stimme auf und gibt zurück, was sie in jedem Bild tut. Aufräumen übernimmt der Zug am Mischpult. */
export type Kind = (s: Strip, src: SoundSource) => (f: Frame) => void;

/** Wiederkehrender Schlag mit eigenem, leicht unregelmäßigem Takt */
const pulse = (gap: () => number, play: (t: number, i: number) => void) => {
  let next = -1, i = 0;
  return (f: Frame): void => {
    if (next < f.now - 0.3) next = f.now + gap() * (next < 0 ? 0.5 : 0.2);
    while (next < f.until) {
      play(Math.max(next, f.now), i++);
      next += Math.max(0.02, gap());
    }
  };
};
/** Fahrt in Schläge umrechnen: ein Schlag je `step` Einheiten Weg */
const paced = (step: number, play: (t: number, i: number) => void) => {
  let last = -9, i = 0;
  return (f: Frame, v: number): void => {
    if (v < 0.12) return;
    for (let t = Math.max(last + step / v, f.now); t < f.until; t += step / v) {
      play(t, i++);
      last = t;
    }
  };
};
/** Beschleunigung aus der Fahrt, geglättet */
const pull = () => {
  let v0 = -1, a = 0;
  return (f: Frame): number => {
    if (v0 < 0) v0 = f.drive;
    if (f.dt > 0) a += ((f.drive - v0) / f.dt - a) * Math.min(1, f.dt * 5);
    v0 = f.drive;
    return a;
  };
};

const steam: Kind = (s) => {
  const accel = pull(), hiss = new Loop(s, 'lokzisch'), boiler = new Loop(s, 'kessel', { type: 'lowpass', frequency: 1400 });
  let effort = 0.4, was = 0;
  // Einzelne Auspuffschläge einer anfahrenden Lok, vier je Radumdrehung: Der Takt gehört den Rädern, nicht der Aufnahme.
  const chuff = paced(1.35, (t, i) => s.hit('auspuff', t, (0.42 + 0.6 * effort) * [1, 0.8, 0.92, 0.78][i % 4]!, s.kit.rng.range(0.95, 1.05) * (0.93 + 0.1 * effort), undefined, 2.4 / Math.max(1.6, was)));
  const pump = pulse(() => (was < 0.1 ? 1.5 : 4) + s.kit.rng() * 0.25, (t) => s.hit('luftpumpe', t, 0.13));
  return (f) => {
    const a = accel(f);
    effort += (clamp(a > 0.12 ? 0.55 + a : a < -0.2 ? 0.04 : 0.36) - effort) * Math.min(1, f.dt * 3);
    if (was > 0.15 && f.drive < 0.05) s.hit('zisch', f.now + 0.25, 0.3);
    was = f.drive;
    chuff(f, f.drive);
    pump(f);
    hiss.set(f.now, 0.045 + 0.04 * effort, 1, 0.3);
    boiler.set(f.now, 0.13 + 0.1 * effort, 0.8, 0.3);
  };
};
const diesel: Kind = (s) => {
  const accel = pull(), motor = new Loop(s, 'diesel', { type: 'lowpass', frequency: 1300 });
  let rev = 0.8;
  return (f) => {
    const v = f.drive, a = accel(f);
    // Drei Gänge: die Drehzahl fällt beim Schalten zurück
    const g = v < 2 ? v / 2 : v < 4.4 ? (v - 1) / 3.4 : (v - 2.4) / 5.2;
    const want = v < 0.05 ? 0.92 : 1.02 + 0.42 * g + (a > 0.1 ? 0.1 : -0.04);
    rev += (want - rev) * Math.min(1, f.dt * 2.6);
    motor.set(f.now, 0.5 + (a > 0.1 ? 0.2 : 0), rev, 0.08);
    motor.tune(f.now, 900 + rev * 1100 + (a > 0.1 ? 500 : 0));
  };
};
const electric: Kind = (s) => {
  const motor = new Loop(s, 'elok', { type: 'lowpass', frequency: 3200 }), hum = new Loop(s, 'trafo', { type: 'lowpass', frequency: 700 });
  return (f) => {
    motor.set(f.now, 0.42 * clamp(f.drive / 3), 0.62 + f.drive * 0.075, 0.12);
    hum.set(f.now, 0.12, 1);
  };
};
/** Räder auf Schienen: jeder Drehgestellstoß dort, wo er im Zug sitzt, dazu Rollen und Bremsen */
const rolling: Kind = (s, src) => {
  const RAIL = 9.5, accel = pull(), rumble = new Loop(s, 'rollen', { type: 'lowpass', frequency: 900 }), brake = new Loop(s, 'bremse');
  let way = 0, axles: number[] | null = null, done: number[] = [];
  return (f) => {
    const v = f.drive, cars = src.cars ?? f.w.rail.trains[src.train ?? 0]?.cars;
    if (!cars) return;
    axles ??= cars.flatMap((c) => [c.back + c.len * 0.2, c.back + c.len * 0.8]);
    way += v * f.dt;
    if (v > 0.25)
      axles.forEach((a, i) => {
        // Nächster Schienenstoß dieses Drehgestells; `done` verhindert doppeltes Planen im Vorlauf
        const k = Math.ceil((way - a) / RAIL), at = f.now + (k * RAIL + a - way) / v;
        if (at < f.until && done[i] !== k) {
          done[i] = k;
          s.hit('schiene', at, (0.2 + 0.09 * clamp(v / 6)) * (i < 2 ? 1.25 : 0.9), (0.72 + 0.035 * Math.min(9, v)) * (0.96 + (i % 3) * 0.03));
        }
      });
    const a = accel(f);
    rumble.set(f.now, 0.3 * clamp(v / 7), 0.75 + v * 0.045);
    rumble.tune(f.now, 350 + 160 * v);
    brake.set(f.now, a < -0.45 && v > 0.1 ? 0.075 * smooth(4.2, 1.2, v) : 0, 0.94 + v * 0.02, 0.2);
  };
};

const car: Kind = (s, src) => {
  const accel = pull(), k = 0.9 + ((src.seed ?? 0) % 7) * 0.035, motor = new Loop(s, 'auto', { type: 'lowpass', frequency: 900 }), tyre = new Loop(s, 'rollen', { type: 'bandpass', frequency: 950, Q: 0.4 });
  let rev = 0.8;
  return (f) => {
    const v = f.drive, a = accel(f), g = v < 1.8 ? v / 1.8 : v / 5.5;
    rev += (0.85 + 0.55 * g + clamp(a * 0.12, -0.05, 0.16) - rev) * Math.min(1, f.dt * 4);
    motor.set(f.now, 0.38 + clamp(a * 0.12, 0, 0.16), rev * k, 0.08);
    motor.tune(f.now, 500 + rev * 700);
    tyre.set(f.now, 0.3 * clamp(v / 4.5), 1.1 + 0.3 * f.w.weather.cover);
  };
};
const plow: Kind = (s) => {
  const motor = new Loop(s, 'traktor', { type: 'lowpass', frequency: 1500 }), scrape = new Loop(s, 'rollen', { type: 'bandpass', frequency: 1500, Q: 0.9 });
  const stone = pulse(() => s.kit.rng.range(0.25, 1.3), (t) => s.gain > 0 && moving && s.hit('zahn', t, 0.07, s.kit.rng.range(0.6, 1)));
  let moving = false;
  return (f) => {
    moving = f.drive > 0.6;
    const r = clamp(f.drive / 3);
    motor.set(f.now, 0.42 + 0.1 * r, 0.85 + 0.35 * r, 0.3);
    scrape.set(f.now, 0.85 * r * (0.8 + 0.2 * Math.sin(f.now * 9.1) * Math.sin(f.now * 3.7)), 1.5 + 0.2 * r);
    stone(f);
  };
};
const crossing: Kind = (s) => pulse(() => 0.62, (t, i) => s.hit('gong', t, i % 2 ? 0.46 : 0.54, 0.7, { type: 'lowpass', frequency: 2200 }, 1.1));

const crowd: Kind = (s) => {
  const a = new Loop(s, 'menge'), b = new Loop(s, 'menge', undefined, 1);
  const clink = pulse(() => s.kit.rng.range(1.2, 5), (t) => s.hit('becher', t, 0.05 + 0.06 * s.kit.rng(), s.kit.rng.range(0.85, 1.1)));
  return (f) => {
    a.set(f.now, 0.3 + 0.07 * Math.sin(f.now * 0.31), 1, 0.5);
    b.set(f.now, 0.24 + 0.07 * Math.sin(f.now * 0.23 + 2), 0.96, 0.5);
    if (f.drive > 0) clink(f);
  };
};
/** Leute, die warten: Bahnsteig, Halle */
const hall: Kind = (s) => {
  const a = new Loop(s, 'halle');
  return (f) => a.set(f.now, 0.42, 1, 0.5);
};
/**
 * Einzelne Stimmen an einem festen Ort: Stube, Schlafsaal, Werkbank. Gerechnet statt aufgenommen, weil jede Aufnahme
 * verständliche Sätze einer bestimmten Sprache und immer derselben Person enthielte.
 */
const voices: Kind = (s, src) => {
  const rng = makeRng((src.seed ?? 1) * 77), who = [0, 1, 2].map((i) => persona(`${src.id}${i}`, src.drive ? 'elf' : 'mensch'));
  return pulse(() => rng.range(1.4, 5.5), (t) => {
    const p = rng.pick(who), n = rng.int(5), mood: Mood = rng() < 0.7 ? 'plaudern' : rng() < 0.5 ? 'frage' : 'staunen';
    s.kit.fetch(`~${p.seed}/${mood}/${n}`, { what: 'mumble', who: p, mood, seed: n }, t + 1, (b) => b && s.play(b, Math.max(t, s.kit.ctx.currentTime + 0.01), 0.2));
  });
};
const sizzle: Kind = (s) => {
  const fat = new Loop(s, 'bratfett');
  return (f) => fat.set(f.now, 0.24 * (0.85 + 0.15 * Math.sin(f.now * 1.7)), 1, 0.4);
};

const water: Kind = (s) => {
  const a = new Loop(s, 'bach'), b = new Loop(s, 'bach', { type: 'lowpass', frequency: 1200 });
  return (f) => {
    a.set(f.now, 0.24, 1, 0.5);
    b.set(f.now, 0.24, 0.66, 0.5);
  };
};
const fire: Kind = (s) => {
  const bed = new Loop(s, 'feuer');
  let lively = 1;
  const pop = pulse(() => (s.kit.rng() ** 2 * 0.9 + 0.05) / lively, (t) => s.hit('knistern', t, 0.08 + 0.4 * s.kit.rng() ** 3, s.kit.rng.range(0.7, 1.25)));
  return (f) => {
    lively = 0.7 + 0.5 * Math.sin(f.now * 0.7) * Math.sin(f.now * 0.23) + f.w.weather.wind * 0.6;
    bed.set(f.now, 0.42 * (0.85 + 0.2 * lively), 1, 0.3);
    pop(f);
  };
};
/** Brenner stößt alle paar Sekunden; dazwischen ist es still da oben. */
const balloon: Kind = (s) => {
  const flame = new Loop(s, 'ballon');
  return (f) => {
    const u = f.w.time % 8.6, on = smooth(0, 0.18, u) * (1 - smooth(1.7, 2.3, u));
    flame.set(f.now, 0.75 * on, 1, 0.07);
  };
};
const workshop: Kind = (s) => {
  const plant = new Loop(s, 'werkstatt'), belt = new Loop(s, 'motor', { type: 'lowpass', frequency: 1500 });
  let run = 1, seen = -1;
  const press = pulse(() => 6.2 / (0.3 + run), (t) => s.hit('presse', t, 0.3 * clamp(run + 0.15)));
  const tinker = pulse(() => s.kit.rng.range(0.9, 3.6), (t) => {
    const k = 0.9 + s.kit.rng() * 0.3;
    for (let i = 0, n = 2 + s.kit.rng.int(4); i < n; i++) s.hit('klopfen', t + i * 0.23, 0.15 - i * 0.012, k);
  });
  return (f) => {
    run = f.drive;
    plant.set(f.now, 0.26 * (0.3 + 0.7 * clamp(run)), 0.8 + 0.2 * clamp(run), 0.4);
    belt.set(f.now, 0.16 * clamp(run), 0.6 + 0.4 * run, 0.4);
    press(f);
    tinker(f);
    // Der große Hammer schlägt, wenn der sichtbare unten ankommt: sin(1,7·t) = 0
    const k = Math.floor((f.w.time * 1.7) / Math.PI);
    if (seen >= 0 && k !== seen && run > 0.12) s.hit('hammerwerk', f.now + 0.01, 0.3 * clamp(run * 1.2));
    seen = k;
  };
};
const cable: Kind = (s) => {
  const wheel = new Loop(s, 'seilbahn');
  const clack = pulse(() => 3.3 + s.kit.rng() * 0.3, (t) => [0, 0.09, 0.17].forEach((o, i) => s.hit('relais', t + o, 0.1 - i * 0.02, 0.8)));
  return (f) => {
    wheel.set(f.now, 0.28 * f.level, 0.55 + 0.45 * f.level, 0.3);
    if (f.level > 0.8) clack(f);
  };
};
/** Netzbrummen mit gelegentlichem Schaltknacken */
const transformer: Kind = (s) => {
  const hum = new Loop(s, 'trafo');
  const tick = pulse(() => s.kit.rng.range(7, 22), (t) => s.hit('relais', t, 0.1));
  return (f) => {
    hum.set(f.now, 0.24 * f.level, 0.6 + 0.4 * f.level, 0.25);
    if (f.level > 0.9) tick(f);
  };
};
const forest: Kind = (s, src) => {
  const rng = makeRng((src.seed ?? 3) * 19), hush = new Loop(s, 'waldwind');
  let night = 0, cover = 0;
  const bird = pulse(() => rng.range(6, 19), (t) => (night < 0.35 ? s.hit('meise', t, 0.1 * (1 - night), rng.range(0.96, 1.05)) : undefined));
  const owl = pulse(() => rng.range(16, 38), (t) => night > 0.75 && s.hit('eule', t, 0.13, rng.range(0.95, 1.03)));
  const creak = pulse(() => rng.range(7, 22), (t) => (rng() < 0.45 * cover ? s.hit('schneeball', t, 0.16, rng.range(0.55, 0.75)) : s.hit('baum', t, 0.05, rng.range(0.85, 1.1))));
  return (f) => {
    night = 1 - f.w.daylight;
    cover = f.w.weather.cover;
    hush.set(f.now, 0.05 + 0.42 * f.w.weather.wind ** 1.5, 0.8 + 0.25 * f.w.weather.wind, 0.8);
    bird(f);
    owl(f);
    creak(f);
  };
};
const sleigh: Kind = (s) => {
  const bells = new Loop(s, 'schellen', { type: 'lowpass', frequency: 5200 });
  // Trab: lang, kurz, lang, kurz
  const trot = pulse(() => 0.16, (t, i) => i % 4 !== 3 && s.hit('schelle', t + (i % 2) * 0.015, [0.4, 0.2, 0.28][i % 4]!, 0.86 + (i % 3) * 0.05));
  return (f) => {
    bells.set(f.now, 0.5, 0.9);
    trot(f);
  };
};
const cat: Kind = (s) => {
  const purr = new Loop(s, 'schnurren'), breath = new Loop(s, 'wind', { type: 'bandpass', frequency: 420, Q: 0.7 });
  let last = -1;
  const once = (t: number, at: number) => last >= 0 && last < at && t >= at;
  return (f) => {
    const t = f.w.events.t.katze!, art = besuchsart(f.w), { schreck, fort, blinzeln } = BESUCH[art], tippt = schreck > 0;
    // Die Pfote ist ein dumpfer Schlag auf Holz, auf weniger als halbes Tempo gebremst: So groß ist hier nichts anderes.
    if (once(t, 3)) s.hit('wumms', f.now + 0.05, 0.9, 0.4);
    if (once(t, 3.35)) s.hit('wumms', f.now + 0.05, 0.8, 0.37);
    if (tippt && once(t, schreck - 0.1)) s.hit('wumms', f.now, 1.1, 0.46);
    // Nach dem Spielen klingt sie kleinlaut.
    if (once(t, tippt ? schreck + 3.5 : blinzeln[0]!)) s.hit('miau', f.now + 0.05, art === 'verspielt' ? 0.32 : 0.5, 0.8);
    if (once(t, fort)) s.hit('wumms', f.now, 0.6, 0.36);
    last = t;
    const scared = !tippt ? 0 : smooth(schreck - 0.2, schreck + 0.1, t) * (1 - smooth(schreck + 5.5, schreck + 7, t));
    purr.set(f.now, 1.4 * smooth(3.5, 7, t) * (1 - smooth(fort - 1, fort + 3, t)) * (1 - scared), 0.85, 0.4);
    breath.set(f.now, 0.3 * (0.5 + 0.5 * Math.sin(t * 1.75)) * smooth(1, 4, t), 0.9, 0.3);
  };
};
/** Unterwegs auf dem Rahmen: weiche, schwere Tritte und ein tiefes Schnurren, das beim Stehenbleiben wächst */
const stroll: Kind = (s) => {
  const purr = new Loop(s, 'schnurren');
  let step = -1, höhe = Infinity, sinkt = false, vor = -1;
  return (f) => {
    const a = f.w.events.auftritt, { haltung, weg } = a ? AUFTRITTE[a.was].stand(a.t) : { haltung: null, weg: 0 };
    const now = Math.floor(weg / SCHRITT);
    if (step >= 0 && now > step) s.hit('wumms', f.now + 0.03, (a?.was === 'tischgang' ? 0.42 : 0.16) + (now % 2) * 0.04, 0.5 + (now % 3) * 0.03, { type: 'lowpass', frequency: 420 });
    step = a ? now : -1;
    // Die Pfote vorn am Rahmen tastet: ein weicher Tapser, sooft sie auf dem Holz ankommt.
    if (a?.was === 'pfote' && haltung) {
      const y = haltung.pl[1];
      if (sinkt && y >= höhe && a.t > 2 && a.t < 21) s.hit('wumms', f.now + 0.01, 0.32, 0.78, { type: 'lowpass', frequency: 600 });
      sinkt = y < höhe;
      höhe = y;
    }
    // Klick aus, Klick an. Vor dem Spaziergang rumst es immer näher.
    const um = (wann: number): boolean => a !== null && vor >= 0 && vor < wann && a.t >= wann;
    if (a?.was === 'rad' ? um(RADTAPP.aus) || um(RADTAPP.ein) : a?.was === 'turm' && (um(TURMTAPP.aus) || um(TURMTAPP.ein))) s.hit('relais', f.now + 0.01, 0.8, 0.8), s.hit('holz', f.now + 0.03, 0.4, 0.8);
    if (a?.was === 'tischgang') RUMMS.forEach((wann, i) => { if (um(wann)) s.hit('wumms', f.now + 0.01, 0.14 + i * 0.08, 0.42, { type: 'lowpass', frequency: 200 + i * 60 }); });
    vor = a ? a.t : -1;
    // Solange sie tastet, schnurrt sie leiser: Sonst ginge der Tapser darin unter.
    const spiel = versteckspiel(f.w), schmust = spiel && spiel.fund !== null ? 1.1 * smooth(spiel.fund + 0.8, spiel.fund + 2, f.w.time) * (1 - smooth(spiel.bis - 0.5, spiel.bis + 0.5, f.w.time)) : 0;
    purr.set(f.now, schmust || (haltung ? (a?.was === 'pfote' ? 0.4 : 0.75) + 0.5 * (1 - haltung.sonst[2]) : 0), 0.8, 0.8);
  };
};
/** Tief unter dem Eis; die Pausen sind Teil des Klangs. */
const whale: Kind = (s) => {
  const deep = new Loop(s, 'meer', { type: 'lowpass', frequency: 160 });
  const call = pulse(() => 9 + s.kit.rng() * 9, (t) => s.hit('wal', t, 0.26, s.kit.rng.range(0.5, 0.68)));
  const crack = pulse(() => 6 + s.kit.rng() * 14, (t) => s.hit('eisriss', t, 0.11, s.kit.rng.range(0.6, 1)));
  return (f) => {
    deep.set(f.now, 0.12, 0.6, 1);
    call(f);
    crack(f);
  };
};

/* Vorrat für neue Regionen */
const sea: Kind = (s) => {
  const near = new Loop(s, 'meer'), far = new Loop(s, 'meer', { type: 'lowpass', frequency: 500 });
  return (f) => {
    near.set(f.now, 0.3 + 0.25 * f.w.weather.wind, 1, 0.8);
    far.set(f.now, 0.2 + 0.3 * f.w.weather.wind, 0.7, 0.8);
  };
};
const gulls: Kind = (s) => pulse(() => s.kit.rng.range(5, 17), (t) => s.hit('möwe', t, 0.1, s.kit.rng.range(0.9, 1.05)));
const sheep: Kind = (s) => {
  const bells = new Loop(s, 'schafglocken'), call = pulse(() => s.kit.rng.range(4, 14), (t) => s.hit('mäh', t, 0.16, s.kit.rng.range(0.88, 1.12)));
  return (f) => {
    bells.set(f.now, 0.16, 1, 0.6);
    call(f);
  };
};
/** Hofhund: meldet sich selten, dann aber zwei- bis viermal */
const dog: Kind = (s) => pulse(() => s.kit.rng.range(14, 45), (t) => {
  const k = s.kit.rng.range(0.9, 1.1);
  for (let i = 0, n = 2 + s.kit.rng.int(3); i < n; i++) s.hit('wuff', t + i * s.kit.rng.range(0.36, 0.5), 0.16, k);
});
/** `drive` ist die Drehzahl, 1 = gemächlich */
const mill: Kind = (s, src) => {
  let v = 1;
  const works = new Loop(s, 'mühle');
  const creak = pulse(() => 3.8 / (0.25 + v), (t, i) => v > 0.05 && s.hit('knarren', t, i % 3 ? 0.06 : 0.1, 0.65 + (i % 3) * 0.06));
  return (f) => {
    v = src.drive ? f.drive : 1;
    works.set(f.now, 0.3 * clamp(v * 2), 0.5 + 0.5 * v, 0.4);
    creak(f);
  };
};
const building: Kind = (s, src) => {
  const saw = seldom('handsäge', 0.3, [7, 16])(s, src);
  const nail = pulse(() => s.kit.rng.range(3, 8), (t) => {
    for (let i = 0, n = 3 + s.kit.rng.int(3); i < n; i++) s.hit('klopfen', t + i * 0.38, 0.34 * (1 - i * 0.06), 0.9);
  });
  return (f) => {
    saw(f);
    nail(f);
  };
};
/** Hölzernes Rad und Tritt; das Räderwerk der Mühle, nur klein und flink */
const spinning: Kind = (s) => {
  const wheel = new Loop(s, 'mahlwerk', { type: 'highpass', frequency: 260 });
  const treadle = pulse(() => 0.62, (t, i) => s.hit('knarren', t, i % 2 ? 0.05 : 0.08, i % 2 ? 1.3 : 1.05));
  return (f) => {
    wheel.set(f.now, 0.34, 1.5);
    treadle(f);
  };
};
const boat: Kind = (s) => {
  const motor = new Loop(s, 'boot', { type: 'lowpass', frequency: 1800 }), wash = new Loop(s, 'bach', { type: 'bandpass', frequency: 700, Q: 0.5 });
  return (f) => {
    motor.set(f.now, 0.36, 0.8 + f.drive * 0.05);
    wash.set(f.now, 0.5 * clamp(f.drive / 3), 0.7);
  };
};
const foghorn: Kind = (s) => pulse(() => 21, (t) => s.hit('nebelhorn', t, 0.2));

/* Bausteine für Areale: Jede liefert eine fertige Art, `mixed` legt mehrere übereinander. */
/** Ein Klang, der einfach da ist; mit `drive` folgt seine Höhe dem Tempo (1 = wie aufgenommen). */
export const bed = (name: TakeName, gain: number, rate = 1, filter?: BiquadFilterOptions): Kind => (s, src) => {
  const l = new Loop(s, name, filter);
  return (f) => {
    const v = src.drive ? f.drive : 1;
    l.set(f.now, gain * clamp(v * 3), rate * clamp(v, 0.4, 1.8), 0.3);
  };
};
/** Ab und zu, mit unregelmäßigen Pausen in Sekunden */
export const seldom = (name: TakeName, gain: number, rest: readonly [number, number], rate: readonly [number, number] = [0.94, 1.06], filter?: BiquadFilterOptions): Kind =>
  (s) => pulse(() => s.kit.rng.range(...rest), (t) => s.hit(name, t, gain * s.kit.rng.range(0.7, 1), s.kit.rng.range(...rate), filter));
/** Schlag, sooft `drive` eine ganze Zahl überschreitet: Umdrehungen, Takte, Ankünfte. Große Sprünge der Uhr bleiben stumm. */
export const counted = (...hits: readonly (readonly [name: TakeName, delay: number, gain: number, rate?: number])[]): Kind => (s) => {
  let last = NaN;
  return (f) => {
    const n = Math.floor(f.drive), d = n - last;
    if (d > 0 && d < 3) for (const [name, delay, gain, rate] of hits) s.hit(name, f.now + 0.02 + delay, gain, rate);
    last = n;
  };
};
/** Glocke, die man schwingen sieht: `drive` ist ihr Ausschlag in rad, der Klöppel schlägt an jeder Umkehr an. */
export const bell = (name: TakeName, gain: number, rate = 1, filter?: BiquadFilterOptions): Kind => (s) => {
  let was = 0, way = 0;
  return (f) => {
    const step = f.drive - was;
    if (step * way < 0 && Math.abs(was) > 0.06) s.hit(name, f.now + 0.02, gain * Math.min(0.6, Math.abs(was)), was > 0 ? rate : rate * 0.98, filter);
    if (step) way = Math.sign(step);
    was = f.drive;
  };
};
export const mixed = (...kinds: readonly Kind[]): Kind => (s, src) => {
  const all = kinds.map((k) => k(s, src));
  return (f) => all.forEach((k) => k(f));
};
/** Glas oder Metall im Wind; bei Stille hängt es nur da. */
const chimes: Kind = (s) => {
  let wind = 0;
  const ring = pulse(() => s.kit.rng.range(1.2, 5) / (0.3 + wind), (t) => wind > 0.08 && s.tone('klangstab', s.kit.rng.pick([84, 86, 88, 91, 93, 96]), t, 0.05 + 0.12 * wind * s.kit.rng(), Infinity, 0.01));
  return (f) => {
    wind = f.w.weather.wind;
    ring(f);
  };
};
/** Papier, Leinen, Fahnen: flattern erst, wenn Wind geht */
const flutter: Kind = (s) => {
  let wind = 0;
  const flap = pulse(() => s.kit.rng.range(0.3, 1.8) / (0.2 + wind), (t) => wind > 0.12 && s.hit('papier', t, 0.22 * wind, s.kit.rng.range(0.6, 0.95)));
  return (f) => {
    wind = f.w.weather.wind;
    flap(f);
  };
};
/** Schreibmaschine: Wörter aus Anschlägen, am Ende der Zeile das Glöckchen */
const typing: Kind = (s) => pulse(() => s.kit.rng.range(1.2, 3.4), (t, i) => {
  const n = 3 + s.kit.rng.int(7);
  for (let k = 0, at = t; k < n; k++, at += s.kit.rng.range(0.09, 0.19)) s.hit('relais', at, 0.13, s.kit.rng.range(1.5, 1.8));
  if (i % 5 === 4) s.hit('gong', t + 1.5, 0.06, 2.4);
});
/** Teekessel und Ofen einer geheizten Stube */
const stove: Kind = mixed(bed('feuer', 0.2), seldom('knistern', 0.2, [0.4, 3.5], [0.7, 1.2]), bed('kessel', 0.05, 1.3));

export const KINDS: Record<string, Kind> = {
  öfchen: stove, schreibmaschine: typing, windspiel: chimes, flattern: flutter, uhr: counted(['uhr', 0, 0.3]),
  dampflok: steam, diesellok: diesel, elok: electric, fahrwerk: rolling, auto: car, schneepflug: plow, bahnübergang: crossing,
  menge: crowd, halle: hall, stimmen: voices, bratfett: sizzle, wasser: water, feuer: fire, ballon: balloon, werkstatt: workshop, seilbahn: cable, trafo: transformer,
  wald: forest, schlitten: sleigh, katze: cat, katzengang: stroll, wal: whale,
  meer: sea, möwen: gulls, schafe: sheep, hund: dog, windmühle: mill, baustelle: building, boot: boat, nebelhorn: foghorn,
  spinnrad: spinning, webstuhl: bed('webstuhl', 0.4), sägewerk: bed('gattersäge', 0.36), druckerei: bed('tiegel', 0.45), schmiede: seldom('schmieden', 0.3, [6, 14]), glashütte: bed('glasofen', 0.4), wassermühle: bed('mahlwerk', 0.42),
  ...SCHAUSPIELE,
};
export function checkKinds(list: readonly SoundSource[]): void {
  for (const s of list) if (!KINDS[s.kind]) throw new Error(`Klangquelle „${s.id}“: unbekannte Art „${s.kind}“`);
}
