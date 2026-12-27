import type { World } from '../../sim/world.ts';
import type { Figure } from '../../view/folk/folk.ts';

/** Wo jemand ab `from` Uhr steht. Ohne `at` ist er drinnen oder fort. Gilt bis zum nächsten Eintrag, vor dem ersten der letzte. */
export type Halt = { readonly from: number; readonly at?: readonly [x: number, y: number, z: number, heading: number]; readonly pose?: Figure['pose']; readonly hold?: Figure['hold'] };
export const figur = (coat: number, hat: number, phase: number): Figure => ({ x: 0, y: 0, z: 0, heading: 0, phase, size: 0.97, coat, hat, pose: 'steh', hold: '', carry: false, alpha: 0 });

/** Einer nach dem Tagesplan. Zwischen zwei Plätzen blendet er kurz aus: Gehen lernt er erst mit den Besuchen der Simulation. */
export function tageslauf(f: Figure, plan: readonly Halt[]): (w: World) => void {
  const FADE = 0.03;
  return (w) => {
    let i = plan.length - 1;
    while (i >= 0 && plan[i]!.from > w.hour) i--;
    const h = plan[i < 0 ? plan.length - 1 : i]!, next = plan[(i + 1) % plan.length]!;
    const since = (w.hour - h.from + 24) % 24, left = (next.from - w.hour + 24) % 24;
    f.alpha = h.at ? Math.min(1, since / FADE, left / FADE) : 0;
    if (!h.at) return;
    [f.x, f.y, f.z, f.heading] = h.at;
    f.pose = h.pose ?? 'steh';
    f.hold = h.hold ?? '';
  };
}
