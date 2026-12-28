import * as THREE from 'three';
import { CABLE_LEN, HALTE, onPulpit } from '../../../sim/cableway.ts';
import type { World } from '../../../sim/world.ts';
import { PEAK, heightAt } from '../../../world/layout.ts';
import { glow } from '../../../view/cabin/coach.ts';
import type { Eye, Source } from '../../../view/cabin/types.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import { GESICHTER, schau, type Bühne } from '../../../view/mittendrin/quelle.ts';
import type { InteriorPlan } from '../../contract.ts';
import { COLORS, cabinAt } from './seil.ts';

/** In welcher Gondel der Betrachter sitzt und wann er es zuletzt sagte. Fahrgäste rücken ihm gegenüber zusammen. */
const besuch = { gondel: -1, um: Number.NaN, gruß: -Infinity };
/** So lange winkt, wer dem Betrachter gegenübersitzt, noch zurück, in Sekunden. */
export const winktNoch = (time: number): number => Math.max(0, GRUSS - Math.abs(time - besuch.gruß));
export const GRUSS = 3;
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
/** Ausgestiegen: Vor der Aussicht steht ein Kind und winkt. Sekunden; Abstand und Höhe des Auges */
const OBEN = 6, ZU = 0.45, VOR = { quer: 2.4, hoch: 3, auge: 1.3 } as const;
/** Es steht am Rand des Gipfels neben der Kanzel. Dahinter liegt die Stadt um die Tischmitte. */
const [kx, kz] = onPulpit([6, 0.5]), WEG = Math.atan2(-kx, -kz);

/**
 * Licht in der eigenen Gondel, Maße unter dem Seil wie in gondel.ts: tags durch die Fenster, abends die Deckenlampe und ein Schein von der Bank des Betrachters,
 * sonst lägen die Gesichter unter den Mützen im Schatten. Es kommt aus einem Akku und brennt auch, wenn die Bahn ohne Strom steht.
 */
const LICHT: InteriorPlan = {
  box: { x0: -0.6, x1: 0.6, y0: -2.5, y1: -1.1, z0: -0.7, z1: 0.7 },
  lights: [
    ...[-1, 1].flatMap((s) => [
      { kind: 'fenster', at: [s * 0.55, -1.55, 0], size: [1.1, 0.65], ry: (-s * Math.PI) / 2, power: 0.4 } as const,
      { kind: 'fenster', at: [0, -1.55, s * 0.65], size: [0.95, 0.65], ry: s > 0 ? Math.PI : 0, power: 0.4 } as const,
    ]),
    { kind: 'lampe', at: [0, -1.27, 0], power: 0.13, on: glow },
    { kind: 'lampe', at: [0, -1.6, 0.5], power: 0.12, on: glow, color: 0xffdcb6 },
  ],
};

/** Mit der Gondel vom Tal auf den Gipfel. Sie hält nie, oben ist Endstation. */
export const gondelfahrt = ({ hoch, schein, klang, stimme, leute }: Pick<Bühne, 'hoch' | 'schein' | 'klang' | 'stimme' | 'leute'>): Source => {
  const p = new THREE.Vector3(), frame = new THREE.Matrix4();
  const kind: Folk = { x: kx, y: heightAt(kx, kz), z: kz, heading: WEG + Math.PI, phase: 0.9, size: 0.74, coat: 0.55, hat: 0.02, name: 'Kind am Gipfel', kind: 'kind', pose: 'wink', mood: 'lacht', hold: '', carry: false, alpha: 1 };
  let i = -1, oben = -1;
  return (w, out) => {
    const cw = w.people.cableway, weg = (k: number): number => (((cw.place(k) + CABLE_LEN / 12) % CABLE_LEN) + CABLE_LEN) % CABLE_LEN - CABLE_LEN / 12;
    // Man nimmt die Gondel, die der Talstation am nächsten ist: Sie hängen so dicht, dass immer eine gerade durchfährt.
    // Ist unten gerade jemand losgefahren, setzt man sich dazu.
    if (i < 0) {
      const alle = COLORS.map((_, k) => k), dabei = alle.filter((k) => cw.cabins[k]!.riders.length > 0 && weg(k) >= 0 && weg(k) < CABLE_LEN / 9);
      i = (dabei.length ? dabei : alle).reduce((a, b) => (Math.abs(weg(b)) < Math.abs(weg(a)) ? b : a));
    }
    const s = weg(i), ry = cabinAt(w, i, p), c = Math.cos(ry), n = Math.sin(ry);
    if (oben < 0 && s >= HALTE.gipfel) oben = w.time;
    if (oben >= 0 && w.time - oben > ZU) return amGipfel(w.time - oben - ZU, out);
    Object.assign(besuch, { gondel: i, um: w.time });
    Object.assign(out, { x: p.x + AUGE.x * c + AUGE.z * n, y: p.y + AUGE.y, z: p.z - AUGE.x * n + AUGE.z * c, heading: ry + Math.PI + (hoch() ? NEBEN.hoch : NEBEN.quer), pitch: -0.2, seated: true, way: s, veil: oben < 0 ? 0 : 1, look: { side: 2.6, up: 0.4, down: 0.6 } });
    schein({ plan: LICHT, frame: frame.makeRotationY(ry).setPosition(p) });
    const mitte = s < HALTE.mitte;
    out.stop = { name: mitte ? 'Bergdorf' : 'Bergstation', here: false, near: (mitte ? HALTE.mitte : HALTE.gipfel) - s < NAH };
    // Unterwegs steht man danach neben der Gondel in der Luft, wie beim Begleiten.
    if (oben < 0) {
      out.rat = 'Tipp, dann klingelt es.';
      out.tipp = () => {
        klang('glöckchen', out);
        const da = cw.cabins[i]!.riders[0];
        if (!da) return { ok: true, when: 'sofort', text: 'Kling, kling!' };
        besuch.gruß = w.time;
        stimme(da, 'gruß');
        return { ok: true, when: 'sofort', text: 'Kling! Da winkt dir jemand zu.' };
      };
    }
    out.after = s > HALTE.gipfel - 1.5 ? AUSSICHT : { x: p.x, y: p.y - 1.5, z: p.z, yaw: 2.6, pitch: 0.3, dist: 13 };
    return out;
  };
  function amGipfel(u: number, out: Eye): Eye | null {
    if (u > OBEN) return null;
    const weit = hoch() ? VOR.hoch : VOR.quer, x = kx - Math.sin(WEG) * weit, z = kz - Math.cos(WEG) * weit;
    leute([kind]);
    schein({ plan: GESICHTER, frame: frame.makeRotationY(kind.heading).setPosition(kx, kind.y, kz) });
    // Das Kind steht etwas neben der Mitte, dort ist die Stadt.
    schau(out, x, Math.max(kind.y, heightAt(x, z)) + VOR.auge, z, kx - Math.cos(WEG) * 0.5, kind.y + 0.75, kz + Math.sin(WEG) * 0.5);
    delete out.stop;
    delete out.way;
    out.after = { ...AUSSICHT, still: true };
    return Object.assign(out, { veil: 0, abschied: true, look: { side: 1.4, up: 0.5, down: 0.4 } });
  }
};
