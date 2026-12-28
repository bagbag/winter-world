import { TAU, clamp, lerp, makeRng, smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import { DAY_SECONDS, type World } from '../../../sim/world.ts';
import type { Pose } from '../../model.ts';
import { heightAt } from '../../../world/layout.ts';
import { GROSS, STALL, WEIDE, ZAUN, fachMitte, vorn } from './masse.ts';

/**
 * Die Herde: Buchstaben aus Holz, die hüpfen und grasen, ohne Beine und Gesicht. Wo sie sind, folgt allein aus Weltzeit, Uhr und
 * Wetter. Jeder hat sein Stück Weide vor seinem Fach, darum kommt sich auch auf dem Heimweg niemand in die Quere.
 */
export const HERDE = ['A', 'B', 'E', 'M', 'O', 'S', 'Z'] as const;
export type Tier = (typeof HERDE)[number] | 'a' | '!';
export type Lage = Required<Pick<Pose, 'x' | 'y' | 'z' | 'rx' | 'ry' | 'rz'>>;

const H = GROSS / 2, AUF = 7, HEIM = 18.6, WORT = 6.1;
/** Sekunden zwischen zwei Buchstaben und für einen Weg */
const ABSTAND = 1.3, WEG = 5;
export type Herde = {
  /** Im Stall oder auf dem Weg dorthin, seit der Weltzeit `seit` */ readonly drin: boolean; readonly seit: number;
  /** Weltzeit, zu der heute früh aus Versehen ein Wort entstand */ readonly wortSeit: number | null;
};
/** Im Stall oder auf dem Weg dorthin */
export const drinnen = (w: World): boolean => w.hour < AUF || w.hour >= HEIM || w.weather.kind === 'sturm';
/** An jedem zweiten Morgen steht vor dem Stall ein Wort. */
export const verirrt = (w: World): boolean => w.day % 2 === 0 && w.hour >= WORT && w.hour < AUF && w.weather.kind !== 'sturm';
const zustand = perWorld('buecherkuppen/buchstabenweide', (w): { -readonly [K in keyof Herde]: Herde[K] } & { stunde: number; zeit: number } => ({ drin: drinnen(w), seit: -Infinity, wortSeit: verirrt(w) ? -Infinity : null, stunde: w.hour, zeit: w.time }));
/** Alle im Stall und zur Ruhe gekommen. Allein aus Uhr und Wetter, wie `drinnen` und `verirrt`: Danach richten sich Abläufe und Ton. */
export const schlafen = (w: World): boolean => drinnen(w) && !verirrt(w) && !(w.hour >= HEIM && w.hour < HEIM + 0.7);
/** Nur fürs Bild: merkt sich den Aufbruch. Nach einem Zeitsprung ist die Herde schon da. */
export function herde(w: World): Herde {
  const z = zustand(w), drin = drinnen(w), weiter = z.stunde + ((w.time - z.zeit) * w.dayRate * 24) / DAY_SECONDS, sprung = Math.abs(((w.hour - weiter + 36) % 24) - 12) > 0.3;
  /** Weltzeit, zu der es `stunde` Uhr war. Das Bild sieht nicht jeden Augenblick; lag die Stunde nicht seit dem letzten Blick, war es das Wetter, und zwar gerade. */
  const um = (stunde: number): number => { const s = ((w.hour - stunde) * DAY_SECONDS) / 24 / w.dayRate; return s >= 0 && s <= w.time - z.zeit ? w.time - s : w.time; };
  if (sprung) Object.assign(z, { drin, seit: -Infinity, wortSeit: verirrt(w) ? -Infinity : null });
  else {
    if (drin !== z.drin) Object.assign(z, { drin, seit: um(drin ? HEIM : AUF), ...(drin && { wortSeit: null }) });
    if (z.wortSeit === null && verirrt(w)) z.wortSeit = um(WORT);
  }
  z.stunde = w.hour;
  z.zeit = w.time;
  return z;
}

/** Höhe des Geländes im System der Weide */
export const boden = (x: number, z: number): number => heightAt(WEIDE.x + x, WEIDE.z + z) - WEIDE.y;
/** Mitte und Tiefe der eigenen Weide. Das A und sein Kleines grasen am weitesten draußen, nah am Gleis. */
const REVIER: Record<(typeof HERDE)[number], readonly [z: number, tief: number]> = { A: [14, 1.4], B: [1.6, 2], E: [9.8, 2], M: [3.4, 2], O: [8, 0], S: [0.8, 1.6], Z: [6.4, 1.6] };
/** Draußen stehen sie etwas weiter auseinander als im Stall. */
const streifen = (i: number): number => fachMitte(i) * 1.12;

/** Rastplatz Nummer k, immer im eigenen Streifen der Weide */
function rast(i: number, k: number): { x: number; z: number; ry: number } {
  const r = makeRng(i * 7919 + k * 31 + 5), [z, tief] = REVIER[HERDE[i]!];
  return { x: streifen(i) + r.range(-0.2, 0.2), z: z + r.range(-tief, tief), ry: r.range(-0.4, 0.4) };
}
/** Nicken um die vordere Unterkante */
const nicken = (l: Lage, q: number): Lage => ({ ...l, rx: q, y: H * Math.cos(q) + 0.28 * Math.sin(q), z: l.z + H * Math.sin(q) });
const huepfer = (q: number, n: number, hoch: number): number => Math.abs(Math.sin(q * n * Math.PI)) * hoch;
/** Lage auf der Weide, Höhe über dem Boden dort */
function weiden(i: number, t: number): Lage {
  const art = HERDE[i]!, takt = 8.5 + i * 0.9, k = Math.floor(t / takt + i * 0.37), s = (t / takt + i * 0.37 - k) * takt, a = rast(i, k), b = rast(i, k + 1), q = smooth(0, 2.2, s);
  const l: Lage = { x: lerp(a.x, b.x, q), y: H, z: lerp(a.z, b.z, q), rx: 0, ry: lerp(a.ry, b.ry, q), rz: 0 };
  if (art === 'O') {
    // Rollt lieber
    const weit = Math.sin(t * 0.55) * 1.9;
    return { ...l, x: streifen(i) + weit, rz: -weit / H, ry: 0 };
  }
  if (art === 'S') {
    // Tanzt aus der Reihe, alle zwei Takte mit einer Pirouette
    return { ...l, rz: Math.sin(t * 3.4) * 0.2, y: H + 0.1 + Math.abs(Math.sin(t * 3.4)) * 0.25, ry: l.ry + (k % 2 ? smooth(4, 6.4, s) * TAU : 0) };
  }
  if (s < 2.2) return { ...l, y: H + huepfer(s / 2.2, 3, 0.4) };
  // Grasen: zwei, drei lange Bissen, dann wieder schauen
  const f = clamp((s - 3) / (takt - 4));
  return nicken(l, f > 0 && f < 1 ? 0.42 * smooth(0, 0.12, f) * smooth(1, 0.88, f) * (0.8 + 0.2 * Math.sin(s * 5)) : 0);
}
/** Im Fach. `ruhe` 1 heißt eingeschlafen: Das Z liegt und ist ein N, das M steht kopf und ist ein W. */
function imFach(i: number, ruhe: number, t: number): Lage {
  const art = HERDE[i]!, atem = Math.sin(t * 1.3 + i) * 0.02 * ruhe, dreh = art === 'Z' ? TAU / 4 : art === 'M' ? TAU / 2 : art === 'S' ? 0.13 : 0;
  // Beim Umfallen steht eine Ecke tiefer als die Kante, so viel hebt es ihn an.
  const rz = dreh * ruhe, hub = dreh > 1 ? H * (Math.abs(Math.cos(rz)) + Math.abs(Math.sin(rz)) - 1) : 0;
  return { x: fachMitte(i), y: STALL.boden + H + hub + atem, z: STALL.z + 0.1, rx: 0, ry: 0, rz };
}
/** Weg von a nach b in `spruenge` großen Hüpfern, `q` von 0 bis 1; ohne Hüpfer rollt er */
function weg(a: Lage, b: Lage, q: number, spruenge = Math.max(4, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 2.2))): Lage {
  const g = smooth(0, 0.12, q);
  return { x: lerp(a.x, b.x, q), y: lerp(a.y, b.y, q) + huepfer(q, spruenge, 0.6), z: lerp(a.z, b.z, q), rx: lerp(a.rx, b.rx, g), ry: lerp(a.ry, b.ry, g), rz: lerp(a.rz, b.rz, g) };
}

