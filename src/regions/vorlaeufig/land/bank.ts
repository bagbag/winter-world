import { TAU, approach, clamp, lerp, smooth } from '../../../core/math.ts';
import { aufSitz } from '../../../sim/sitz.ts';
import { HOUR } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';

/**
 * Die Bank, die nicht passt: Eine Zeichnerin malt eine Bank auf den Boden, dann klappt sie aus dem Papier. Erst ist sie winzig, dann steht sie
 * auf dem Kopf, dann ist sie riesig. Bei Sturm passt sie doch: als Dach. Alles hier folgt aus der Uhr der Welt, ohne three.
 * Maße um `BANKORT`, +z zeigt zur Allee.
 */
export const BANKORT = { x: 281, z: 160.4 } as const;
/** Die Bank im Maßstab 1 */
export const BANK1 = { w: 1.6, d: 0.6, sitz: 0.45, h: 1 } as const;
type Runde = { readonly mass: number; readonly kopf: boolean; /** Mitte */ readonly z: number; /** Sekunden: Der erste Strich, die Bank klappt auf, sie klappt zu */ readonly ab: number; readonly auf: number; readonly zu: number };
export const RUNDEN: readonly Runde[] = [
  { mass: 0.34, kopf: false, z: 1.6, ab: 0, auf: 4, zu: 12 },
  { mass: 2, kopf: true, z: 0.5, ab: 14, auf: 19.5, zu: 27 },
  { mass: 4.5, kopf: false, z: 0, ab: 29.5, auf: 38.5, zu: 69 },
];
export const DAUER = 71.5, KLAPPT = 0.9;
const RIESE = RUNDEN[2]!, R = RIESE.mass, SITZT = BANK1.sitz * R, VORN = (BANK1.d / 2) * R;
export type Bankstand = { readonly mass: number; readonly kopf: boolean; readonly z: number; /** Höhe, 0 flach auf dem Papier … 1 steht, beim Aufklappen kurz darüber */ readonly hoch: number; /** Umriss: gezeichnet bis `bis`, schon wieder fort bis `von` */ readonly von: number; readonly bis: number };
const steht: Bankstand = { mass: R, kopf: false, z: RIESE.z, hoch: 1, von: 0, bis: 1 };
/** Federt über das Ziel hinaus und zurück */
const federt = (t: number): number => (t <= 0 ? 0 : 1 - Math.exp(-4.2 * t) * Math.cos(9 * t));
export function bankstand(t: number): Bankstand {
  const r = RUNDEN.findLast((q) => t >= q.ab)!;
  return { mass: r.mass, kopf: r.kopf, z: r.z, hoch: federt(t - r.auf) * (1 - smooth(r.zu, r.zu + 0.6, t)), von: smooth(r.zu + 0.6, r.zu + 1.6, t), bis: clamp((t - r.ab - 0.3) / (r.auf - r.ab - 0.8)) };
}
const tags = (hour: number): boolean => hour > 7.6 && hour < 18.4;
/** Sekunde im Ablauf; `jetzt`, `vorher`, `danach`: Dieser, der vorige und der nächste Durchgang beginnen am Tag. Einer, der am Tag begann, läuft zu Ende. */
function takt(w: World): { readonly t: number; readonly jetzt: boolean; readonly vorher: boolean; readonly danach: boolean } {
  const t = ((w.time % DAUER) + DAUER) % DAUER, von = w.hour - t / HOUR;
  return { t, jetzt: tags(von), vorher: tags(von - DAUER / HOUR), danach: tags(von + DAUER / HOUR) };
}
/** Sekunde im Ablauf; null: Niemand ist da, die große Bank steht. */
export const banklauf = (w: World): number | null => { const { t, jetzt } = takt(w); return jetzt ? t : null; };
/** 0…1: Wie groß die Leute zu sehen sind. Der erste Durchgang des Tages lässt sie kommen, der letzte gehen. */
export function anwesend(w: World): number {
  const { t, jetzt, vorher, danach } = takt(w);
  return jetzt ? Math.min(vorher ? 1 : smooth(0, 1, t), danach ? 1 : smooth(DAUER, DAUER - 1, t)) : 0;
}
export const stürmt = (w: World): boolean => w.weather.kind === 'sturm';
/** Die Bank ohne Sturm. Nachts bleibt die große stehen und klappt erst kurz vor dem ersten Durchgang zu. */
export function bankJetzt(w: World): Bankstand {
  const { t, jetzt, danach } = takt(w);
  if (jetzt) return bankstand(danach ? t : Math.min(t, RIESE.zu));
  return danach && t > RIESE.zu ? bankstand(t) : steht;
}
/** Bringt die gezeigte Bank in `dt` Sekunden zur gewünschten: Eine andere klappt erst zu und wird wegradiert, nie wechselt sie im Stehen. */
export function nähert(ist: Bankstand, soll: Bankstand, dt: number): Bankstand {
  if (ist.mass === soll.mass && ist.kopf === soll.kopf) return { ...soll, hoch: approach(ist.hoch, soll.hoch, 7 * dt), von: approach(ist.von, soll.von, 4 * dt), bis: approach(ist.bis, soll.bis, 4 * dt) };
  const hoch = approach(ist.hoch, 0, 4 * dt), bis = hoch > 0 ? ist.bis : approach(ist.bis, ist.von, 5 * dt);
  return hoch === 0 && bis <= ist.von ? { ...soll, hoch: 0, von: 0, bis: 0 } : { ...ist, hoch, bis };
}
export { steht as RIESENBANK };

