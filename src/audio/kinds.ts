import { clamp, makeRng, smooth } from '../core/math.ts';
import type { World } from '../sim/world.ts';
import { persona, type Mood } from './dsp.ts';
import type { Spot } from './hearing.ts';
import { Loop, type Strip } from './kit.ts';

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
  const accel = pull(), hiss = new Loop(s, 'weiß', { type: 'bandpass', frequency: 2100, Q: 0.5 }), roar = new Loop(s, 'rosa', { type: 'lowpass', frequency: 300 });
  let effort = 0.4, was = 0;
  const chuff = paced(1.35, (t, i) => s.hit('auspuff', t, (0.5 + 0.65 * effort) * [1, 0.8, 0.92, 0.78][i % 4]!, s.kit.rng.range(0.95, 1.04) * (0.92 + 0.1 * effort)));
  const pump = pulse(() => (was < 0.1 ? 1.5 : 4) + s.kit.rng() * 0.25, (t) => s.hit('luftpumpe', t, 0.15));
  return (f) => {
    const a = accel(f);
    effort += (clamp(a > 0.12 ? 0.55 + a : a < -0.2 ? 0.04 : 0.36) - effort) * Math.min(1, f.dt * 3);
    chuff(f, f.drive);
    pump(f);
    if (was > 0.15 && f.drive < 0.05) s.hit('zisch', f.now + 0.25, 0.4);
    was = f.drive;
    hiss.set(f.now, 0.022 + 0.018 * effort, 1, 0.3);
    roar.set(f.now, 0.1 + 0.12 * effort, 1, 0.3);
  };
};
const diesel: Kind = (s) => {
  const accel = pull(), motor = new Loop(s, 'diesel', { type: 'lowpass', frequency: 1300 }), fan = new Loop(s, 'rosa', { type: 'bandpass', frequency: 700, Q: 0.6 });
  let rev = 0.8;
  return (f) => {
    const v = f.drive, a = accel(f);
    // Drei Gänge: die Drehzahl fällt beim Schalten zurück
    const g = v < 2 ? v / 2 : v < 4.4 ? (v - 1) / 3.4 : (v - 2.4) / 5.2;
    const want = v < 0.05 ? 0.78 : 0.95 + 0.55 * g + (a > 0.1 ? 0.12 : -0.05);
    rev += (want - rev) * Math.min(1, f.dt * 2.6);
    motor.set(f.now, 0.36 + (a > 0.1 ? 0.16 : 0), rev, 0.08);
    motor.tune(f.now, 600 + rev * 800 + (a > 0.1 ? 350 : 0));
    fan.set(f.now, 0.05 * rev, rev);
  };
};
const electric: Kind = (s) => {
  const motor = new Loop(s, 'modellmotor', { type: 'lowpass', frequency: 900 }), fan = new Loop(s, 'rosa', { type: 'bandpass', frequency: 520, Q: 0.7 });
  return (f) => {
    motor.set(f.now, 0.03 + 0.16 * clamp(f.drive / 3), 0.55 + f.drive * 0.17, 0.12);
    fan.set(f.now, 0.13, 0.9 + f.drive * 0.03);
  };
};
/** Räder auf Schienen: jeder Drehgestellstoß dort, wo er im Zug sitzt, dazu Rollen und Bremsen */
const rolling: Kind = (s, src) => {
  const RAIL = 9.5, accel = pull(), rumble = new Loop(s, 'rosa', { type: 'lowpass', frequency: 210 }), brake = new Loop(s, 'bremse');
  let way = 0, axles: number[] | null = null, done: number[] = [];
  return (f) => {
    const v = f.drive, t = f.w.rail.trains[src.train ?? 0];
    if (!t) return;
    axles ??= t.cars.flatMap((c) => [c.back + c.len * 0.2, c.back + c.len * 0.8]);
    way += v * f.dt;
    if (v > 0.25)
      axles.forEach((a, i) => {
        // Nächster Schienenstoß dieser Achse; `done` verhindert doppeltes Planen im Vorlauf
        const k = Math.ceil((way - a) / RAIL), at = f.now + (k * RAIL + a - way) / v;
        if (at < f.until && done[i] !== k) {
          done[i] = k;
          const loud = (0.24 + 0.08 * clamp(v / 6)) * (i < 2 ? 1.25 : 0.9);
          s.hit('schiene', at, loud, 0.95 + (i % 3) * 0.035);
          s.hit('schiene', at + 0.42 / v, loud * 0.72, 0.99 + (i % 3) * 0.035);
        }
      });
    const a = accel(f);
    rumble.set(f.now, 0.24 * clamp(v / 7), 0.8 + v * 0.05);
    brake.set(f.now, a < -0.45 && v > 0.1 ? 0.05 * smooth(4.2, 1.2, v) : 0, 0.94 + v * 0.02, 0.2);
  };
};

