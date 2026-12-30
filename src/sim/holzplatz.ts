import { clamp, lerp } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { floorAt } from '../world/layout.ts';
import { kleines } from '../regions/streichholzwald/plan.ts';
import { hölzer, landWald } from '../world/wald.ts';
import { LATERNEN, SÜD } from './loeschen/lichterketten.ts';
import { begehbar, wegZu } from './loeschen/wege.ts';

/*
 * Wo der Holzschlitten und der Kran halten, damit ein neues Streichholz Platz hat. Beide laufen in einer Spur: vorn einer an der Leine, dann der
 * Holzschlitten, daran der Kran, den zwei von hinten schieben. Er zieht darum am Loch vorbei, bis der Griff des Holzes neben dem Loch liegt. Reine Rechnung.
 */
/** Von dem, der zieht, bis zur Mitte des Holzschlittens und bis zum Kran, der daran hängt: Dazwischen hat auch das längste Holz Platz. */
export const LEINE = 5.4, KRAN = 13.4;
/** Maße des Holzes wie in tauchen.ts: Hier packt die Klammer, knapp unter dem Kopf, hier liegt es auf dem Schlitten auf. */
export const GRIFF = 5.6, MITTE = 2.9, FUSS = -0.35, SPITZE = 7.6;
/** So weit rechts der Mitte liegen die alten Hölzer auf dem Schlitten. */
export const ALTE = 1;
/** Und so weit links liegen im Mittel die neuen. */
export const NEU = 0.25;
/** Länge eines Glieds vom Zollstock und Höhe des Gelenks, an dem er sitzt */
export const GLIED = 1.6, GELENK = 1.15;

