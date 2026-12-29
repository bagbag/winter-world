/** Haltungen und Gänge als Gelenkwerte. Reine Rechnung: gleiche Zeit, gleiche Haltung. */
import { TAU, clamp, lerp, smooth } from '../../core/math.ts';
import { VERNEIGT, atem, verneigung } from '../../sim/gesten.ts';
import { SITZ } from '../../sim/sitz.ts';
import type { Mood, Pose } from '../../sim/people.ts';
import { HIP, J, JOINTS, REST, WAIST, type Joint } from './skeleton.ts';

/** Heutige Haltungen und die neuen */
export type Act = Pose | 'renn' | 'trag' | 'iss' | 'trink' | 'tanz' | 'stolper' | 'sitzjubel' | 'frier';
/** Gangart als Charakter. Weite, Wippen, Wiegen, Armschwung, Neigung, Hüpfer */
export type Gait = 'munter' | 'gemütlich' | 'eilig' | 'würdig' | 'schlurft' | 'hüpft' | 'watschelt' | 'stapft';
const GAITS: Record<Gait, readonly [reach: number, bob: number, sway: number, arms: number, lean: number, skip: number, stoop: number]> = {
  munter: [1, 1, 1, 1, 0.05, 0, 0], gemütlich: [0.92, 0.7, 1.2, 0.7, 0, 0, 0], eilig: [1.08, 0.9, 0.7, 1.35, 0.13, 0, 0], würdig: [0.98, 0.5, 0.5, 0.45, -0.05, 0, -0.06],
  schlurft: [0.72, 0.4, 0.9, 0.4, 0.1, 0, 0.24], hüpft: [1.02, 1.5, 0.9, 1.3, 0.02, 1, -0.04], watschelt: [0.8, 0.8, 2.6, 0.8, -0.03, 0, 0], stapft: [0.95, 1.4, 1.5, 1.1, 0.09, 0, 0.04],
};
export type Ctx = {
  /** Uhr der Welt in Sekunden */
  time: number;
  /** Fester Zufall 0…1 je Person */
  seed: number;
  gait: Gait; mood: Mood; hold: string; carry: boolean; /** Der Hut ist in der linken Hand */ hatOff?: boolean;
  /** Schrittzähler in Doppelschritten und Tempo in Körpergrößen je Sekunde */
  step: number; speed: number;
  /** Sekunden seit Beginn der Haltung */
  since: number;
  /** Größe der Figur, Vorgabe 1 */
  size?: number;
  /** Drehung je Sekunde, legt Läufer in die Kurve */
  spin: number;
};

/** Wer eilt (`renn`), rennt bei jedem Tempo, mit kurzen schnellen Schritten. */
const running = (v: number, rush: boolean): number => (rush ? smooth(0.3, 1.2, v) : smooth(2.75, 3.35, v));
/** Anteil des Schritts, den ein Fuß am Boden ist. Mit etwas Schwerem im Arm (`schwer`) ist immer einer unten. */
const duty = (v: number, rush: boolean, schwer = false): number => lerp(lerp(0.62, 0.54, smooth(0.5, 2, v)), schwer ? 0.52 : 0.36, running(v, rush));
export const trägtSchwer = (hold: string): boolean => hold === 'krug' || hold === 'tritt';
/** Weg eines Fußes am Boden je Schritt */
const reach = (v: number, g: Gait, rush: boolean): number => lerp(clamp(0.2 + v * 0.17, 0.16, 0.47), rush ? 0.36 : 0.5, running(v, rush)) * GAITS[g][0];
/** Länge eines Doppelschritts. Daraus zählt die Ansicht ihre Schritte, deshalb rutscht kein Fuß. */
export const cycle = (v: number, g: Gait, rush = false, schwer = false): number => reach(v, g, rush) / duty(v, rush, schwer);

const wave = (t: number, k: number, p = 0): number => Math.sin(t * k + p);
/** Takt beim Nachwinken */
export const WAVES = 6.2;
/** Einwurf in den Wunschkasten: erst an den Schlitz heben, kurz warten, dann in einer Dreiviertelsekunde hineinschieben */
export const posting = (since: number): { lift: number; push: number } => ({ lift: smooth(0, 0.6, since), push: smooth(0.85, 1.6, since) });
/** 0…1…0 in einem Zeitfenster */
const bump = (u: number, a: number, b: number, soft = 0.25): number => smooth(a, lerp(a, b, soft), u) * (1 - smooth(lerp(b, a, soft), b, u));
const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

type Out = Float32Array;
const set = (o: Out, v: Partial<Record<Joint, number>>): void => {
  for (const k in v) o[J[k as Joint]] = v[k as Joint]!;
};
const add = (o: Out, k: Joint, v: number): void => void (o[J[k]]! += v);
const mix = (o: Out, k: Joint, v: number, w: number): void => void (o[J[k]] = lerp(o[J[k]]!, v, w));
/** Hand mit Gewicht `w` an einen Ort führen */
const hand = (o: Out, right: boolean, x: number, y: number, z: number, w = 1, elbow = 0): void => {
  const a = right ? J.handRX : J.handLX;
  o[a] = lerp(o[a]!, right ? -x : x, w);
  o[a + 1] = lerp(o[a + 1]!, y, w);
  o[a + 2] = lerp(o[a + 2]!, z, w);
  mix(o, right ? 'elbowR' : 'elbowL', elbow, w);
};

function feet(o: Out, c: Ctx, amount: number, rush: boolean): void {
  const v = c.speed, G = GAITS[c.gait], S = reach(v, c.gait, rush), D = duty(v, rush, trägtSchwer(c.hold)), run = running(v, rush), skip = G[5] * (1 - run);
  for (let i = 0; i < 2; i++) {
    const p = (((c.step + i * 0.5) % 1) + 1) % 1, a = i ? J.footRX : J.footLX;
    let z: number, y = 0, pitch: number;
    if (p < D) {
      const u = p / D;
      z = S * (0.5 - u);
      pitch = u < 0.16 ? -0.3 * (1 - u / 0.16) * (1 - run) : u > 0.52 ? ((u - 0.52) / 0.48) ** 1.6 * lerp(0.72, 0.95, run) : 0;
    } else {
      const u = (p - D) / (1 - D), e = u * u * (3 - 2 * u);
      z = S * (e - 0.5);
      y = Math.sin(Math.PI * u) ** 1.2 * (0.045 + 0.03 * run + 0.05 * skip + (c.gait === 'stapft' ? 0.05 : 0)) * (c.gait === 'schlurft' ? 0.6 : 1) + run * (rush ? bump(u, 0, 0.5, 0.5) * 0.07 : bump(u, 0.02, 0.75, 0.5) * 0.09);
      pitch = lerp(lerp(0.72, 0.95, run), -0.3 * (1 - run), smooth(0.1, 0.95, u));
    }
    o[a + 2] = (z - 0.02) * amount;
    o[a + 1] = y * amount;
    o[a + 3] = pitch * amount;
    o[a] = (i ? -1 : 1) * lerp(0.085, c.gait === 'watschelt' ? 0.105 : 0.07, amount);
  }
}

function walk(o: Out, c: Ctx, arms = true, rush = false): void {
  const v = c.speed, G = GAITS[c.gait], run = running(v, rush), a = clamp(v / 1.1), t = c.step * TAU, D = duty(v, rush, trägtSchwer(c.hold));
  feet(o, c, smooth(0.02, 0.35, v), rush);
  // Mitte des Standbeins ist der höchste Punkt beim Gehen und der tiefste beim Rennen.
  const mid = Math.cos((c.step - D / 2) * 2 * TAU);
  const b = Math.sin((c.step - D / 2) * TAU + Math.PI / 2);
  o[J.lift] = a * (-0.024 + mid * 0.013 * G[1] * (1 - run) - run * (mid * 0.03 + 0.005));
  o[J.rise] = a * (run * (trägtSchwer(c.hold) ? 0 : Math.max(0, -mid) * 0.05) + G[5] * (1 - run) * Math.max(0, -mid) * 0.035);
  o[J.hipX] = b * 0.014 * G[2] * a;
  o[J.hipRoll] = b * 0.035 * G[2] * a;
  o[J.chestRoll] = -b * 0.05 * G[2] * a;
  o[J.tilt] = b * 0.02 * G[2] * a;
  o[J.hipYaw] = -Math.cos(t) * 0.16 * a;
  o[J.twist] = Math.cos(t) * 0.27 * a;
  o[J.turn] = -Math.cos(t) * 0.11 * a;
  o[J.lean] = a * (0.05 + G[4]) + run * 0.13;
  o[J.bend] = G[6] * 0.8 + run * 0.05;
  o[J.nod] = -G[6] * 0.75 - o[J.lean]! * 0.6 + mid * 0.015 * G[1] * a;
  o[J.swing] = a * (0.22 + v * 0.08) + mid * 0.12 * a;
  o[J.sway] = b * 0.12 * G[2] * a;
  if (!arms) return;
  const w = Math.cos(t) * a * (0.07 + 0.05 * v) * G[3];
  for (const r of [false, true]) {
    const s = (r ? 1 : -1) * w, q = clamp(run + (c.gait === 'eilig' ? 0.45 : 0));
    hand(o, r, lerp(0.25, 0.2, q), lerp(0.42 + s * s * 1.4 + Math.max(0, s) * 0.12, 0.58 + s * 0.45, q), 0.03 + s * lerp(1, 0.85, q) + q * 0.12, 1, q * 0.12);
  }
  if (c.gait === 'würdig' && !c.hold && !c.carry && c.seed < 0.6) behind(o, 1);
}
const behind = (o: Out, w: number): void => {
  hand(o, false, 0.035, 0.5, -0.17, w, 0.55);
  hand(o, true, 0.035, 0.52, -0.175, w, 0.55);
};

/** Hand an einen Ort im Rahmen der Figur statt der Brust. Erst aufrufen, wenn `lift`, `hipZ`, `lean` und `bend` stehen. */
const grab = (o: Out, right: boolean, x: number, y: number, z: number): void => {
  const l = o[J.lean]!, a = l + o[J.bend]!, up = WAIST - HIP;
  const dy = y - (HIP + o[J.lift]! + Math.cos(l) * up), dz = z - (o[J.hipZ]! + Math.sin(l) * up);
  hand(o, right, right ? -x : x, WAIST + dy * Math.cos(a) + dz * Math.sin(a), dz * Math.cos(a) - dy * Math.sin(a), 1, 0.25);
};