/** Größe des kleinen a, halbe Höhe des Ausrufezeichens */
const KLEIN = 1.05, HUND = 0.8;
/** Vom Fach ins Wort: erst in die Gasse vor dem Stall, dann seitwärts, dann in die Reihe */
function insWort(aus: Lage, x: number, y: number, q: number): Lage {
  const gasse = -3.4, reihe = -1.6;
  return { ...aus, x: lerp(aus.x, x, smooth(0.15, 0.85, q)), y: lerp(aus.y, y, smooth(0, 0.15, q)) + huepfer(q, 7, 0.45), z: q < 0.5 ? lerp(aus.z, gasse, smooth(0, 0.15, q)) : lerp(gasse, reihe, smooth(0.85, 1, q)) };
}
/** Ein Buchstabe über den Tag: nachts im Bett, sonst auf der Wiese; `heim` und `raus` sind Weltzeiten des Aufbruchs */
type Gang = { readonly bett: (ruhe: number) => Lage; readonly wiese: (t: number) => Lage; readonly heim: number; readonly raus: number; readonly rollt?: boolean };
function gang({ bett, wiese, heim, raus, rollt }: Gang, t: number, drin: boolean): Lage {
  const s = t - (drin ? heim : raus), n = rollt ? 0 : undefined;
  if (drin) return s < 0 ? wiese(t) : s < WEG ? weg(wiese(heim), bett(0), s / WEG, n) : bett(smooth(WEG + 0.4, WEG + 1.8, s));
  // Aufwachen, solange die anderen noch hinausgehen
  return s < 0 ? bett(smooth(0, -1.2, s)) : s < WEG ? weg(bett(0), wiese(raus + WEG), s / WEG, n) : wiese(t);
}

