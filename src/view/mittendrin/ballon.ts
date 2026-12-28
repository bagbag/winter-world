import * as THREE from 'three';
import type { InteriorPlan } from '../../regions/contract.ts';
import { clamp, lerp, smooth } from '../../core/math.ts';
import { Events } from '../../sim/events.ts';
import { heightAt } from '../../world/layout.ts';
import { freierBlick } from './neben.ts';
import type { Eye, Source } from '../cabin/types.ts';
import type { Folk } from '../folk/folk.ts';
import { schau, type Bühne } from './quelle.ts';

/** Augen eines Kindes auf der Kiste über dem Korbboden, etwas nach hinten: So steht der Rand unten im Bild und fern genug, dass niemand hinunterfällt. */
const AUGE = 1.36, HINTEN = 0.2, RECHTS = 0.23;
/** Rosa steht links neben einem auf ihrer Kiste am Brenner. Geradeaus bleibt die Sicht frei, wer den Kopf dreht, sieht sie. */
const LENKT = { x: 0.42, z: 0.12, y: 0.5 } as const;
/** Nach dem Aussteigen: Neigung und Abstand, aus dem man den Ballon weiterfliegen sieht */
const BLICK = 0.45, ABSTAND = 15;

/** So lange fliegt man mit, dann landet man auf der Wiese, von der er morgens aufsteigt. In Sekunden */
const FLUG = 70, SINKT = 3.4, STEHT = 5.5;
const WIESE = { x: Events.balloon(8.2).x, z: Events.balloon(8.2).z, kurs: Events.kurs(8.2) };
/** Dunkel, bis man anderswo steht */
const LID = 0.45;
/** Nach dem Tipp geht der Blick kurz zu Rosa und zur Flamme hinauf: Dauer, nach links, nach oben. Dabei lehnt man sich an den Rand zurück, sonst stünde man unter der Flamme. */
const ZIEHT = 2.6, HIN = 0.95, HINAUF = 0.24, HINAUF_HOCH = 0.42;
/** Raum im Korb und bis zur Flamme */
const KORB = { x0: -0.75, x1: 0.75, y0: 0, y1: 2.6, z0: -0.75, z1: 0.75 } as const;
/** Nach der Landung ist ihr Gesicht zu sehen, auch wenn die Sonne hinter ihr steht. */
const LATERNE: InteriorPlan = { box: KORB, lights: [{ kind: 'ofen', at: [0, 1.7, 0.72], power: 0.9, color: 0xffd9ae }] };
/** Feuerschein im Korb, solange die Flamme faucht */
const FEUER: InteriorPlan = {
  box: KORB,
  lights: [{ kind: 'ofen', at: [0, 2.1, 0], power: 1.1, color: 0xffa040 }],
};

