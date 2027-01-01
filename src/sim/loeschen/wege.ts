import { damp } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { SPRITZENWAGEN } from '../../regions/streichholzwald/feuerwache/plan.ts';
import { LATERNEN, TAFELN } from '../../regions/streichholzwald/land/lage.ts';
import { kleines } from '../../regions/streichholzwald/plan.ts';
import { floorAt, houses, inRect } from '../../world/layout.ts';
import { ring } from '../../world/table/network.ts';
import { hölzer, landWald } from '../../world/wald.ts';
import { built } from '../meet.ts';
import type { Person } from '../people.ts';
import type { World } from '../world.ts';

/** Wie Löschende quer durch den Streichholzwald rennen, um Stämme, Häuser und Gleise herum. */
export const ZELLE = 1.25, X0 = -382, Z0 = -78, SPALTEN = Math.ceil(266 / ZELLE), REIHEN = Math.ceil(156 / ZELLE);
export const zelle = (x: number, z: number): number => {
  const a = Math.floor((x - X0) / ZELLE), b = Math.floor((z - Z0) / ZELLE);
  return a < 0 || b < 0 || a >= SPALTEN || b >= REIHEN ? -1 : b * SPALTEN + a;
};
const mitte = (i: number): XZ => [X0 + ((i % SPALTEN) + 0.5) * ZELLE, Z0 + (Math.floor(i / SPALTEN) + 0.5) * ZELLE];
/** So weit vom abgebrannten Stamm hält man Abstand, damit der Zaun nicht im Weg ist. */
const ZAUN = 2.2;
/** 0 noch nicht gefragt, 1 versperrt, 2 frei. Gefragt wird nur, wohin wirklich jemand läuft. */
let art: Uint8Array | null = null;
/** Häuser, die in dieses Feld ragen: Nur sie können eine Zelle versperren. */
const hier = houses.filter((h) => { const r = (h.w + h.d) / 2 + 1; return h.x > X0 - r && h.x < X0 + SPALTEN * ZELLE + r && h.z > Z0 - r && h.z < Z0 + REIHEN * ZELLE + r; });
function frei(i: number): boolean {
  if (!art) {
    art = new Uint8Array(SPALTEN * REIHEN);
    const zu = (x: number, z: number): void => { const k = zelle(x, z); if (k >= 0) art![k] = 1; };
    for (const t of [...landWald(), ...LATERNEN]) zu(t.x, t.z);
    // Schilder und die Mützenleine stehen quer: Auch an ihren Enden läuft niemand hindurch.
    const quer = (x: number, z: number, ry: number, b: number): void => { for (let u = -b; u <= b + 0.01; u += b / 4) zu(x + Math.cos(ry) * u, z - Math.sin(ry) * u); };
    quer(SPRITZENWAGEN.x, SPRITZENWAGEN.z, 0, 0.8);
    for (const [x, z, ry] of TAFELN) quer(x, z, ry, 0.8);
    for (const q of kleines) {
      if (q.art !== 'abgebrannt') quer(q.x, q.z, q.ry, q.art === 'mützen' ? 2 : 0.5);
      // Rundum steht ein Zaun.
      else for (let k = 0; k < art.length; k++) { const [x, z] = mitte(k); if (Math.hypot(x - q.x, z - q.z) < ZAUN) art[k] = 1; }
    }
  }
  if (art[i]) return art[i] === 2;
  const [x, z] = mitte(i);
  // Übers Gleis läuft niemand. Was dahinter brennt, löscht er mit einem weiten Wurf.
  const zu = built(x, z, 0.4) || hier.some((h) => inRect(h, x, z, 0.5)) || ring.nearest(x, z).d < 2.2
    || Math.abs(floorAt(x + 0.6, z) - floorAt(x - 0.6, z)) > 1.1 || Math.abs(floorAt(x, z + 0.6) - floorAt(x, z - 0.6)) > 1.1;
  art[i] = zu ? 1 : 2;
  return !zu;
}
/** Ob hier jemand stehen kann */
export const begehbar = (x: number, z: number): boolean => { const i = zelle(x, z); return i >= 0 && frei(i); };
/** Er sieht sich den Wald von Anfang an Stück für Stück an, je Schritt höchstens so viele Zellen. Sonst stockte das Bild, wenn jemand loslaufen soll. */
let gesehen = 0;
export function siehtSichUm(zellen: number): void {
  for (let n = 0; n < zellen && gesehen < SPALTEN * REIHEN; n++) frei(gesehen++);
}
const RUNDUM = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
/** So viele Zellen sieht er sich höchstens an. */
const SUCHT = 3000;
/** Weg von hier bis auf `nah` an ein Ziel, sonst so nah heran, wie es geht. `meidet`: Diese Zellen betritt er nicht. Steht er schon darin, darf er hinaus. */
export function wegZu(x: number, z: number, [zx, zz]: XZ, nah: number, meidet?: ReadonlySet<number>): XZ[] {
  const von = zelle(x, z);
  if (von < 0) return [];
  const rest = (i: number): number => { const [a, b] = mitte(i); return Math.hypot(a - zx, b - zz); };
  const her = new Map<number, number>([[von, -1]]), lang = new Map<number, number>([[von, 0]]), fertig = new Set<number>();
  // Fächer nach Weg plus Luftlinie: Der kürzeste Weg wird zuerst zu Ende gesucht.
  const f0 = rest(von), fächer: number[][] = [[von]];
  let best = von, nächst = f0;
  suche: for (let f = 0; f < fächer.length; f++) for (const i of fächer[f] ?? []) {
    if (fertig.has(i)) continue;
    fertig.add(i);
    const r = rest(i), d = lang.get(i)!;
    if (r < nächst) [nächst, best] = [r, i];
    if (r < nah || fertig.size > SUCHT) break suche;
    for (const [a, b] of RUNDUM) {
      const s = (i % SPALTEN) + a, n = i + b * SPALTEN + a;
      if (s < 0 || s >= SPALTEN || n < 0 || n >= SPALTEN * REIHEN || fertig.has(n) || !frei(n)) continue;
      if (a && b && (!frei(i + a) || !frei(i + b * SPALTEN))) continue;
      if (meidet?.has(n) && !meidet.has(i)) continue;
      const l = d + (a && b ? 1.4142 : 1) * ZELLE;
      if (l >= (lang.get(n) ?? Infinity) - 1e-6) continue;
      lang.set(n, l);
      her.set(n, i);
      (fächer[Math.max(f, Math.floor((l + rest(n) - f0) / ZELLE) + 1)] ??= []).push(n);
    }
  }
  const pts: XZ[] = [];
  for (let k = best; k !== von; k = her.get(k)!) pts.push(mitte(k));
  return pts.reverse();
}

