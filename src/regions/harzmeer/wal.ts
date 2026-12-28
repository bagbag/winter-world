import { smooth } from '../../core/math.ts';
import { Path, pose, spline } from '../../core/path.ts';

/**
 * Abends zieht der Wal als Leuchten durchs Meer: unter der Brücke durch, einmal um die Luftblase und zurück in den Westen.
 * Ab eins ist er wieder im See der Stadt (`events.deep`). Es ist derselbe Wal, darum nie beides zugleich.
 */
export const BESUCH = [21.9, 0.4] as const;
const WEG = new Path(spline([[-96, 184], [-62, 172], [-34, 166], [-21, 158], [-20, 150], [-19, 141], [-12, 132], [2, 131], [16, 127], [20, 116], [13, 105], [0, 103], [-10, 110], [-24, 118], [-39, 132], [-40, 150], [-41, 160], [-58, 172], [-84, 172], [-112, 160]]));
const DAUER = 24 + BESUCH[1] - BESUCH[0];
export type Wal = { readonly x: number; readonly z: number; /** Blick, 0 nach +x */ readonly ry: number; readonly kraft: number };
export function wal(hour: number): Wal | null {
  const t = (hour < 12 ? hour + 24 : hour) - BESUCH[0];
  if (t < 0 || t > DAUER) return null;
  const o = pose();
  WEG.at((WEG.len * t) / DAUER, o);
  return { x: o.x, z: o.z, ry: Math.atan2(o.dz, o.dx), kraft: smooth(0, 0.3, t) * smooth(DAUER, DAUER - 0.3, t) };
}