/** Was einzeln im Wald steht und kein Stamm ist, mit seinem Halbmesser. In die Laterne im Norden ziehen nach dem großen Brand die Funken ein. */
const HALB = { abgebrannt: 1.8, 'mützen': 2.2, flamme: 0.6, sonne: 0.6 } as const;
type Hürde = { readonly x: number; readonly z: number; readonly r: number };
const hürden = (): readonly Hürde[] => [{ x: LATERNEN[SÜD]!.x, z: LATERNEN[SÜD]!.z, r: 0.5 }, ...kleines.map((k) => ({ x: k.x, z: k.z, r: HALB[k.art] }))];
type Stamm = { readonly x: number; readonly z: number; readonly r: number; readonly nr: number };
let gitter: Map<string, Stamm[]> | null = null;
const FELD = 12;
/** Alle Stämme in der Nähe */
function stämme(x: number, z: number): readonly Stamm[] {
  if (!gitter) {
    gitter = new Map();
    const alle: Stamm[] = hürden().map((q) => ({ ...q, nr: -1 }));
    const nr = new Map(hölzer().map((h, i) => [`${h.x}/${h.z}`, i]));
    for (const t of landWald()) { const n = nr.get(`${t.x}/${t.z}`) ?? -1; alle.push({ x: t.x, z: t.z, r: (n >= 0 ? 0.24 : 0.5) * t.s, nr: n }); }
    for (const q of alle) {
      const a = Math.floor(q.x / FELD), b = Math.floor(q.z / FELD);
      for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) { const s = `${a + i}/${b + k}`, l = gitter.get(s); if (l) l.push(q); else gitter.set(s, [q]); }
    }
  }
  return gitter.get(`${Math.floor(x / FELD)}/${Math.floor(z / FELD)}`) ?? [];
}
/** Abstand eines Punkts von einer Strecke */
export function zurStrecke(x: number, z: number, [ax, az]: XZ, [bx, bz]: XZ): number {
  const dx = bx - ax, dz = bz - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
  return Math.hypot(x - ax - dx * u, z - az - dz * u);
}
/** Luft zwischen einer Strecke und den Stämmen ringsum, ohne das Holz `ohne` */
export function luft([ax, az]: XZ, [bx, bz]: XZ, ohne = -1): number {
  let d = 9;
  for (const s of stämme((ax + bx) / 2, (az + bz) / 2)) {
    if (ohne >= 0 && s.nr === ohne) continue;
    d = Math.min(d, zurStrecke(s.x, s.z, [ax, az], [bx, bz]) - s.r);
  }
  return d;
}
/** Ein Weg, der mit Abstand an allem vorbeiführt, was einzeln im Wald steht: Mit einem Gespann braucht man dort Platz. Der erste Punkt ist der Start. */
export const umAlles = (pts: readonly XZ[]): XZ[] => hürden().reduce((l, q) => um(l, q), [...pts]);
function um(pts: XZ[], { x, z, r }: Hürde): XZ[] {
  const R = r + 1.9, nah = ([a, b]: XZ): boolean => Math.hypot(a - x, b - z) < R, von = pts.findIndex(nah), bis = pts.findLastIndex(nah);
  // Wer dort anfängt oder hin will, geht gerade.
  if (von < 1 || bis === pts.length - 1) return pts;
  const a = Math.atan2(pts[von - 1]![0] - x, pts[von - 1]![1] - z), um = Math.atan2(pts[bis + 1]![0] - x, pts[bis + 1]![1] - z) - a, kurz = Math.atan2(Math.sin(um), Math.cos(um));
  for (const w of [kurz, kurz - Math.sign(kurz || 1) * 2 * Math.PI]) {
    const n = Math.max(1, Math.ceil(Math.abs(w) / 0.4)), bogen = Array.from({ length: n + 1 }, (_, k): XZ => [x + Math.sin(a + (w * k) / n) * R, z + Math.cos(a + (w * k) / n) * R]);
    if (bogen.every((q) => begehbar(...q))) return [...pts.slice(0, von), ...bogen, ...pts.slice(bis + 1)];
  }
  return pts;
}
/** Punkt einer Spur, `weit` vor ihrem Ende */
export function hinten(spur: readonly XZ[], weit: number): XZ {
  for (let k = spur.length - 1; k > 0; k--) {
    const [ax, az] = spur[k]!, [bx, bz] = spur[k - 1]!, d = Math.hypot(ax - bx, az - bz);
    if (weit <= d) return d ? [lerp(ax, bx, weit / d), lerp(az, bz, weit / d)] : [ax, az];
    weit -= d;
  }
  return spur[0]!;
}
/** Richtung der Spur dort */
export const richtung = (spur: readonly XZ[], weit: number): number => { const [a, b] = hinten(spur, weit - 1.2), [x, z] = hinten(spur, weit + 1.2); return Math.atan2(a - x, b - z); };
export type Platz = {
  /** Weg vom Holz weiter bis zum Halt */ readonly pts: readonly XZ[];
  /** So liegt das Holz dann, und so weit hinter dem Ersten steht der Kran */ readonly ry: number; readonly kran: number;
  /** Hier ist der Griff des Holzes überm Schlitten, und hier steht der Kran. */ readonly an: XZ; readonly k: XZ;
  /** Zwischen den Nachbarn ist kein Durchkommen: Das Holz schwebt an der Klammer über ihre Köpfe und kommt von oben. */ readonly oben: boolean;
  /** Kleinste Luft neben dem liegenden Holz und neben Ausleger und Klammer */ readonly liegt: number; readonly arm: number; readonly glieder: number;
};
/** So hoch hebt die Klammer das Holz: gerade eben vom Boden, oder über alle Köpfe */
export const hub = (oben: boolean, hoch: number): number => (oben ? 11.9 : 0.45 * hoch);
/** Hier packt die Klammer, wenn sie das falsche Ende erwischt. */
export const FALSCH = 0.9;
/** Um so viel steht der Kran tiefer */
const hang = (da: XZ, k: XZ): number => Math.max(0, floorAt(...da) - floorAt(...k));
/** So viele Glieder braucht der Zollstock: bis über das hängende Holz, und bis zum falschen Ende */
const braucht = (hoch: number, oben: boolean, d: number, [fx, fz]: XZ, k: XZ, loch: XZ): number =>
  Math.ceil(Math.max(Math.hypot(GRIFF * hoch + Math.max(3, hub(oben, hoch)) + 2.2 - GELENK + hang(loch, k), d + 0.8), Math.hypot((SPITZE - FALSCH) * 0.72 * hoch + 2.4 - GELENK + hang([fx, fz], k), Math.hypot(fx - k[0], fz - k[1]) + 0.8)) / GLIED);
