import { smooth } from '../../core/math.ts';
import { perWorld } from '../../core/per-world.ts';
import { WACHE } from '../../regions/streichholzwald/feuerwache/plan.ts';
import { SPAN } from '../../regions/streichholzwald/land/lage.ts';
import { szenen, type Szene } from '../../sim/loeschke.ts';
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
/** So lange bleibt die Kamera bei einem Trupp, und so lange auch dann, wenn die gerade weiterzieht; so lange schaut sie von oben, wenn sie nirgends gut sähe; schlechter darf die Sicht nicht sein. */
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
type Einstellung = { readonly wer: Szene['wer'] | null; readonly seit: number; readonly v: View | null; geprüft: number };
const merkt = perWorld('waldblick', (): { szene: Einstellung | null } => ({ szene: null }));
/** Bis hier hinauf reicht eine Flamme über der Mitte ihres Kopfs. */
const FLAMME = 2.6;
const gesicht = (e: { readonly x: number; readonly z: number }): Punkt => ({ x: e.x, y: floorAt(e.x, e.z) + 0.7, z: e.z });
/** Worauf es ankommt: das Holz, die Spitze der Flamme, und wer dort arbeitet, der Erste von Kopf bis Fuß */
function wichtig(w: World, { wer, mit, holz }: Szene): Punkt[] {
  const k = spitze(w, holz);
  return [gesicht(wer), k, { ...k, y: k.y + FLAMME * hölzer()[holz]!.s }, { ...gesicht(wer), y: floorAt(wer.x, wer.z) + 0.1 }, ...mit.slice(0, 1).map(gesicht)];
}
function blickAuf(w: World, q: Szene, dist: number, hoch: boolean, steil: boolean): ReturnType<typeof freierBlick> {
  const punkte = wichtig(w, q), f = punkte[0]!, k = punkte[1]!, oben = punkte[2]!.y;
  return freierBlick(w, { x: (f.x + k.x) / 2, y: f.y * 0.6 + oben * 0.4, z: (f.z + k.z) / 2 }, punkte, 0.3, dist, hoch, REICHT, steil);
}
/** Mitten unter ihnen, dort, wo gerade am meisten los ist, und jedes Mal bei jemand anderem. Steht überall etwas davor, bleibt sie oben. */
function beiIhnen(w: World, da: readonly Szene[], dist: number, hoch: boolean): View | null {
  const m = merkt(w), alt = m.szene;
  if (alt && w.time - alt.seit < (alt.v ? EINSTELLUNG : PAUSE)) {
    if (!alt.v) return null;
    const q = da.find((o) => o.wer === alt.wer);
    // Zieht der Trupp weiter oder steht jetzt etwas davor, sucht sie sich den nächsten.
    if (w.time - alt.seit < KURZ || w.time - alt.geprüft < 1.5) return alt.v;
    alt.geprüft = w.time;
    if (q && güte(alt.v, wichtig(w, q), dinge(w, alt.v.x, alt.v.z, 45), hoch) < 3.5) return alt.v;
  }
  let neu: Einstellung = { wer: null, seit: w.time, v: null, geprüft: w.time }, wert = Infinity;
  // Ist nah heran nirgends Platz, schaut sie von schräg oben zwischen die Stämme.
  for (const steil of [false, true]) if (!neu.v) for (const q of da.filter((o) => da.length < 2 || o.wer !== alt?.wer).slice(0, 5)) {
    const g = blickAuf(w, q, steil ? dist * 1.6 : dist, hoch, steil), gut = g ? g.wert - q.spannend : Infinity;
    if (g && gut < wert) (wert = gut), (neu = { wer: q.wer, seit: w.time, v: g.v, geprüft: w.time });
  }
  return (m.szene = neu).v;
}
/** Von der Wache aus zieht der Blick mit der Welle auf, schaut beim Läuten zu und geht dann mal zu denen, die löschen, mal hoch über alles. */
export function überWald(w: World, hoch: boolean): View {
  const t = Math.max(0, alle(w) ?? 0), l = szenen(w), [x, y, z] = WACHE, weit = hoch ? 1.35 : 1, auf = smooth(1, 11, t);
  if (t > WELLE && l.some((q) => q.tat === 'läutet')) return { x: x + 4.5, y: y + 2.6, z, yaw: -0.1, pitch: 0.12, dist: 15 };
  // Je Holz einer, das Spannendste zuerst. Wer noch unterwegs ist, wird nicht verfolgt.
  const da = l.filter((q, n) => q.holz >= 0 && q.tat !== 'rennt' && q.tat !== 'baut' && q.tat !== 'bringt' && l.findIndex((o) => o.holz === q.holz) === n).sort((p, q) => q.spannend - p.spannend);
  const nah = t > WELLE + 15 && da.length && (t - WELLE - 15) % (2 * EINSTELLUNG + 9) < 2 * EINSTELLUNG ? beiIhnen(w, da, 21 * weit, hoch) : null;
  return nah ?? { x: x + 26 * auf, y: 5, z: z + 6 * auf, yaw: 0.25, pitch: 0.2 + 0.16 * auf, dist: (44 + 96 * auf) * weit };
}