/** Stehen, aber nie wie eine Schaufensterpuppe: Atem, Standbein, und alle paar Sekunden eine kleine Eigenheit. */
function stand(o: Out, c: Ctx, quirks: boolean): void {
  const t = c.time + c.seed * 97, G = GAITS[c.gait];
  const br = wave(t, 1.7), leg = Math.tanh(wave(t, 0.23, c.seed * 9) * 4);
  o[J.lift] = -0.006 + br * 0.0025;
  o[J.hipX] = leg * 0.018;
  o[J.hipRoll] = leg * 0.035;
  o[J.chestRoll] = -leg * 0.045;
  o[J.bend] = G[6] * 0.8 + br * 0.012;
  o[J.nod] = -G[6] * 0.7 + wave(t, 0.41) * 0.05;
  o[J.turn] = (wave(t, 0.31) + wave(t, 0.83, 2) * 0.4) * 0.3;
  o[J.footLX] = 0.095;
  o[J.footRX] = -0.09;
  o[J.footLZ] = leg < 0 ? 0.03 : 0;
  add(o, 'handLY', br * 0.004);
  add(o, 'handRY', br * 0.004);
  if (!quirks) return;
  const slot = Math.floor(t / 7), u = t / 7 - slot, k = Math.floor(hash(slot + c.seed * 531) * (c.gait === 'hüpft' ? 13 : 10)), w = bump(u, 0.12, 0.82, 0.22);
  switch (k) {
    case 0: // Hände reiben
      hand(o, false, 0.02, 0.6 + wave(t, 11) * 0.018, 0.21, w, 0.1);
      hand(o, true, 0.02, 0.6 - wave(t, 11) * 0.018, 0.215, w, 0.1);
      break;
    case 1: // In die Hände hauchen. Lägen sie höher, klappten die Ellbogen nach oben.
      hand(o, false, 0.035, 0.8, 0.22, w, 0.15);
      hand(o, true, 0.035, 0.8, 0.22, w, 0.15);
      mix(o, 'nod', 0.12, w);
      mix(o, 'open', 0.35 * (0.5 + 0.5 * wave(t, 3)), w);
      break;
    case 2: // Auf die Uhr sehen
      hand(o, false, 0.03, 0.68, 0.24, w, 0.3);
      mix(o, 'nod', 0.38, w);
      mix(o, 'turn', 0.12, w);
      break;
    case 3: // Kopf kratzen
      hand(o, true, 0.17, 1.07 + wave(t, 13) * 0.014, 0.05, w, 0.6);
      mix(o, 'tilt', 0.13, w);
      break;
    case 4: // Auf den Fersen wippen
      behind(o, w);
      o[J.pitchL] = o[J.pitchR] = w * Math.max(0, wave(t, 3)) * 0.42;
      o[J.footLZ] = 0;
      add(o, 'lift', w * Math.max(0, wave(t, 3)) * 0.028);
      break;
    case 5: // Umschauen
      mix(o, 'turn', wave(u, 9) * 0.85, w);
      mix(o, 'twist', wave(u, 9) * 0.25, w);
      break;
    case 6: // Strecken
      hand(o, false, 0.17, 1.05, 0.03, w * 0.95, 0.5);
      hand(o, true, 0.17, 1.05, 0.03, w * 0.95, 0.5);
      mix(o, 'bend', -0.14, w);
      mix(o, 'nod', -0.16, w);
      mix(o, 'eyes', 0.15, w);
      break;
    case 7: // Arme in die Seiten
      hand(o, false, 0.19, 0.51, 0.05, w, 0.75);
      hand(o, true, 0.19, 0.51, 0.05, w, 0.75);
      break;
    case 10:
    case 11: // Kinder hopsen auf der Stelle
      o[J.rise] = w * Math.abs(wave(t, 7)) * 0.075;
      hand(o, false, 0.3, 0.55, 0.05, w, 0.3);
      hand(o, true, 0.3, 0.55, 0.05, w, 0.3);
      break;
  }
}

/** So hoch über den Sohlen liegen die Schenkel auf, wenn die Füße stehen. Gemessen am Netz, siehe test/sitzen.test.ts. */
const SCHENKEL = 0.205;
/** So weit vor der Hüfte beginnen die Unterschenkel. */
const WADE = 0.117;
/** Bis hierher vor seinem Platz darf der Sitz reichen, bei jeder Größe. Dahinter hängen die Unterschenkel frei herab. */
const KANTE = 0.2;
/** Sitzt mit den Schenkeln genau `SITZ` über seinem Fußpunkt und so weit vorn, dass die Beine über die Kante baumeln. Lang genug bis zum Boden sind sie nur auf dem Sofa. */
function sit(o: Out, c: Ctx): void {
  const t = c.time + c.seed * 50;
  set(o, { lift: -0.1, hipZ: -0.02, lean: -0.05, footLX: 0.08, footRX: -0.08, footLZ: 0.175, footRZ: 0.175, rise: SITZ - SCHENKEL, vor: KANTE / (c.size ?? 1) - WADE, saum: 1 });
  if (c.gait === 'hüpft') {
    o[J.footLY] = o[J.footRY] = 0.03;
    o[J.footLZ]! += wave(t, 4) * 0.05;
    o[J.footRZ]! -= wave(t, 4) * 0.05;
  }
  ruht(o, c, 0.5, 0.19);
}
const SATTEL = 0.285;
/** Rittlings, die Hände an der Stange. Sein Fußpunkt ist der Sattel. */
function astride(o: Out, c: Ctx): void {
  set(o, { lift: -0.03, lean: 0.03, footLX: 0.2, footRX: -0.2, footLY: 0.12, footRY: 0.12, footLZ: 0.08, footRZ: 0.08, pitchL: -0.2, pitchR: -0.2, rise: -SATTEL, saum: 1 });
  ruht(o, c, 0.64, 0.27);
}
function ruht(o: Out, c: Ctx, y: number, z: number): void {
  const t = c.time + c.seed * 50;
  hand(o, false, 0.09, y, z);
  hand(o, true, 0.09, y, z);
  set(o, { bend: 0.04 + GAITS[c.gait][6] * 0.6 + wave(t, 1.6) * 0.012, turn: wave(t, 0.33) * 0.4, nod: wave(t, 0.47) * 0.07, toes: 0.2 });
}

/** Handsachen: wo die Hände dann sind. `true`, wenn beide belegt sind. */
function holding(o: Out, c: Ctx, act: string): void {
  const t = c.time + c.seed * 31, still = act !== 'geh' && act !== 'renn' && act !== 'eis';
  const music = Math.sin(c.time * 2.6 + (c.hold === 'tuba' ? -1.1 : 0));
  if (c.carry) {
    hand(o, false, 0.19, 0.58, 0.31, 1, 0.1);
    hand(o, true, 0.19, 0.58, 0.31, 1, 0.1);
    add(o, 'bend', -0.09);
    add(o, 'nod', 0.03);
    return;
  }
  switch (c.hold) {
    case '': case 'wurst': case 'ski': return;
    case 'laterne':
      hand(o, act !== 'handrechts', 0.17, 0.7 + wave(t, 2.1) * 0.006, 0.24, 1, 0.15);
      return;
    case 'becher': case 'glas': case 'mandeln': case 'tüte': case 'bratwurst': case 'lebkuchen': case 'brot': {
      const drink = c.hold === 'becher' || c.hold === 'glas', u = (t / 6.5) % 1, k = still ? bump(u, 0.1, drink ? 0.45 : 0.3, 0.35) : 0;
      hand(o, true, lerp(0.14, 0.035, k), lerp(0.64, 0.845, k), lerp(0.235, 0.215, k), 1, 0.12 + k * 0.25);
      if (drink && still) hand(o, false, 0.05, lerp(0.6, 0.8, k), lerp(0.235, 0.225, k), 0.8, 0.15);
      o[J.item] = drink ? -k * 0.75 : -k * 0.35;
      mix(o, 'nod', drink ? -0.2 : 0.04, k);
      mix(o, 'turn', 0, k);
      if (!drink && still && u > 0.3 && u < 0.7) o[J.open] = 0.3 * Math.max(0, wave(t, 9));
      if (drink && u > 0.5 && u < 0.72 && still) mix(o, 'smile', 1, 0.8);
      return;
    }
    case 'kerze': case 'stern': case 'fähnchen': case 'taktstock':
      if (act === 'dirigiert') return;
      hand(o, true, 0.15, c.hold === 'stern' ? 0.74 : 0.64 + (c.hold === 'fähnchen' ? wave(t, 6) * 0.05 : 0), 0.25, 1, 0.12);
      if (c.hold === 'kerze' && still) hand(o, false, 0.05, 0.67, 0.27, 0.9, 0.2);
      return;
    case 'krug': case 'tritt':
      // Links und rechts am Bauch des Krugs
      hand(o, false, 0.29, 0.6, 0.4, 1, 0.35);
      hand(o, true, 0.29, 0.6, 0.4, 1, 0.35);
      add(o, 'bend', -0.1);
      return;
    case 'lamm':
      // Beide Arme um den Bauch, vor der Brust
      hand(o, false, 0.22, 0.6, 0.32, 1, 0.3);
      hand(o, true, 0.22, 0.66, 0.32, 1, 0.3);
      return;
    case 'heu': case 'decke':
      hand(o, false, 0.17, 0.55, 0.27, 1, 0.15);
      hand(o, true, 0.17, 0.55, 0.27, 1, 0.15);
      return;
    case 'teddy':
      hand(o, true, 0.07, 0.6, 0.23, 1, 0.1);
      hand(o, false, 0.05, 0.57, 0.24, 1, 0.1);
      return;
    case 'noten': case 'brief': case 'buch': case 'zeitung': case 'klemmbrett':
      hand(o, false, 0.13, 0.64 + music * 0.006, 0.26, 1, 0.05);
      hand(o, true, 0.13, 0.64 + music * 0.006, 0.26, 1, 0.05);
      if (still && act !== 'singt') {
        mix(o, 'nod', 0.33, 0.85);
        mix(o, 'turn', wave(t, 0.9) * 0.1, 0.9);
      }
      return;
    case 'trompete':
      hand(o, true, 0.04, 0.88, 0.32, 1, 0.55);
      hand(o, false, 0.03, 0.865, 0.29, 1, 0.5);
      return;
    case 'posaune':
      hand(o, false, 0.05, 0.875, 0.27, 1, 0.5);
      hand(o, true, 0.03, 0.86, 0.33 + (act === 'bläst' ? Math.round(wave(t, 1.3) * 1.4) * 0.05 : 0), 1, 0.3);
      return;
    case 'tuba':
      hand(o, false, 0.16, 0.56, 0.23, 1, 0.3);
      hand(o, true, 0.09, 0.71, 0.27, 1, 0.3);
      return;
    case 'baum':
      hand(o, false, 0.13, 0.66, 0.24, 1, 0.35);
      hand(o, true, 0.09, 0.5, 0.26, 1, 0.35);
      add(o, 'bend', -0.08);
      mix(o, 'turn', -0.35, 0.8);
      return;
    case 'stuhl':
      hand(o, false, 0.16, 0.62, 0.29, 1, 0.1);
      hand(o, true, 0.16, 0.62, 0.29, 1, 0.1);
      return;
    case 'schaufel': case 'besen': case 'heugabel':
      if (act === 'arbeit') return;
      hand(o, true, 0.2, 0.63, 0.15, 1, 0.2);
      return;
    case 'taschentuch':
      // An einem Zipfel, so weit vor es geht: Das Gesicht bleibt frei.
      hand(o, true, 0.06, 0.9 + wave(t, 1.7) * 0.012, 0.42, 1, 0.1);
      hand(o, false, 0.16, 0.6, 0.12, 1, 0.4);
      o[J.item] = wave(t, 2.3) * 0.12;
      add(o, 'nod', -0.22);
      return;
    case 'schirm':
      hand(o, true, 0.15, 0.84, 0.2, 1, 0.35);
      return;
    case 'wunschbrief':
      holding(o, { ...c, hold: 'koffer' }, act);
      if (act === 'arbeit') {
        // Am Kasten: Der Brief liegt vor dem Schlitz (`posting`), die Hand schiebt ihn hinten an, bis er weg ist.
        const { lift, push } = posting(c.since);
        hand(o, false, lerp(0.14, 0.09, lift), lerp(0.66, 1.03, lift), lerp(0.29, 0.24 + push * 0.13, lift), 1, 0.35);
        set(o, { lean: 0.05 * lift + 0.12 * push, bend: 0.06 * push, nod: -0.12 * lift, turn: 0, pitchL: push * 0.3, pitchR: push * 0.3, smile: 0.8 });
        return;
      }
      hand(o, false, 0.14, 0.66, 0.29, 1, 0.2);
      if (still) mix(o, 'nod', 0.2, 0.7);
      return;
    case 'koffer': case 'eimer': case 'gießkanne':
      if (act === 'renn') {
        // Er schlenkert mit, immer einen halben Schritt hinterher.
        const q = Math.sin(c.step * TAU), m = clamp(c.speed / 1.2);
        hand(o, true, 0.35, 0.47 + q * q * 0.07 * m, q * 0.17 * m);
        o[J.item] = -q * 0.75 * m;
        add(o, 'chestRoll', 0.07);
        return;
      }
      hand(o, true, 0.27, 0.415, 0.02 + (o[J.handRZ]! - 0.03) * 0.35);
      add(o, 'chestRoll', 0.05);
      return;
    case 'hörer':
      hand(o, true, 0.19, 0.9, 0.1, 1, 0.7);
      return;
    case 'fernrohr':
      hand(o, false, 0.045, 1.0, 0.34, 1, 0.4);
      hand(o, true, 0.05, 1.0, 0.24, 1, 0.45);
      return;
    case 'glaspfeife':
      hand(o, false, 0.02, 0.9, 0.33, 1, 0.3);
      hand(o, true, 0.02, 0.9, 0.23, 1, 0.45);
      o[J.brow] = 0.012;
      return;
    case 'stock':
      hand(o, true, 0.23, 0.5, 0.14 + (still ? 0 : (o[J.handRZ]! - 0.03) * 0.8), 1, 0.05);
      return;
    case 'strickzeug': case 'löffel': return;
    default:
      hand(o, true, 0.15, 0.62, 0.25, 1, 0.12);
  }
}

