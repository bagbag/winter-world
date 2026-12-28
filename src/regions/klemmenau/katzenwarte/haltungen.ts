import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { V3 } from '../../model.ts';

/**
 * Haltungen der Katze als Zahlensätze und der Ablauf eines Besuchs.
 *
 * Maße von ihr aus: Ursprung auf der Oberkante des Tischrahmens an seiner Außenkante, +z zur Anlage, +x ihre linke Seite.
 * Der Rahmen reicht von z = 0 bis 8, dahinter liegt die Anlage um `BODEN` höher. Sie selbst sitzt auf der Bank bei y = `BANK`.
 */
export const BANK = -9, BODEN = 5.6;
/** Drehachse beim Umwenden */
export const ACHSE = -15;
/** Hier liegt die Pfote. Der Dorfplatz ist um diesen Punkt gebaut. */
export const ABDRUCK: V3 = [3, BODEN + 0.12, 14.6];
/** Sohle im Maß 1: Ballen (x, z, halbe Breite, halbe Tiefe), Zehenmitten, Halbmesser einer Zehe. Der Dorfplatz ist `ABDRUCKMASS` mal so groß. */
export const SOHLENFORM = { ballen: [0, -0.3, 0.92, 0.76], zehen: [[-1.13, 0.5], [-0.43, 1.06], [0.43, 1.06], [1.13, 0.5]], zeh: 0.36 } as const;
export const ABDRUCKMASS = 2.15;
/** Fischdose auf dem Rahmen, rechts von ihr */
export const NAPF: V3 = [-8.6, 0, 3.9];
/** Hebelreihe des Schaltpults */
export const HEBEL: V3 = [11.6, 4.6, 3.6];

export type Haltung = {
  readonly hüfte: V3; readonly rücken: V3; readonly brust: V3;
  readonly kopf: V3;
  /** Nicken, Drehen, Neigen */
  readonly dreh: V3;
  /** Sohlenmitte der Vorderpfoten, links und rechts */
  readonly pl: V3; readonly pr: V3;
  /** Kippen und Drehen je Vorderpfote */
  readonly pd: readonly [number, number, number, number];
  /** Sohlenmitte der Hinterpfoten */
  readonly hl: V3; readonly hr: V3;
  /** Schwanz: vier Richtungen (Drehen, Steigen) von der Wurzel zur Spitze */
  readonly schwanz: readonly [number, number, number, number, number, number, number, number];
  /** Lider 0 offen … 1 zu, Maul, Zunge, Ohren nach hinten */
  readonly miene: readonly [lid: number, maul: number, zunge: number, ohren: number];
  /** Umwenden, wie frei der Kopf einem Blick folgt, Anteil Schritt */
  readonly sonst: readonly [wende: number, frei: number, gang: number];
};

