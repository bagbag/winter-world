import { aufSitz } from '../../../sim/sitz.ts';
import type { World } from '../../../sim/world.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import { AUSSEN, BODEN, INNEN, KRONE, ORT, TISCH, hinaus } from './masse.ts';

type Gast = { readonly x: number; readonly z: number; readonly ry: number; readonly von: number; readonly bis: number; readonly pose: string; readonly hold?: string; readonly kind?: true; readonly oben?: true };
const RUECK = -TISCH.d / 2 + TISCH.z - 0.42, VORN = INNEN.z - 0.42;
/** Das Treffen beginnt um 19 Uhr. Um 23 Uhr macht der Letzte das Licht aus und schaut vorher kurz nach oben. */
const ZU = 23;
const GAESTE: readonly Gast[] = [
  { x: -1.35, z: RUECK, ry: 0.1, von: 9, bis: ZU, pose: 'arbeit' },
  { x: 1.5, z: -INNEN.z + 0.86, ry: Math.PI, von: 10, bis: 22.4, pose: 'arbeit' },
  { x: 0.85, z: RUECK, ry: -0.15, von: 14, bis: 22.2, pose: 'schau', hold: 'becher' },
  { x: -INNEN.x + 0.24, z: 0.3, ry: Math.PI / 2, von: 19, bis: 22.6, pose: 'schau' },
  { x: -1.75, z: VORN, ry: Math.PI, von: 19, bis: 22.5, pose: 'arbeit' },
  { x: 1.95, z: VORN, ry: Math.PI + 0.2, von: 19, bis: 22.3, pose: 'plauder', hold: 'becher' },
  // Zaungäste auf der Mauerkrone
  { x: -AUSSEN.x + 0.2, z: -0.95, ry: Math.PI / 2, von: 13.5, bis: 18.8, pose: 'sitz', kind: true, oben: true },
  { x: -AUSSEN.x + 0.2, z: -0.1, ry: Math.PI / 2 + 0.1, von: 14.5, bis: 19.6, pose: 'sitz', kind: true, oben: true },
  // Schaut durch ein Fernrohr dorthin, woher man in die Stadt hineinsinkt
  { x: AUSSEN.x - 0.2, z: -1.7, ry: -ORT.ry, von: 8, bis: 22.6, pose: 'fernrohr', hold: 'fernrohr', kind: true, oben: true },
];
/** Brennt das Licht über der Anlage? Solange jemand da ist. */
export const offen = (w: World): boolean => w.hour > 9 && w.hour < ZU;

const KIND = 0.72;
export function leute(): { figures: Folk[]; update(w: World, dt: number): void } {
  const figures = GAESTE.map((q, i): Folk => ({
    ...hinaus(q.x, q.z), y: ORT.y + (!q.oben ? BODEN : q.pose === 'sitz' ? aufSitz(KRONE + 0.075, KIND) : KRONE + 0.075), heading: ORT.ry + q.ry, phase: i * 3.1, size: q.kind ? KIND : 0.98, coat: (0.08 + i * 0.37) % 1, hat: (0.55 + i * 0.29) % 1,
    pose: q.pose, hold: q.hold ?? '', carry: false, alpha: 0, name: `Klubmitglied ${i + 1}`, ...(q.kind ? { kind: 'kind' } : {}),
  }));
  return {
    figures,
    update(w, dt) {
      const t = w.events.t.katze!, winkt = t > 3 && t < 28;
      GAESTE.forEach((q, i) => {
        const f = figures[i]!;
        f.phase += dt;
        f.alpha = w.hour > q.von && w.hour < q.bis ? 1 : 0;
        // Wer auf der Mauer sitzt, bleibt sitzen, sonst steckten die Beine darin.
        f.pose = winkt ? (q.pose === 'sitz' ? 'sitzjubel' : 'wink') : i === 0 && w.hour > ZU - 0.2 ? 'schau' : q.pose;
      });
    },
  };
}
