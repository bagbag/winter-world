import { approach } from '../../core/math.ts';
import { trafos } from '../../world/layout.ts';
import type { Site, View } from '../contract.ts';
import { IRON, WARM } from './farben.ts';

/** Drehpunkt neben der Tür, Länge und Ausschlag. Elektrikerin Voltas Haltung 'hebel' (view/folk/acts.ts) greift genau hierhin. */
const X = 0.66, Y = 0.78, Z = 0.86, LONG = 0.46, DOWN = 2.35;

/** Großer roter Hebel an jedem Trafohäuschen: oben ist es dunkel, unten ist Licht. Das Lämpchen darüber geht mit an, sobald sie das Licht wieder einschaltet. */
export function hebel(site: Site): NonNullable<View['update']> {
  const { g } = site;
  const arms = trafos.map((t) => {
    g.at(t.x, 0, t.z, t.ry, () => {
      g.box(0.3, 0.86, 0.05, X, Y - 0.42, 0.775, 0x39424a, { snow: 0 });
      g.cyl(0.09, 0.09, 0.06, X, Y, 0.83, IRON, { rx: Math.PI / 2, snow: 0 }, 12);
      g.cone(0.13, 0.08, X, 1.62, 0.86, IRON, {}, 8);
      g.ball(0.055, X, 1.61, 0.86, 0xffc673, { glow: 3, q: t.q, snow: 0 }, 7);
    });
    const s = Math.sin(t.ry), c = Math.cos(t.ry), x = t.x + X * c + 1.1 * s, z = t.z - X * s + 1.1 * c;
    site.lamp({ x, z, r: 4.2, color: WARM, power: 1.5, q: t.q });
    const arm = site.part((d) => {
      d.beam([0, 0, 0], [0, LONG, 0], 0.032, 0xd3261d, { snow: 0 });
      d.ball(0.085, 0, LONG, 0, 0xf3c22f, { snow: 0 }, 12);
    });
    arm.position.set(t.x + X * c + Z * s, Y, t.z - X * s + Z * c);
    arm.rotation.order = 'YXZ';
    arm.rotation.y = t.ry;
    return arm;
  });
  const up = trafos.map(() => 0);
  return (w, dt) => {
    trafos.forEach((t, i) => {
      up[i] = approach(up[i]!, w.power.failed[t.q] ? 1 : 0, dt * 4);
      arms[i]!.rotation.z = -DOWN * (1 - up[i]! * up[i]! * (3 - 2 * up[i]!));
    });
  };
}
