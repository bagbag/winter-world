import type { XZ } from '../../../core/path.ts';
import { HOLZ, LAGE } from './tauchen.ts';

/*
 * Der Schlitten mit dem viel zu langen Holz. Er läuft jemandem nach, der ihn an der Leine hat, und das Holz obenauf ist träge:
 * In jeder Kurve trägt es den roten Kopf hinaus, danach schwenkt er zur anderen Seite. Ohne three und ohne festen Weg:
 * Wohin es geht, bestimmt allein, wer zieht.
 */
export type Schlitten = { x: number; z: number; ry: number; /** So weit ist das Holz verdreht, und wie schnell es sich dreht. Positiv: Der Kopf hinten steht in Fahrtrichtung rechts hinaus. */ schwenk: number; dreht: number };
/** Leine leer und beladen: Beladen steht vorn das Holz über. */
export const LEINE = { leer: 1.95, voll: 4.1 } as const;
/** Vom Schlitten bis zur Kopfspitze. Dort duckt man sich. */
export const ÜBERSTAND = (HOLZ.spitze - HOLZ.mitte) * Math.cos(LAGE.steil);
/** Schwer und schlecht geschmiert: Es braucht knapp vier Sekunden hin und zurück. `FLIEHT` ist, wie stark es die Kurve hinausträgt. */
const FEDER = 3, REIBT = 0.7, FLIEHT = 0.85, HÖCHSTENS = 0.6;

export function zieh(s: Schlitten, [x, z]: XZ, leine: number, dt: number): void {
  if (!(dt > 0)) return;
  const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz);
  let kurve = 0;
  if (d > leine) {
    const ry = Math.atan2(dx, dz), da = Math.atan2(Math.sin(ry - s.ry), Math.cos(ry - s.ry));
    s.x += (dx / d) * (d - leine);
    s.z += (dz / d) * (d - leine);
    s.ry += da;
    kurve = (da * (d - leine)) / (dt * dt);
  }
  s.dreht += (FLIEHT * kurve - FEDER * s.schwenk - REIBT * s.dreht) * dt;
  s.schwenk += s.dreht * dt;
  if (Math.abs(s.schwenk) > HÖCHSTENS) {
    s.schwenk = Math.sign(s.schwenk) * HÖCHSTENS;
    s.dreht = 0;
  }
}
/** Wo der rote Kopf gerade ist */
export const kopfende = (s: Schlitten): XZ => [s.x - Math.sin(s.ry + s.schwenk) * ÜBERSTAND, s.z - Math.cos(s.ry + s.schwenk) * ÜBERSTAND];