/** Alle Wege zu einem Ziel auf einmal: Wo sie sich treffen, gehen sie gemeinsam weiter. Wird Stück für Stück gerechnet, damit das Bild nicht stockt. */
export type Strömung = { /** Rechnet höchstens `n` Zellen weiter. true: fertig */ readonly rechnet: (n: number) => boolean; /** Von hier zum Ziel, das erste Stück notfalls quer hinüber. null: Hier führt keiner hin. */ readonly weg: (x: number, z: number) => XZ[] | null };
export function strömung([zx, zz]: XZ): Strömung {
  const lang = new Float32Array(SPALTEN * REIHEN).fill(Infinity), her = new Int32Array(SPALTEN * REIHEN).fill(-1), fertig = new Uint8Array(SPALTEN * REIHEN), fächer: number[][] = [];
  const um = (x: number, z: number, passt: (i: number) => boolean): number => {
    let best = -1, wert = Infinity;
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const i = zelle(x + a * ZELLE, z + b * ZELLE), d = a * a + b * b; if (i >= 0 && d < wert && passt(i)) [best, wert] = [i, d]; }
    return best;
  };
  const start = um(zx, zz, frei);
  let f = 0, da = start < 0;
  if (!da) lang[start] = 0, fächer.push([start]);
  return {
    rechnet(n) {
      while (!da && n > 0) {
        const i = fächer[f]?.pop();
        if (i === undefined) { da = ++f > fächer.length; continue; }
        if (fertig[i]) continue;
        fertig[i] = 1;
        n--;
        for (const [a, b] of RUNDUM) {
          const s = (i % SPALTEN) + a, k = i + b * SPALTEN + a;
          if (s < 0 || s >= SPALTEN || k < 0 || k >= SPALTEN * REIHEN || fertig[k] || !frei(k) || (a && b && (!frei(i + a) || !frei(i + b * SPALTEN)))) continue;
          const l = lang[i]! + (a && b ? 1.4142 : 1) * ZELLE;
          if (l >= lang[k]! - 1e-4) continue;
          lang[k] = l;
          her[k] = i;
          (fächer[Math.floor(l / ZELLE)] ??= []).push(k);
        }
      }
      return da;
    },
    weg(x, z) {
      const pts: XZ[] = [];
      for (let k = um(x, z, (i) => lang[i]! < Infinity); k >= 0; k = her[k]!) pts.push(mitte(k));
      return pts.length ? pts : null;
    },
  };
}

