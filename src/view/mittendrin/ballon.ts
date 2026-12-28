import { clamp, smooth } from '../../core/math.ts';
import { Events } from '../../sim/events.ts';
import type { World } from '../../sim/world.ts';
import { heightAt } from '../../world/layout.ts';
import type { Source } from '../cabin/types.ts';
import type { Folk } from '../folk/folk.ts';
import type { Bühne } from './quelle.ts';

/** Augen eines Kindes auf der Kiste über dem Korbboden, etwas nach hinten: So steht der Rand unten im Bild und fern genug, dass niemand hinunterfällt. */
const AUGE = 1.36, HINTEN = 0.2, RECHTS = 0.14;
/** Rosa steht links daneben am Brenner. Geradeaus bleibt die Sicht frei, wer den Kopf dreht, sieht sie. */
const LENKT = { x: 0.35, z: -0.02 } as const;
/** Nach dem Aussteigen: Neigung und Abstand, aus dem man den Ballon weiterfliegen sieht */
const BLICK = 0.45, ABSTAND = 15;

export const ballonDa = (w: World): boolean => Events.balloon(w.hour).on > 0;
/** Mitfliegen: Man schwebt über alles hinweg und schaut in Fahrtrichtung hinunter. Nichts schaukelt. */
export function imBallon(b: Bühne): Source {
  const figur: Folk = { x: 0, y: 0, z: 0, heading: 0, phase: 0.7, size: 0.8, coat: 0xb8443a, hat: 0x2f5aa8, name: 'Ballonfahrerin', kind: 'mensch', pose: 'steh', hold: '', carry: false, alpha: 1 };
  return (w, out) => {
    const o = Events.balloon(w.hour);
    if (!o.on) return null;
    const boden = heightAt(o.x, o.z), y = Math.max(o.y, boden + 0.2), kurs = Events.kurs(w.hour), c = Math.cos(kurs), s = Math.sin(kurs), hoch = smooth(2, 16, y - boden);
    b.ballon();
    Object.assign(figur, { x: o.x + LENKT.x * c + LENKT.z * s, y: y + 0.08, z: o.z - LENKT.x * s + LENKT.z * c, heading: kurs - 1.7 });
    b.leute([figur]);
    // Am Boden schaut man geradeaus, oben hinunter auf die Dächer.
    Object.assign(out, { x: o.x - HINTEN * s - RECHTS * c, y: y + AUGE, z: o.z - HINTEN * c + RECHTS * s, heading: kurs, pitch: -(b.hoch() ? 0.2 : 0.3) * hoch - 0.04, seated: true, veil: 0, look: { side: Math.PI, up: 0.7, down: clamp(0.35 + hoch * 0.2) } });
    // Die freie Kamera zielt immer auf den Boden: Das Ziel liegt so weit voraus, dass sie hinter dem Ballon in seiner Höhe bleibt.
    const dist = (y - boden + 5) / Math.sin(BLICK), vor = dist * Math.cos(BLICK) - ABSTAND;
    out.after = { x: o.x + vor * s, y: boden, z: o.z + vor * c, yaw: kurs + Math.PI, pitch: BLICK, dist };
    return out;
  };
}
