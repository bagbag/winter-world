/**
 * Was der Kern zum Pflanzen braucht. Lage und Art der Bäume rechnet `plantTable` aus world/table/forest.ts,
 * hier steht nur, wo keiner stehen darf. Die Formen zu den Arten liefert `trees` in trees.ts.
 */
import type { XZ } from '../../core/path.ts';
import { LINK_IN, LINK_OUT } from '../../world/layout.ts';
import { distanceTo, ring, type Bounds } from '../../world/table/index.ts';
import type { NodeName } from '../contract.ts';
import { FREI } from './land/lage.ts';
import { kleines, plan } from './plan.ts';

/** Halbmesser der größten Bürste, mit etwas Luft */
const KRONE = 2;
/** Vor dem Gasthof bleibt der Hang offen, sonst verdecken Tannen die Terrasse. */
const BLICK: Bounds = { x0: -223, x1: -206, z0: 34, z1: 47 };
const punkte: Readonly<Record<NodeName, XZ>> = Object.assign({}, plan.walk!.nodes, ...plan.plots.map((p) => p.gates));
const wege: readonly (readonly XZ[])[] = plan.walk!.links.map((l) => [punkte[l.a]!, ...(l.mid ?? []), punkte[l.b]!]);

function abstand(x: number, z: number, a: XZ, b: XZ): number {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
/** Auf den Bögen zwischen Stadt und Ring fährt der Kurze Freitag. */
export const amBogen = (x: number, z: number): boolean => [LINK_IN, LINK_OUT].some((l) => l.path.nearest(x, z).d < 1.6 + KRONE);
/** Grundstücke, Fußwege, Bögen und Kleines der Region: das `keep` für `plantTable` */
export const kahl = (x: number, z: number): boolean =>
  plan.plots.some((p) => p.ground.some((b) => distanceTo(b, x, z) < KRONE))
  || distanceTo(BLICK, x, z) < KRONE
  || amBogen(x, z)
  || wege.some((w) => w.slice(1).some((b, i) => abstand(x, z, w[i]!, b) < KRONE + 0.4))
  || kleines.some((k) => Math.hypot(k.x - x, k.z - z) < k.r + KRONE)
  || FREI.some(([u, v, r]) => Math.hypot(u - x, v - z) < r + KRONE);

/** Bäume der Stadt, die der Umladehalle und dem Ringgleis weichen. Erst nach `plantTrees()` anwenden, damit die übrigen stehen bleiben, wo sie sind. */
export const imWeg = (x: number, z: number): boolean => x < -100 && (kahl(x, z) || ring.nearest(x, z).d < 1.2 + KRONE);
