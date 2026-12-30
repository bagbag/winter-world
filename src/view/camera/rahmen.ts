/** Mehreres zugleich ins Bild nehmen: Dafür findet die Kamera Richtung, Neigung und Abstand selbst. */
import { TAU, clamp, lerp, short } from '../../core/math.ts';
import type { Umriss } from '../../contract.ts';
import type { View } from './arc.ts';
import type { Sight, Solid } from './sight.ts';
import type { Point } from './subjects.ts';

/** Wie weit man von der Bildmitte aus nach jeder Seite sieht, je Einheit Abstand, ohne was die Bedienung verdeckt. `leiste`: so weit nach unten nur über der Leiste, die rechts der Mitte liegt. `eng`: hochkant */
export type Linse = { readonly links: number; readonly rechts: number; readonly oben: number; readonly unten: number; readonly leiste: number; readonly eng: boolean };
/** `neben`: Quer steht, was am Boden ist, 1 neben der Leiste, 0 über ihr. Dazwischen wechselt sie gerade. */
export type Richtung = { readonly yaw: number; readonly pitch: number; readonly neben?: number };
/** Was ins Bild soll und was man davon sehen muss. `eigen`: Dieser Körper gehört dazu und verdeckt es nicht (`Solid.of`). */
export type Motiv = {
  /** Alles dazwischen liegt im Bild. */ readonly rand: readonly Point[];
  /** Was gleich noch dazukommt: Danach sucht sie sich ihren Platz, damit sie sich dafür nicht mehr drehen muss. */ readonly bald: readonly Point[];
  /** Das hier soll frei sein, das Wichtigste zuerst. */ readonly frei: readonly (Point & { readonly eigen?: string })[];
  /** Um wen es geht. Wechselt er, fliegt die Kamera hinüber. */ readonly wer: object;
  /** Was hier im Weg sein kann und die Kamera sonst nicht kennt, auch auf dem Flug `von` dort hierher */ readonly davor: (von?: Point) => Iterable<Solid>;
  /** Die Hauptfigur und wohin sie schaut: Man will ihr Gesicht sehen, und sie soll groß sein. */ readonly held: Point & { readonly heading: number };
};
/** So viel vom freien Bild wird genutzt. Quer ist daneben Platz: Da rückt das Motiv um `LINKS` halbe Bildbreiten neben die Bedienung, die rechts unten liegt. */
const VOLL = 0.94, LINKS = 0.22;
/** Bis hierher reicht quer die Leiste. */
const LINKS_DER_LEISTE = -0.12;
/** So weit bleibt sie von Wänden und Dächern weg. */
const BAU = 2;
/** Zur Wahl stehende Neigungen */
const NEIGT = [-0.36, -0.31, -0.26, -0.21, -0.16, -0.1, -0.05, 0.1, 0.28, 0.46, 0.66] as const, RINGSUM = 24;