/* ------------------------------------------------------------ Zeichnen */
/** Punkt auf dem Umriss, 0…1, vorn rechts beginnend */
export function umriss({ mass, z }: Pick<Bankstand, 'mass' | 'z'>, u: number): readonly [x: number, z: number] {
  const w = BANK1.w * mass, d = BANK1.d * mass, s = clamp(u) * 2 * (w + d);
  return s < w ? [w / 2 - s, z + d / 2] : s < w + d ? [-w / 2, z + d / 2 - (s - w)] : s < 2 * w + d ? [-w / 2 + (s - w - d), z - d / 2] : [w / 2, z - d / 2 + (s - 2 * w - d)];
}
/** Kanten des Umrisses als Anteil des Wegs */
export const KANTEN = [0, BANK1.w, BANK1.w + BANK1.d, 2 * BANK1.w + BANK1.d, 2 * (BANK1.w + BANK1.d)].map((s) => s / (2 * (BANK1.w + BANK1.d)));

/* --------------------------------------------------------------- Leute */
export type Auftritt = { readonly x: number; readonly y: number; readonly z: number; readonly heading: number; readonly pose: string; readonly mood: 'froh' | 'lacht' | 'staunt' };
/** Zeit und Ort. Mit `hopp` geht es im Bogen dorthin. Dazwischen wird gegangen. */
type Punkt = readonly [t: number, x: number, z: number, y?: number, hopp?: number];
type Tun = readonly [von: number, bis: number, pose: string, mood: Auftritt['mood']];
type Rolle = { readonly wege: readonly Punkt[]; readonly tut: readonly Tun[] };
export const KIND = 0.8;
const OBEN = aufSitz(SITZT, KIND), RAND = VORN - 0.12, SPRUNG = VORN + 1;
const kind = (nr: number, x: number, z: number, platz: number, wege: readonly Punkt[], tut: readonly Tun[]): Rolle => {
  // Der Mittlere zuerst, sonst liefe ihm der Linke in den Weg.
  const hinauf = [45.4, 44, 46.6][nr]!, hinab = 64 + nr * 0.7;
  return {
    wege: [[0, x, z], ...wege, [hinauf - 2.6, x, z], [hinauf, platz, SPRUNG], [hinauf + 0.9, platz, RAND, OBEN, 1.1], [hinab, platz, RAND, OBEN], [hinab + 0.8, platz, SPRUNG, 0, 0.5], [hinab + 3.2, x, z], [DAUER, x, z]],
    tut: [...tut, [38.6, 39.9, 'schreck', 'staunt'], [39.9, 41.4, 'hochschau', 'staunt'], [hinauf + 0.9, hinauf + 5.5, 'sitzjubel', 'lacht'], [hinauf + 5.5, 58 + nr, 'sitz', 'froh'], [58 + nr, hinab, 'sitzjubel', 'lacht']],
  };
};
export const KINDER: readonly Rolle[] = [
  // Beugt sich über die winzige Bank
  kind(0, -5.6, 1.3, -2.1, [[4.8, -5.6, 1.3], [7.4, -0.75, 1.75], [11, -0.75, 1.75], [13.6, -5.6, 1.3]], [[7.4, 11, 'beugt', 'staunt'], [20.8, 26, 'lach', 'lacht']]),
  // Sucht an der umgedrehten den Platz zum Sitzen
  kind(1, -4.3, 2.7, 0, [[20.6, -4.3, 2.7], [22.2, -0.3, 1.9], [26.4, -0.3, 1.9], [28.8, -4.3, 2.7]], [[6.4, 11.4, 'lach', 'lacht'], [22.2, 26.4, 'verdutzt', 'staunt']]),
  kind(2, 5.5, 2.7, 2.1, [], [[5.6, 11.8, 'lach', 'lacht'], [20.4, 26.2, 'lach', 'lacht']]),
];
/** Unter der großen Bank, wenn es stürmt: drei Kinder und die Zeichnerin */
export const UNTER: readonly (readonly [x: number, z: number])[] = [[-1.7, 0.5], [-0.6, 0.65], [0.5, 0.5], [1.7, 0.4]];
/** Dorthin geht es von vorn, zwischen den Beinen hindurch. */
export const VORNE = VORN + 0.65;
const blick = (x: number, z: number, zuZ: number): number => Math.atan2(-x, zuZ - z);
export function auftritt({ wege, tut }: Rolle, t: number): Auftritt {
  const i = Math.max(1, wege.findIndex((p) => p[0] > t)), a = wege[i - 1]!, b = wege[i]!, k = clamp((t - a[0]) / (b[0] - a[0])), x = lerp(a[1], b[1], k), z = lerp(a[2], b[2], k), hopp = b[4] ?? 0;
  const y = lerp(a[3] ?? 0, b[3] ?? 0, k) + 4 * hopp * k * (1 - k), geht = Math.hypot(b[1] - a[1], b[2] - a[2]) > 0.05 && k < 1, q = tut.find(([von, bis]) => t >= von && t < bis);
  if (hopp && k > 0) return { x, y, z, heading: b[3] ? Math.PI * (1 - k) : 0, pose: 'jubel', mood: 'lacht' };
  if (geht) return { x, y, z, heading: Math.atan2(b[1] - a[1], b[2] - a[2]), pose: 'geh', mood: 'froh' };
  return { x, y, z, heading: y > 1 ? 0 : blick(x, z, RUNDEN.findLast((r) => t >= r.ab)!.z), pose: q?.[2] ?? 'steh', mood: q?.[3] ?? 'froh' };
}
/** Wo die Zeichnerin wartet, bis alle gelacht haben */
const WARTET = [4.9, 1.1] as const, AB = 0.8;
export type Zeichnerin = Auftritt & { /** Spitze ihres Stifts */ readonly spitze: readonly [x: number, y: number, z: number]; readonly malt: boolean };
/** Sie läuft außen um den Umriss herum, die Spitze immer auf dem Strich. */
export function zeichnerin(t: number): Zeichnerin {
  const r = RUNDEN.findLast((q) => t >= q.ab)!, s = bankstand(t), neben = (u: number): readonly [number, number] => {
    const [px, pz] = umriss(r, u), l = Math.hypot(px, pz - r.z) || 1;
    return [px + (px / l) * AB, pz + ((pz - r.z) / l) * AB];
  };
  const next = RUNDEN[(RUNDEN.indexOf(r) + 1) % RUNDEN.length]!, start = next.ab || DAUER, malt = s.bis < 1;
  const frei = r.auf + 0.2, [ex, ez] = neben(1), her = smooth(frei, frei + 2, t), hin = smooth(start - 2.2, start, t);
  if (malt || t < frei) {
    const [x, z] = neben(s.bis), [px, pz] = umriss(r, s.bis);
    return { x, y: 0, z, heading: Math.atan2(px - x, pz - z), pose: malt && s.bis > 0 ? (r.mass > 1 ? 'renn' : 'geh') : 'steh', mood: 'froh', spitze: [px, 0.05, pz], malt: true };
  }
  const [px, pz] = umriss(next, 0), l = Math.hypot(px, pz - next.z), nx = px + (px / l) * AB, nz = pz + ((pz - next.z) / l) * AB;
  const x = lerp(lerp(ex, WARTET[0], her), nx, hin), z = lerp(lerp(ez, WARTET[1], her), nz, hin), geht = (her > 0 && her < 1) || (hin > 0 && hin < 1);
  const heading = geht ? (hin > 0 ? Math.atan2(nx - WARTET[0], nz - WARTET[1]) : Math.atan2(WARTET[0] - ex, WARTET[1] - ez)) : blick(x, z, r.z);
  return { x, y: 0, z, heading, pose: geht ? 'geh' : 'steh', mood: r === RIESE ? 'lacht' : 'staunt', spitze: [x + Math.sin(heading) * 0.36, geht ? 0.14 : 0.03, z + Math.cos(heading) * 0.36], malt: false };
}
/** Lage einer Kante des Umrisses, soweit sie da ist: Mitte, Länge, Drehung; null: noch oder schon fort */
export function kante(s: Bankstand, i: number): { readonly x: number; readonly z: number; readonly l: number; readonly ry: number } | null {
  const von = Math.max(KANTEN[i]!, s.von), bis = Math.min(KANTEN[i + 1]!, s.bis);
  if (bis - von < 0.002) return null;
  const e = 1e-6, [ax, az] = umriss(s, von + e), [bx, bz] = umriss(s, bis - e);
  return { x: (ax + bx) / 2, z: (az + bz) / 2, l: Math.hypot(bx - ax, bz - az), ry: -Math.atan2(bz - az, bx - ax) % TAU };
}