const MOODS: Record<Mood, Partial<Record<Joint, number>>> = {
  ruhig: { smile: 0.5 }, froh: { smile: 1, brow: 0.005 }, lacht: { open: 0.95, smile: 1, brow: 0.012, eyes: 0.32 }, staunt: { open: 0.6, brow: 0.022, eyes: 1.18 },
  müde: { eyes: 0.42, smile: 0.2, frown: -0.12 }, grantig: { smile: -0.75, frown: 0.42, brow: -0.012 }, traurig: { smile: -0.6, frown: -0.42, brow: 0.008 },
};

/** Bewegte Haltungen, die ihren Weg selbst über die Füße abrollen */
export const isWalking = (act: string): boolean => act === 'geh' || act === 'renn' || act === 'trag' || act === 'schieb' || act === 'zieh';

/** Quast grüßt: nach so vielen Sekunden trifft ihn sein eigenes Licht, und nach so vielen zieht er die Mütze. */
export const GEBLENDET = 2.5, ZIEHT = 4;
/** Halbe Breite des Blatts, das Falz mit beiden Händen vor die Laterne hält */
export const BLATTRAND = 0.2;
/** Falz blinkt zurück, `s` Sekunden nach Beginn: wie weit das Papier vor der Laterne ist, und der Hüpfer, wenn sie wieder leuchtet */
export const blinken = (s: number): { zu: number; hopp: number } => {
  const i = Math.floor((s - 0.8) / 1.7), u = s - 0.8 - i * 1.7;
  if (i < 0 || i > 2) return { zu: 0, hopp: 0 };
  return { zu: smooth(0, 0.28, u) * (1 - smooth(0.75, 1, u)), hopp: bump(clamp((u - 0.95) / 0.5), 0, 1, 0.5) };
};

