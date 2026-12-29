import type { Spot } from '../../contract.ts';
import { clamp, lerp } from '../../core/math.ts';
import type { XZ } from '../../core/path.ts';
import { WACHE } from '../../regions/streichholzwald/feuerwache/plan.ts';
import { floorAt } from '../../world/layout.ts';
import { hölzer } from '../../world/wald.ts';
import { HÜPFER, holt, kopf, lage, wartet } from '../streichholz.ts';
import type { World } from '../world.ts';
import { strömung, type Strömung } from './wege.ts';

/**
 * Nach dem großen Brand hüpfen die müden Funken von selbst herunter und wandern in kleinen Lichterketten schlafen: die südlich vom Gleis in die
 * sieben Laternen an der Hakenwand, die nördlichen in eine Laterne, die dort steht. Wo jeder gerade ist, folgt allein aus Weg und Uhrzeit.
 */
/** Zwei nacheinander kommen mit diesem Abstand an, nach je so vielen ist eine Lücke. So schnell sind sie. */
const FOLGT = 0.14, KETTE = 7, LÜCKE = 0.42, TEMPO = 6;
/** So lange dauert der letzte Hüpfer hinauf in die Laterne. */
const HINAUF = 0.8;
export const SÜD = 7;
const [X, Y, Z] = WACHE;
/** Wo die Laterne im Norden steht */
const NORD: XZ = [-214, -45];
/** Die Laternen: sieben an den freien Haken, eine im Norden. Mitte des Leibs */
export const LATERNEN: readonly Spot[] = [...[0, 1, 2, 3, 5, 6, 7].map((n) => ({ x: X + 4.85 + n * 0.44 + (n > 3 ? 0.02 : 0), y: Y + 1.4, z: Z + 1.88 })), { x: NORD[0], y: floorAt(...NORD) + 1.25, z: NORD[1] }];
/** Vor der Hakenwand, an der Sandkiste vorbei */
const VOR: XZ = [X + 6, Z + 5];

