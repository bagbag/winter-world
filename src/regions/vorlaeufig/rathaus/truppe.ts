import type { XZ } from '../../../core/path.ts';
import { TAU, clamp, lerp } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Folk } from '../../../view/folk/folk.ts';

/** Leute, die nur das Bild kennt und die eine Szene immer wieder spielen: Sie kommen zu Fuß, spielen, und wenn es dunkel wird oder stürmt, gehen sie zu Fuß wieder. */
export type Truppe = {
  /** Sekunde im Ablauf; null: Sie sind unterwegs oder fort */
  readonly t: number | null;
  /** Sekunden Fußweg bis zu ihrem Platz: 0 da … `weg` fort */
  readonly fern: number;
  readonly geht: boolean;
  /** Nur in dem Bild, in dem sie aufbrechen */
  readonly brichtAuf: boolean;
};
/** Bei Sturm brechen sie sofort auf, sonst erst nach dem Durchgang. `beginn`: bei welcher Sekunde sie nach der Ankunft anfangen. `her`: Fußweg vom Kommen, wenn er kürzer ist als der längste zurück */
export function truppe(dauer: number, weg: number, offen: (w: World) => boolean, beginn: () => number = () => 0, her = weg): (w: World) => Truppe {
  let war: World | null = null, zeit = 0, ab = 0, fern = 0, geht = false;
  return (w) => {
    const dt = w.time - zeit, sturm = w.weather.kind === 'sturm', da = !sturm && offen(w), vorher = geht;
    zeit = w.time;
    if (w !== war || !(dt >= 0 && dt < 0.5)) {
      // Nach einem Zeitsprung sind sie längst da oder längst fort.
      [war, fern, geht, ab] = [w, da ? 0 : weg, !da, w.time - (((w.time % dauer) + dauer) % dauer)];
      return { t: da ? w.time - ab : null, fern, geht, brichtAuf: false };
    }
    if (geht) {
      fern = Math.min(weg, fern + dt);
      if (fern === weg && da) [geht, fern] = [false, her];
    } else if (fern > 0) {
      fern = Math.max(0, fern - dt);
      if (!fern) ab = w.time - beginn();
    } else if (sturm) geht = true;
    else if (w.time - ab >= dauer) {
      if (da) ab += dauer;
      else geht = true;
    }
    return { t: geht || fern ? null : w.time - ab, fern, geht, brichtAuf: geht && !vorher };
  };
}

export type Schritt = { readonly x: number; readonly z: number; readonly heading: number; /** Weg bis zum letzten Punkt */ readonly rest: number };
export const länge = (p: readonly XZ[]): number => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]), 0);
/** Punkt nach `s` Einheiten auf einem Weg, der Blick voraus */
export function entlang(p: readonly XZ[], s: number): Schritt {
  const ganz = länge(p);
  let i = 0, l = 0, r = clamp(s, 0, ganz);
  for (; ; i++) {
    l = Math.hypot(p[i + 1]![0] - p[i]![0], p[i + 1]![1] - p[i]![1]);
    if (r <= l || i === p.length - 2) break;
    r -= l;
  }
  const a = p[i]!, b = p[i + 1]!, k = l ? clamp(r / l) : 0;
  return { x: lerp(a[0], b[0], k), z: lerp(a[1], b[1], k), heading: Math.atan2(b[0] - a[0], b[1] - a[1]) % TAU, rest: ganz - clamp(s, 0, ganz) };
}

/** Zeit und Ort. Mit `hopp` geht es in einem Bogen dieser Höhe dorthin, sonst zu Fuß. */
export type Punkt = readonly [t: number, x: number, z: number, y?: number, hopp?: number];
export type Tun = readonly [von: number, bis: number, pose: string, mood: NonNullable<Folk['mood']>];
export type Rolle = { readonly wege: readonly Punkt[]; readonly tut: readonly Tun[] };
/** Wo jemand zur Sekunde `t` ist. `lauf`: Blick beim Gehen, sonst null; `hopp`: Anteil des Sprungs, sonst 0 */
export function spielt({ wege, tut }: Rolle, t: number): { readonly x: number; readonly y: number; readonly z: number; readonly lauf: number | null; readonly hopp: number; readonly tut: Tun | undefined } {
  const n = wege.findIndex((p) => p[0] > t), i = n < 0 ? wege.length - 1 : Math.max(1, n), a = wege[i - 1]!, b = wege[i]!, k = clamp((t - a[0]) / (b[0] - a[0])), hopp = b[4] ?? 0, dx = b[1] - a[1], dz = b[2] - a[2];
  return { x: lerp(a[1], b[1], k), y: lerp(a[3] ?? 0, b[3] ?? 0, k) + 4 * hopp * k * (1 - k), z: lerp(a[2], b[2], k), lauf: Math.hypot(dx, dz) > 0.05 && k < 1 ? Math.atan2(dx, dz) : null, hopp: hopp ? k : 0, tut: tut.find(([von, bis]) => t >= von && t < bis) };
}
/** So viel Abstand halten sie im Gänsemarsch. */
const ABSTAND = 0.95;
/**
 * Alle unterwegs zwischen ihrem Platz und daheim. Ihre Wege führen über dieselben Punkte: Wer es am nächsten hat, geht zuerst und kommt zuletzt,
 * die anderen warten, bis Platz ist. So läuft niemand durch einen anderen. `da`: steht noch oder schon an seinem Platz.
 * Der Fußweg der Truppe muss für den längsten Weg samt Warten reichen.
 */
export function unterwegs(wege: readonly (readonly XZ[])[], { fern, geht }: Truppe, tempo: number): readonly (Omit<Schritt, 'rest'> & { readonly alpha: number; readonly da: boolean })[] {
  const lang = wege.map(länge), wartet = lang.map(() => 0);
  let frei = 0;
  for (const i of lang.map((_, k) => k).sort((a, b) => lang[a]! - lang[b]! || a - b)) {
    wartet[i] = Math.max(0, frei - lang[i]!);
    frei = lang[i]! + wartet[i]! + ABSTAND;
  }
  return wege.map((weg, i) => {
    const s = Math.max(0, fern * tempo - wartet[i]!), q = entlang(weg, s);
    return { x: q.x, z: q.z, heading: q.heading + (geht ? 0 : Math.PI), alpha: clamp(q.rest / 1.2), da: s === 0 };
  });
}
