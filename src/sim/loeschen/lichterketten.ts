import type { Spot } from '../../contract.ts';
import { clamp, lerp } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { WACHE } from '../../regions/streichholzwald/feuerwache/plan.ts';
import { floorAt } from '../../world/layout.ts';
import { holt, schneeplatz } from '../streichholz.ts';
import type { World } from '../world.ts';
import { holzNord, strömung, type Strömung } from './wege.ts';

/**
 * Holt niemand einen müden Funken ab, geht er allein schlafen: südlich vom Gleis in die sieben Laternen an der Hakenwand, im Norden in eine Laterne,
 * die dort steht. Brannte viel, werden daraus von selbst Lichterketten. Wo jeder gerade ist, folgt allein aus Weg und Uhrzeit.
 */
/** So schnell sind sie, und so lange dauert der letzte Hüpfer hinauf in die Laterne. */
const TEMPO = 6, HINAUF = 0.8;
export const SÜD = 7;
const [X, Y, Z] = WACHE;
/** Wo die Laterne im Norden steht */
const NORD: XZ = [-214, -45];
/** Die Laternen: sieben an den freien Haken, eine im Norden. Mitte des Leibs */
export const LATERNEN: readonly Spot[] = [...[0, 1, 2, 3, 5, 6, 7].map((n) => ({ x: X + 4.85 + n * 0.44 + (n > 3 ? 0.02 : 0), y: Y + 1.4, z: Z + 1.88 })), { x: NORD[0], y: floorAt(...NORD) + 1.25, z: NORD[1] }];
/** Vor der Hakenwand, an der Sandkiste vorbei */
const VOR: XZ = [X + 6, Z + 5];

type Gang = { /** Von diesem Holz kam er */ readonly i: number; /** Aufbruch und Ankunft */ readonly ab: number; readonly an: number; /** Nummer der Laterne */ readonly nach: number; readonly pts: readonly XZ[]; readonly lang: readonly number[] };
/** Einer, der gerade unterwegs ist: wandert, oder hüpft in die Laterne, und wie weit er damit ist, 0…1 */
export type Licht = Spot & { readonly i: number; readonly rauf: number };
export type Lichterketten = {
  /** Schickt den Funken dieses Holzes los, sobald die Wege fertig sind. */ readonly schickt: (w: World, i: number) => void;
  readonly schritt: (w: World) => void; readonly lichter: (w: World) => Licht[];
  /** So viele schlafen in jeder Laterne, null: Es hängen keine da. */ readonly schlafen: () => readonly number[] | null;
  /** Es brennt wieder: Die Laternen von neulich sind leer. */ readonly weckt: () => void;
};

function stelle(g: Gang, s: number): XZ {
  const { pts, lang } = g;
  let a = 0, b = lang.length - 1;
  if (s <= 0) return pts[0]!;
  if (s >= lang[b]!) return pts[b]!;
  while (b - a > 1) { const m = (a + b) >> 1; if (lang[m]! <= s) a = m; else b = m; }
  const u = (s - lang[a]!) / (lang[b]! - lang[a]! || 1);
  return [lerp(pts[a]![0], pts[b]![0], u), lerp(pts[a]![1], pts[b]![1], u)];
}

export function lichterketten(): Lichterketten {
  let gänge: Gang[] = [], süd: Strömung | null = null, nord: Strömung | null = null, schläft: number[] | null = null, zählt = 0;
  return {
    schickt(w, i) {
      const p = schneeplatz(i), seite = Number(holzNord(i)), ziel = seite ? (nord ??= strömung(NORD)) : (süd ??= strömung(VOR));
      if (!ziel.rechnet(400)) return;
      const pts: XZ[] = [[p.x, p.z], ...(ziel.weg(p.x, p.z) ?? [seite ? NORD : VOR])], lang = [0];
      for (let k = 1; k < pts.length; k++) lang.push(lang[k - 1]! + Math.hypot(pts[k]![0] - pts[k - 1]![0], pts[k]![1] - pts[k - 1]![1]));
      schläft ??= LATERNEN.map(() => 0);
      gänge.push({ i, ab: w.time, an: w.time + lang.at(-1)! / TEMPO + HINAUF, nach: seite ? SÜD : zählt++ % SÜD, pts, lang });
      holt(w, i, null);
    },
    schritt(w) {
      if (gänge.length) gänge = gänge.filter((g) => w.time < g.an || (schläft![g.nach]!++, w.emit('funke-schläft', g.nach), false));
    },
    lichter: (w) => gänge.map((g) => {
      const s = (w.time - g.ab) * TEMPO, ende = g.lang.at(-1)!, rauf = clamp(1 - (g.an - w.time) / HINAUF), q = LATERNEN[g.nach]!;
      // Um die Ecken geht es rund.
      let x = 0, z = 0;
      for (const d of [-1.6, 0, 1.6]) { const [a, b] = stelle(g, clamp(s, 0, ende) + d); x += a / 3; z += b / 3; }
      const y = floorAt(x, z) + 0.3 + 0.3 * Math.abs(Math.sin(s * 1.5));
      return { i: g.i, rauf, x: lerp(x, q.x, rauf), y: lerp(y, q.y, rauf) + 4 * rauf * (1 - rauf) * 1.1, z: lerp(z, q.z, rauf) };
    }),
    schlafen: () => schläft,
    // Wer noch unterwegs ist, kommt trotzdem an.
    weckt() { schläft = gänge.length ? LATERNEN.map(() => 0) : null; },
  };
}
