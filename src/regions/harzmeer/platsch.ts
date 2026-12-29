/** Was im Harzmeer landet: Ein Schneeball zieht Ringe, und ein Fisch schaut nach. Nichts davon wird gespeichert. */
import type { Spot } from '../../contract.ts';
import type { XZ } from '../../core/path.ts';
import { perWorld } from '../../core/per-world.ts';
import type { World } from '../../sim/world.ts';
import { floorAt } from '../../world/layout.ts';
import { BUBBLE, SEA } from '../../world/table/shapes.ts';
import { BECKEN } from './eiskante/masse.ts';
import { FLOTTE } from './flotte.ts';
import { BRIDGE } from './masse.ts';
import { wal } from './wal.ts';

/** `zeit` in `w.time`: Dann taucht er auf. `fängt`: Er bringt den Schneeball auf der Nase mit. */
export type Sprung = { readonly zeit: number; readonly von: XZ; readonly nach: XZ; readonly fängt: boolean };
export type Platsch = { readonly zeit: number; readonly at: XZ; readonly sprung: Sprung | null; /** Welcher Fisch springt */ readonly fisch: number };
export const FISCHE = 3, SPRUNG_DAUER = 1.05;
/** So lange laufen Ringe */
export const RING_DAUER = 3.4;
const NEUGIER = 0.75, WEITE = 3.4, WAL_HÖRT = 12;
const buch = perWorld('platsch', () => ({ mal: 0, gruß: -Infinity, liste: [] as Platsch[] }));

/** Freies, tiefes Wasser: kein Steg, kein Ufer, keine Scholle, kein Schwimmbecken der Pinguine, nicht vor einem Boot */
function tief(w: World, [x, z]: XZ): boolean {
  return floorAt(x, z) < SEA.level - 0.8 && z > 79 && z < 204 && Math.abs(z - BRIDGE.z) > 5 && Math.hypot(x - BUBBLE.x, z - BUBBLE.z) > BUBBLE.r + 1 && Math.hypot(x - BECKEN.at[0], z - BECKEN.at[1]) > BECKEN.r && FLOTTE.every(({ linie, lang }) => { const f = linie.wo(w); return Math.hypot(x - f.x, z - f.z) > 6 + lang / 2; });
}
/** Quer am Schneeball vorbei, reihum aus einer anderen Richtung */
function sprung(w: World, [x, z]: XZ, zeit: number, mal: number): Sprung | null {
  for (let i = 0; i < 8; i++) {
    const a = mal * 2.4 + (i * Math.PI) / 4, s = Math.sin(a), c = Math.cos(a), an = (l: number): XZ => [x + s * l + c * 0.9, z + c * l - s * 0.9];
    if ([-0.5, 0, 0.5].every((l) => tief(w, an(l * WEITE * 1.3)))) return { zeit, von: an(-WEITE / 2), nach: an(WEITE / 2), fängt: mal % 4 === 0 };
  }
  return null;
}
export const imMeer = ({ x, y, z }: Spot): boolean => y < SEA.level + 0.01 && z > 75 && floorAt(x, z) < SEA.level - 0.05;
/** Ein Wurf, der zur Weltzeit `zeit` im Wasser ankommt. Antwortet mit einem Satz, wenn es etwas zu sagen gibt. */
export function platschen(w: World, at: Spot, zeit: number): string | undefined {
  const b = buch(w), liste = b.liste.filter((p) => w.time < (p.sprung?.zeit ?? p.zeit) + SPRUNG_DAUER + RING_DAUER);
  const mal = ++b.mal, wo: XZ = [at.x, at.z];
  const frei = Array.from({ length: FISCHE }, (_, i) => i).find((i) => !liste.some((p) => p.sprung && p.fisch === i && w.time < p.sprung.zeit + SPRUNG_DAUER));
  // In der Nähe des Wals bleiben die Fische unten. Er antwortet selbst.
  const groß = wal(w.hour), nah = groß !== null && groß.kraft > 0.3 && Math.hypot(groß.x - at.x, groß.z - at.z) < WAL_HÖRT;
  if (nah) b.gruß = zeit;
  const s = nah || frei === undefined ? null : sprung(w, wo, zeit + NEUGIER, mal);
  b.liste = [...liste, { zeit, at: wo, sprung: s, fisch: frei ?? 0 }];
  if (nah) return 'Unten blinkt es zurück. Etwas Großes ist höflich.';
  if (!s) return undefined;
  return s.fängt ? 'Der Fisch bringt den Schneeball zurück. Fast.' : mal === 1 ? 'Platsch! Da schaut jemand nach, wer geklopft hat.' : undefined;
}
/** Weltzeit, zu der zuletzt ein Schneeball beim Wal ankam */
export const walGruß = (w: World): number => buch(w).gruß;
export const platscher = (w: World): readonly Platsch[] => buch(w).liste;