const RUNDE = 5, RUNDEN = 2;
/** Das Ausrufezeichen ist der Hütehund: Es saust vorn am Zaun entlang, erst recht, wenn alle heimsollen. */
function hund(t: number, { drin, seit }: Herde): Lage {
  const rechts = ZAUN.x1 - 1.5, links = -4.6, s = t - seit, still = { rx: 0, ry: 0, rz: 0 };
  const ecke: Lage = { ...still, x: rechts, y: HUND, z: vorn(rechts) - 1 }, kasten: Lage = { ...still, x: fachMitte(7), y: STALL.boden + HUND, z: STALL.z + 0.1 };
  /** Eine Runde beginnt und endet an der Ecke; `lauf` ist der Teil der Zeit, in dem es rennt, danach bellt es im Stehen. */
  const runde = (q: number, lauf: number): Lage => {
    const hin = q < 0.5, f = clamp((hin ? q : q - 0.5) / (0.5 * lauf)), u = smooth(0, 1, f), x = lerp(rechts, links, hin ? u : 1 - u);
    return { ...still, x, y: HUND + (f < 1 ? huepfer(f, 14, 0.35) : Math.max(0, Math.sin(t * 5)) ** 6 * 0.3), z: vorn(x) - 1, rz: (hin ? 1 : -1) * 0.22 * smooth(0, 0.1, f) * smooth(1, 0.9, f) };
  };
  const ruhig = (zeit: number): Lage => runde((((zeit / 21) % 1) + 1) % 1, 0.4), treibt = 1 + RUNDEN * RUNDE;
  if (drin) return s < 1 ? weg(ruhig(seit), ecke, s, 5) : s < treibt ? runde(((s - 1) / RUNDE) % 1, 1) : s < treibt + WEG ? weg(ecke, kasten, (s - treibt) / WEG) : kasten;
  return s < WEG ? weg(kasten, ecke, s / WEG) : s < WEG + 2 ? weg(ecke, ruhig(seit + WEG + 2), (s - WEG) / 2, 6) : ruhig(t);
}