const schauen: Haltung = {
  hüfte: [0, -2.4, -19.5], rücken: [0, 5.2, -18.5], brust: [0, 12, -11.2], kopf: [0, 21, -4.6], dreh: [0.06, 0, 0],
  pl: [3.5, 0, 3.2], pr: [-3.5, 0, 3.2], pd: [0, 0.08, 0, -0.08], hl: [7, BANK, -12], hr: [-7, BANK, -12],
  schwanz: [2, 0, 1.2, 0.75, 1.9, 1.15, 0.6, 0.7], miene: [0, 0, 0, 0], sonst: [0, 1, 0],
};
/** Kauert hinter dem Rand. Zu sehen sind zwei Ohren und zwei Augen. */
const ducken: Haltung = {
  ...schauen,
  hüfte: [0, -1.6, -23], rücken: [0, 0.6, -16], brust: [0, -0.6, -9], kopf: [0, 4.4, -1.4], dreh: [-0.1, 0, 0],
  pl: [4.4, BANK, -4.6], pr: [-4.4, BANK, -4.6], hl: [6.2, BANK, -19], hr: [-6.2, BANK, -19],
  schwanz: [2.9, 0.15, 2.5, 0.2, 2.1, 0.5, 1.6, 0.9], miene: [0, 0, 0, 0.1], sonst: [0, 0.7, 0],
};
const pfote: Haltung = {
  ...schauen,
  hüfte: [0, -2, -17.5], rücken: [0.4, 5.6, -15], brust: [1, 11.6, -5.6], kopf: [1.2, 19.6, 2], dreh: [0.3, 0.1, -0.1],
  pl: ABDRUCK, pr: [-3.8, 0, 3.4], pd: [0, 0, 0, -0.12], miene: [0, 0, 0, 0], sonst: [0, 0.35, 0],
};
const tippen: Haltung = {
  ...schauen,
  brust: [2.4, 11.8, -9.6], kopf: [3.4, 20.4, -2.6], dreh: [0.26, 0.55, 0.1], pl: HEBEL, pd: [-0.1, 0.35, 0, -0.08], sonst: [0, 0.4, 0],
};
/** Die Pfote hängt in der Luft über dem Pult. */
const zögern: Haltung = { ...tippen, brust: [1.6, 12, -10.2], kopf: [2.4, 20.8, -3.4], dreh: [0.2, 0.62, 0.16], pl: [HEBEL[0] - 1.6, HEBEL[1] + 5.4, HEBEL[2] - 1.4], pd: [0.35, 0.3, 0, -0.08] };
const schlafen: Haltung = {
  hüfte: [1.4, -2.3, -22.5], rücken: [2, 0.4, -15.5], brust: [0.7, 1.7, -8.6], kopf: [0.6, 8.5, -0.2], dreh: [0.14, 0.2, 0.17],
  pl: [3.9, 0, 4.1], pr: [-2.7, 0, 4], pd: [0, -0.42, 0, 0.36], hl: [8, BANK, -15.5], hr: [-7, BANK, -16],
  schwanz: [1.75, -0.12, 0.42, -0.1, 0, 0, -0.35, 0.05], miene: [1, 0, 0, 0.12], sonst: [0, 0, 0],
};
const strecken: Haltung = {
  hüfte: [0, 8.2, -19.6], rücken: [0, 8.4, -11.4], brust: [0, 8.4, -3], kopf: [0, 14.2, 5], dreh: [-0.22, 0, 0.05],
  pl: [4.1, BODEN + 0.1, 15.4], pr: [-3.9, BODEN + 0.1, 16.4], pd: [0, 0.1, 0, -0.1], hl: [4.6, BANK, -21], hr: [-4.6, BANK, -20],
  schwanz: [3.1, 0.9, 3, 1.25, 3.3, 0.9, 3.7, 0.2], miene: [1, 0.1, 0, 0.5], sonst: [0, 0, 0],
};
const gähnen: Haltung = {
  ...schauen, kopf: [0, 21, -5.4], dreh: [-0.42, 0.12, 0.07], miene: [1, 1, 0.3, 0.75], sonst: [0, 0, 0],
};
const lecken: Haltung = {
  ...schauen,
  kopf: [0.8, 20, -5], dreh: [0.36, 0.3, 0.14], pl: [3.1, 15.6, 3.4], pr: [-2.6, 0, 2.6], pd: [-1.25, -0.35, 0, 0], miene: [1, 0.16, 0.8, 0], sonst: [0, 0, 0],
};
const wischen: Haltung = {
  ...lecken, kopf: [0.6, 19.6, -5], dreh: [0.5, 0.2, -0.3], pl: [6.1, 22.6, 0.6], pd: [-1.5, -0.7, 0, 0], miene: [1, 0, 0, 0.45],
};
const fressen: Haltung = {
  ...schauen,
  hüfte: [0, -2.4, -19.5], rücken: [-1.4, 4.4, -17], brust: [-5, 8.6, -9.6], kopf: [NAPF[0] + 0.3, 9.1, -0.6], dreh: [0.82, -0.06, 0.05],
  pl: [1.6, 0, 3], pr: [-3.6, 0, 2.4], miene: [1, 0.1, 0.35, 0.05], sonst: [0, 0, 0],
};
/** Schleicht seitlich auf der Bank davon. */
const schleichen: Haltung = {
  hüfte: [0, 2.8, -28], rücken: [0, 4.2, -19.5], brust: [0, 2.4, -10.5], kopf: [0, 8.2, -1.6], dreh: [0.1, 0, 0],
  pl: [3, BANK, -8.4], pr: [-3, BANK, -8.4], pd: [0, 0, 0, 0], hl: [3.8, BANK, -28.5], hr: [-3.8, BANK, -28.5],
  schwanz: [3.14, 0.75, 3.14, 1.35, 3.14, 1.2, 0, 1.1], miene: [0.05, 0, 0, 0.08], sonst: [-Math.PI / 2, 0.5, 1],
};
/** Eine Pfote in der Luft, nach oben gestreckt */
const pfoteHoch: Haltung = { ...schauen, brust: [0.6, 12.4, -10.8], pl: [3.4, 15, 6], pd: [-0.7, 0, 0, -0.08], sonst: [0, 0.9, 0] };
/** Vom Boden aus: Nur eine Pfote reicht über die Kante und tastet. */
const angeln: Haltung = { ...ducken, brust: [0.6, 1.6, -5.4], schwanz: [3.1, -0.9, 2.9, -1, 2.7, -0.8, 2.5, -0.6], kopf: [-3, 1.6, -1.4], pl: [4.6, 9.6, 5.4], pd: [0.1, 0.1, 0, 0], sonst: [0, 0.3, 0] };
export const HALTUNG = { angeln, pfoteHoch, schauen, ducken, pfote, zögern, tippen, schlafen, strecken, gähnen, lecken, wischen, fressen, schleichen } as const;
export type HaltungName = keyof typeof HALTUNG;