const car: Kind = (s, src) => {
  const accel = pull(), k = 0.9 + ((src.seed ?? 0) % 7) * 0.035, motor = new Loop(s, 'automotor', { type: 'lowpass', frequency: 700 }), tyre = new Loop(s, 'rosa', { type: 'bandpass', frequency: 950, Q: 0.5 });
  let rev = 0.8;
  return (f) => {
    const v = f.drive, a = accel(f), g = v < 1.8 ? v / 1.8 : v / 5.5;
    rev += (0.78 + 0.5 * g + clamp(a * 0.12, -0.05, 0.16) - rev) * Math.min(1, f.dt * 4);
    motor.set(f.now, 0.24 + clamp(a * 0.1, 0, 0.12), rev * k, 0.08);
    motor.tune(f.now, 380 + rev * 420);
    // Verschneite Straße knistert, geräumte rauscht
    tyre.set(f.now, 0.16 * clamp(v / 4.5), 0.75 + 0.3 * f.w.weather.cover);
  };
};
const plow: Kind = (s, src) => {
  const base = car(s, src), scrape = new Loop(s, 'rosa', { type: 'bandpass', frequency: 1350, Q: 1.4 }), growl = new Loop(s, 'diesel', { type: 'lowpass', frequency: 380 });
  const stone = pulse(() => s.kit.rng.range(0.25, 1.3), (t) => s.gain > 0 && moving && s.hit('hammer', t, 0.05, s.kit.rng.range(1.5, 2)));
  let moving = false;
  return (f) => {
    base(f);
    moving = f.drive > 0.6;
    const r = clamp(f.drive / 3);
    scrape.set(f.now, 0.3 * r * (0.8 + 0.2 * Math.sin(f.now * 9.1) * Math.sin(f.now * 3.7)), 0.7 + 0.12 * r);
    growl.set(f.now, 0.32, 0.72 + 0.3 * r);
    stone(f);
  };
};
const crossing: Kind = (s) => pulse(() => 0.62, (t, i) => s.hit('gong', t, i % 2 ? 0.32 : 0.38));

const crowd: Kind = (s) => {
  const a = new Loop(s, 'menge'), b = new Loop(s, 'menge', { type: 'lowpass', frequency: 1200 });
  const clink = pulse(() => s.kit.rng.range(1.2, 5), (t) => s.hit('becher', t, 0.05 + 0.06 * s.kit.rng(), s.kit.rng.range(0.85, 1.1)));
  return (f) => {
    a.set(f.now, 0.27 + 0.06 * Math.sin(f.now * 0.31), 1, 0.5);
    b.set(f.now, 0.21 + 0.06 * Math.sin(f.now * 0.23 + 2), 0.84, 0.5);
    if (f.drive > 0) clink(f);
  };
};
/** Einzelne Stimmen an einem festen Ort: Stube, Schlafsaal, Werkbank. */
const voices: Kind = (s, src) => {
  const rng = makeRng((src.seed ?? 1) * 77), who = [0, 1, 2].map((i) => persona(`${src.id}${i}`, src.drive ? 'elf' : 'mensch'));
  return pulse(() => rng.range(1.4, 5.5), (t) => {
    const p = rng.pick(who), n = rng.int(5), mood: Mood = rng() < 0.7 ? 'plaudern' : rng() < 0.5 ? 'frage' : 'staunen';
    s.kit.fetch(`~${p.seed}/${mood}/${n}`, { what: 'mumble', who: p, mood, seed: n }, t + 1, (b) => b && s.play(b, Math.max(t, s.kit.ctx.currentTime + 0.01), 0.2));
  });
};
const sizzle: Kind = (s) => {
  const fat = new Loop(s, 'weiß', { type: 'bandpass', frequency: 3100, Q: 0.5 });
  const pop = pulse(() => s.kit.rng.range(0.05, 0.5), (t) => s.hit('knistern', t, 0.1 * s.kit.rng(), 1.5));
  return (f) => {
    fat.set(f.now, 0.075 * (0.8 + 0.2 * Math.sin(f.now * 1.7)), 0.8, 0.4);
    pop(f);
  };
};

