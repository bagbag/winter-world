import * as THREE from 'three';
import { TAU, damp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Eye, Site } from '../../contract.ts';
import { place } from '../../place.ts';
import type { V3 } from '../../model.ts';
import { gull } from '../clutter.ts';
import { nothing } from '../kit.ts';
import { DIE, DIE_AT, die } from './harbour.ts';
import { CRANE, PIVOT_Y, SITZE, WURF } from './masse.ts';
import { HEIM, LIEGT, TUTET, boot, wurf, type Zahl } from './wuerfel.ts';

const H = DIE / 2, X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
/** Welche Seite des Würfels die Zahl trägt; Gegenseiten ergeben zusammen sieben. */
const SEITE: Readonly<Record<Zahl, THREE.Vector3>> = { 1: Y.clone().negate(), 2: Z, 3: X, 4: X.clone().negate(), 5: Z.clone().negate(), 6: Y };
/** Er lehnt schräg, die Zahl schaut vom Wasser aus nach vorn oben. So liest jeder dieselbe. Eine Drei steht auch auf der Seite wie eine Drei. */
const LEHNT = 0.62, LIEGT_HOCH = H * (Math.cos(LEHNT) + Math.sin(LEHNT));
const OBEN = Object.fromEntries(([1, 2, 3, 4, 5, 6] as const).map((n) => [n, new THREE.Quaternion().setFromAxisAngle(X, -LEHNT).multiply(new THREE.Quaternion().setFromUnitVectors(SEITE[n], Z))])) as unknown as Readonly<Record<Zahl, THREE.Quaternion>>;
/** Wo die Möwen in der Luft stehen: die Augen der Zahl, in Schritten nach rechts und nach hinten. Sie liegen flach über dem Wasser, so stimmt das Muster auch von oben. */
const AUGEN: Readonly<Record<Zahl, readonly (readonly [number, number])[]>> = {
  1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[1, 1], [0, 0], [-1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]],
};
const SCHRITT = 1.6, TIEF = 2.7, ZUR_KAMERA = 9.3, HOCH = 0.5, GROSS = 1.7, IN_DER_LUFT = 1.35;
const winkel = (d: number): number => Math.atan2(Math.sin(d), Math.cos(d));