/* ---------------------------------------------------------------- Stand */
export type Ziel = 'zug' | 'pult' | 'maus' | 'ballon' | 'baum' | 'zuschauer';
/** Alles, was die Katze zum Zeichnen braucht. Allein aus der Zeit berechnet, jeder Augenblick ist direkt anspringbar. */
export type Katzenstand = {
  readonly haltung: Haltung;
  /** Lage ihres Platzes längs der Bank (+ ihre linke Seite) und Höhe */
  readonly ort: readonly [number, number];
  /** zurückgelegter Weg, treibt die Schritte */
  readonly weg: number;
  readonly blick: Readonly<Partial<Record<Ziel, number>>>;
  /** Schreck 0…1: Ohren, Pupillen */
  readonly schreck: number;
  /** Geht auf dem schmalen Rahmen: Unter dem Leib liegt keine Fläche für einen Schatten. */
  readonly schmal?: boolean;
  /** Pfoten vorn links, vorn rechts, hinten links, hinten rechts, wo jede auf ihrem eigenen Boden steht: Sohle, Drehung, wie hoch gehoben (0…1), Boden darunter. Ersetzt die der Haltung. */
  readonly tritte?: readonly { readonly at: V3; readonly dreh: number; readonly hub: number; readonly boden: number }[];
  /** 0…1: beide Pupillen zur Nase */
  readonly schiel?: number;
  /** 0…1: Augen fest zugekniffen */
  readonly kneif?: number;
  /** 0…1: Ellbogen hängen, statt zur Seite zu stehen */
  readonly ellbogen?: number;
};