const water: Kind = (s) => {
  const a = new Loop(s, 'bach'), b = new Loop(s, 'bach', { type: 'lowpass', frequency: 900 });
  return (f) => {
    a.set(f.now, 0.2, 1, 0.5);
    b.set(f.now, 0.17, 0.63, 0.5);
  };
};
const fire: Kind = (s) => {
  const bed = new Loop(s, 'rosa', { type: 'lowpass', frequency: 260 }), flame = new Loop(s, 'rosa', { type: 'bandpass', frequency: 640, Q: 0.6 });
  let lively = 1;
  const pop = pulse(() => (s.kit.rng() ** 2 * 0.5 + 0.02) / lively, (t) => s.hit('knistern', t, 0.08 + 0.4 * s.kit.rng() ** 3, s.kit.rng.range(0.7, 1.25)));
  return (f) => {
    lively = 0.7 + 0.5 * Math.sin(f.now * 0.7) * Math.sin(f.now * 0.23) + f.w.weather.wind * 0.6;
    bed.set(f.now, 0.36, 0.7);
    flame.set(f.now, 0.07 * (1 + 0.6 * Math.sin(f.now * 5.3) * Math.sin(f.now * 2.1)), 0.8, 0.08);
    pop(f);
  };
};
/** Brenner stößt alle paar Sekunden; dazwischen ist es still da oben. */
const balloon: Kind = (s) => {
  const flame = new Loop(s, 'rosa', { type: 'lowpass', frequency: 700 }), jet = new Loop(s, 'weiß', { type: 'bandpass', frequency: 1500, Q: 0.5 });
  return (f) => {
    const u = f.w.time % 8.6, on = smooth(0, 0.18, u) * (1 - smooth(1.7, 2.3, u));
    flame.set(f.now, 0.85 * on, 0.8, 0.07);
    jet.set(f.now, 0.055 * on, 0.8, 0.07);
  };
};
const workshop: Kind = (s, src) => {
  const plant = new Loop(s, 'diesel', { type: 'lowpass', frequency: 260 }), belt = new Loop(s, 'rosa', { type: 'bandpass', frequency: 420, Q: 1 });
  let run = 1, seen = -1;
  const gear = pulse(() => 0.21 / (0.35 + run), (t, i) => s.hit('zahn', t, i % 4 ? 0.05 : 0.09, 0.8 + (i % 2) * 0.07));
  const press = pulse(() => 6.2 / (0.3 + run), (t) => s.hit('presse', t, 0.3 * clamp(run + 0.15)));
  const tinker = pulse(() => s.kit.rng.range(0.7, 3.4), (t) => {
    const k = 0.8 + s.kit.rng() * 0.6;
    for (let i = 0, n = 2 + s.kit.rng.int(4); i < n; i++) s.hit('holz', t + i * 0.19, 0.13 - i * 0.012, k);
  });
  return (f) => {
    run = f.drive;
    plant.set(f.now, 0.13, 0.9 + 0.15 * run, 0.4);
    belt.set(f.now, 0.11 * run, 0.8 + 0.3 * run, 0.4);
    gear(f);
    press(f);
    tinker(f);
    // Der große Hammer schlägt, wenn der sichtbare unten ankommt: sin(1,7·t) = 0
    const k = Math.floor((f.w.time * 1.7) / Math.PI);
    if (seen >= 0 && k !== seen && run > 0.12) s.hit('hammer', f.now + 0.01, 0.34 * clamp(run * 1.2), 0.86);
    seen = k;
  };
};
const cable: Kind = (s) => {
  const hum = new Loop(s, 'modellmotor', { type: 'lowpass', frequency: 420 }), wheel = new Loop(s, 'rosa', { type: 'bandpass', frequency: 340, Q: 1.5 });
  const clack = pulse(() => 3.3 + s.kit.rng() * 0.3, (t) => [0, 0.09, 0.17].forEach((o, i) => s.hit('schiene', t + o, 0.1 - i * 0.02, 1.35)));
  return (f) => {
    hum.set(f.now, 0.11 * f.level, 0.5 + 0.35 * f.level, 0.3);
    wheel.set(f.now, 0.09 * f.level, 0.9, 0.3);
    if (f.level > 0.8) clack(f);
  };
};
/** Netzbrummen mit gelegentlichem Schaltknacken */
const transformer: Kind = (s) => {
  const hum = new Loop(s, 'modellmotor', { type: 'lowpass', frequency: 260 });
  const tick = pulse(() => s.kit.rng.range(7, 22), (t) => s.hit('relais', t, 0.1));
  return (f) => {
    // Vorratston 118 Hz → 100 Hz
    hum.set(f.now, 0.17 * f.level, 0.847 * (0.6 + 0.4 * f.level), 0.25);
    if (f.level > 0.9) tick(f);
  };
};
const forest: Kind = (s, src) => {
  const rng = makeRng((src.seed ?? 3) * 19), hush = new Loop(s, 'rosa', { type: 'bandpass', frequency: 560, Q: 0.5 });
  let night = 0, cover = 0;
  const bird = pulse(() => rng.range(5, 17), (t) => (night < 0.35 ? s.hit('meise', t, 0.07 * (1 - night), rng.range(0.92, 1.05)) : undefined));
  const owl = pulse(() => rng.range(14, 34), (t) => night > 0.75 && s.hit('eule', t, 0.17, rng.range(0.94, 1.03)));
  const creak = pulse(() => rng.range(6, 20), (t) => (rng() < 0.45 * cover ? s.hit('plumps', t, 0.2, rng.range(0.85, 1.2)) : s.hit('holz', t, 0.07, rng.range(0.55, 0.8))));
  return (f) => {
    night = 1 - f.w.daylight;
    cover = f.w.weather.cover;
    hush.set(f.now, 0.05 + 0.4 * f.w.weather.wind ** 1.5, 0.8 + 0.3 * f.w.weather.wind, 0.8);
    bird(f);
    owl(f);
    creak(f);
  };
};
const sleigh: Kind = (s) => {
  const air = new Loop(s, 'rosa', { type: 'bandpass', frequency: 500, Q: 0.6 });
  // Trab: lang, kurz, lang, kurz
  const trot = pulse(() => 0.16, (t, i) => i % 4 !== 3 && s.hit('schelle', t + (i % 2) * 0.015, [0.8, 0.4, 0.6][i % 4]!, 0.92 + (i % 3) * 0.05));
  return (f) => {
    air.set(f.now, 0.1);
    trot(f);
  };
};
const cat: Kind = (s) => {
  const purr = new Loop(s, 'schnurren'), breath = new Loop(s, 'rosa', { type: 'bandpass', frequency: 420, Q: 0.7 });
  let last = -1;
  const once = (t: number, at: number) => last >= 0 && last < at && t >= at;
  return (f) => {
    const t = f.w.events.t.katze!;
    if (once(t, 3)) s.hit('tatze', f.now + 0.05, 0.6);
    if (once(t, 3.35)) s.hit('tatze', f.now + 0.05, 0.5, 0.94);
    if (once(t, 14.9)) s.hit('tatze', f.now, 0.75, 1.1);
    if (once(t, 18.5)) s.hit('miau', f.now + 0.05, 0.62);
    if (once(t, 28)) s.hit('tatze', f.now, 0.4, 0.9);
    last = t;
    const scared = smooth(14.8, 15.1, t) * (1 - smooth(20.5, 22, t));
    purr.set(f.now, 1.0 * smooth(3.5, 7, t) * (1 - smooth(27, 31, t)) * (1 - scared), 1, 0.4);
    breath.set(f.now, 0.12 * (0.5 + 0.5 * Math.sin(t * 1.75)) * smooth(1, 4, t), 0.7, 0.3);
  };
};
/** Tief unter dem Eis; die Pausen sind Teil des Klangs. */
const whale: Kind = (s) => {
  const deep = new Loop(s, 'rosa', { type: 'lowpass', frequency: 110 });
  const call = pulse(() => 8 + s.kit.rng() * 9, (t) => s.hit('wal', t, 0.24, s.kit.rng.range(0.85, 1.1)));
  const crack = pulse(() => 6 + s.kit.rng() * 14, (t) => s.hit('eisriss', t, 0.09, s.kit.rng.range(0.7, 1.1)));
  return (f) => {
    deep.set(f.now, 0.1, 0.6, 1);
    call(f);
    crack(f);
  };
};