/** Füllt `o` mit der Haltung `act` zum Zeitpunkt aus `c`. */
export function strike(o: Float32Array, act: string, c: Ctx): void {
  o.set(REST);
  const t = c.time + c.seed * 41, music = Math.sin(c.time * 2.6 + (c.hold === 'tuba' ? -1.1 : 0));
  set(o, MOODS[c.mood]);
  const free = !c.hold && !c.carry;
  switch (act) {
    case 'geh':
      walk(o, c);
      break;
    case 'renn': {
      walk(o, c, true, true);
      add(o, 'lean', 0.1);
      add(o, 'nod', -0.1);
      set(o, { open: 0.42, brow: 0.02, eyes: 1.12 });
      // Der Hut muss mit.
      if (free || c.hold === 'koffer') hand(o, false, 0.19, 1.13, -0.09, 1, 0.9);
      break;
    }
    case 'schuh': {
      // Kniet auf dem rechten Knie und zieht am linken Schuh die Schleife fest. Zwischendurch ein banger Blick nach vorn.
      const down = c.since, pull = bump((down / 1.15) % 1, 0.5, 0.98, 0.35), look = bump((down / 3.4) % 1, 0.72, 0.98, 0.3);
      set(o, { lift: -0.21, hipZ: -0.05, lean: 0.56, bend: 0.46, nod: -0.5 - look * 0.3, turn: 0.1, footLX: 0.1, footLZ: 0.2, footRX: -0.1, footRZ: -0.24, pitchR: 1.15, toes: 0.05, brow: 0.012, frown: -0.2, smile: -0.2, open: look * 0.4 });
      grab(o, false, 0.14 + pull * 0.07, 0.1 + pull * 0.09, 0.27);
      grab(o, true, -0.05 + pull * 0.07, 0.1 + pull * 0.09, 0.27);
      break;
    }
    case 'hebel': {
      // Der Hebel sitzt rechts neben der Tür (regions/stadt/hebel.ts): hochgreifen, halten, ab Sekunde 1 mit dem ganzen Gewicht herunterziehen.
      const pull = smooth(1, 1.3, c.since), done = smooth(1.55, 1.95, c.since), k = pull * (1 - done), a = pull * 2.35, up = smooth(0.1, 0.5, c.since) * (1 - pull);
      stand(o, c, false);
      set(o, { lift: -0.17 * k + 0.02 * up, hipZ: -0.07 * k, lean: 0.34 * k + 0.05 * up, bend: 0.2 * k, nod: lerp(-0.3 * up, -0.3, k), turn: 0, pitchL: up * 0.4, pitchR: up * 0.4, footLX: 0.13, footRX: -0.13, footLZ: 0.07 * k, footRZ: -0.09 * k });
      const x = 0.2 - 0.46 * Math.sin(a), y = 0.78 + 0.46 * Math.cos(a);
      grab(o, false, x + 0.05, y, 0.33);
      grab(o, true, x - 0.05, y, 0.33);
      for (const r of [false, true]) hand(o, r, 0.21, 0.52, 0.07, done, 0.75);
      set(o, done > 0.4 ? { ...MOODS.lacht, nod: -0.12 + 0.2 * bump(clamp((c.since - 2.2) / 0.6), 0, 1, 0.4), chestRoll: 0.03 } : { frown: -0.15, smile: 0.1, open: 0.35 * k, eyes: 1 - 0.55 * k });
      break;
    }
    case 'schreck': {
      // Kniet noch, reißt den Kopf hoch und springt auf. Die Hände wissen nicht, wohin.
      const down = 1 - smooth(0.36, 0.78, c.since), look = smooth(0, 0.14, c.since), hop = bump(clamp((c.since - 0.42) / 0.5), 0, 1, 0.4);
      stand(o, c, false);
      for (const [k, v] of Object.entries({ lift: -0.21, hipZ: -0.05, lean: 0.4 - look * 0.16, bend: 0.3 - look * 0.2, footLX: 0.1, footLZ: 0.2, footRX: -0.1, footRZ: -0.24, pitchR: 1.15 })) mix(o, k as Joint, v, down);
      add(o, 'rise', hop * 0.05);
      set(o, { nod: lerp(-0.2, -0.62, down) * look, turn: 0.5 * down * look, brow: 0.03, eyes: 1.25, frown: -0.3, smile: -0.5, open: 0.75 * look });
      hand(o, false, lerp(0.3, 0.2, down), lerp(0.86, 0.62, down), 0.22, 1, 0.4);
      hand(o, true, lerp(0.245, 0.2, down), lerp(0.415, 0.62, down), lerp(0.03, 0.22, down), 1, 0.4 * down);
      break;
    }
    case 'horcht': {
      // Fährt hoch, der Kopf ist zuerst da. Dann weiß er es: Der Zug!
      const start = smooth(0, 0.12, c.since), hop = bump(clamp((c.since - 0.05) / 0.45), 0, 1, 0.35), cower = 1 - smooth(0.2, 0.5, c.since);
      stand(o, c, false);
      add(o, 'rise', hop * 0.06);
      set(o, { nod: -0.3 * start, bend: -0.06 * start, brow: 0.032, eyes: 1.3, frown: -0.3, smile: -0.2, open: 0.85 * start, footLX: 0.11, footRX: -0.11, pitchL: hop * 0.4, pitchR: hop * 0.4 });
      hand(o, false, 0.31, 0.7 + cower * 0.14, 0.16, start, 0.6);
      break;
    }
    case 'festhalten': {
      stand(o, c, false);
      const ruck = wave(t, 5.3) * 0.5 + wave(t, 3.1) * 0.5;
      hand(o, true, 0.1, 1.02, 0.1, smooth(0, 0.2, c.since), 0.8);
      hand(o, false, 0.24, 0.5, -0.04, 1, 0.4);
      set(o, { lean: ruck * 0.1, chestRoll: ruck * 0.12, tilt: ruck * 0.1, nod: 0.1, footLX: 0.13, footRX: -0.13, eyes: 1.2, brow: 0.02, open: 0.7, smile: 0.4 });
      break;
    }
    case 'nachwink': {
      // Winkt etwas nach, das nicht wiederkommt: erst auf Zehenspitzen, dann sinkt der Arm. Links, denn rechts hängt oft etwas Schweres.
      stand(o, c, false);
      const fade = smooth(2.2, 3.8, c.since), w = wave(c.since, WAVES) * (1 - fade * 0.7), up = smooth(0, 0.3, c.since) * (1 - smooth(1.6, 2.2, c.since));
      // Den Hut fasst er an der Krempe, schwenkt ihn über dem Kopf und lässt ihn dann vor die Hüfte sinken (`doff` in folk.ts).
      const grip = c.hatOff ? 1 - smooth(0.12, 0.45, c.since) : 0;
      hand(o, false, lerp(lerp(0.37, c.hatOff ? 0.21 : 0.37, fade), 0.19, grip) + w * 0.1 * (1 - grip), lerp(lerp(1.08, c.hatOff ? 0.53 : 0.76, fade), 1.1, grip) - Math.abs(w) * 0.02, lerp(lerp(0.08, 0.2, fade), 0.02, grip), 1, 0.45);
      set(o, { turn: 0, nod: -0.14 + fade * 0.1, tilt: -0.06 + w * 0.03, chestRoll: -0.06, bend: -0.03, pitchL: up * 0.5, pitchR: up * 0.5, brow: 0.02, frown: -0.42, smile: -0.7, open: (1 - fade) * 0.5 });
      add(o, 'lift', up * 0.035);
      break;
    }
    case 'seufz': {
      // Holt tief Luft, die Schultern steigen. Dann sackt alles zusammen, zuletzt schüttelt er den Kopf.
      stand(o, c, false);
      const inn = smooth(0, 0.9, c.since) * (1 - smooth(1, 1.7, c.since)), out = smooth(1, 2, c.since), no = bump(clamp((c.since - 2.8) / 2), 0, 1, 0.3);
      set(o, { bend: -0.13 * inn + 0.3 * out, lean: 0.06 * out, nod: -0.24 * inn + 0.36 * out, turn: no * wave(c.since, 5) * 0.32, tilt: 0.05 * out, frown: -0.42, brow: 0.018 * inn, smile: -0.8, eyes: 1 - inn * 0.75 - out * 0.4, open: bump(clamp((c.since - 1) / 1.1), 0, 1, 0.3) * 0.5 });
      add(o, 'lift', inn * 0.02 - out * 0.035);
      for (const r of [false, true]) hand(o, r, 0.25 - out * 0.05, 0.415 + inn * 0.09, 0.03 + out * 0.1);
      if (c.hatOff) {
        const back = smooth(4.2, 4.75, c.since), done = 1 - smooth(5.2, 5.7, c.since);
        hand(o, false, lerp(0.21, 0.19, back), lerp(0.53 + inn * 0.05 + out * 0.03, 1.1, back), lerp(0.2, 0.02, back), done, 0.45);
      }
      break;
    }
    case 'trag':
      walk(o, c, false);
      holding(o, { ...c, carry: true }, act);
      break;
    case 'schieb':
      walk(o, c, false);
      add(o, 'lean', 0.17);
      hand(o, false, 0.17, 0.66, 0.3, 1, 0.05);
      hand(o, true, 0.17, 0.66, 0.3, 1, 0.05);
      add(o, 'nod', -0.12);
      break;
    case 'schlauch': {
      // Breitbeinig, mit beiden Händen vor dem Bauch, und lehnt sich gegen den Druck.
      stand(o, c, false);
      const q = wave(t, 23) * 0.012;
      set(o, { lean: -0.13 + q, bend: 0.1, nod: -0.2, turn: 0, footLX: 0.13, footRX: -0.13, footLZ: 0.13, footRZ: -0.12, lift: -0.035 });
      hand(o, false, 0.02, 0.62 + q, 0.34, 1, 0.3);
      hand(o, true, 0.05, 0.57 - q, 0.13, 1, 0.4);
      break;
    }
    case 'stellt': {
      // Geht mit dem Krug in die Knie, lässt ihn los und richtet sich auf.
      const k = smooth(0, 0.5, c.since) * (1 - smooth(0.75, 1.3, c.since)), los = smooth(0.6, 0.85, c.since);
      stand(o, c, false);
      set(o, { lift: -0.16 * k, hipZ: -0.09 * k, lean: 0.42 * k, bend: 0.24 * k, nod: 0.12 * k, turn: 0, footLX: 0.13, footRX: -0.13, footLZ: 0.05 * k, footRZ: -0.08 * k });
      for (const r of [false, true]) hand(o, r, 0.29, lerp(0.6, 0.4, smooth(0, 0.5, c.since)), 0.4, 1 - los, 0.35);
      break;
    }
    case 'holtluft': case 'pustet': {
      // Den kurzen Halm in beiden Händen am Mund. Holt tief Luft und pustet dann stoßweise, die Augen zugekniffen.
      const bläst = act === 'pustet', q = bläst ? 0.5 + 0.5 * wave(t, 7) : 0, luft = bläst ? 0 : smooth(0, 0.6, c.since);
      stand(o, c, false);
      set(o, { lean: bläst ? 0.2 + 0.03 * q : -0.06 * luft, bend: bläst ? 0.16 + 0.05 * q : -0.14 * luft, nod: bläst ? -0.1 : -0.25 * luft, turn: 0, tilt: 0, hipX: 0, lift: 0.02 * luft - 0.02 * q, footLX: 0.12, footRX: -0.12, footLZ: 0.08, footRZ: -0.08, brow: bläst ? -0.004 : 0.02, eyes: bläst ? 0.3 : 1.15, open: bläst ? 0.2 : 0.7 * luft, smile: 0 });
      hand(o, false, 0.05, 0.8, 0.31, bläst ? 1 : 0.6, 0.35);
      hand(o, true, 0.04, 0.72, 0.33, bläst ? 1 : 0.6, 0.35);
      break;
    }
    case 'halm': {
      // Eine Hand über der anderen am langen Halm, der Kopf folgt ihm nach oben.
      const q = wave(t, 19) * 0.008;
      stand(o, c, false);
      set(o, { lean: 0.1 + q, bend: 0.02, nod: -0.4, turn: 0, tilt: q * 2, hipX: 0, footLX: 0.13, footRX: -0.13, footLZ: 0.06, footRZ: -0.09, brow: 0.018, lift: -0.02 });
      hand(o, false, 0.015, 0.86 + q, 0.36, 1, 0.3);
      hand(o, true, 0.015, 0.95 - q, 0.34, 1, 0.35);
      break;
    }
    case 'springt': {
      // In die Hocke, mit hochgerissenen Armen ab, mit beiden Füßen landen und nachfedern
      const hocke = smooth(0, 0.13, c.since) * (1 - smooth(0.15, 0.22, c.since)) + 0.8 * bump(c.since, 0.48, 0.95, 0.15), luft = smooth(0.16, 0.26, c.since) * (1 - smooth(0.42, 0.52, c.since));
      stand(o, c, false);
      set(o, { lift: -0.17 * hocke, hipZ: -0.07 * hocke, lean: 0.32 * hocke, bend: 0.18 * hocke, nod: -0.2 * hocke, turn: 0, tilt: 0, hipX: 0, footLX: 0.11, footRX: -0.11, footLZ: 0.03 + 0.09 * luft, footRZ: 0.03 + 0.09 * luft, footLY: 0.16 * luft, footRY: 0.16 * luft, pitchL: 0.4 * luft, pitchR: 0.4 * luft, eyes: 1.1, open: 0.8 * luft, smile: 1, brow: 0.018 });
      for (const r of [false, true]) hand(o, r, lerp(0.3, 0.27, luft), lerp(0.5, 1.12, luft), lerp(-0.08, 0.06, luft), 1, 0.5);
      break;
    }
    case 'schüttelt': {
      // Wie ein nasser Hund: Der Körper dreht hin und her, der Kopf hinterher
      const q = wave(t, 5.2) * (1 - smooth(0.7, 1, c.since)), k = wave(t - 0.05, 5.2) * (1 - smooth(0.7, 1, c.since));
      stand(o, c, false);
      set(o, { twist: q * 0.5, turn: k * 0.55, tilt: k * 0.12, lean: 0.1, lift: -0.04, hipX: q * 0.02, footLX: 0.13, footRX: -0.13, footLZ: 0.05, footRZ: 0, eyes: 0.15, open: 0.3, smile: 0.4 });
      for (const r of [false, true]) hand(o, r, 0.32 + 0.06 * Math.abs(q), 0.52 + 0.1 * Math.abs(q), 0.05, 1, 0.5);
      break;
    }
    case 'eingeschneit': {
      // Beide Arme schauen oben heraus, sonst bewegen sich nur noch die Augen.
      const q = wave(t, 0.7);
      stand(o, c, false);
      set(o, { lean: 0, bend: 0, nod: -0.05, turn: 0.1 * q, tilt: 0.05 * q, hipX: 0, footLX: 0.1, footRX: -0.1, eyes: 1.3, brow: 0.03, open: 0.25, smile: -0.2 });
      for (const r of [false, true]) hand(o, r, 0.36, 1.02 + (r ? -0.03 : 0.03) * q, 0.04, 1, 0.8);
      break;
    }
    case 'greift': case 'drücktrunter': {
      // Beide Hände auf etwas Hohem vor sich, dann mit einem Ruck hinunter
      const k = act === 'drücktrunter' ? smooth(0, 0.12, c.since) * (1 - smooth(0.4, 0.8, c.since)) : 0, her = act === 'drücktrunter' ? 1 - smooth(0.4, 0.7, c.since) : 1;
      stand(o, c, false);
      set(o, { lean: 0.12 * her + 0.3 * k, bend: 0.2 * k, lift: -0.1 * k, hipZ: -0.05 * k, nod: -0.15 * her, turn: 0, footLX: 0.12, footRX: -0.12, footLZ: 0.1, footRZ: -0.1, brow: 0.01, smile: 0.8 });
      for (const r of [false, true]) hand(o, r, 0.07, lerp(1, 0.48, k), lerp(0.33, 0.38, k), her, 0.35);
      break;
    }
    case 'zieh':
      walk(o, c);
      add(o, 'lean', 0.2);
      add(o, 'nod', -0.12);
      hand(o, true, 0.2, 0.52, -0.17, 1, 0.1);
      mix(o, 'twist', -0.22, 0.8);
      break;
    case 'sitz': sit(o, c); break;
    case 'reit':
      astride(o, c);
      o[J.bend] = 0.05 + wave(t, 3.1) * 0.04;
      set(o, { smile: 1 });
      break;
    case 'schlaf':
      sit(o, c);
      set(o, { nod: 0.42 + wave(t, 1.1) * 0.05, turn: 0.16, tilt: 0.14, eyes: 0, open: 0.16 + 0.12 * wave(t, 1.1), bend: 0.12 });
      break;
    case 'gähn': {
      // Reckt beide Arme hoch, gähnt groß, dann gehen die Augen auf.
      sit(o, c);
      const q = smooth(0, 0.5, c.since) * (1 - smooth(1.2, 1.9, c.since)), wake = smooth(1.3, 1.8, c.since);
      for (const r of [false, true]) hand(o, r, 0.2 + q * 0.12, lerp(0.5, 1.06, q), lerp(0.2, 0.02, q), 1, q * 0.7);
      set(o, { nod: 0.3 * (1 - wake) - q * 0.42, turn: 0, tilt: 0.05 * q, bend: 0.1 - q * 0.16, eyes: wake * 1.12, brow: 0.015 * q + wake * 0.02, open: Math.max(q * 0.95, 0.12) * (1 - wake * 0.5) });
      break;
    }
    case 'strick':
      sit(o, c);
      hand(o, false, 0.06, 0.65 + wave(t, 7) * 0.014, 0.25 + wave(t, 7, 1) * 0.01, 1, 0.2);
      hand(o, true, 0.06, 0.65 - wave(t, 7) * 0.014, 0.25 - wave(t, 7, 1) * 0.01, 1, 0.2);
      set(o, { nod: 0.26 + wave(t, 0.4) * 0.12, turn: wave(t, 0.3) * 0.15 });
      break;
    case 'speist': {
      // Löffel zum Teller, zum Mund, kauen; die Linke hält den Teller.
      sit(o, c);
      const u = (t / 3.4) % 1, k = bump(u, 0.12, 0.62, 0.45);
      hand(o, true, lerp(0.07, 0.03, k), lerp(0.47, 0.83, k), lerp(0.29, 0.23, k), 1, 0.15 + k * 0.25);
      hand(o, false, 0.12, 0.45, 0.27, 1, 0.15);
      set(o, { nod: 0.24 - k * 0.12, turn: wave(t, 0.3) * 0.1, open: u > 0.28 && u < 0.44 ? 0.4 : u > 0.62 ? 0.13 + 0.06 * wave(t, 9) : 0 });
      break;
    }
    case 'werkelt': {
      // Beide Hände vor der Brust auf Tischhöhe, abwechselnd; ab und zu ein Blick auf das Ergebnis.
      sit(o, c);
      const q = wave(t, 8.5), look = smooth(0.55, 0.8, wave(t, 0.7));
      hand(o, false, 0.1, 0.5 + Math.max(0, q) * 0.035, 0.28, 1, 0.2);
      hand(o, true, 0.1, 0.5 + Math.max(0, -q) * 0.035, 0.28, 1, 0.2);
      set(o, { nod: lerp(0.26, 0.05, look), turn: wave(t, 0.8) * 0.12, bend: 0.1 });
      break;
    }
    case 'liegt': {
      // Um die Füße nach hinten gekippt. Der Hub hebt den Rücken auf die Matratze.
      const br = wave(t, 1.1);
      set(o, { fall: -Math.PI / 2, rise: 0.17, bend: 0.02 + br * 0.012, turn: 0.35 * Math.tanh(3 * wave(t, 0.05, c.seed * 6)), eyes: 0, open: 0.14 + 0.1 * br, swing: 0, sway: 0 });
      hand(o, false, 0.05, 0.56, 0.17 + br * 0.006, 1, 0.45);
      hand(o, true, 0.05, 0.6, 0.175 + br * 0.006, 1, 0.45);
      return;
    }
    case 'wink': {
      stand(o, c, false);
      const w = wave(c.time, 8.2, c.seed * 3);
      hand(o, true, 0.29 + w * 0.085, 1.045 - Math.abs(w) * 0.015, 0.09, smooth(0, 0.25, c.since), 0.5);
      set(o, { turn: 0, nod: -0.16, tilt: 0.09 + w * 0.02, chestRoll: 0.05, bend: -0.04, smile: 1, open: 0.45, brow: 0.014, eyes: 1 });
      break;
    }
    case 'daumen': {
      // Sehr sicher: Brust heraus, und die Faust zeigt zweimal über die Schulter.
      stand(o, c, false);
      const u = c.since % 3.4, ruck = bump(clamp((u - 0.5) / 0.45), 0, 1, 0.4) + bump(clamp((u - 1) / 0.45), 0, 1, 0.4), da = smooth(0, 0.35, c.since);
      hand(o, true, 0.27 + ruck * 0.13, 0.84 + ruck * 0.14, 0.12 - ruck * 0.32, da, 0.8);
      hand(o, false, 0.17, 0.6, 0.06, da, 0.9);
      set(o, { bend: -0.07, chestRoll: 0.05 * da, twist: -0.14 * da, turn: 0.1, nod: -0.06 + ruck * 0.05, tilt: 0.06, smile: 1, open: 0.12 + 0.3 * Math.max(0, wave(t, 9)) * smooth(0, 0.4, wave(t, 1.6)), brow: 0.014, eyes: 1 });
      break;
    }
    case 'steckt': {
      // Über einen Rand gebeugt, Kopf und Schultern drin: Eine Hand stützt, die andere schirmt die Augen. Der Kopf sucht, der Po sucht mit.
      const such = wave(c.time, 5.2) * (0.55 + 0.45 * wave(c.time, 1.3));
      stand(o, c, false);
      set(o, { lift: -0.01, hipZ: -0.04, lean: 0.82, bend: 0.3, nod: -0.3, turn: such * 0.6, eyes: 1.1, hipX: such * 0.03, hipRoll: such * 0.14, hipYaw: such * 0.12, footLX: 0.13, footRX: -0.13, footLZ: 0.02, footRZ: -0.06, pitchL: Math.max(0, such) * 0.5, pitchR: Math.max(0, -such) * 0.5 });
      hand(o, false, 0.15, 1.04, 0.2, 1, 0.5);
      grab(o, true, -0.24, 0.52, 0.4);
      break;
    }
    case 'krault': {
      const k = smooth(0, 0.7, c.since), reibt = wave(c.time, 7.5) * (0.6 + 0.4 * wave(c.time, 0.9));
      stand(o, c, false);
      set(o, { lift: -0.21 * k, hipX: 0, hipZ: -0.05 * k, lean: 0.28 * k, bend: 0.22 * k, nod: 0.02 * k, turn: 0.1 * wave(c.time, 0.7), tilt: 0.12 * k, footLX: 0.1, footLZ: 0.2 * k, footRX: -0.1, footRZ: -0.24 * k, pitchR: 1.15 * k, smile: 1, eyes: 0.85 });
      grab(o, false, 0.11, 0.24, 0.2);
      hand(o, true, 0.245, 0.415, 0.03, 1 - k);
      grab(o, true, -0.04 + reibt * 0.025, 0.5 + 0.015 * wave(c.time, 5.1), 0.42);
      break;
    }
    case 'beugt': {
      // Hände auf den Knien, die Nase fast drin. Der Kopf geht suchend hin und her.
      const k = smooth(0, 0.7, c.since), such = wave(c.time, 1.9);
      stand(o, c, false);
      set(o, { lift: -0.03 * k, hipZ: -0.1 * k, hipX: 0, lean: 0.44 * k, bend: 0.2 * k, nod: -0.22 * k, eyes: 1.1, turn: such * 0.4 * k, tilt: such * 0.16 * k, brow: 0.016, footLX: 0.13, footRX: -0.13 });
      for (const r of [false, true]) grab(o, r, 0.13, 0.33, 0.1);
      break;
    }
    case 'angelehnt': {
      // Steif wie ein Brett an etwas Weichem: Hebt es sich, wird er vorgeschoben, sinkt es, sinkt er mit.
      const k = smooth(0, 0.6, c.since), a = atem(c.time);
      stand(o, c, false);
      set(o, { fall: k * (0.18 * a - 0.13), hipX: 0, hipRoll: 0, chestRoll: 0, bend: 0.03, nod: 0.1 - 0.05 * a, turn: wave(t, 0.5) * 0.22, tilt: 0.1, brow: 0.012, footLX: 0.1, footRX: -0.1, footLZ: 0.05, footRZ: 0.02 });
      if (free) {
        hand(o, true, 0.05, 0.8, 0.2, k, 0.3);
        hand(o, false, 0.05, 0.6, 0.17, k, 0.3);
      }
      break;
    }
    case 'hochschau': {
      const k = smooth(0.8, 4.2, c.since);
      stand(o, c, false);
      set(o, { turn: 0, nod: lerp(0.08, -0.62, k), bend: lerp(0.03, -0.2, k), brow: 0.018 * k, open: 0.25 * smooth(3.4, 4.2, c.since) });
      break;
    }
    case 'zuckt': {
      // Erst überlegen, dann heben sich Schultern und Hände, und alles ist geklärt.
      const denkt = 1 - smooth(1.5, 1.9, c.since), k = smooth(1.7, 2.05, c.since) * (1 - smooth(3.1, 3.7, c.since));
      stand(o, c, false);
      set(o, { hipX: 0, turn: 0.2 * denkt, tilt: 0.12 * denkt - 0.16 * k, nod: -0.12 * denkt - 0.04, brow: 0.01 + 0.014 * k, frown: 0.2 * denkt, smile: 1 - 0.7 * denkt, rise: 0.012 * k, eyes: 1, open: c.since > 1.9 && c.since < 4 ? 0.28 * Math.max(0, wave(c.time, 10)) : 0 });
      if (free) {
        hand(o, true, 0.045, 0.85, 0.19, denkt, 0.3);
        for (const r of [false, true]) hand(o, r, 0.33, 0.74, 0.16, k, 0.7);
      }
      break;
    }
    case 'fängt': {
      const a = wave(c.time, 7) * 0.02, k = smooth(0, 0.3, c.since);
      stand(o, c, false);
      set(o, { lift: -0.03, bend: -0.12, nod: -0.42, turn: 0, brow: 0.026, open: 0.55, eyes: 1.15, footLX: 0.13, footRX: -0.13 });
      hand(o, false, 0.2, 0.7 + a, 0.31, k, 0.2);
      hand(o, true, 0.2, 0.7 - a, 0.31, k, 0.2);
      break;
    }
    case 'beschaut':
      stand(o, c, false);
      set(o, { hipX: 0, hipRoll: 0, chestRoll: 0, bend: 0.02, turn: wave(c.time, 0.7) * 0.06, tilt: 0.1 + wave(c.time, 0.6) * 0.05, nod: 0.16, brow: 0.014 });
      break;
    case 'verneigt': {
      const k = verneigung(c.since);
      stand(o, c, false);
      set(o, { hipX: 0, hipRoll: 0, chestRoll: 0, turn: 0, hipZ: -0.08 * k, lean: VERNEIGT * k, bend: 0, nod: -0.05 + 0.28 * k, eyes: 1 - 0.95 * smooth(0.5, 0.9, k), smile: 0.8 });
      break;
    }
    case 'schau':
      stand(o, c, false);
      o[J.nod] = -0.22 + wave(t, 0.5) * 0.06;
      o[J.turn] = wave(t, 0.37) * 0.22;
      if (free && c.seed < 0.35) behind(o, 1);
      else if (free && c.seed < 0.55) {
        hand(o, true, 0.04, 0.85, 0.2, 1, 0.1);
        hand(o, false, 0.02, 0.62, 0.17, 1, 0.2);
        o[J.tilt] = 0.08;
      } else if (free && wave(t, 0.31, 2) > 0.5) {
        hand(o, true, 0.1, 1.045, 0.18, smooth(0.5, 0.8, wave(t, 0.31, 2)), 0.6);
      }
      break;
    case 'plauder': {
      stand(o, c, false);
      // Abwechselnd reden und zuhören; wer redet, redet mit den Händen.
      const turnK = smooth(-0.15, 0.25, wave(c.time, 0.55, c.seed > 0.5 ? Math.PI : 0)), k = turnK * turnK;
      const a = wave(t, 3.7), b2 = wave(t, 2.9, 1.3), big = 0.5 + 0.5 * wave(t, 0.8);
      if (free || c.seed > 0.3) hand(o, false, 0.19 + b2 * 0.05, 0.63 + a * 0.05 + big * 0.06, 0.22 + b2 * 0.03, k * 0.95, 0.3);
      if (free) hand(o, true, 0.18 + a * 0.05, 0.6 + b2 * 0.07, 0.22 - a * 0.03, k * 0.8, 0.3);
      o[J.turn] = wave(t, 0.9) * 0.14;
      o[J.nod] = lerp(Math.max(0, wave(t, 4.4)) * 0.13 * smooth(0, 0.6, wave(t, 0.7)), wave(t, 5.1) * 0.05 - 0.04, k);
      o[J.tilt] = lerp(0.1, wave(t, 1.7) * 0.07, k);
      o[J.lean] = 0.04;
      o[J.open] = k > 0.25 ? 0.13 + 0.42 * Math.max(0, wave(t, 11) * 0.6 + wave(t, 7.3) * 0.5) : 0;
      o[J.brow] = k * big * 0.016;
      break;
    }
    case 'lach': {
      stand(o, c, false);
      const q = Math.abs(wave(t, 9));
      set(o, { bend: 0.16 + q * 0.06, nod: -0.24 + q * 0.07, eyes: 0.12, open: 0.75 + q * 0.3, brow: 0.018, turn: wave(t, 0.8) * 0.2 });
      o[J.lift] = -0.012 - q * 0.01;
      if (free) {
        hand(o, false, 0.05, 0.55 + q * 0.012, 0.19, 1, 0.35);
        hand(o, true, 0.08, 0.6 + q * 0.012, 0.18, 1, 0.35);
      }
      break;
    }
    case 'zielt':
      // Beide Augen fest zu, der Mund gerade: sehr gründlich gezielt, aber nicht böse.
      stand(o, c, false);
      set(o, { eyes: 0, brow: 0.004, frown: 0.1, smile: 0.1, open: 0, nod: -0.06 + wave(c.time, 1.3) * 0.03, tilt: 0.14 + wave(c.time, 0.9) * 0.05, turn: 0.1, bend: -0.03 });
      hand(o, false, 0.44, 0.98, 0.32, 1, 0.2);
      hand(o, true, 0.26, 0.6, 0.2, 1, 0.2);
      break;
    case 'lehnt':
      // Der Kopf ruht fast auf den Armen und geht ein wenig hin und her.
      stand(o, c, false);
      set(o, { bend: 0.14, nod: -0.16 + wave(c.time, 0.7) * 0.05, tilt: wave(c.time, 0.55) * 0.09, turn: wave(c.time, 0.42) * 0.1, brow: 0.008 });
      if (c.mood === 'staunt') set(o, { nod: -0.24, smile: 0, open: 1, eyes: 1.25, brow: 0.03 });
      for (const r of [false, true]) hand(o, r, 0.13, 0.7, 0.27, 1, 0.75);
      break;
    case 'einwink': {
      // Feierlich wie ein Lotse: beide Arme hoch und nach hinten, im Gleichtakt.
      stand(o, c, false);
      const w = 0.5 - 0.5 * Math.cos(c.time * 3.4), k = smooth(0, 0.3, c.since);
      for (const r of [false, true]) hand(o, r, lerp(0.36, 0.25, w), lerp(0.86, 1.13, w), lerp(0.2, -0.02, w), k, 0.6);
      set(o, { turn: 0, nod: -0.14 - w * 0.06, bend: -0.05, smile: 0.2, brow: 0.012, frown: 0.12, toes: 0.16 });
      break;
    }
    case 'handlinks': case 'handrechts': {
      const links = act === 'handlinks';
      stand(o, c, false);
      // Fast still und zueinander gelehnt, damit die Hände beieinander bleiben.
      set(o, { hipX: 0, hipRoll: 0, chestRoll: 0, bend: 0, turn: (links ? 1 : -1) * (0.1 + 0.16 * smooth(-0.2, 0.6, wave(c.time, 0.5))), nod: -0.1, tilt: links ? -0.07 : 0.07, smile: 1 });
      hand(o, !links, 0.285, 0.47, 0.06, 1, 0.1);
      break;
    }
    case 'findet': {
      stand(o, c, false);
      const tief = smooth(0.3, 0.8, c.since) * (1 - smooth(2.2, 2.6, c.since)) + smooth(3.4, 3.9, c.since);
      set(o, { nod: -0.16 + tief * 0.66, bend: tief * 0.12, turn: 0, tilt: 0.06 * tief, brow: 0.02, eyes: 1.12, open: 0.3, smile: 0.8 });
      for (const r of [false, true]) hand(o, r, 0.2, 0.62, 0.17, smooth(0.6, 1.1, c.since), 0.5);
      break;
    }
    case 'blatt':
      stand(o, c, false);
      set(o, { hipX: 0, hipRoll: 0, chestRoll: 0, nod: 0.2 + wave(c.time, 0.6) * 0.03, turn: wave(c.time, 0.5) * 0.09, tilt: 0.06, bend: 0.03, brow: 0.014, eyes: 1, smile: 0.7 });
      for (const r of [false, true]) hand(o, r, 0.25, 0.66, 0.35, 1, 0.2);
      break;
    case 'drückt': {
      // Lacht darüber und wiegt es, die Hände an den Kanten
      stand(o, c, false);
      const k = smooth(0.2, 1.2, c.since), w = wave(c.time, 1.5) * k;
      set(o, { ...MOODS.lacht, hipX: 0, hipRoll: 0, chestRoll: w * 0.04, turn: w * 0.1, nod: lerp(0.12, -0.04, k), tilt: 0.08 + w * 0.05, bend: 0.02, eyes: 0.85, open: lerp(0.3, 0.75, k), brow: 0.02 });
      for (const r of [false, true]) hand(o, r, 0.29, lerp(0.6, 0.55, k), lerp(0.36, 0.25, k), 1, 0.4);
      break;
    }
    case 'grüßt': {
      // Er schaut dem Licht entgegen. Geblendet: Augen zu, Hand davor. Dann fasst er die Mütze (`doff` in folk.ts), hebt sie, verbeugt sich und setzt sie wieder auf.
      stand(o, c, false);
      const s = c.since - ZIEHT, d = c.since - GEBLENDET, naht = 1 - smooth(0.6, GEBLENDET, c.since), grell = smooth(0, 0.18, d) * (1 - smooth(0.1, 0.5, s)), hin = smooth(0, 0.45, s), hoch = smooth(0.5, 0.9, s) * (1 - smooth(3.3, 3.8, s)), tief = smooth(1.1, 1.6, s) * (1 - smooth(2.6, 3.1, s));
      hand(o, true, 0.12, 1.1, 0.3, smooth(0.15, 0.5, d) * (1 - smooth(0, 0.5, s)), 0.6);
      hand(o, false, lerp(0.19, 0.33, hoch), lerp(1.1, 1.12, hoch), lerp(0.02, 0.12, hoch), hin * (1 - smooth(3.9, 4.4, s)), 0.5);
      set(o, { turn: 0.55 * naht - 0.22 * grell, bend: tief * 0.24 - 0.08 * grell, nod: -0.1 + tief * 0.3 + 0.1 * grell, frown: 0.4 * grell, brow: lerp(0.018, -0.014, grell), eyes: lerp(0.9, 0, grell), smile: lerp(1, -0.3, grell), open: 0.35 * smooth(0.5, 0.9, s) });
      break;
    }
    case 'zeigt': {
      stand(o, c, false);
      const k = smooth(0.2, 0.7, c.since);
      set(o, { turn: 0, nod: 0.12, bend: 0.06, brow: 0.01 });
      hand(o, true, 0.17, 0.8 + wave(c.time, 2.6) * 0.012, 0.42, k, 0.05);
      break;
    }
    case 'verdutzt': {
      // Erst nur Oh, dann heben sich ratlos die Hände.
      stand(o, c, false);
      const k = smooth(1.5, 1.85, c.since) * (1 - smooth(2.9, 3.4, c.since));
      set(o, { hipX: 0, turn: 0, nod: -0.06, tilt: 0.12 * k, open: 0.95, smile: 0, brow: 0.03, eyes: 1.25, rise: 0.012 * k });
      if (free) for (const r of [false, true]) hand(o, r, 0.33, 0.74, 0.16, k, 0.7);
      break;
    }
    case 'blinkt': {
      // Mit beiden Händen ein Blatt vor die Laterne zu seiner Rechten, weg und ein Hüpfer, dreimal.
      stand(o, c, false);
      const { zu, hopp } = blinken(c.since), x = lerp(-0.2, 0.37, zu), y = lerp(0.46, 0.66, zu), z = lerp(0.3, 0.36, zu);
      set(o, { rise: hopp * 0.11, turn: -0.3 * zu, nod: 0, tilt: 0.05 * Math.sin(c.since * 2), brow: 0.014 + hopp * 0.012, smile: 1, pitchL: hopp * 0.5, pitchR: hopp * 0.5 });
      hand(o, false, BLATTRAND - x, y, z, 1, 0.3);
      hand(o, true, BLATTRAND + x, y, z, 1, 0.3);
      break;
    }
    case 'sägt': case 'sägtmit': {
      // Zu zweit an einer Säge: Was der eine schiebt, zieht der andere.
      const q = wave(c.time, 4.2) * (act === 'sägt' ? 1 : -1);
      stand(o, c, false);
      set(o, { lean: 0.2 + q * 0.09, bend: 0.3, nod: 0.12, turn: 0, footLZ: 0.13, footRZ: -0.13, lift: -0.05 });
      hand(o, false, 0.05, 0.5, 0.3 + q * 0.12, 1, 0.25);
      hand(o, true, 0.05, 0.42, 0.3 + q * 0.12, 1, 0.25);
      break;
    }
    case 'kurbelt': {
      stand(o, c, false);
      const q = c.time * 4.4, y = Math.sin(q) * 0.13, z = Math.cos(q) * 0.13;
      set(o, { lean: 0.1 - y * 0.35, bend: 0.12 + z * 0.2, nod: -0.1, turn: 0, footLX: 0.12, footRX: -0.12 });
      hand(o, true, 0.06, 0.62 + y, 0.27 + z * 0.6, 1, 0.2);
      hand(o, false, 0.2, 0.66, 0.24, 1, 0.1);
      break;
    }
    case 'zappelt': {
      // Beide Hände oben an der Stange. Die Beine laufen in der Luft, der Bauch schwingt mit.
      stand(o, c, false);
      const q = wave(t, 8.5), r = wave(t, 2.6);
      set(o, { nod: -0.32, turn: r * 0.25, tilt: 0, lean: r * 0.1, bend: 0.06, chestRoll: q * 0.05, hipX: q * 0.03, hipRoll: q * 0.12, footLX: 0.1, footRX: -0.1, footLY: 0.09 + q * 0.09, footRY: 0.09 - q * 0.09, footLZ: q * 0.17, footRZ: -q * 0.17, pitchL: 0.4 + q * 0.4, pitchR: 0.4 - q * 0.4, eyes: 1.25, brow: 0.026, open: 0.45 + 0.3 * Math.max(0, r), smile: -0.1 });
      for (const s of [false, true]) hand(o, s, 0.17, 1.13, 0.1, 1, 0.5);
      break;
    }
    case 'hältunten': {
      const q = wave(t, 9) * 0.008;
      stand(o, c, false);
      set(o, { lift: -0.17, hipZ: -0.09, lean: 0.52 + q, bend: 0.3, nod: -0.35, turn: 0, tilt: 0, footLX: 0.13, footRX: -0.13, footLZ: 0.04, footRZ: -0.1, brow: -0.008, smile: 0.6 });
      for (const s of [false, true]) hand(o, s, 0.13, 0.2 + q, 0.3, 1, 0.3);
      break;
    }
    case 'stemmt':
      walk(o, c, false);
      set(o, { nod: -0.18, brow: 0.012 });
      for (const s of [false, true]) hand(o, s, 0.15, 1.08, 0.12, 1, 0.5);
      break;
    case 'stampft': {
      stand(o, c, false);
      const q = wave(t, 7), l = Math.max(0, q), r = Math.max(0, -q);
      set(o, { footLY: l * 0.13, footRY: r * 0.13, rise: 0, lean: 0.08, nod: 0.3, turn: 0, lift: -0.02, tilt: q * 0.05, smile: 0.7 });
      hand(o, false, 0.28, 0.6 + l * 0.05, 0.02, 1, 0.4);
      hand(o, true, 0.28, 0.6 + r * 0.05, 0.02, 1, 0.4);
      break;
    }
    case 'schief': {
      const k = bump(clamp(c.since / 3.4), 0, 1, 0.2);
      stand(o, c, false);
      set(o, { tilt: 0.5 * k, nod: -0.16, turn: 0, bend: -0.04, brow: 0.014 * k, frown: 0.1 });
      hand(o, true, 0.13, 0.76, 0.17, k, 0.3);
      break;
    }
    case 'jubel': {
      stand(o, c, false);
      const q = Math.abs(wave(t, 6.4));
      set(o, { rise: q * 0.1, open: 0.9, smile: 1, brow: 0.018, nod: -0.2, turn: 0, pitchL: q * 0.5, pitchR: q * 0.5 });
      hand(o, false, 0.22 + q * 0.05, 1.08, 0.04, 1, 0.5);
      hand(o, true, 0.22 + q * 0.05, 1.08, 0.04, 1, 0.5);
      break;
    }
    case 'sitzjubel': {
      sit(o, c);
      const q = Math.abs(wave(t, 6.4));
      set(o, { open: 0.9, smile: 1, brow: 0.018, nod: -0.2, turn: 0 });
      hand(o, false, 0.24 + q * 0.05, 0.9 + q * 0.06, 0.08, 1, 0.5);
      hand(o, true, 0.24 + q * 0.05, 0.9 + q * 0.06, 0.08, 1, 0.5);
      break;
    }
    case 'frier': {
      stand(o, c, false);
      const q = wave(t, 23) * 0.006;
      hand(o, false, -0.09, 0.66 + q, 0.17, 1, 0.25);
      hand(o, true, -0.09, 0.62 - q, 0.18, 1, 0.25);
      set(o, { bend: 0.13, nod: 0.05, frown: -0.3, smile: -0.35, lift: -0.02 + q });
      o[J.footLY] = Math.max(0, wave(t, 6)) * 0.03;
      o[J.footRY] = Math.max(0, -wave(t, 6)) * 0.03;
      break;
    }
    case 'iss': case 'trink':
      stand(o, c, false);
      if (free) holding(o, { ...c, hold: act === 'iss' ? 'lebkuchen' : 'becher' }, act);
      break;
    case 'arbeit': {
      stand(o, c, false);
      if (c.hold === 'besen') {
        const q = wave(c.time, 3.6, c.seed * 6);
        set(o, { lean: 0.12, bend: 0.12, nod: 0.18, turn: q * 0.12, twist: q * 0.24, hipX: q * 0.015 });
        hand(o, true, 0.06, 0.72, 0.17 + q * 0.03, 1, 0.3);
        hand(o, false, -0.03 - q * 0.07, 0.52, 0.27, 1, 0.2);
      } else if (c.hold === 'schaufel') {
        const u = ((c.time * 0.46 + c.seed) % 1), dig = bump(u, 0, 0.42, 0.4), toss = bump(u, 0.42, 0.85, 0.35);
        set(o, { lean: 0.12 + dig * 0.3 - toss * 0.12, bend: 0.1 + dig * 0.2, lift: -0.02 - dig * 0.05, nod: 0.05, twist: toss * 0.65, turn: 0, footLZ: 0.12, footRZ: -0.09, pitchR: 0.35 });
        hand(o, false, 0.1, 0.52 + toss * 0.1, 0.27 + dig * 0.04, 1, 0.2);
        hand(o, true, 0.06, 0.62 + toss * 0.08, 0.13 + dig * 0.1, 1, 0.2);
      } else {
        const q = wave(t, 5.2), r = wave(t, 5.2, 1.2);
        set(o, { lean: 0.1, bend: 0.14 + q * 0.015, nod: 0.24 + wave(t, 0.6) * 0.06, turn: wave(t, 0.8) * 0.18 });
        hand(o, false, 0.12 + r * 0.02, 0.62 + q * 0.05, 0.25 + r * 0.02, 1, 0.15);
        hand(o, true, 0.12 - r * 0.02, 0.62 - q * 0.05, 0.25 - r * 0.02, 1, 0.15);
      }
      break;
    }
    case 'wirf': {
      stand(o, c, false);
      const u = (c.since * 0.8) % 1, back = bump(u, 0, 0.5, 0.45), go = bump(u, 0.42, 0.85, 0.2);
      set(o, { twist: -back * 0.55 + go * 0.4, lean: go * 0.18 - back * 0.08, footLZ: 0.13, footRZ: -0.08, pitchR: go * 0.5, turn: 0.2 * back, smile: 1, nod: -0.05 });
      hand(o, true, 0.2, 0.98, -0.12, back, 0.5);
      hand(o, true, 0.12, 0.82, 0.32, go, 0.1);
      hand(o, false, 0.2, 0.72, 0.24, back, 0.2);
      break;
    }
    case 'tanz': {
      stand(o, c, false);
      const q = c.time * 4.4, a = Math.sin(q), b2 = Math.sin(q / 2), h = Math.abs(Math.cos(q));
      set(o, { lift: -0.03 + h * 0.02, rise: h * 0.03, hipX: a * 0.03, hipRoll: a * 0.09, hipYaw: b2 * 0.35, twist: -b2 * 0.5, chestRoll: -a * 0.12, tilt: a * 0.1, turn: b2 * 0.2, nod: -0.06, smile: 1, open: a > 0.2 ? 0.35 : 0.2, sway: -a * 0.3, footLZ: b2 * 0.07, footRZ: -b2 * 0.07 });
      o[J.footLY] = Math.max(0, a) * 0.07;
      o[J.footRY] = Math.max(0, -a) * 0.07;
      o[J.pitchL] = Math.max(0, a) * 0.5;
      o[J.pitchR] = Math.max(0, -a) * 0.5;
      hand(o, false, 0.27, 0.68 + a * 0.12, 0.1 - b2 * 0.1, 1, 0.4);
      hand(o, true, 0.27, 0.68 - a * 0.12, 0.1 + b2 * 0.1, 1, 0.4);
      break;
    }
    case 'applaudiert': {
      // Mit weiten Armen und kleinen Hopsern, auch aus der Ferne zu sehen
      stand(o, c, false);
      const auf = 0.5 + 0.5 * wave(t, 9), q = 0.03 + auf * 0.24;
      hand(o, false, q, 0.84 + auf * 0.05, 0.26, 1, 0.5);
      hand(o, true, q, 0.84 + auf * 0.05, 0.26, 1, 0.5);
      add(o, 'rise', Math.abs(wave(t, 4.5)) * 0.05);
      set(o, { smile: 1, open: 0.85, brow: 0.018, eyes: 1.08, turn: 0, nod: -0.16, tilt: wave(t, 4.5) * 0.06 });
      break;
    }
    case 'klatscht': {
      stand(o, c, false);
      const q = 0.03 + (0.5 + 0.5 * wave(t, 13)) * 0.075;
      hand(o, false, q, 0.68, 0.24, 1, 0.3);
      hand(o, true, q, 0.68, 0.24, 1, 0.3);
      set(o, { smile: 1, open: 0.4, brow: 0.01, turn: wave(t, 0.5) * 0.12, nod: -0.1 });
      break;
    }
    case 'singt':
      stand(o, c, false);
      set(o, { chestRoll: music * 0.05, nod: -0.16 + wave(c.time, 5.2) * 0.03, turn: music * 0.07, tilt: music * 0.05, open: 0.3 + 0.5 * Math.max(0, wave(c.time, 5.2) * 0.7 + wave(c.time, 3.4) * 0.4), brow: 0.014, eyes: 0.75 });
      if (free) {
        hand(o, false, 0.03, 0.55, 0.2, 1, 0.3);
        hand(o, true, 0.03, 0.56, 0.21, 1, 0.3);
      }
      break;
    case 'bläst':
      stand(o, c, false);
      set(o, { bend: -0.05 + music * 0.05, nod: -0.05, turn: 0, chestRoll: music * 0.03, smile: 0.12, brow: 0.012, eyes: 0.55 });
      break;
    case 'dirigiert': {
      stand(o, c, false);
      const a = Math.sin(c.time * 2.6), b2 = Math.cos(c.time * 2.6), y = Math.abs(a);
      hand(o, false, 0.2 + b2 * 0.06, 0.72 + y * 0.14, 0.26, 1, 0.4);
      hand(o, true, 0.2 + b2 * 0.09, 0.78 + y * 0.18, 0.25, 1, 0.4);
      set(o, { turn: b2 * 0.12, nod: -0.05 - y * 0.08, bend: 0.03, brow: 0.014, smile: 1, open: 0.25 });
      break;
    }
    case 'ski':
      set(o, { lift: -0.09, lean: 0.24, bend: 0.16, nod: -0.28, footLX: 0.09, footRX: -0.09, footLY: 0.03, footRY: 0.03, toes: 0, hipZ: -0.04, swing: 0.5, hipX: clamp(c.spin * 0.02, -0.05, 0.05), hipRoll: clamp(-c.spin * 0.12, -0.25, 0.25) });
      hand(o, false, 0.25, 0.56, 0.2, 1, 0.25);
      hand(o, true, 0.25, 0.56, 0.2, 1, 0.25);
      break;
    case 'eis': {
      // Gleiten: ein Bein trägt und fährt, das andere stößt schräg nach hinten ab.
      const q = c.step * TAU * 0.55, a = Math.sin(q), lead = smooth(-0.35, 0.35, a), m = clamp(c.speed / 1.6), curve = clamp(-c.spin * 0.16, -0.22, 0.22);
      const push = (k: number) => k * k * m;
      set(o, { lift: -0.05 * m - 0.012, lean: 0.17 * m, bend: 0.08, nod: -0.16 * m, hipX: (lead - 0.5) * 0.07 * m, hipRoll: curve, hipYaw: (lead - 0.5) * 0.3 * m, twist: (0.5 - lead) * 0.5 * m, toes: 0.3, swing: 0.35 * m, sway: a * 0.1 });
      const L = push(1 - lead), R = push(lead);
      set(o, { footLX: 0.075 + L * 0.13, footRX: -0.075 - R * 0.13, footLZ: 0.05 - L * 0.27, footRZ: 0.05 - R * 0.27, footLY: L * 0.07 + 0.018, footRY: R * 0.07 + 0.018, pitchL: L * 0.6, pitchR: R * 0.6 });
      hand(o, false, 0.27, 0.5, 0.03 + (lead - 0.5) * 0.4 * m, 1, 0.2);
      hand(o, true, 0.27, 0.5, 0.03 - (lead - 0.5) * 0.4 * m, 1, 0.2);
      if (c.gait === 'würdig') behind(o, 1);
      if (c.hold === 'stuhl') set(o, { lean: 0.26, bend: 0.12, brow: 0.018, open: 0.2, lift: -0.06 });
      break;
    }
    case 'stolper': {
      // Fängt sich nach einer guten Sekunde und lacht darüber.
      const u = clamp(c.since / 1.3), k = bump(u, 0, 1, 0.2), f = wave(c.since, 19) * k;
      if (c.speed > 0.2) walk(o, c, false);
      else stand(o, c, false);
      add(o, 'lean', k * 0.5);
      add(o, 'lift', -k * 0.05);
      mix(o, 'nod', -0.35, k);
      hand(o, false, 0.33, 0.85 + f * 0.13, 0.14, k, 0.4);
      hand(o, true, 0.33, 0.85 - f * 0.13, 0.14, k, 0.4);
      mix(o, 'footLZ', 0.24, k);
      mix(o, 'footLY', 0.02, k);
      set(o, u < 1 ? { open: 0.7, brow: 0.026, eyes: 1.15 } : { ...MOODS.lacht });
      break;
    }
    case 'hinfall': {
      // Plumpst auf den Hosenboden, sitzt verdutzt, lacht und steht ab Sekunde 3,2 wieder auf.
      const d = c.since, down = smooth(0, 0.42, d) * (1 - smooth(3.2, 4.2, d)), hit = bump(clamp((d - 0.36) / 0.5), 0, 1, 0.3);
      stand(o, c, false);
      mix(o, 'lift', -0.31 + hit * 0.03, down);
      mix(o, 'lean', -0.22, down);
      mix(o, 'hipZ', -0.12, down);
      for (const k of ['footLZ', 'footRZ'] as const) mix(o, k, 0.27, down);
      mix(o, 'footLX', 0.13, down);
      mix(o, 'footRX', -0.13, down);
      mix(o, 'pitchL', -0.55, down);
      mix(o, 'pitchR', -0.55, down);
      hand(o, false, 0.3, 0.44, -0.12, down, 0.3);
      hand(o, true, 0.3, 0.44, -0.12, down, 0.3);
      const flail = bump(clamp(d / 0.5), 0, 1, 0.3);
      hand(o, false, 0.33, 0.95, 0.1, flail, 0.4);
      hand(o, true, 0.33, 0.95, 0.1, flail, 0.4);
      set(o, d < 1.4 ? { open: 0.55, brow: 0.024, eyes: 1.15 } : MOODS.lacht);
      break;
    }
    default:
      stand(o, c, free);
  }
  if (act !== 'trag' && act !== 'schieb' && act !== 'zieh' && act !== 'wink' && act !== 'hinfall' && act !== 'schuh' && act !== 'schreck' && act !== 'hebel') holding(o, c, act);
  else if (act === 'zieh' && c.hold) holding(o, c, act);
}