const mix = (a: readonly number[], b: readonly number[], t: number): number[] => a.map((v, i) => lerp(v, b[i]!, t));
/** Bogen einer Pfote, die umgesetzt wird */
const bogen = (a: V3, b: V3, t: number): V3 => {
  const p = mix(a, b, t), weit = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  return [p[0]!, p[1]! + Math.sin(t * Math.PI) * Math.min(4, weit * 0.3), p[2]!];
};
const weich = (t: number): number => {
  const v = clamp(t);
  return v * v * v * (v * (6 * v - 15) + 10);
};
/** Übergang mit Vorlauf: Der Kopf geht voraus, die Pfoten folgen nacheinander, der Schwanz zuletzt. */
export function übergang(a: Haltung, b: Haltung, u: number): Haltung {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const leib = weich(u), kopf = weich(u * 1.2), links = weich(u * 1.45), rechts = weich(u * 1.45 - 0.45), spät = weich(u * 1.15 - 0.15);
  return {
    hüfte: mix(a.hüfte, b.hüfte, leib) as unknown as V3, rücken: mix(a.rücken, b.rücken, leib) as unknown as V3, brust: mix(a.brust, b.brust, leib) as unknown as V3,
    kopf: mix(a.kopf, b.kopf, kopf) as unknown as V3, dreh: mix(a.dreh, b.dreh, kopf) as unknown as V3,
    pl: bogen(a.pl, b.pl, links), pr: bogen(a.pr, b.pr, rechts),
    pd: [lerp(a.pd[0], b.pd[0], links), lerp(a.pd[1], b.pd[1], links), lerp(a.pd[2], b.pd[2], rechts), lerp(a.pd[3], b.pd[3], rechts)],
    hl: bogen(a.hl, b.hl, rechts), hr: bogen(a.hr, b.hr, links),
    schwanz: mix(a.schwanz, b.schwanz, spät) as unknown as Haltung['schwanz'],
    miene: mix(a.miene, b.miene, weich(u * 1.3)) as unknown as Haltung['miene'],
    sonst: mix(a.sonst, b.sonst, leib) as unknown as Haltung['sonst'],
  };
}

/** Putzen ist ein Kreislauf: lecken, dann über das Ohr wischen. */
const PUTZRUNDE = 8;
function putzen(t: number): Haltung {
  const u = t % PUTZRUNDE, h = übergang(lecken, wischen, smooth(3.6, 4.6, u) * (1 - smooth(6.2, 7.9, u)));
  const leck = (1 - smooth(3.2, 3.7, u)) * smooth(0, 0.4, u), wisch = smooth(4.4, 4.8, u) * (1 - smooth(5.9, 6.3, u));
  const l = Math.sin(u * 7.2), w = Math.sin((u - 4.6) * 4.4);
  return {
    ...h,
    dreh: [h.dreh[0] - l * 0.11 * leck, h.dreh[1], h.dreh[2] - w * 0.05 * wisch],
    pl: [h.pl[0] - w * 1.1 * wisch, h.pl[1] - w * 2 * wisch, h.pl[2] + w * 1.2 * wisch],
    miene: [h.miene[0], h.miene[1], h.miene[2] * lerp(1, 0.55 + 0.45 * l, leck), h.miene[3] + wisch * 0.2 * (1 - w)],
  };
}
function kauen(t: number): Haltung {
  const n = Math.sin(t * 6.2), heben = smooth(0.9, 1, Math.sin(t * 0.9));
  return { ...fressen, kopf: [fressen.kopf[0], fressen.kopf[1] + n * 0.16 + heben * 1.6, fressen.kopf[2]], dreh: [fressen.dreh[0] - heben * 0.2, fressen.dreh[1], fressen.dreh[2] + Math.sin(t * 1.7) * 0.05], miene: [1 - heben, 0.07 + 0.09 * (1 + n), 0.3 * (1 - n) * (1 - heben), 0.05] };
}
export type Tun = Exclude<HaltungName, 'lecken' | 'wischen'> | 'putzen';
/** Haltung, wie sie `t` Sekunden nach ihrem Beginn aussieht */
export function halten(was: Tun, t: number): Haltung {
  if (was === 'putzen') return putzen(Math.max(0, t));
  if (was === 'fressen') return kauen(Math.max(0, t));
  if (was === 'tippen') {
    // tasten, zögern, tippen
    const tipp = smooth(0.95, 1.15, t) * (1 - smooth(1.2, 1.7, t));
    return { ...tippen, pl: [HEBEL[0], HEBEL[1] + 1.6 * (1 - tipp), HEBEL[2] - tipp * 0.3] };
  }
  return HALTUNG[was];
}

