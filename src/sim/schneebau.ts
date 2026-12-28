import { clamp, smooth } from '../core/math.ts';
import { perWorld } from '../core/per-world.ts';
import type { Spot } from '../contract.ts';
import { heightAt } from '../world/layout.ts';
import type { World } from './world.ts';

/*
 * Der Schneemann zum Selberbauen: Neben dem großen liegt ein Haufen, und jeder Schneeball darauf lässt ihn wachsen, erst Bauch, dann Mitte, dann Kopf.
 * Ist er fertig, kommen Möhre, Schal und Hut dazu. Einen halben Tag später, oder sobald jemand noch einen bauen will, niest er und ist wieder ein Haufen; der nächste sieht anders aus.
 * Dahinter steht ein Pfosten mit einer Glocke und einem Häuschen: Eiszapfen klingen, und der Schnee rutscht vom Dach.
 * Ohne Schneeball geschieht nichts. Gespeichert wird nur, wie weit der Schneemann ist (sim/save.ts).
 */
export const HAUFEN = { x: 8.6, z: 73 } as const, PFOSTEN = { x: 8.55, z: 72.15, arm: 0.85, hoch: 2.12 } as const;
/** So viele Schneebälle braucht er. */
export const FERTIG = 7;
/** Halbmesser von Bauch, Mitte und Kopf nach so vielen Schneebällen */
const BAUCH = [0, 0.27, 0.37, 0.47], MITTE = [0, 0, 0, 0, 0.23, 0.34], KOPF = [0, 0, 0, 0, 0, 0, 0.17, 0.26];
/** Sekunden: So lange steht er, dann niest er und fällt zusammen. */
const STEHT = 330;
export const NIEST = 2.8;
/** Sekunden nach dem letzten Schneeball, zu denen etwas an seinem Platz ist */
export const KOMMT = { nase: 2.9, schal: 3.7, hut: 5.4, fertig: 5.8 } as const;
/** Der Schnee auf dem Dach: wann er unten ankommt, wann er vom Hut geschüttelt wird, wann neuer liegt */
const DACH = { unten: 0.75, ab: 3.4, neu: 14 } as const;

export type Bau = { /** Schneebälle bisher */ n: number; /** Der wievielte Schneemann, ab 0; danach richtet sich, wie er aussieht */ nr: number; /** Wann er fertig wurde */ fertig: number | null; /** Letzter Schneeball auf ihn */ stoß: number };
type Stand = Bau & { /** Wann zuletzt jemand auf dem Platz war */ gast: number; glocke: number; eis: number; rutsch: number };
const buch = perWorld('schneebau', (): Stand => ({ n: 0, nr: 0, fertig: null, stoß: -Infinity, gast: -Infinity, glocke: -Infinity, eis: -Infinity, rutsch: -Infinity }));
const seit = (w: World, t: number): number => Math.min(1e4, w.time - t);

function stand(w: World): Stand {
  const b = buch(w);
  if (b.fertig !== null && w.time - b.fertig > STEHT + NIEST) Object.assign(b, { n: 0, nr: b.nr + 1, fertig: null, stoß: -Infinity });
  return b;
}
export function bau(w: World): Readonly<Bau> & { /** Sekunden, seit er fertig ist, sonst −1 */ readonly da: number; /** Sekunden, seit er niest, sonst −1 */ readonly niest: number } {
  const b = stand(w), da = b.fertig === null ? -1 : w.time - b.fertig;
  return { n: b.n, nr: b.nr, fertig: b.fertig, stoß: b.stoß, da, niest: da > STEHT ? da - STEHT : -1 };
}
/** „Noch einen!“: Er winkt, niest gleich und macht dem nächsten Platz. Erst, wenn er ganz fertig ist. */
export function nochEinen(w: World): boolean {
  const { da, niest } = bau(w);
  if (da < KOMMT.fertig || niest >= 0) return false;
  buch(w).fertig = w.time - STEHT - 0.001;
  return true;
}
/** Der Platz meldet sich in jedem Bild. Nur dann stehen die beiden Kinder da und tragen etwas herbei. */
export function dabei(w: World): void {
  buch(w).gast = w.time;
}
export const geholfen = (w: World): boolean => w.time - buch(w).gast < 0.5;
/** Halbmesser und Mitten seiner drei Kugeln über dem Boden. Wächst weich und ein wenig über das Ziel hinaus. */
export function kugeln(w: World): readonly { readonly r: number; readonly y: number }[] {
  const { n, stoß, niest } = bau(w), t = seit(w, stoß), u = clamp(t / 0.45), k = u * u * (3 - 2 * u) + 0.22 * Math.sin(u * Math.PI) * (1 - u) * 2, fällt = niest < 0 ? 1 : 1 - smooth(1.5, 2.3, niest);
  const [a, b, c] = [BAUCH, MITTE, KOPF].map((m) => { const vor = m[Math.min(Math.max(0, n - 1), m.length - 1)]!, jetzt = m[Math.min(n, m.length - 1)]!; return (vor + (jetzt - vor) * k) * fällt; }) as [number, number, number];
  const y0 = a * 0.86, y1 = y0 + a * 0.78 + b * 0.62, y2 = y1 + b * 0.74 + c * 0.7;
  return [{ r: a, y: y0 }, { r: b, y: y1 }, { r: c, y: y2 }];
}
/** Wie weit etwas zu ihm unterwegs ist: 0 noch nicht da, 1 an seinem Platz. `ab` ist die Ankunft, der Sprung dorthin dauert 0,4 s. */
export const sprung = (da: number, ab: number): number => clamp((da - ab + 0.4) / 0.4);

