import type { Solid } from '../../../view/camera/sight.ts';
import { BUCH, LAMPENARM, stelle } from './masse.ts';

/** So lang ist ein Stück des Arms höchstens: Schräge Körper kennt die Kamera nicht. */
const STÜCK = 1.4;
/** Der Arm der Leselampe über dem Buch. Nur die Kamera kennt ihn: Als Grundfläche im Plan läge er wie ein Bau auf der Seite. */
export function lampenarm(): Solid[] {
  return LAMPENARM.slice(1).flatMap((b, i) => {
    const a = LAMPENARM[i]!, d = b.map((q, k) => q - a[k]!) as [number, number, number], n = Math.ceil(Math.hypot(...d) / STÜCK);
    return Array.from({ length: n }, (_, k): Solid => {
      const t = (k + 0.5) / n, [x, z] = stelle(a[0] + d[0] * t, a[2] + d[2] * t), y = a[1] + d[1] * t, h = Math.abs(d[1]) / n / 2 + 0.25;
      return { kind: 'quader', x, z, ry: BUCH.ry, w: Math.abs(d[0]) / n + 0.6, d: Math.abs(d[2]) / n + 0.6, y0: y - h, y1: y + h };
    });
  });
}
