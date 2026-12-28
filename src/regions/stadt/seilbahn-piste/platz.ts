import * as THREE from 'three';
import { CABLE_LEN, HALTE, onPulpit } from '../../../sim/cableway.ts';
import type { World } from '../../../sim/world.ts';
import { PEAK } from '../../../world/layout.ts';
import type { Source } from '../../../view/cabin/types.ts';
import { COLORS, cabinAt } from './seil.ts';

/** In welcher Gondel der Betrachter sitzt und wann er es zuletzt sagte. Fahrgäste rücken ihm gegenüber zusammen. */
const besuch = { gondel: -1, um: Number.NaN };
export const besetzt = (w: World, i: number): boolean => besuch.gondel === i && Math.abs(w.time - besuch.um) < 0.2;
/** Augen unter dem Seil, in der Ecke gegenüber der Bank, auf der alle anderen sitzen: So ist niemand näher als `ARMLÄNGE`. Man fährt rückwärts, die Stadt fällt unter einem weg. */
export const AUGE = { x: -0.33, y: -1.47, z: 0.24 } as const;
/** Quer durch die Gondel zur Stadt hin: Wer am Fenster gegenübersitzt, steht mit ganzem Gesicht links im Bild. Hochkant ist dafür kein Platz, da bleibt die Aussicht frei, und man dreht den Kopf zu ihm. */
const NEBEN = { quer: -1.2, hoch: -1.6 } as const;
/** So viele Einheiten vor dem Halt kommt die Ansage. */
const NAH = 9;
const [ax, az] = onPulpit([2.6, 5]);
/** Oben sieht man über den Gipfel hinweg auf die Stadt, neben der Bergstation vorbei. */
const AUSSICHT = { x: ax, y: PEAK.y + 1, z: az, yaw: 2.2, pitch: 0.42, dist: 15 } as const;

/** Mit der Gondel vom Tal auf den Gipfel. Sie hält nie, oben ist Endstation. */
export const gondelfahrt = (hoch: () => boolean): Source => {
  const p = new THREE.Vector3();
  let i = -1;
  return (w, out) => {
    const cw = w.people.cableway, weg = (k: number): number => (((cw.place(k) + CABLE_LEN / 12) % CABLE_LEN) + CABLE_LEN) % CABLE_LEN - CABLE_LEN / 12;
    // Man nimmt die Gondel, die der Talstation am nächsten ist: Sie hängen so dicht, dass immer eine gerade durchfährt.
    // Ist unten gerade jemand losgefahren, setzt man sich dazu.
    if (i < 0) {
      const alle = COLORS.map((_, k) => k), dabei = alle.filter((k) => cw.cabins[k]!.riders.length > 0 && weg(k) >= 0 && weg(k) < CABLE_LEN / 9);
      i = (dabei.length ? dabei : alle).reduce((a, b) => (Math.abs(weg(b)) < Math.abs(weg(a)) ? b : a));
    }
    const s = weg(i), ry = cabinAt(w, i, p), c = Math.cos(ry), n = Math.sin(ry);
    if (s >= HALTE.gipfel) return null;
    Object.assign(besuch, { gondel: i, um: w.time });
    Object.assign(out, { x: p.x + AUGE.x * c + AUGE.z * n, y: p.y + AUGE.y, z: p.z - AUGE.x * n + AUGE.z * c, heading: ry + Math.PI + (hoch() ? NEBEN.hoch : NEBEN.quer), pitch: -0.2, seated: true, way: s, veil: 0, look: { side: 2.6, up: 0.4, down: 0.6 } });
    const mitte = s < HALTE.mitte;
    out.stop = { name: mitte ? 'Bergdorf' : 'Bergstation', here: false, near: (mitte ? HALTE.mitte : HALTE.gipfel) - s < NAH };
    // Unterwegs steht man danach neben der Gondel in der Luft, wie beim Begleiten.
    out.after = s > HALTE.gipfel - 1.5 ? AUSSICHT : { x: p.x, y: p.y - 1.5, z: p.z, yaw: 2.6, pitch: 0.3, dist: 13 };
    return out;
  };
};