/** Beide Hände haben zu tun: Dann bleibt nur ein Nicken. */
const BUSY: ReadonlySet<string> = new Set(['schlauch', 'sägt', 'sägtmit', 'kurbelt', 'stampft', 'schief', 'zappelt', 'hältunten', 'stemmt', 'springt', 'schüttelt', 'greift', 'drücktrunter', 'drückt', 'eingeschneit', 'stellt', 'holtluft', 'pustet', 'halm', 'hebel', 'daumen', 'steckt', 'krault', 'beugt', 'angelehnt', 'zuckt', 'fängt', 'verdutzt', 'grüßt', 'blinkt', 'trag', 'schieb', 'bläst', 'dirigiert', 'klatscht', 'applaudiert', 'schuh', 'horcht', 'hinfall', 'schlaf', 'gähn', 'strick', 'jubel', 'sitzjubel', 'tanz', 'stolper', 'wink', 'nachwink', 'wirf', 'ski']);
const BOTH: ReadonlySet<string> = new Set(['wunschbrief', 'lamm', 'heu', 'decke', 'teddy', 'noten', 'brief', 'buch', 'zeitung', 'klemmbrett', 'trompete', 'posaune', 'tuba', 'baum', 'stuhl', 'krug', 'tritt']);
const LOOSE: ReadonlySet<string> = new Set(['', 'wurst', 'ski']);
/** Welche Hand zum Winken frei ist. `leash`: links hängt ein Hund. */
function spare(act: string, hold: string, carry: boolean, leash: boolean): 'l' | 'r' | null {
  if (carry || BUSY.has(act) || BOTH.has(hold) || (act === 'arbeit' && (hold === 'besen' || hold === 'schaufel' || hold === 'heugabel'))) return null;
  // Wer rennt, nimmt die Hand vom Hut.
  if (act !== 'renn' && act !== 'zieh' && LOOSE.has(hold)) return 'r';
  return leash ? null : 'l';
}
/** Winken nebenbei: legt sich mit Gewicht `k` über die fertige Haltung. `turn`: wo die Kamera steht, gegen den Körper gedreht. */
export function greetOver(o: Float32Array, c: Ctx, act: string, k: number, since: number, turn: number, leash = false, hüpft = false): void {
  const side = spare(act, c.hold, c.carry, leash), asleep = act === 'schlaf';
  if (!asleep && act !== 'schuh') mix(o, 'turn', clamp(turn, -1.05, 1.05), k * (1 - smooth(2.1, 2.7, Math.abs(turn))));
  if (!side) return add(o, 'nod', k * (asleep ? 0.09 : 0.24) * Math.sin(since * 7.5) ** 2);
  const w = wave(since, 9.5);
  hand(o, side === 'r', 0.31 + w * 0.09, 1.05 - Math.abs(w) * 0.015, 0.1, k, 0.5);
  mix(o, 'smile', 1, k);
  mix(o, 'open', 0.4, k * 0.8);
  mix(o, 'brow', 0.014, k);
  add(o, 'nod', -0.08 * k);
  if (!hüpft) return;
  const h = Math.abs(Math.sin(since * 6.5)) * 0.15 * k;
  add(o, 'rise', h);
  add(o, 'footLY', h);
  add(o, 'footRY', h);
}

