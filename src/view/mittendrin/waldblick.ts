import { smooth } from '../../core/math.ts';
import { perWorld } from '../../core/per-world.ts';
import { WACHE } from '../../regions/streichholzwald/feuerwache/plan.ts';
import { SPAN } from '../../regions/streichholzwald/land/lage.ts';
import type { Szene } from '../../sim/loeschen/grossbrand.ts';
import { löscherSeit, sein } from '../../sim/loeschen/kerzenloescher.ts';
import { funkenzug, großerBrand } from '../../sim/loeschke.ts';
import { WELLE, alle, lage, spitze } from '../../sim/streichholz.ts';
import type { World } from '../../sim/world.ts';
import { floorAt, houses, inRect } from '../../world/layout.ts';
import { KOPF, hölzer, landWald } from '../../world/wald.ts';
import type { View } from '../camera/arc.ts';

/** Halbe Bildhöhe je Einheit Abstand, bei 32 Grad */
const HALB = Math.tan((16 * Math.PI) / 180);
/** Etwas, das im Weg stehen kann: aufrecht, so breit und so hoch */
type Ding = { readonly x: number; readonly z: number; readonly breit: number; readonly unten: number; readonly oben: number; /** So weit reicht noch eine Flamme darüber */ readonly flamme: number };
type Punkt = { readonly x: number; readonly y: number; readonly z: number };
function dinge(w: World, x: number, z: number, weit: number): Ding[] {
  const nah = (q: { readonly x: number; readonly z: number }): boolean => Math.hypot(q.x - x, q.z - z) < weit, [wx, wy, wz] = WACHE;
  return [
    ...hölzer().flatMap((h, i) => { const l = nah(h) && lage(w, i); return l ? [{ x: h.x, z: h.z, breit: 0.4 * h.s, unten: h.y, oben: h.y + (KOPF * l.rest + 0.7) * h.hoch, flamme: l.stufe === 3 ? 2 * h.s : l.funke ? 0.8 * h.s : 0 }] : []; }),
    ...[
    ...landWald().filter((b) => b.kind !== 'streichholz' && b.kind !== 'muetzenholz' && nah(b)).map((b) => ({ x: b.x, z: b.z, breit: 1.1 * b.s, unten: floorAt(b.x, b.z), oben: floorAt(b.x, b.z) + 4.6 * b.s })),
    ...houses.filter(nah).map((h) => ({ x: h.x, z: h.z, breit: Math.max(h.w, h.d) / 2, unten: h.y, oben: h.y + 7 })),
    ...[{ x: SPAN.x, z: SPAN.z, breit: SPAN.r + 3.5, unten: 0, oben: 40 }, { x: wx, z: wz, breit: 3, unten: wy, oben: wy + 16 }, { x: wx + 6.4, z: wz + 1.5, breit: 2.1, unten: wy, oben: wy + 2.8 }].filter(nah),
    ].map((q) => ({ ...q, flamme: 0 })),
  ];
}
/** Wie schlecht man von hier aus alle `punkte` sieht: 0 ist frei. Was verdeckt ist oder aus dem Bild ragt, zählt viel, und ein Stamm dicht vor der Kamera, je breiter er im Bild ist. */
function güte(v: View, punkte: readonly Punkt[], im: readonly Ding[], hoch: boolean, grenze = Infinity): number {
  const cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), ex = v.x + sy * cp * v.dist, ey = v.y + sp * v.dist, ez = v.z + cy * cp * v.dist, breit = hoch ? 0.5 : 1.6;
  if (ey < floorAt(ex, ez) + 1.5 || houses.some((h) => inRect(h, ex, ez, 1.5) && ey < h.y + 9)) return 99;
  // Rechts und oben im Bild, beides von -1 bis 1, und wie weit weg
  const bild = (x: number, y: number, z: number): readonly [number, number, number] => {
    const dx = x - ex, dy = y - ey, dz = z - ez, t = -(dx * sy * cp + dy * sp + dz * cy * cp), k = Math.max(0.1, t) * HALB;
    return [(dx * cy - dz * sy) / k / breit, (-dx * sy * sp + dy * cp - dz * cy * sp) / k, t];
  };
  const ziele = punkte.map((q) => bild(q.x, q.y, q.z));
  let n = 0;
  for (const [a, b] of ziele) n += (Math.max(0, Math.abs(a) - 0.75) + Math.max(0, b - 0.84) + Math.max(0, -0.5 - b)) * 12;
  for (const q of im) {
    if (n > grenze) return n;
    const [a, oben, t] = bild(q.x, q.oben, q.z);
    if (t < -2) continue;
    if (t < 3 && Math.hypot(q.x - ex, q.z - ez) < q.breit + 1.5) n += 6;
    if (t < 0.5) continue;
    const unten = bild(q.x, q.unten, q.z)[1], b = q.breit / (t * HALB * breit);
    if (Math.abs(a) - b > 1 || unten > 1 || oben < -1) continue;
    for (const [zx, zy, zt] of ziele) if (t < zt - 0.6 && Math.abs(a - zx) < b + 0.03 && zy > unten && zy < oben) n += 2;
    // Von unten herein darf etwas ragen, durchs Bild nicht. Ganz am Rand stört es halb so viel.
    const nah = t < v.dist * 0.75, spitz = oben + q.flamme / (t * HALB), rand = Math.abs(a) > 0.6 ? 0.5 : 1;
    if (nah && oben > -0.35) n += rand * b * 14 * Math.min(1, (oben + 0.35) * 2);
    // Eine Flamme dicht vor der Kamera wäre riesig, und eine beim Trupp soll nicht abgeschnitten sein.
    if (q.flamme && nah && spitz > -0.95) n += rand * (q.flamme / (t * HALB)) * 2.5;
    else if (q.flamme && t < v.dist * 1.3 && spitz > 1 && oben < 1.3) n += 0.2 * rand;
  }
  return n;
}
/** So lange bleibt die Kamera bei einer Kolonne, und so lange auch dann, wenn die gerade weiterzieht; so lange schaut sie von oben, wenn sie nirgends gut sähe; schlechter darf die Sicht nicht sein. */
const EINSTELLUNG = 11, KURZ = 6.5, PAUSE = 6, REICHT = 2.3;
/** Der freieste Blick auf diese Stelle, `null`: Von überall steht etwas im Weg. */
function freierBlick(w: World, m: Punkt, punkte: readonly Punkt[], lieb: number, dist: number, hoch: boolean, reicht = REICHT, steil = false): { readonly v: View; readonly wert: number } | null {
  const im = dinge(w, m.x, m.z, 45);
  let gut: { v: View; wert: number } | null = null, best = reicht;
  for (let n = -12; n <= 12; n++) for (const pitch of steil ? [0.6, 0.75] : [0.2, 0.32, 0.46]) for (const weit of [0.85, 1, 1.2]) {
    const v = { ...m, yaw: lieb + n * 0.25, pitch, dist: dist * weit }, wert = güte(v, punkte, im, hoch, best) + Math.abs(n) * 0.03 + (weit - 0.85) * 0.8 + (pitch - 0.2) * 0.8;
    if (wert < best) gut = { v, wert }, (best = wert);
  }
  return gut;
}
type Einstellung = { readonly chef: Szene['chef'] | null; readonly seit: number; readonly v: View | null; geprüft: number };
const merkt = perWorld('waldblick', (): { szene: Einstellung | null; schluss: { holz: number; v: View } | null; zug: number } => ({ szene: null, schluss: null, zug: -Infinity }));
/** Bis hier hinauf reicht eine Flamme über der Mitte ihres Kopfs. */
const FLAMME = 2.6;
const gesicht = (e: { readonly x: number; readonly z: number }): Punkt => ({ x: e.x, y: floorAt(e.x, e.z) + 0.7, z: e.z });
/** Worauf es ankommt: das Holz, die Spitze der Flamme, und der Chef mit seinem Nachbarn von Kopf bis Fuß */
function wichtig(w: World, { chef, neben, holz }: Szene): Punkt[] {
  const k = spitze(w, holz);
  return [gesicht(chef), k, { ...k, y: k.y + FLAMME * hölzer()[holz]!.s }, { ...gesicht(chef), y: floorAt(chef.x, chef.z) + 0.1 }, ...(neben ? [gesicht(neben)] : [])];
}
function blickAuf(w: World, q: Szene, dist: number, hoch: boolean, steil: boolean): ReturnType<typeof freierBlick> {
  const punkte = wichtig(w, q), f = punkte[0]!, k = punkte[1]!, oben = punkte[2]!.y;
  return freierBlick(w, { x: (f.x + k.x) / 2, y: f.y * 0.6 + oben * 0.4, z: (f.z + k.z) / 2 }, punkte, 0.3, dist, hoch, REICHT, steil);
}
/** Mitten unter ihnen: bei einer Kolonne, die man gut sieht, am liebsten mit Schlauch, und jedes Mal bei einer anderen. Steht überall etwas davor, bleibt sie oben. */
function beiIhnen(w: World, szenen: readonly Szene[], dist: number, hoch: boolean): View | null {
  const m = merkt(w), alt = m.szene;
  if (alt && w.time - alt.seit < (alt.v ? EINSTELLUNG : PAUSE)) {
    if (!alt.v) return null;
    const da = szenen.find((q) => q.chef === alt.chef);
    // Zieht der Trupp weiter oder steht jetzt etwas davor, sucht sie sich den nächsten.
    if (w.time - alt.seit < KURZ || w.time - alt.geprüft < 1.5) return alt.v;
    alt.geprüft = w.time;
    if (da && güte(alt.v, wichtig(w, da), dinge(w, alt.v.x, alt.v.z, 45), hoch) < 3.5) return alt.v;
  }
  let neu: Einstellung = { chef: null, seit: w.time, v: null, geprüft: w.time }, wert = Infinity;
  // Ist nah heran nirgends Platz, schaut sie von schräg oben zwischen die Stämme.
  for (const steil of [false, true]) if (!neu.v) for (const q of [...szenen].sort((a, b) => Number(b.spritzt) - Number(a.spritzt) || Number(b.löscht) - Number(a.löscht)).slice(0, 5)) {
    if (q.chef === alt?.chef && szenen.length > 1) continue;
    // Wer noch viel vor sich hat, bleibt auch noch eine Weile hier.
    const g = q.rest > 1 || !q.löscht ? blickAuf(w, q, steil ? dist * 1.6 : dist, hoch, steil) : null, gut = g ? g.wert - (q.spritzt ? 1 : 0) - Math.min(q.rest, 6) * 0.25 : Infinity;
    if (g && gut < wert) (wert = gut), (neu = { chef: q.chef, seit: w.time, v: g.v, geprüft: w.time });
  }
  return (m.szene = neu).v;
}
/** So lange nach dem Losfahren geht der Blick wieder nah heran, zum müden Funken. */
const NAH_AB = 7.4;
/** Von der Wache aus zieht der Blick mit der Welle auf, schaut Löschke beim Läuten zu, geht dann mal zu denen, die löschen, mal hoch über alles, sieht den Lichterketten nach bis zu ihren Haken, und bleibt zuletzt bei dem einen Holz, um das sich alle versammeln. */
export function überWald(w: World, hoch: boolean): View {
  const t = Math.max(0, alle(w) ?? 0), b = großerBrand(w), [x, y, z] = WACHE, weit = hoch ? 1.35 : 1;
  const m = merkt(w), auf = smooth(1, 11, t), oben = { x: x + 26 * auf, y: 5, z: z + 6 * auf, yaw: 0.25, pitch: 0.2 + 0.16 * auf, dist: (44 + 96 * auf) * weit };
  if (b?.letztes) {
    const { holz } = b.letztes, h = hölzer()[holz]!, k = spitze(w, holz), ob = k.y + 1.6 * h.s, vorn = [-0.7, 0, 0.7].map((a) => gesicht({ x: h.x + Math.sin(0.6 + a) * 3.8, z: h.z + Math.cos(0.6 + a) * 3.8 }));
    // Der Kerzenlöscher kommt vom Turm: Man sieht beide, bis er sich wieder gehoben hat. Dann geht es von derselben Seite nah heran.
    if (lage(w, holz).stufe === 3 || löscherSeit(w) < NAH_AB) return { x: x + 8.6, y: y + (hoch ? 7 : 10), z: z - 1, yaw: 0.35, pitch: 0.1, dist: hoch ? 60 : 41 };
    if (holz === sein() && alle(w) !== null) return { x: h.x + 0.6, y: h.y + 6, z: h.z + 1, yaw: 0.45, pitch: 0.12, dist: 24 };
    if (m.schluss?.holz !== holz) m.schluss = { holz, v: freierBlick(w, { x: h.x + 0.8, y: (h.y + ob) / 2, z: h.z + 1.2 }, [...vorn, { ...k, y: ob }], 0.6, 23 * weit, hoch, Infinity)!.v };
    return m.schluss.v;
  }
  m.schluss = null;
  // Die Lichter ziehen los: erst alle von oben, dann an der Wache, wo sie zu Bett gehen, dann noch einmal von oben.
  if (b && funkenzug(w).unterwegs()) {
    if (m.zug < 0) m.zug = w.time;
    const seit = w.time - m.zug;
    return seit > 20 && seit < 38 ? { x: x + 5, y: y + 2.6, z: z + 4, yaw: 0.12, pitch: 0.17, dist: 21 * weit } : oben;
  }
  m.zug = -Infinity;
  if (b?.läutet && t > WELLE) return { x: x + 4.5, y: y + 2.6, z, yaw: -0.1, pitch: 0.12, dist: 15 };
  // Erst einmal alles von oben, dann ein paar bei denen, die löschen, und wieder hinauf. Beim Mützenverteilen sieht man von oben mehr.
  const da = b?.szenen.some((q) => q.löscht) && t > WELLE + 15 && (t - WELLE - 15) % (2 * EINSTELLUNG + 9) < 2 * EINSTELLUNG ? beiIhnen(w, b.szenen, 21 * weit, hoch) : null;
  if (da) return da;
  return oben;
}