/** Ein Weg und wie weit man auf ihm schon ist */
export type Lauf = { pts: XZ[]; i: number };
/** true: angekommen */
export const laufen = (e: Person, f: Lauf, dt: number, tempo: number): boolean => {
  let rest = (e.speed = damp(e.speed, tempo, 8, dt)) * dt;
  for (; f.i < f.pts.length; f.i++) {
    const [zx, zz] = f.pts[f.i]!, dx = zx - e.x, dz = zz - e.z, d = Math.hypot(dx, dz);
    if (d > 1e-3) e.goal = Math.atan2(dx, dz);
    if (d > rest) {
      e.x += (dx / d) * rest;
      e.z += (dz / d) * rest;
      e.pose = 'geh';
      e.rush = tempo > 2;
      return false;
    }
    e.x = zx;
    e.z = zz;
    rest -= d;
  }
  e.speed = 0;
  e.rush = false;
  return true;
};
const LAUF = 6.2, RENNT = 12;
/** Je weiter es ist, desto schneller rennt er: Niemand soll lange auf ihn warten. */
export const eilt = (f: Lauf): number => Math.min(RENNT, Math.max(LAUF, ((f.pts.length - f.i) * ZELLE) / 5));

/** Wo die Straßen in den Wald kommen. Das Gleis teilt ihn: Zwei führen in den Norden, eines in den Süden. */
const TORE = { nord: [[-117.6, -5], [-187.9, -76]], süd: [[-234.9, 76]] } as const satisfies Record<string, readonly XZ[]>;
/** Liegt das innerhalb der Gleisrunde? */
const imRing = (x: number, z: number): boolean => {
  const { xs, zs, n } = ring;
  let drin = false;
  for (let i = 0, k = n - 1; i < n; k = i++) if (zs[i]! > z !== zs[k]! > z && x < ((xs[k]! - xs[i]!) * (z - zs[i]!)) / (zs[k]! - zs[i]!) + xs[i]!) drin = !drin;
  return drin;
};
const INNEN = imRing(...TORE.nord[1]);
/** Nördlich vom Gleis? Hinüber kommt im Wald niemand. */
export const imNorden = (x: number, z: number): boolean => imRing(x, z) === INNEN;
const nördlich = new Map<number, boolean>();
/** Dasselbe für ein Holz. Hölzer wandern nicht, einmal nachsehen reicht. */
export const holzNord = (i: number): boolean => { let n = nördlich.get(i); if (n === undefined) { const h = hölzer()[i]!; nördlich.set(i, (n = imNorden(h.x, h.z))); } return n; };
/** Wer aus den Orten ringsum kommen kann, die Nächsten zuerst. Von überall nur ein paar, und niemand, den man gerade ansieht. */
export const vonFern = (w: World, frei: (e: Person) => boolean): Person[] => {
  const [gx, gz] = TORE.nord[0];
  return w.people.list.filter((e) => e.kind !== 'kind' && !e.pet && zelle(e.x, e.z) < 0 && e.id % 3 && (e.inside || Math.hypot(e.x - w.viewer.x, e.z - w.viewer.z) > 60) && frei(e)).sort((a, b) => Math.hypot(a.x - gx, a.z - gz) - Math.hypot(b.x - gx, b.z - gz));
};
/** Platz Nummer `n` nebeneinander in einem Tor */
const imTor = ([x, z]: XZ, nord: boolean, n: number): XZ => [x + (nord ? 0 : n * 1.1), z + (nord ? n * 1.1 : 0)];
/** Durch welches Tor man zu diesem Holz kommt, als Nummer `n` */
export const tor = ({ x, z }: { readonly x: number; readonly z: number }, n: number): XZ => {
  const nord = imNorden(x, z), weit = (t: XZ): number => Math.hypot(t[0] - x, t[1] - z);
  return imTor([...(nord ? TORE.nord : TORE.süd)].sort((a, b) => weit(a) - weit(b))[0]!, nord, (n % 3) - 1);
};