/** Wer schläft, liegt oder den Mund braucht, gähnt nicht mit. */
const HELLWACH: ReadonlySet<string> = new Set(['schlaf', 'liegt', 'gähn', 'steckt', 'singt', 'bläst', 'renn', 'hinfall', 'stolper']);
/** Gähnen nebenbei: legt sich mit Gewicht `k` über die fertige Haltung. Eine freie Hand geht vor den Mund. */
export function yawnOver(o: Float32Array, c: Ctx, act: string, k: number, leash = false): void {
  if (HELLWACH.has(act)) return;
  const side = spare(act, c.hold, c.carry, leash);
  mix(o, 'nod', -0.3, k);
  mix(o, 'open', 0.95, k);
  mix(o, 'eyes', 0.05, k);
  mix(o, 'smile', 0, k);
  add(o, 'brow', 0.018 * k);
  if (side) hand(o, side === 'r', 0.07, 0.86, 0.25, k, 0.6);
}

/** Lidschlag: kurz, unregelmäßig, je Person anders */
export function blink(time: number, seed: number): number {
  const t = time + seed * 61, slot = Math.floor(t / 1.9), u = (t - slot * 1.9) - hash(slot + seed * 77) * 1.6;
  if (hash(slot * 1.7 + seed * 13) < 0.35 || u < 0 || u > 0.17) return 1;
  return Math.abs(u / 0.085 - 1);
}