/**
 * Lage aller Tiere zur Weltzeit t, je um ihre Mitte. `wort` nennt die Buchstaben, die sich morgens verirren.
 * `zug` ist die Richtung zum Zug und wie nah er ist (0…1): Das A und sein Kleines schauen ihm nach.
 */
export function lagen(t: number, z: Herde, wort: string, zug: { readonly ry: number; readonly nah: number }): Record<Tier, Lage> {
  const { drin, seit, wortSeit } = z, dabei = wortSeit === null ? [] : [...wort], n = dabei.length;
  /** Platz im Wort. Geht das A mit, steht sein Kleines daneben und staunt. */
  const platz = (tier: Tier): number => (tier === 'a' && !dabei.includes('a') && dabei.includes('A') ? n + 0.6 : dabei.indexOf(tier));
  const bett = (tier: Tier, fach: (ruhe: number) => Lage, y: number) => (ruhe: number): Lage => {
    const k = platz(tier);
    if (k < 0) return fach(ruhe);
    // Das Kleine liegt vor dem A, darum geht es voran. Die anderen warten, bis die Gasse frei ist.
    const s = t - wortSeit! - (tier === 'a' ? 0 : 3.5 + 3.2 * k);
    return s <= 0 ? fach(ruhe) : insWort(fach(ruhe * (1 - smooth(0, 1, s))), (k - (n - 1) / 2) * 2.25, y, clamp((s - 1) / WEG));
  };
  // Das Wort löst sich zuerst auf, sonst liefen die anderen hindurch.
  const raus = (tier: Tier, i: number): number => seit + (n === 0 ? i * ABSTAND : platz(tier) < 0 ? 3 + i * ABSTAND : platz(tier));
  const auf = (l: Lage): Lage => ({ ...l, y: l.y + boden(l.x, l.z) });
  const wieseA = (zeit: number): Lage => {
    const l = weiden(0, zeit);
    return auf({ ...l, rx: l.rx * (1 - zug.nah), ry: lerp(l.ry, clamp(zug.ry, -0.85, 0.85), zug.nah), y: lerp(l.y, H + Math.abs(Math.sin(zeit * 5)) * 0.3, zug.nah) });
  };
  const wieseKlein = (zeit: number): Lage => {
    const l = wieseA(zeit), x = l.x + 1.55, v = l.z + 0.25;
    return { ...l, x, z: v, y: KLEIN / 2 + Math.max(0, l.y - boden(l.x, l.z) - H) * 0.6 + boden(x, v), ry: l.ry * 0.7 + 0.1 };
  };
  const out = {} as Record<Tier, Lage>;
  HERDE.forEach((b, i) => {
    out[b] = gang({ bett: bett(b, (r) => imFach(i, r, t), H), wiese: i ? (zeit) => auf(weiden(i, zeit)) : wieseA, heim: seit + i * ABSTAND, raus: raus(b, i), rollt: b === 'O' }, t, drin);
  });
  out.a = gang({ bett: bett('a', () => ({ ...imFach(0, 0, t), x: fachMitte(0) + 0.3, y: STALL.boden + KLEIN / 2, z: STALL.z + 0.95 }), KLEIN / 2), wiese: wieseKlein, heim: seit, raus: raus('a', 0) }, t, drin);
  const h = hund(t, z);
  out['!'] = h.z > STALL.z + 2 ? auf(h) : h;
  return out;
}