const boden = (p: { readonly x: number; readonly z: number }): number => heightAt(p.x, p.z);
export const haufen = (): Spot => ({ x: HAUFEN.x, y: boden(HAUFEN), z: HAUFEN.z });
export const glocke = (): Spot => ({ x: PFOSTEN.x - PFOSTEN.arm, y: boden(PFOSTEN) + PFOSTEN.hoch - 0.36, z: PFOSTEN.z });
export const häuschen = (): Spot => ({ x: PFOSTEN.x + PFOSTEN.arm, y: boden(PFOSTEN) + PFOSTEN.hoch + 0.12, z: PFOSTEN.z });

/** Ein Schneeball ist hier gelandet. Rückgabe: was er bewirkt hat; `haufen` gilt auch knapp daneben. */
export function landet(w: World, at: Spot): 'glocke' | 'eis' | 'dach' | 'wächst' | 'fertig' | 'wackelt' | null {
  const b = stand(w), nah = (p: Spot): number => Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z);
  if (nah(glocke()) < 0.45) return (b.glocke = w.time), 'glocke';
  if (nah(häuschen()) < 0.5) {
    b.eis = w.time;
    if (w.time - b.rutsch < DACH.neu) return 'eis';
    b.rutsch = w.time;
    return 'dach';
  }
  const f = haufen();
  if (Math.hypot(at.x - f.x, at.z - f.z) > 1.1 || at.y > f.y + 2.3 || bau(w).niest >= 0) return null;
  b.stoß = w.time;
  if (b.fertig !== null) return 'wackelt';
  if (++b.n < FERTIG) return 'wächst';
  b.fertig = w.time;
  return 'fertig';
}
/** Glocke und Häuschen, in Sekunden seit dem letzten Treffer. `dach`: Der Schnee liegt oben (0 … 1), `fällt`: Weg vom Dach auf den Hut, `kopf`: so viel liegt auf dem Hut */
export function pfosten(w: World): { readonly glocke: number; readonly eis: number; readonly dach: number; readonly fällt: number; readonly kopf: number } {
  const b = stand(w), t = seit(w, b.rutsch);
  return { glocke: seit(w, b.glocke), eis: seit(w, b.eis), dach: t < DACH.unten ? 0 : smooth(DACH.neu - 5, DACH.neu, t), fällt: t < DACH.unten ? t / DACH.unten : -1, kopf: t < DACH.unten ? 0 : 1 - smooth(DACH.ab, DACH.ab + 0.35, t) };
}

export type SavedBau = { readonly n: number; readonly nr: number; /** Sekunden, seit er fertig ist */ readonly da?: number };
/** null: Noch nie wurde ein Schneeball geworfen. */
export function merke(w: World): SavedBau | null {
  const { n, nr, da } = bau(w);
  return n || nr ? { n, nr, ...(da >= 0 && { da }) } : null;
}
/** Setzt fort, was gespeichert war. Unsinn wird übergangen: Dann liegt dort der Haufen. */
export function setzeFort(w: World, raw: unknown): void {
  if (typeof raw !== 'object' || raw === null) return;
  const { n, nr, da } = raw as Record<string, unknown>, ganz = (v: unknown, most: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= most;
  if (!ganz(n, FERTIG) || !ganz(nr, 1e6) || (n === FERTIG) !== (typeof da === 'number' && da >= 0 && da <= STEHT + NIEST)) return;
  Object.assign(buch(w), { n, nr, fertig: n === FERTIG ? w.time - (da as number) : null });
}

/** Zwei Kinder helfen. Ihre Plätze neben dem Haufen, und wohin sie laufen, um etwas zu holen */
const HELFER = [{ x: -0.92, z: 0.3, weg: [-2.7, -0.1] }, { x: 0.9, z: -0.05, weg: [2.8, 0.25] }] as const;
type Gang = { readonly wer: 0 | 1; readonly was: 'nase' | 'schal' | 'hut'; readonly los: number };
const GÄNGE: readonly Gang[] = [{ wer: 0, was: 'nase', los: 0.7 }, { wer: 1, was: 'schal', los: 1.2 }, { wer: 0, was: 'hut', los: 3.1 }];
/** Wo ein Helfer gerade ist, von der Mitte des Haufens aus; `da`: Sekunden, seit der Schneemann fertig ist, oder −1. `hin`: Richtung, in die er läuft; `trägt`: was er bringt */
export function helfer(da: number, wer: 0 | 1): { readonly x: number; readonly z: number; readonly hin: number | null; readonly trägt: Gang['was'] | null } {
  const { x, z, weg } = HELFER[wer], g = GÄNGE.findLast((q) => q.wer === wer && da > q.los && da < KOMMT[q.was]);
  if (!g) return { x, z, hin: null, trägt: null };
  // Hin und her in gleicher Zeit, vor dem Sprung steht er still.
  const u = clamp((da - g.los) / (KOMMT[g.was] - 0.4 - g.los)), k = 1 - Math.abs(2 * u - 1), dx = weg[0] - x, dz = weg[1] - z;
  return { x: x + dx * k, z: z + dz * k, hin: u >= 1 ? null : Math.atan2(u < 0.5 ? dx : -dx, u < 0.5 ? dz : -dz), trägt: u >= 0.5 ? g.was : null };
}