/** Haltung aus dem Regionsvertrag (docs/aufbau.md, „Bild“): Winkel statt Orte. Setzt `o` auf die gleichwertigen Gelenkwerte. */
export type Swing = { lean: number; lift: number; look: number; armL: [number, number]; armR: [number, number]; legL: [number, number]; legR: [number, number] };
export type CustomPose = (j: Swing, phase: number) => void;
export function strikeCustom(o: Float32Array, fn: CustomPose, c: Ctx): void {
  const j: Swing = { lean: 0, lift: 0, look: 0, armL: [0, 0.16], armR: [0, -0.16], legL: [0, 0], legR: [0, 0] };
  o.set(REST);
  set(o, MOODS[c.mood]);
  fn(j, c.time + c.seed * 41);
  set(o, { lean: j.lean, lift: j.lift, nod: j.look });
  for (const r of [false, true]) {
    const [a, s] = r ? j.armR : j.armL, [b, q] = r ? j.legR : j.legL, side = r ? -1 : 1, k = r ? J.handRX : J.handLX, f = r ? J.footRX : J.footLX;
    o[k] = side * 0.19 + Math.sin(s) * 0.34;
    o[k + 1] = 0.76 - Math.cos(a) * Math.cos(s) * 0.34;
    o[k + 2] = -Math.sin(a) * 0.34;
    o[f] = side * 0.085 + Math.sin(q) * 0.36;
    o[f + 1] = Math.max(0, 0.36 - Math.cos(b) * Math.cos(q) * 0.36 + j.lift);
    o[f + 2] = -Math.sin(b) * 0.36;
  }
  holding(o, c, '');
}
export const newJoints = (): Float32Array => new Float32Array(JOINTS);
