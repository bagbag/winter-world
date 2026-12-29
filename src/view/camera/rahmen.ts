/** Mehreres zugleich ins Bild nehmen: Dafür findet die Kamera Richtung, Neigung und Abstand selbst. */
import { TAU, clamp, lerp, short } from '../../core/math.ts';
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
function passt(rand: readonly Point[], { yaw, pitch }: Richtung, { links, rechts, oben, unten, leiste, eng }: Linse, neben: boolean): View {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw), tiefst = Math.min(...rand.map((q) => q.y)) + BODEN, L = links * VOLL, R = rechts * VOLL, B = -LINKS_DER_LEISTE * links / VOLL, U = (neben || eng ? unten : leiste) * VOLL, O = oben * VOLL;
  let l = Infinity, r = -Infinity, bis = -Infinity, u = Infinity, o = -Infinity, tief = 0;
  for (const { x, y, z } of rand) {
    // Rechts, oben und auf die Kamera zu. Mit dem Abstand wächst, was hineinpasst: Das Äußerste an jeder Seite entscheidet.
    const a = x * cy - z * sy, b = y * cp - (x * sy + z * cy) * sp, t = (x * sy + z * cy) * cp + y * sp;
    l = Math.min(l, a - t * L), r = Math.max(r, a + t * R), u = Math.min(u, b - t * U), o = Math.max(o, b + t * O);
    if (neben && y < tiefst) bis = Math.max(bis, a - t * B);
    tief += t / rand.length;
  }
  // Darf die Mitte noch wandern, steht das Motiv in der Mitte des Freien, quer weiter links.
  const auge = Math.max((r - l) / (L + R), (bis - l) / (L - B), (o - u) / (U + O)), a = clamp((l + r + (L - R) * auge) / 2 + (eng ? 0 : (LINKS * (L + R) * (auge - tief)) / 2), Math.max(r - R * auge, bis + B * auge), l + L * auge), b = (u + o + (U - O) * auge) / 2;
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
