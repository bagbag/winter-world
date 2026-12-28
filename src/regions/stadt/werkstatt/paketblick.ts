import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { Parcel } from '../../../sim/parcels.ts';
import { FLOOR, LEGS, SPIRAL, legNo, stationTime, type Track, type V3 } from '../../../sim/workshop.ts';
import type { World } from '../../../sim/world.ts';

export type Blick = { at: V3; to: V3 };
/** Augenhöhe über dem Kartonboden und wie weit dahinter: So liegt der Rand des eigenen Kartons unten im Bild. */
const HOCH = 1.3, HINTEN = 0.3, WEIT = 5;
/** Strecke, auf der sich der Blick einem Wichtel zuwendet und wieder nach vorn dreht. Kürzer hieße: schneller Schwenk. */
const WENDEN = 3;
const WENDEL = legNo('wendel');

/** Fahrtrichtung, über ein Stück der Bahn gemittelt, damit Ecken nicht reißen */
function richtung(t: Track, d: number): number {
  const a = t.at(clamp(d - 0.9, 0, t.len)), b = t.at(clamp(d + 0.9, 0, t.len));
  return Math.atan2(b[0] - a[0], b[2] - a[2]);
}
const dreh = (a: number, b: number, k: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/**
 * Blick aus einem Päckchen in der Fabrik; false, wo es keinen gibt. Er folgt allein aus Abschnitt und Weg, nicht aus dem
 * vorigen Bild. Darum sehen Schnitte und Wiederholungen gleich aus.
 */
export function paketblick(w: World, p: Parcel, out: Blick): boolean {
  if (p.state !== 'werk') return false;
  const leg = LEGS[p.leg]!, { track } = leg, [x, y, z] = w.workshop.position(p);
  if (p.leg === WENDEL) {
    // Die Rutsche dreht sich in neun Sekunden zweieinhalbmal. Der Blick dreht nur langsam mit, und so,
    // dass die Mittelsäule von d 12,0 bis 19,8 hinter der Kamera bleibt (bis 50° Bildwinkel).
    const g = ((-96 + 5.4 * (p.d - 15.8)) * Math.PI) / 180, rx = (x - SPIRAL.x) * 0.09, rz = (z - SPIRAL.z) * 0.09;
    out.at = [x + rx, y + HOCH, z + rz];
    out.to = [out.at[0] + Math.sin(g) * WEIT, out.at[1] - 1.1, out.at[2] + Math.cos(g) * WEIT];
    return true;
  }
  const vorn = richtung(track, p.d);
  // Etwas in den Raum hinein: Vorn ist die Fabrik offen.
  let g = dreh(vorn, Math.PI, 0.16), tief = 0.75;
  const zu = (l: (typeof LEGS)[number] | undefined, k: number): void => {
    const s = l?.station;
    // Nur wer vor uns steht: Für die übrigen müsste man sich umdrehen.
    if (!s?.post || k <= 0 || !stationTime(s, p.kind) || (s.at[0] - s.x) * Math.sin(vorn) < 0.3) return;
    const dx = s.at[0] - x, dz = s.at[1] - z, l2 = Math.hypot(dx, dz);
    g = dreh(g, Math.atan2(dx, dz), k);
    tief = lerp(tief, ((y + HOCH - FLOOR[s.floor]! - 1.05) / l2) * WEIT, k);
  };
  if (p.d > track.len - WENDEN) zu(leg, smooth(track.len - WENDEN, track.len, p.d));
  else zu(LEGS.find((l) => l.next(p.kind) === leg.id), 1 - smooth(0, WENDEN, p.d));
  out.at = [x - Math.sin(vorn) * HINTEN, y + HOCH, z - Math.cos(vorn) * HINTEN];
  out.to = [out.at[0] + Math.sin(g) * WEIT, out.at[1] - tief, out.at[2] + Math.cos(g) * WEIT];
  return true;
}