export type Wanderer = { /** Von diesem Holz kam er */ readonly i: number; /** Aufbruch und Ankunft */ readonly ab: number; readonly an: number; /** Nummer der Laterne */ readonly nach: number; /** Der Erste seiner Kette */ readonly vorn: boolean };
type Gang = Wanderer & { readonly pts: readonly XZ[]; readonly lang: readonly number[]; los: boolean };
/** Einer, der gerade unterwegs ist: hüpft von seinem Holz, wandert, oder hüpft in die Laterne; und wie weit er damit ist, 0…1 */
export type Licht = Spot & { readonly wer: Wanderer; readonly tut: 'runter' | 'geht' | 'rauf'; readonly u: number };
export type Lichterketten = {
  /** Macht die Wege fertig, solange es noch brennt */ readonly rüstet: () => void;
  /** Schickt alle los, die noch nicht unterwegs sind. */ readonly plant: (w: World, funken: readonly number[], imNorden: (i: number) => boolean) => void;
  readonly schritt: (w: World) => void; /** So viele sind noch nicht angekommen. */ readonly unterwegs: () => number;
  readonly lichter: (w: World) => Licht[]; /** So viele schlafen in jeder Laterne, null: Es hängen keine da. */ readonly schlafen: () => readonly number[] | null;
  readonly weckt: () => void;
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
  let gänge: Gang[] = [], süd: Strömung | null = null, nord: Strömung | null = null, schläft: number[] | null = null;
  const geplant = new Set<number>(), frühestens = [0, 0];
  const bereit = (n: number): boolean => { süd ??= strömung(VOR); nord ??= strömung(NORD); return süd.rechnet(n) && nord.rechnet(n); };
  return {
    rüstet() { schläft ??= LATERNEN.map(() => 0); bereit(120); },
    plant(w, funken, imNorden) {
      const neue = funken.filter((i) => !geplant.has(i));
      if (!neue.length || !bereit(4000)) return;
      const l = hölzer();
      for (const seite of [0, 1]) {
        const wege = neue.filter((i) => Number(imNorden(i)) === seite).map((i) => {
          const pts = (seite ? nord! : süd!).weg(l[i]!.x, l[i]!.z) ?? [[l[i]!.x, l[i]!.z] as XZ, seite ? NORD : VOR], lang = [0];
          for (let k = 1; k < pts.length; k++) lang.push(lang[k - 1]! + Math.hypot(pts[k]![0] - pts[k - 1]![0], pts[k]![1] - pts[k - 1]![1]));
          return { i, pts, lang, dauer: HÜPFER + lang.at(-1)! / TEMPO + HINAUF };
        }).sort((a, b) => a.dauer - b.dauer);
        let platz = Math.max(frühestens[seite]!, w.time);
        // Der Reihe nach kommen sie an, und weil alle gleich schnell sind, bleibt der Abstand auf dem ganzen gemeinsamen Weg.
        wege.forEach(({ i, pts, lang, dauer }, n) => {
          const vorn = n % KETTE === 0;
          platz = Math.max(platz + FOLGT + (vorn ? LÜCKE : 0), w.time + dauer + 0.8);
          geplant.add(i);
          gänge.push({ i, ab: platz - dauer, an: platz, nach: seite ? SÜD : Math.floor(n / KETTE) % SÜD, vorn, pts, lang, los: false });
        });
        frühestens[seite] = platz;
      }
    },
    schritt(w) {
      if (!gänge.length) return;
      gänge = gänge.filter((g) => {
        if (!g.los && w.time >= g.ab) {
          // Den hat inzwischen einer in seine Laterne geholt, oder es brennt schon wieder.
          if (!wartet(lage(w, g.i))) return geplant.delete(g.i), false;
          g.los = true;
          holt(w, g.i, null, !g.vorn);
        }
        if (w.time < g.an) return true;
        geplant.delete(g.i);
        if (schläft) schläft[g.nach]!++;
        if (g.vorn) w.emit('funke-schläft', g.nach);
        return false;
      });
    },
    unterwegs: () => gänge.length,
    lichter(w) {
      const aus: Licht[] = [];
      for (const g of gänge) {
        if (!g.los) continue;
        const t = w.time - g.ab, s = (t - HÜPFER) * TEMPO, ende = g.lang.at(-1)!, h = kopf(hölzer()[g.i]!), k = lage(w, g.i).rest;
        // Um die Ecken geht es rund.
        let x = 0, z = 0;
        for (const d of [-1.6, 0, 1.6]) { const [a, b] = stelle(g, clamp(s, 0, ende) + d); x += a / 3; z += b / 3; }
        const y = floorAt(x, z) + 0.45 + 0.3 * Math.abs(Math.sin(s * 1.5)), fuß = hölzer()[g.i]!.y, runter = clamp(t / HÜPFER), rauf = clamp((g.an - w.time) / HINAUF);
        if (runter < 1) { const u = runter * runter * (3 - 2 * runter), oben = fuß + (h.y - fuß) * k; aus.push({ wer: g, tut: 'runter', u: runter, x: lerp(h.x, x, u), y: lerp(oben, y, runter) + 4 * runter * (1 - runter) * 1.4, z: lerp(h.z, z, u) }); }
        else if (rauf < 1) { const u = 1 - rauf, q = LATERNEN[g.nach]!; aus.push({ wer: g, tut: 'rauf', u, x: lerp(x, q.x, u), y: lerp(y, q.y, u) + 4 * u * (1 - u) * 1.1, z: lerp(z, q.z, u) }); }
        else aus.push({ wer: g, tut: 'geht', u: 0, x, y, z });
      }
      return aus;
    },
    schlafen: () => schläft,
    weckt() { [gänge, schläft] = [[], null]; geplant.clear(); frühestens.fill(0); },
  };
}