/* Vorrat für neue Regionen */
const sea: Kind = (s) => {
  const bed = new Loop(s, 'rosa', { type: 'lowpass', frequency: 420 });
  const wave = pulse(() => s.kit.rng.range(2.1, 4.6), (t) => s.hit('welle', t, s.kit.rng.range(0.25, 0.5), s.kit.rng.range(0.8, 1.15)));
  return (f) => {
    bed.set(f.now, 0.12 + 0.3 * f.w.weather.wind, 0.7, 0.8);
    wave(f);
  };
};
const gulls: Kind = (s) => pulse(() => s.kit.rng.range(4, 15), (t) => s.hit('möwe', t, 0.1, s.kit.rng.range(0.85, 1.05)));
const sheep: Kind = (s) => {
  const call = pulse(() => s.kit.rng.range(3.5, 13), (t) => s.hit('mäh', t, 0.16, s.kit.rng.range(0.85, 1.15)));
  const bell = pulse(() => s.kit.rng.range(1.5, 7), (t) => s.hit('becher', t, 0.06, 0.55));
  return (f) => {
    call(f);
    bell(f);
  };
};
/** `drive` ist die Drehzahl, 1 = gemächlich */
const mill: Kind = (s) => {
  let v = 1;
  const air = new Loop(s, 'rosa', { type: 'bandpass', frequency: 380, Q: 0.9 });
  const creak = pulse(() => 1.9 / (0.25 + v), (t, i) => v > 0.05 && s.hit('knarren', t, i % 3 ? 0.1 : 0.17, 0.75 + (i % 3) * 0.06));
  const sail = pulse(() => 0.95 / (0.25 + v), (t) => v > 0.05 && s.hit('schwung', t, 0.11, 0.7));
  return (f) => {
    v = f.drive;
    air.set(f.now, 0.08 * v);
    creak(f);
    sail(f);
  };
};
const spinning: Kind = (s) => {
  const wheel = new Loop(s, 'rosa', { type: 'bandpass', frequency: 620, Q: 2.5 });
  const treadle = pulse(() => 0.62, (t, i) => s.hit(i % 2 ? 'holz' : 'zahn', t, 0.08, 0.7));
  return (f) => {
    wheel.set(f.now, 0.24 * (0.75 + 0.25 * Math.sin(f.now * 5.1)), 1);
    treadle(f);
  };
};
const sawmill: Kind = (s) => {
  const race = new Loop(s, 'diesel', { type: 'lowpass', frequency: 200 });
  const saw = pulse(() => 0.66, (t, i) => i % 26 < 20 && s.hit('säge', t, i % 2 ? 0.26 : 0.34, i % 2 ? 1.1 : 0.94));
  const log = pulse(() => s.kit.rng.range(7, 16), (t) => [0, 0.21, 0.34].forEach((o, i) => s.hit('hammer', t + o, 0.2 - i * 0.05, 0.6 + i * 0.05)));
  return (f) => {
    race.set(f.now, 0.12, 0.8);
    saw(f);
    log(f);
  };
};
/** Druckerei: Bogen anlegen, Tiegel zu, Bogen ab */
const printing: Kind = (s) => pulse(() => 0.42, (t, i) => (i % 4 === 0 ? s.hit('papier', t, 0.2, 1.6) : i % 4 === 2 ? s.hit('hammer', t, 0.4, 0.7) : s.hit('zahn', t, 0.22, 0.8)));
const building: Kind = (s) => pulse(() => s.kit.rng.range(2, 6), (t) => {
  const what = s.kit.rng() < 0.7 ? 'hammer' : 'säge', n = 3 + s.kit.rng.int(3);
  for (let i = 0; i < n; i++) s.hit(what, t + i * (what === 'säge' ? 0.66 : 0.38), 0.34 * (1 - i * 0.06), 1.25);
});
const boat: Kind = (s) => {
  const motor = new Loop(s, 'automotor', { type: 'lowpass', frequency: 620 }), wash = new Loop(s, 'bach', { type: 'bandpass', frequency: 700, Q: 0.5 });
  return (f) => {
    motor.set(f.now, 0.24, 0.42 + f.drive * 0.05);
    wash.set(f.now, 0.3 * clamp(f.drive / 3), 0.7);
  };
};
const foghorn: Kind = (s) => pulse(() => 21, (t) => s.hit('nebelhorn', t, 0.2));

export const KINDS: Record<string, Kind> = {
  dampflok: steam, diesellok: diesel, elok: electric, fahrwerk: rolling, auto: car, schneepflug: plow, bahnübergang: crossing,
  menge: crowd, stimmen: voices, bratfett: sizzle, wasser: water, feuer: fire, ballon: balloon, werkstatt: workshop, seilbahn: cable, trafo: transformer,
  wald: forest, schlitten: sleigh, katze: cat, wal: whale,
  meer: sea, möwen: gulls, schafe: sheep, windmühle: mill, spinnrad: spinning, sägewerk: sawmill, druckerei: printing, baustelle: building, boot: boat, nebelhorn: foghorn,
};
export function checkKinds(list: readonly SoundSource[]): void {
  for (const s of list) if (!KINDS[s.kind]) throw new Error(`Klangquelle „${s.id}“: unbekannte Art „${s.kind}“`);
}