/** Der nächste Blick aus dieser Richtung, in den alles hineinpasst. Quer geht das auf zwei Arten: über der Leiste, oder größer, und was am Boden ist, links neben ihr. */
export function fasst(rand: readonly Point[], r: Richtung, linse: Linse): View {
  const k = linse.eng ? 0 : r.neben ?? 0;
  if (k === 0 || k === 1) return passt(rand, r, linse, k === 1);
  const a = passt(rand, r, linse, false), b = passt(rand, r, linse, true);
  return { ...a, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), dist: lerp(a.dist, b.dist, k) };
}
/** So hoch über dem Tiefsten kann die Leiste noch etwas verdecken. */
const BODEN = 2;
/** `voll`: So viel vom freien Bild darf es füllen. `links`: So weit rückt es quer aus der Mitte. `abstand`: So nah darf sie höchstens heran, und so weit geht sie für die Breite höchstens weg; was dann zu breit ist, ragt zu beiden Seiten gleich weit hinaus. Die Höhe passt immer hinein. */
type Art = { readonly voll: number; readonly links: number; readonly abstand: Abstand };
export type Abstand = readonly [nah: number, fern: number];
const NAH_DRAN: Art = { voll: VOLL, links: LINKS, abstand: [0, Infinity] };
function passt(rand: readonly Point[], { yaw, pitch }: Richtung, { links, rechts, oben, unten, leiste, eng }: Linse, neben: boolean, art = NAH_DRAN): View {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw), tiefst = Math.min(...rand.map((q) => q.y)) + BODEN, L = links * art.voll, R = rechts * art.voll, B = -LINKS_DER_LEISTE * links / art.voll, U = (neben || eng ? unten : leiste) * art.voll, O = oben * art.voll;
  let l = Infinity, r = -Infinity, bis = -Infinity, u = Infinity, o = -Infinity, tief = 0;
  for (const { x, y, z } of rand) {
    // Rechts, oben und auf die Kamera zu. Mit dem Abstand wächst, was hineinpasst: Das Äußerste an jeder Seite entscheidet.
    const a = x * cy - z * sy, b = y * cp - (x * sy + z * cy) * sp, t = (x * sy + z * cy) * cp + y * sp;
    l = Math.min(l, a - t * L), r = Math.max(r, a + t * R), u = Math.min(u, b - t * U), o = Math.max(o, b + t * O);
    if (neben && y < tiefst) bis = Math.max(bis, a - t * B);
    tief += t / rand.length;
  }
  // Darf die Mitte noch wandern, steht das Motiv in der Mitte des Freien, quer weiter links.
  const [nah, fern] = art.abstand, auge = Math.max(Math.min(Math.max((r - l) / (L + R), (bis - l) / (L - B)), tief + fern), (o - u) / (U + O), tief + nah), mitte = (l + r + (L - R) * auge) / 2, von = Math.max(r - R * auge, bis + B * auge), hin = l + L * auge;
  const a = von > hin ? mitte : clamp(mitte + (eng ? 0 : (art.links * (L + R) * (auge - tief)) / 2), von, hin), b = (u + o + (U - O) * auge) / 2;
  return { x: a * cy - b * sp * sy + tief * cp * sy, y: b * cp + tief * sp, z: -a * sy - b * sp * cy + tief * cp * cy, yaw, pitch, dist: auge - tief };
}
/** Ein Punkt im freien Bild im Abstand `k`: -1 bis 1 von links nach rechts und von unten nach oben */
const rand = (l: Linse, u: number, o: number, k: number): readonly [number, number] => [u * (u < 0 ? l.links : l.rechts) * k, o * (o < 0 ? l.unten : l.oben) * k];
/** Wie viel vom Motiv man so sieht, 0 bis 1. Ein Bau, der dicht vor der Kamera ins Bild ragt, kostet davon ein Viertel. */
export function sichtbar(s: Sight, m: Motiv, v: View, linse: Linse): number {
  const cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), x = v.x + sy * cp * v.dist, y = v.y + sp * v.dist, z = v.z + cy * cp * v.dist;
  if (s.crowded(x, y, z, 0.6, 1) || s.amBau(x, y, z, BAU)) return 0;
  let n = 0, alle = 0;
  m.frei.forEach((q, i) => {
    const wert = 1 / (i + 1);
    alle += wert;
    // Auch wer frei steht, muss im Bild sein, und über der Leiste nicht nur mit dem Kopf.
    const tief = v.dist - ((q.x - v.x) * sy + (q.z - v.z) * cy) * cp - (q.y - v.y) * sp, a = (q.x - v.x) * cy - (q.z - v.z) * sy, b = (q.y - v.y) * cp - ((q.x - v.x) * sy + (q.z - v.z) * cy) * sp;
    if (a > -linse.links * tief && a < linse.rechts * tief && b > (linse.eng || a < LINKS_DER_LEISTE * linse.links * tief ? -linse.unten * tief : 0.8 - linse.leiste * tief) && b < linse.oben * tief && s.clear(x, y, z, q.x, q.y, q.z, q.eigen, 0.985)) n += wert;
  });
  const ragt = [3, 5].some((k) => [-0.7, 0, 0.7].some((u) => [-0.6, 0.1].some((o) => {
    const [a, b] = rand(linse, u, o, k);
    return s.amBau(x - sy * cp * k + a * cy - b * sp * sy, y - sp * k + b * cp, z - cy * cp * k - a * sy - b * sp * cy, 0.5);
  })));
  return (n / alle) * (ragt ? 0.75 : 1);
}
/** Wie viel vom Bild offen ist. Was der Kamera dicht vor der Nase steht, macht aus jedem Bild ein halbes. */
function offen(s: Sight, v: View, linse: Linse): number {
  const cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
  let n = 0;
  for (const u of [-0.8, -0.4, 0, 0.4, 0.8]) for (const o of [-0.75, -0.3, 0.2, 0.7]) {
    const [a, b] = rand(linse, u, o, v.dist);
    if (s.clear(v.x + sy * cp * v.dist, v.y + sp * v.dist, v.z + cy * cp * v.dist, v.x + a * cy - b * sp * sy, v.y + b * cp, v.z - a * sy - b * sp * cy, undefined, 0.7)) n++;
  }
  return n / 20;
}
/** Ab so viel sieht man alles, worauf es ankommt. */
export const GENUG = 0.8;
/** Ab diesem Anteil an der Bildhöhe ist die Hauptfigur groß genug. */
const GROSS = 0.08;
/** 1, wenn die Hauptfigur in dieser Entfernung groß genug ist, sonst weniger */
const größe = (cp: number, tief: number, linse: Linse): number => Math.min(1, (1.3 * cp) / ((linse.oben + linse.unten) * tief) / GROSS);
/** Wie weit weg der Punkt vor der Kamera liegt */
const tiefe = (v: View, q: Point): number => { const cp = Math.cos(v.pitch); return v.dist - ((q.x - v.x) * Math.sin(v.yaw) * cp + (q.y - v.y) * Math.sin(v.pitch) + (q.z - v.z) * Math.cos(v.yaw) * cp); };
/** Wie schön es von hier aussieht, jetzt und gleich: frei, groß und mit Gesicht */
function güte(s: Sight, m: Motiv, r: Richtung, linse: Linse): number {
  const v = fasst(m.bald, r, linse), jetzt = fasst(m.rand, r, linse), { held: h } = m, cp = Math.cos(v.pitch), tief = tiefe(v, h);
  const frei = sichtbar(s, m, v, linse), luft = offen(s, v, linse), rechts = ((h.x - v.x) * Math.cos(v.yaw) - (h.z - v.z) * Math.sin(v.yaw)) / (tief * linse.rechts);
  // Quer schaut sie von oben erst, wenn unten nichts frei ist: Von dort wirken Menschen klein. Rechts unten liegt die Bedienung.
  const tiefer = linse.eng ? 0 : (r.pitch < 0.12 && frei > 0.8 && luft > 0.6 ? 1.5 : 0) - (rechts > -0.05 ? 0.4 : 0);
  return (frei * größe(cp, tief, linse) >= GENUG ? 1 : 0) + tiefer + 2 * frei + 0.45 * (luft + offen(s, jetzt, linse)) + Math.min(2.9, (26 * cp) / ((linse.oben + linse.unten) * tief)) + 0.12 * Math.min(0.6, Math.cos(v.yaw - h.heading));
}
/** Wie gut man es von der besten Stelle aus sähe, 0 bis 1: frei und groß genug. Gröber als `schönste`, dafür schnell genug, um vieles zu vergleichen */
export function aussicht(s: Sight, m: Motiv, linse: Linse): number {
  let best = 0;
  for (const pitch of [-0.26, -0.1, 0.1, 0.46]) for (let i = 0; i < RINGSUM / 2 && best < 0.95; i++) for (const neben of linse.eng ? [0] : [1, 0]) {
    const v = fasst(m.bald, { yaw: (i * TAU * 2) / RINGSUM, pitch, neben }, linse), groß = größe(Math.cos(pitch), tiefe(v, m.held), linse);
    if (groß > best) best = Math.max(best, groß * sichtbar(s, m, v, linse));
  }
  return best;
}
/** Wie lange auf dem Schwenk dorthin etwas im Weg ist, in Sekunden. An einem Bau vorbei soll er gar nicht führen. */
function versperrt(s: Sight, m: Motiv, linse: Linse, von: Richtung, zu: Richtung): number {
  let zuLang = 0;
  for (let r = von, i = 0; i < 40 && Math.abs(short(zu.yaw - r.yaw)) + Math.abs(zu.pitch - r.pitch) > 0.1; i++) {
    r = wendet(r, zu, 0.17);
    const frei = sichtbar(s, m, fasst(m.rand, r, linse), linse);
    zuLang += frei ? 0.17 * (1 - frei) : 1;
  }
  return zuLang;
}
/** Von überall ringsum die schönste Richtung. `jetzt`: Von hier aus zählt jeder Schwenk als Nachteil, am meisten einer, auf dem man nichts sieht. */
export function schönste(s: Sight, m: Motiv, linse: Linse, jetzt: Richtung | null): Richtung {
  const wahl: { r: Richtung; n: number }[] = [];
  for (const pitch of NEIGT) for (let i = 0; i < RINGSUM; i++) {
    const um = { yaw: (jetzt?.yaw ?? 0) + (i * TAU) / RINGSUM, pitch }, r = { ...um, neben: !linse.eng && fasst(m.bald, { ...um, neben: 1 }, linse).dist < fasst(m.bald, um, linse).dist ? 1 : 0 };
    wahl.push({ r, n: güte(s, m, r, linse) - (jetzt ? Math.abs(short(r.yaw - jetzt.yaw)) * 0.16 : 0) });
  }
  wahl.sort((a, b) => b.n - a.n);
  if (!jetzt) return wahl[0]!.r;
  let best = -Infinity, aus = jetzt;
  for (const { r, n } of wahl) {
    if (n <= best) break;
    const k = n - 0.7 * versperrt(s, m, linse, jetzt, r);
    if (k > best) (best = k), (aus = r);
  }
  return aus;
}
/** Ein Stück Weg zu dieser Richtung, höchstens so schnell */
export const wendet = (von: Richtung, zu: Richtung, dt: number): Richtung => ({ yaw: von.yaw + clamp(short(zu.yaw - von.yaw) * 1.3, -0.75, 0.75) * dt, pitch: von.pitch + clamp((zu.pitch - von.pitch) * 1.3, -0.4, 0.4) * dt, neben: lerp(von.neben ?? 0, zu.neben ?? 0, Math.min(1, 1.3 * dt)) });