/* --------------------------------------------------------------- Besuch */
type Schritt = readonly [ab: number, was: Tun, blende: number];
type Blick = readonly [ab: number, ziel: Ziel | null, blende: number];
/** Von hier kommt sie auf die Bank, dorthin geht sie. */
const WEIT = 34, HOCH = -46;
export type Ablauf = { readonly dauer: number; readonly da: number; readonly fort: number; readonly schritte: readonly Schritt[]; readonly blicke: readonly Blick[]; readonly blinzeln: readonly number[]; readonly schreck: number };
/** Abläufe aus G9. In der Abwehr und beim Spielen tippt sie bei 15 s auf das Pult, `schreck` ist dieser Augenblick. Nach dem Spielen duckt sie sich und schaut schuldbewusst. */
export const BESUCH: Readonly<Record<'abwehr' | 'annäherung' | 'verspielt' | 'freundschaft', Ablauf>> = {
  abwehr: {
    // Neben dem Pult lugt die Maus hervor (sim/maus.ts). Die Pfote zögert, bis sie fort ist, und trifft dann nur den Hebel.
    dauer: 38, da: 4.6, fort: 32,
    schritte: [[0, 'schleichen', 0], [4.2, 'ducken', 1.5], [7.2, 'schauen', 1.8], [13, 'zögern', 2.2], [16, 'tippen', 2], [20.8, 'schauen', 1.6], [30.4, 'schleichen', 2]],
    blicke: [[5, 'zug', 1], [9.6, 'maus', 0.7], [15.9, 'pult', 0.8], [21.4, 'baum', 0.8], [23.6, 'zuschauer', 1.2], [30, null, 0.8]],
    blinzeln: [8, 25.6], schreck: 19,
  },
  annäherung: {
    dauer: 62, da: 4.6, fort: 56,
    schritte: [[0, 'schleichen', 0], [4.2, 'ducken', 1.5], [7.2, 'schauen', 1.8], [12.5, 'fressen', 2], [25, 'schauen', 1.6], [28, 'putzen', 1.7], [44.2, 'pfote', 2.2], [51, 'schauen', 1.6], [54.2, 'schleichen', 2]],
    blicke: [[5, 'zug', 1], [10, 'zuschauer', 1], [12, null, 0.6], [25.6, 'zuschauer', 1], [28, null, 0.8], [45, 'zug', 1.2], [51, 'zuschauer', 1], [54, null, 0.6]],
    blinzeln: [26.4, 52], schreck: -1,
  },
  verspielt: {
    dauer: 42, da: 4.6, fort: 36,
    schritte: [[0, 'schleichen', 0], [4.2, 'ducken', 1.5], [8.4, 'schauen', 1.6], [12, 'tippen', 2], [16.8, 'ducken', 1.8], [27, 'schauen', 2.2], [34, 'schleichen', 2]],
    blicke: [[5, 'zug', 1], [8, 'pult', 1.2], [17.2, 'zuschauer', 1.2], [33.4, null, 0.8]],
    blinzeln: [30], schreck: 15,
  },
  freundschaft: {
    dauer: 120, da: 4.6, fort: 114,
    schritte: [[0, 'schleichen', 0], [4.2, 'ducken', 1.5], [6.6, 'schauen', 1.6], [11, 'fressen', 2], [22, 'schauen', 1.6], [24.5, 'putzen', 1.7], [40.7, 'pfote', 2.2], [47, 'schauen', 1.6], [49, 'gähnen', 1.1], [51.2, 'schauen', 1.1], [53, 'schlafen', 3.2], [100, 'schauen', 2.6], [103.4, 'gähnen', 1.1], [105.6, 'strecken', 1.8], [109.6, 'schauen', 1.6], [112, 'schleichen', 2]],
    blicke: [[5, 'zug', 1], [9, 'zuschauer', 1], [10.8, null, 0.5], [22.4, 'zuschauer', 1], [24.4, null, 0.6], [41, 'zug', 1.2], [47, 'zuschauer', 1], [52.6, null, 1], [101, 'zuschauer', 1.4], [111.6, null, 0.6]],
    blinzeln: [22.9, 102.2, 110.6], schreck: -1,
  },
};
export type Besuchsart = keyof typeof BESUCH;