/** Mitfliegen: Man schwebt über alles hinweg und schaut in Fahrtrichtung hinunter. Nichts schaukelt. */
export function imBallon(b: Bühne): Source {
  const figur: Folk = { x: 0, y: 0, z: 0, heading: 0, phase: 0.7, size: 0.8, coat: 0xb8443a, hat: 0x2f5aa8, name: 'Ballonfahrerin', kind: 'mensch', pose: 'steh', hold: '', carry: false, alpha: 1 };
  const rahmen = new THREE.Matrix4();
  let seit = -1, zieht = -Infinity, unten = -1, blick: number | null = null;
  return (w, out) => {
    const o = Events.balloon(w.hour);
    if (seit < 0) {
      if (!o.on) return null;
      seit = w.time;
    }
    // Nachmittags landet er von selbst. Dann kommt man mit ihm an.
    if (unten < 0 && (w.time - seit > FLUG || w.hour > 16.4)) unten = w.time;
    const boden = heightAt(o.x, o.z), { y } = o, kurs = Events.kurs(w.hour), c = Math.cos(kurs), s = Math.sin(kurs), hoch = smooth(2, 16, y - boden);
    // Die freie Kamera zielt immer auf den Boden: Das Ziel liegt so weit voraus, dass sie hinter dem Ballon in seiner Höhe bleibt.
    const dist = (y - boden + 5) / Math.sin(BLICK), vor = dist * Math.cos(BLICK) - ABSTAND;
    out.after = { x: o.x + vor * s, y: boden, z: o.z + vor * c, yaw: kurs + Math.PI, pitch: BLICK, dist, still: true };
    if (unten >= 0 && w.time - unten > LID) return landen(w.time - unten - LID, out);
    b.ballon();
    Object.assign(figur, { x: o.x + LENKT.x * c + LENKT.z * s, y: y + LENKT.y, z: o.z - LENKT.x * s + LENKT.z * c, heading: kurs - 1.7 });
    b.leute([figur]);
    // Am Boden schaut man geradeaus, oben hinunter auf die Dächer.
    Object.assign(out, { x: o.x - HINTEN * s - RECHTS * c, y: y + AUGE, z: o.z - HINTEN * c + RECHTS * s, heading: kurs, pitch: -(b.hoch() ? 0.2 : 0.3) * hoch - 0.04, seated: true, veil: 0, look: { side: Math.PI, up: 0.7, down: clamp(0.35 + hoch * 0.2) } });
    if (unten >= 0) out.veil = 1;
    else {
      const u = w.time - zieht, zu = b.calm() ? 0 : smooth(0, 0.6, u) * (1 - smooth(ZIEHT - 0.8, ZIEHT, u));
      Object.assign(figur, { pose: u < ZIEHT ? 'wink' : 'steh', mood: u < ZIEHT ? 'lacht' : 'froh' });
      if (u < 1.7) b.schein({ plan: FEUER, frame: rahmen.makeRotationY(kurs).setPosition(o.x, y, o.z) });
      out.x -= (s * 0.26 + c * 0.12) * zu;
      out.z -= (c * 0.26 - s * 0.12) * zu;
      out.heading += HIN * zu;
      out.pitch = lerp(out.pitch, b.hoch() ? HINAUF_HOCH : HINAUF, zu);
      out.rat = 'Tipp, dann zieht Rosa am Brenner.';
      out.tipp = () => {
        const a = b.bitte({ kind: 'grüßen', who: 'fahrzeug:ballon' });
        if (!a.ok) return a;
        zieht = w.time;
        b.stimme(figur, 'staunen');
        return { ...a, text: 'Rosa zieht am Brenner. Es faucht!' };
      };
    }
    return out;
  };
  /** Die letzten Meter hinunter auf die Wiese, von dort gesehen. Rosa winkt aus dem Korb. */
  function landen(u: number, out: Eye): Eye | null {
    if (u > SINKT + STEHT) return null;
    const { x, z, kurs } = WIESE, boden = heightAt(x, z) + 0.05, y = boden + 4 * (1 - smooth(0, SINKT, u)), hoch = b.hoch(), nah = b.calm() ? 0.5 : smooth(SINKT - 1.2, SINKT + 1.8, u), weit = lerp(hoch ? 10 : 6.5, hoch ? 4.6 : 3.8, nah);
    blick ??= freierBlick(b, { x, y: boden + 1.2, z }, null, 8, 0.4) ?? kurs;
    b.ballon({ x, y, z, kurs });
    Object.assign(figur, { x, y: y + 0.62, z, heading: blick, pose: 'wink', mood: 'lacht' });
    b.leute([figur]);
    const ax = x + Math.sin(blick) * weit, az = z + Math.cos(blick) * weit;
    schau(out, ax, heightAt(ax, az) + 1.3, az, x, boden + lerp(hoch ? 3 : 2.3, 1.5, nah), z);
    b.schein({ plan: LATERNE, frame: rahmen.makeRotationY(blick).setPosition(x, y, z) });
    return Object.assign(out, { veil: 0, abschied: true, look: { side: 1.2, up: 0.6, down: 0.3 } });
  }
}