/* ----------------------------------------------------- Ankunft an einem Ort */
/** Ringsum bleibt Luft, und die Hauptsache steht in der Mitte des Freien. */
const ORT = { voll: 0.9, links: 0 } as const;
/** Zur Wahl stehende Abweichungen vom Wunsch. Zur Seite geht sie lieber als nach oben: Von oben sieht man nur Dächer. */
const SEITE = [0, 0.13, 0.26, 0.39, 0.52, 0.65, 0.8].flatMap((a) => (a ? [a, -a] : [a])), NEIGE = [0, -0.08, -0.16, 0.1, 0.2, 0.3] as const, FLACH = 0.1, STEIL = 0.85;
/** Was so nah an der Hauptsache steht, gehört zu ihr: Vordach, Geländer, Schornstein. */
const RAND = 0.6;
const ausUmriss = (u: Umriss, a: number, y: number, b: number): Point => { const c = Math.cos(u.ry), s = Math.sin(u.ry), p = (a * u.w) / 2, q = (b * u.d) / 2; return { x: u.x + p * c + q * s, y: u.y0 + (u.y1 - u.y0) * y, z: u.z - p * s + q * c }; };
/** Die Hauptsache im freien Teil des Bilds, aus dieser Richtung */
export function zeigt(ganz: Umriss, r: Richtung, abstand: Abstand, linse: Linse): View {
  const u = linse.eng ? { ...ganz, ...ganz.hochkant } : ganz;
  return passt([-1, 1].flatMap((a) => [0, 1].flatMap((y) => [-1, 1].map((b) => ausUmriss(u, a, y, b)))), r, linse, false, { ...ORT, abstand });
}
/** Wie viel von der Hauptsache man von hier frei sieht, 0 bis 1. Gepeilt wird auf ihre Seiten, und nur, was vor ihr steht, verdeckt sie: sie selbst nie. */
export function unverdeckt(s: Sight, u: Umriss, { x, y, z }: Point): number {
  const c = Math.cos(u.ry), n = Math.sin(u.ry), h = u.y1 - u.y0, lx = (x - u.x) * c - (z - u.z) * n, lz = (x - u.x) * n + (z - u.z) * c;
  let frei = 0, alle = 0;
  const seite = (wert: number, punkt: (p: number, q: number) => Point): void => {
    // Ganz unten verdeckt schon der Schnee vor der Schwelle.
    if (wert > 0) for (const p of [-0.8, 0, 0.8]) for (const q of [-0.5, 0.15, 0.8]) {
      const t = punkt(p, q);
      alle += wert;
      if (s.clear(x, y, z, t.x, t.y, t.z, undefined, trittEin(u, h, lx, y, lz, t, c, n))) frei += wert;
    }
  };
  // Eine Seite zählt, so groß sie von hier aussieht.
  if (Math.abs(lz) > u.d / 2) seite((u.w * h * (Math.abs(lz) - u.d / 2)) / Math.hypot(lx, lz), (p, q) => ausUmriss(u, p, (q + 1) / 2, Math.sign(lz)));
  if (Math.abs(lx) > u.w / 2) seite((u.d * h * (Math.abs(lx) - u.w / 2)) / Math.hypot(lx, lz), (p, q) => ausUmriss(u, Math.sign(lx), (q + 1) / 2, p));
  if (y > u.y1) seite((u.w * u.d * (y - u.y1)) / Math.hypot(lx, lz, y - u.y1), (p, q) => ausUmriss(u, p, 1, q));
  return alle ? frei / alle : 1;
}
/** Nach welchem Anteil des Wegs zum Punkt `t` der Blick den Umriss samt Rand erreicht */
function trittEin(u: Umriss, h: number, lx: number, y: number, lz: number, t: Point, c: number, n: number): number {
  const tx = (t.x - u.x) * c - (t.z - u.z) * n, tz = (t.x - u.x) * n + (t.z - u.z) * c, mitte = u.y0 + h / 2;
  let ein = 0;
  for (const [a, b, r] of [[lx, tx, u.w / 2], [y - mitte, t.y - mitte, h / 2], [lz, tz, u.d / 2]] as const) if (Math.abs(a) > r + RAND) ein = Math.max(ein, (Math.abs(a) - r - RAND) / Math.abs(a - b));
  return ein;
}
/** Wo man ankommt, wenn man hierher reist: von vorn, die Hauptsache ganz im Bild und nichts davor. Nur wenn etwas davorsteht, geht die Kamera zur Seite oder ändert die Neigung, so wenig wie nötig. */
export function ankunft(s: Sight, u: Umriss, wunsch: Richtung, abstand: Abstand, linse: Linse): View {
  let best = Infinity, aus = zeigt(u, wunsch, abstand, linse);
  for (const q of NEIGE) for (const a of SEITE) {
    const pitch = clamp(wunsch.pitch + q, FLACH, Math.max(STEIL, wunsch.pitch)), ab = 0.3 * Math.abs(a) + 0.5 * Math.abs(q);
    if (ab >= best) continue;
    const v = zeigt(u, { yaw: wunsch.yaw + a, pitch }, abstand, linse), k = Math.cos(pitch) * v.dist, auge = { x: v.x + Math.sin(v.yaw) * k, y: v.y + Math.sin(pitch) * v.dist, z: v.z + Math.cos(v.yaw) * k };
    const n = ab + 2 * (1 - unverdeckt(s, u, auge)) + 0.25 * (1 - offen(s, v, linse)) + (s.crowded(auge.x, auge.y, auge.z, 0.6, 1) || s.amBau(auge.x, auge.y, auge.z, BAU) ? 3 : 0);
    if (n < best) (best = n), (aus = v);
  }
  return aus;
}