export type Wurfbild = {
  /** `slew`: Drehung des Krans. Liefert, ob der Würfel noch an ihm hängt und wie weit der Kran ohne ihn nach vorn nickt. */
  update(w: World, dt: number, eye: Eye, slew: number): { readonly amKran: boolean; readonly nick: number };
};
/** Der Würfel fällt vom Kran auf den Kai, und so viele Möwen fliegen seine Zahl nach. */
export function wurfbild(site: Site): Wurfbild {
  const würfel = site.part(die);
  würfel.visible = false;
  // Ab hier fliegt er. Festgehalten beim Tipp, denn der Kran dreht weiter, und ein zweiter Tipp trifft ihn auch in der Luft.
  const von = new THREE.Vector3(), vonQ = new THREE.Quaternion(), rolle = new THREE.Quaternion(), achse = new THREE.Vector3(0.8, 0.25, -0.55).normalize(), q = new THREE.Quaternion();
  const daheim = new THREE.Vector3(), daheimQ = new THREE.Quaternion();
  let zeit = -1, dampf = 0;
  /** Um den Kran herum statt durch ihn hindurch */
  const herum = (a: THREE.Vector3, b: { readonly x: number; readonly z: number }, u: number): readonly [x: number, z: number] => {
    const [ax, az, bx, bz] = [a.x - CRANE[0], a.z - CRANE[2], b.x - CRANE[0], b.z - CRANE[2]], r = Math.hypot(ax, az), s = Math.hypot(bx, bz), w0 = Math.atan2(ax, az), w1 = w0 + winkel(Math.atan2(bx, bz) - w0) * u, k = r + (s - r) * u + Math.sin(u * Math.PI) * 0.6;
    return [CRANE[0] + Math.sin(w1) * k, CRANE[2] + Math.cos(w1) * k];
  };
  /** Ein Würfel auf der Kante ragt höher. So taucht keine Ecke in den Boden. */
  const halb = (r: THREE.Quaternion): number => { const e = new THREE.Matrix4().makeRotationFromQuaternion(r).elements; return H * (Math.abs(e[1]!) + Math.abs(e[5]!) + Math.abs(e[9]!)); };

  const rumpf = (g: Parameters<typeof gull.base>[0]): void => gull.base(g);
  const schar = SITZE.map((at, i) => {
    const m = place(site, { ...gull, base: nothing, parts: [{ name: 'rumpf', at: [0, 0, 0], draw: rumpf }, ...gull.parts.map((p) => ({ ...p, parent: 'rumpf' }))] }, at);
    m.group.scale.setScalar(GROSS);
    return { m, sitz: at, at: [...at] as [number, number, number], ry: ruhe(i), auf: 0, i };
  });

  return {
    update: (w, dt, eye, slew) => {
      const n = wurf(w), t = n ? w.time - n.zeit : Infinity, ruhig = eye.calm;
      daheim.set(CRANE[0] + Math.sin(slew) * DIE_AT[2], CRANE[1] + PIVOT_Y + DIE_AT[1], CRANE[2] + Math.cos(slew) * DIE_AT[2]);
      daheimQ.setFromAxisAngle(Y, slew);
      if (n && n.zeit !== zeit) {
        if (n.nr === 1 || !würfel.visible) { von.copy(daheim); vonQ.copy(daheimQ); } else { von.copy(würfel.position); vonQ.copy(würfel.quaternion); }
        zeit = n.zeit;
      }
      const boden = WURF[1] + LIEGT_HOCH;
      würfel.visible = n !== null;
      würfel.scale.setScalar(1);
      if (n && ruhig) {
        // Nichts fällt: Er geht hier aus und liegt dort da.
        const da = smooth(0.35, 0.9, t) * (1 - smooth(HEIM, HEIM + 0.4, t)), fort = n.nr === 1 ? 1 - smooth(0, 0.35, t) : 0, zurück = smooth(HEIM + 0.4, HEIM + 0.9, t), amKran = fort > 0 || zurück > 0;
        würfel.position.copy(amKran ? daheim : WURF_V); würfel.position.y = amKran ? daheim.y : boden;
        würfel.quaternion.copy(amKran ? daheimQ : OBEN[n.zahl]);
        würfel.scale.setScalar(Math.max(0.001, fort, zurück, da));
      } else if (n && t < HEIM) {
        const tief = von.y < boden + 0.8, los = tief ? 0 : 0.18, auf = 1.15, f = Math.max(0, t - los), u = smooth(0, LIEGT - los, f), z = OBEN[n.zahl];
        q.copy(vonQ).slerp(z, smooth(0.1, 1.3, f));
        // Am Ende rollt er noch über die Kante. Ganze Umdrehungen, damit er auf der Zahl liegen bleibt.
        q.premultiply(rolle.setFromAxisAngle(achse, TAU * 2 * (1 - (1 - Math.min(1, f / (LIEGT - los))) ** 1.7)));
        // Hoch und hinunter, dann zwei kleine Hüpfer
        const T = auf - los, hoch = tief ? 9.5 : 3.6, fall = von.y + hoch * f - ((von.y - boden + hoch * T) / (T * T)) * f * f;
        const hüpf = (a: number, b: number, h: number): number => (t > a && t < b ? 4 * h * ((t - a) / (b - a)) * (1 - (t - a) / (b - a)) : 0);
        const wackelt = tief ? 0 : Math.sin(Math.min(1, t / los) * Math.PI * 3) * 0.1 * (t < los ? 1 : 0), [x, zz] = herum(von, WURF_V, u);
        const y = t < auf ? fall - WURF[1] : LIEGT_HOCH + hüpf(auf, 1.55, 1) + hüpf(1.55, 1.8, 0.3);
        würfel.quaternion.copy(q);
        würfel.position.set(x, WURF[1] + Math.max(y, halb(q)) + wackelt, zz);
      } else if (n) {
        const u = smooth(HEIM, HEIM + 1, t), [x, z] = herum(WURF_V, daheim, u);
        würfel.quaternion.copy(OBEN[n.zahl]).slerp(daheimQ, u).premultiply(rolle.setFromAxisAngle(Y, TAU * u));
        würfel.position.set(x, boden + (daheim.y - boden) * u + Math.sin(u * Math.PI) * 1.9, z);
      }
      // Zweimal tuten, zweimal Dampf. Er steigt neben dem Bord auf, vor dem hellen Segel sähe man ihn nicht.
      const tutet = n?.zahl === 6 && TUTET.some((a) => t > LIEGT + a && t < LIEGT + a + 0.5);
      if (tutet && (dampf += dt) > 0.07) {
        dampf = 0;
        const b = boot(w);
        site.puff(b.x + 0.3, WURF[1] + 0.8, b.z + 1.5, 0.5, 1.2, 2, 1.7, 0.5, 0.3);
      }

      // Die Möwen fliegen die Augen nach, dem Zuschauer zugewandt und über dem Wasser: Dort heben sie sich ab.
      const fliegt = n && t > LIEGT - 0.15 && t < HEIM - 0.6 ? AUGEN[n.zahl] : n && t <= LIEGT ? null : [], ya = Math.max(-1.1, Math.min(1.1, Math.atan2(eye.x - WURF[0], eye.z - WURF[2]))), rx = Math.cos(ya), rz = -Math.sin(ya);
      for (const m of schar) {
        const auge = fliegt?.[m.i], bleibt = fliegt === null && m.auf > 0.5;
        const ziel: V3 = auge ? [WURF[0] + Math.sin(ya) * (ZUR_KAMERA - auge[1] * TIEF) + rx * auge[0] * SCHRITT, WURF[1] + HOCH + auge[1] * 0.5 + (ruhig ? 0 : 0.12 * Math.sin(w.time * 2.6 + m.i)), WURF[2] + Math.cos(ya) * (ZUR_KAMERA - auge[1] * TIEF) + rz * auge[0] * SCHRITT] : bleibt ? m.at : m.sitz;
        const weit = Math.hypot(ziel[0] - m.at[0], ziel[1] - m.at[1], ziel[2] - m.at[2]), g = m.m.group;
        let größe = 1;
        if (ruhig) {
          // Nichts fliegt: Sie sitzt hier nicht mehr und steht dort.
          if (weit > 0.6) { m.auf = damp(m.auf, -1, 5, dt); if (m.auf < -0.9) { m.at = [...ziel]; m.auf = 0; } größe = Math.max(0.001, 1 - Math.max(0, -m.auf) / 0.9); } else m.auf = damp(m.auf, auge ? 1 : 0, 5, dt);
        } else {
          const zug = 1 - Math.exp(-(4.2 - m.i * 0.25) * dt), s = weit > 0 ? Math.min(weit * zug, 13 * dt) / weit : 0;
          for (const k of [0, 1, 2] as const) m.at[k] += (ziel[k] - m.at[k]) * s;
          m.auf = damp(m.auf, auge || bleibt || weit > 0.25 ? 1 : 0, 7, dt);
        }
        m.ry += winkel((auge || bleibt ? ya : weit > 0.6 ? Math.atan2(ziel[0] - m.at[0], ziel[2] - m.at[2]) : ruhe(m.i) + 0.35 * Math.sin(Math.floor(w.time / 5 + m.i * 0.7) * 2.4)) - m.ry) * (1 - Math.exp(-5 * dt));
        g.position.set(...m.at);
        g.rotation.set(0, m.ry, 0);
        const auf = Math.max(0, m.auf);
        g.scale.setScalar(GROSS * größe * (1 + (IN_DER_LUFT - 1) * auf));
        m.m.pose(-1.25 * (1 - auf) + auf * (ruhig ? 0.25 : 0.15 + 0.6 * Math.sin(w.time * 12 + m.i * 1.3)));
      }
      return { amKran: n === null, nick: n && !ruhig ? smooth(0.18, 0.7, t) * (1 - smooth(HEIM + 0.85, HEIM + 1.15, t)) * (0.035 + 0.05 * Math.exp(-Math.max(0, t - 0.5) * 1.6) * Math.cos((t - 0.5) * 7)) : 0 };
    },
  };
}
const WURF_V = new THREE.Vector3(...WURF);
/** Blick aufs Wasser, jede ein wenig anders */
const ruhe = (i: number): number => Math.sin(i * 2.3) * 0.7;