/** Stand der Katze `t` Sekunden nach Beginn. `null`, solange niemand da ist. */
export const besuch = (t: number, art: Besuchsart): Katzenstand | null => nachAblauf(BESUCH[art], t);
/** Dasselbe für jeden anderen Ablauf, auch für die kurzen Auftritte */
export function nachAblauf(b: Ablauf, t: number): Katzenstand | null {
  if (t < 0 || t >= b.dauer) return null;
  const i = b.schritte.findLastIndex(([ab]) => t >= ab), [ab, was, blende] = b.schritte[i]!, vor = b.schritte[i - 1];
  let h = halten(was, t - ab - blende);
  if (vor && t < ab + blende) h = übergang(halten(vor[1], t - vor[0] - vor[2]), h, (t - ab) / blende);
  // Langsames Blinzeln und beiläufiges Lidzucken
  const lang = Math.max(0, ...b.blinzeln.map((q) => smooth(q, q + 0.8, t) * (1 - smooth(q + 1.7, q + 2.7, t))));
  const kurz = smooth(0.13, 0, Math.abs(((t + 1) % 4.7) - 0.2));
  const [lid, maul, zunge, ohren] = h.miene, schreck = b.schreck < 0 ? 0 : smooth(b.schreck, b.schreck + 0.3, t) * (1 - smooth(b.schreck + 2.6, b.schreck + 4.6, t));
  h = { ...h, miene: [Math.max(lid * (1 - schreck), lang, kurz), maul, zunge, Math.max(ohren, schreck)], dreh: [h.dreh[0], h.dreh[1], h.dreh[2] + lang * 0.16] };
  const blick: Partial<Record<Ziel, number>> = {};
  const k = b.blicke.findLastIndex(([q]) => t >= q);
  if (k >= 0) {
    const [q, ziel, dauer] = b.blicke[k]!, u = weich((t - q) / dauer), alt = b.blicke[k - 1]?.[1];
    if (alt) blick[alt] = 1 - u;
    if (ziel) blick[ziel] = (blick[ziel] ?? 0) + u;
  }
  // Herein und hinaus: sie läuft in Blickrichtung, also zu ihrer rechten Seite
  const rein = clamp(t / b.da), raus = clamp((t - b.fort) / (b.dauer - b.fort));
  const an = rein * (2 - rein), los = raus * raus * (1.4 - 0.4 * raus);
  const x = WEIT * (1 - an) - (WEIT + 14) * los;
  const y = HOCH * (1 - smooth(0, 0.16, rein)) + HOCH * smooth(0.8, 1, raus);
  return { haltung: h, ort: [x, y], weg: -x, blick, schreck };
}

const LANG = 8, BODENZEIT = 0.68;
/** Weg von einem Tritt zum nächsten */
export const SCHRITT = LANG / BODENZEIT / 2;
/** Sohle beim Gehen: Versatz nach vorn und Hub. Am Boden bleibt sie stehen, wo sie steht. */
export function tritt(weg: number, phase: number): readonly [vor: number, hoch: number] {
  const runde = LANG / BODENZEIT;
  const f = ((((weg / runde + phase) % 1) + 1) % 1);
  if (f < BODENZEIT) return [LANG / 2 - f * runde, 0];
  const s = (f - BODENZEIT) / (1 - BODENZEIT);
  return [-LANG / 2 + LANG * smooth(0, 1, s), Math.sin(s * Math.PI) * 1.9];
}
