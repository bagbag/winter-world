import { kleines } from '../../regions/streichholzwald/plan.ts';
import { floorAt, houses } from '../../world/layout.ts';
import { KOPF, hölzer, landWald } from '../../world/wald.ts';
import { blocks } from '../../world/places.ts';
import type { World } from '../world.ts';
import { zelle } from './wege.ts';

/** Hohe Bauten im Wald, die kein Haus sind: der Turm der Feuerwache, der Kran, Schuppen und Stapel. Durch ein Gerüst sähe man zwar hindurch, aber niemanden ganz. */
let bauten: readonly (typeof blocks)[number][] | null = null;

/** Der abgebrannte Stamm in seinem Zaun ist schwarz und krumm und steht mitten auf der Wiese. */
const stumpf = kleines.find((k) => k.art === 'abgebrannt')!;

/** Wie viele Stämme, Tannen, Häuser und Gerüste den, der hier steht, vor dem verdecken, der zuschaut */
export function verdeckt({ viewer: v }: World, x: number, z: number): number {
  const y = floorAt(x, z) + 0.5, dx = v.x - x, dy = v.y - y, dz = v.z - z, l2 = dx * dx + dz * dz || 1;
  const davor = (q: { readonly x: number; readonly z: number }, breit: number, oben: () => number): boolean => { const u = ((q.x - x) * dx + (q.z - z) * dz) / l2; return u > 0 && u < 1 && Math.hypot(x + dx * u - q.x, z + dz * u - q.z) < breit && y + dy * u < oben(); };
  let n = 0;
  for (const h of hölzer()) if (davor(h, 0.55 * h.s, () => h.y + (KOPF + 0.7) * h.hoch)) n++;
  for (const b of landWald()) if (b.kind !== 'streichholz' && b.kind !== 'muetzenholz' && davor(b, 1.2 * b.s, () => floorAt(b.x, b.z) + 4.6 * b.s)) n++;
  if (davor(stumpf, 1.6, () => floorAt(stumpf.x, stumpf.z) + 4.4)) n++;
  for (const h of houses) if (davor(h, Math.max(h.w, h.d) / 2, () => h.y + 7)) n++;
  // Erst beim ersten Fragen: `wege.ts` lädt diese Datei mit und ist dann noch nicht fertig.
  bauten ??= blocks.filter((b) => b.top > 1.5 && zelle(b.x, b.z) >= 0);
  for (const b of bauten) if (davor(b, Math.max(b.w, b.d) / 2, () => (b.base ?? floorAt(b.x, b.z)) + b.top)) n++;
  return n;
}