/** Wo es brennt, und die Zellen, um die man deshalb herumgeht (`loeschen/wege.ts`) */
export type Glut = { readonly orte: readonly XZ[]; readonly zellen: ReadonlySet<number> };
/** So weit bleiben Schlitten und Kran von einer Flamme weg. */
export const ABSEITS = 4.5;
/** Wie weit die nächste Flamme von diesem Gespann weg ist, vom Ersten bis hinter den Kran */
export const zurGlut = (glut: Glut, spur: readonly XZ[], ry: number, kran: number): number => {
  const [x, z] = hinten(spur, LEINE), sx = Math.sin(ry), sz = Math.cos(ry), k = hinten(spur, kran);
  return Math.min(Infinity, ...glut.orte.map(([a, b]) => Math.min(zurStrecke(a, b, [x + sx * 4.2, z + sz * 4.2], [x - sx * 6, z - sz * 6]), Math.hypot(a - k[0], b - k[1]))));
};
/** Wo er rings um dieses Holz halten könnte: der Weg dorthin, die ganze Spur dann und der wievielte Versuch es ist */
export function* halte(i: number, spur: readonly XZ[], ringe: readonly number[], glut?: Glut): Generator<{ readonly l: XZ[]; readonly s: XZ[]; readonly n: number }> {
  const h = hölzer()[i]!, [x, z] = spur.at(-1)!, lieb = Math.atan2(h.x - x, h.z - z);
  for (let n = 0; n < ringe.length * 20; n++) {
    const a = lieb + ((n % 20) * Math.PI) / 10, weit = ringe[Math.floor(n / 20)]!, ziel: XZ = [h.x + Math.sin(a) * weit, h.z + Math.cos(a) * weit];
    if (!begehbar(...ziel)) continue;
    const l = umAlles([[x, z], ...wegZu(x, z, ziel, 1, glut?.zellen)]).slice(1), ende = l.at(-1);
    if (!ende || l.length > 16 || Math.hypot(ende[0] - ziel[0], ende[1] - ziel[1]) > 1.4) continue;
    yield { l, s: [...spur, ...l], n };
  }
}
/** Bester Halt für dieses Holz, wenn man auf `spur` kommt. `auch`: Was er davon vom selben Halt aus erreicht, spart eine Fahrt. */
export function platzFür(i: number, spur: readonly XZ[], auch: readonly number[] = [], glut?: Glut): Platz {
  const h = hölzer()[i]!, loch: XZ = [h.x, h.z];
  let best: Platz | null = null, wert = -Infinity;
  for (const { l, s, n } of halte(i, spur, [6.2, 4.6, 9], glut)) {
    // Erst rings ums Holz. Findet sich dort nichts, auch etwas weiter weg.
    if (n >= (auch.length ? 60 : 40) && best && best.liegt >= 0 && best.arm >= 0) break;
    const [sx, sz] = hinten(s, LEINE), ry0 = richtung(s, LEINE);
    for (let q = -3; q <= 3; q++) {
      const ry = ry0 + q * 0.15, vx = Math.sin(ry), vz = Math.cos(ry), g = (GRIFF - MITTE) * h.hoch, an: XZ = [sx - vx * g, sz - vz * g], weg = Math.hypot(an[0] - h.x, an[1] - h.z);
      const liegt = luft([sx + vx * 3.3 * h.hoch, sz + vz * 3.3 * h.hoch], [sx - vx * 4.8 * h.hoch, sz - vz * 4.8 * h.hoch], i) - 0.3, quer = luft(an, loch, i) - 0.45 * h.s, oben = quer < 0.05;
      const e1 = Math.min(liegt, 0.25) * 8 + Math.min(liegt, 0) * 45 - Math.abs(q) * 0.05 - Math.max(0, weg - 2.5) * 0.35 - (weg < 1.7 ? 3 : 0) - Math.max(0, 2.5 - weg) * 2 - (oben ? 1.6 : 0) - l.length * 0.03
        // Rechts liegen die alten Hölzer: Ist das Loch dort, muss niemand damit über den Schlitten.
        - ((h.z - sz) * Math.sin(ry0) - (h.x - sx) * Math.cos(ry0) < 0.6 ? 2 : 0)
        // Und so nah darf es daran nicht sein, sonst stünde das neue Holz darin.
        - Math.max(0, 1.2 - zurStrecke(h.x, h.z, [sx - vz * ALTE + vx * 2.6, sz + vx * ALTE + vz * 2.6], [sx - vz * ALTE - vx * 2.6, sz + vx * ALTE - vz * 2.6])) * 6
        // Zwischen Loch und neuem Holz muss noch jemand sägen können.
        - Math.max(0, 1.8 - zurStrecke(h.x, h.z, [sx + vz * NEU + vx * 3.3 * h.hoch, sz - vx * NEU + vz * 3.3 * h.hoch], [sx + vz * NEU - vx * 4.8 * h.hoch, sz - vx * NEU - vz * 4.8 * h.hoch])) * 5;
      if (e1 + 2 + 2.5 * auch.length < wert) continue;
      for (const kran of [KRAN, KRAN - 0.8, KRAN + 0.9, KRAN + 1.8]) {
        const k = hinten(s, kran), d = Math.max(Math.hypot(an[0] - k[0], an[1] - k[1]), Math.hypot(h.x - k[0], h.z - k[1]));
        const mitten: XZ = [(an[0] + h.x) / 2, (an[1] + h.z) / 2], arm = Math.min(Math.min(luft(k, an, i), luft(k, loch, i), luft(k, mitten, i)) - 0.12, luft(loch, [h.x + vx * 1.8, h.z + vz * 1.8], i) - 0.3);
        const glieder = braucht(h.hoch, oben, d, [sx + vx * (MITTE - FALSCH) * h.hoch, sz + vz * (MITTE - FALSCH) * h.hoch], k, loch), v = e1 + Math.min(arm, 0.25) * 8 + Math.min(arm, 0) * 45 - (d < 2 ? 3 : 0);
        if (v + 2.5 * auch.length <= wert || (glut?.orte.length && zurGlut(glut, s, ry, kran) < ABSEITS)) continue;
        const p: Platz = { pts: l, ry, kran, an, k, oben, liegt, arm, glieder }, u = v + 2.5 * (liegt > 0 && arm > 0 ? auch.filter((j) => vonHier(p, s, j)).length : 0);
        if (u > wert) (wert = u), (best = p);
      }
    }
  }
  if (best) return best;
  // Gar kein Platz zum Vorbeifahren: Er hält davor, und alles kommt von oben.
  const [sx, sz] = hinten(spur, LEINE), ry = richtung(spur, LEINE), g = (GRIFF - MITTE) * h.hoch, k = hinten(spur, KRAN);
  return { pts: [], ry, kran: KRAN, an: [sx - Math.sin(ry) * g, sz - Math.cos(ry) * g], k, oben: true, liegt: -1, arm: -1, glieder: braucht(h.hoch, true, Math.max(Math.hypot(k[0] - h.x, k[1] - h.z), KRAN - LEINE), [sx + Math.sin(ry) * (MITTE - FALSCH) * h.hoch, sz + Math.cos(ry) * (MITTE - FALSCH) * h.hoch], k, loch) };
}
/** So weit reicht der Kran vom selben Halt aus. */
const REICHT = 11;
/** Kommt er vom selben Halt auch an dieses Holz heran? Dann derselbe Platz mit neuem Ziel, sonst null. */
export function vonHier(p: Platz, spur: readonly XZ[], i: number): Platz | null {
  const h = hölzer()[i]!, loch: XZ = [h.x, h.z], { k, ry } = p, weit = Math.hypot(h.x - k[0], h.z - k[1]);
  if (weit > REICHT || weit < 2) return null;
  const [sx, sz] = hinten(spur, LEINE), vx = Math.sin(ry), vz = Math.cos(ry), g = (GRIFF - MITTE) * h.hoch, an: XZ = [sx - vx * g, sz - vz * g];
  // Neben der Ladung muss noch jemand stehen können, links neben den neuen und rechts neben den alten.
  const neben = (q: number): number => zurStrecke(h.x, h.z, [sx - vz * q + vx * 3.3 * h.hoch, sz + vx * q + vz * 3.3 * h.hoch], [sx - vz * q - vx * 4.8 * h.hoch, sz + vx * q - vz * 4.8 * h.hoch]);
  if (neben(-NEU) < 1.6 || neben(ALTE) < 1.2) return null;
  const oben = luft(an, loch, i) - 0.45 * h.s < 0.05, bis = (q: XZ, f: number): XZ => [lerp(k[0], q[0], f), lerp(k[1], q[1], f)];
  // Hebt er es über die Köpfe, ist auch der Ausleger nach der Hälfte darüber.
  const arm = Math.min(luft(k, bis(an, oben ? 0.5 : 1), i), luft(k, bis(loch, oben ? 0.5 : 1), i)) - 0.12;
  return arm < 0 ? null : { ...p, an, oben, arm, glieder: braucht(h.hoch, oben, Math.max(weit, Math.hypot(an[0] - k[0], an[1] - k[1])), [sx + vx * (MITTE - FALSCH) * h.hoch, sz + vz * (MITTE - FALSCH) * h.hoch], k, loch) };
}
