import * as THREE from 'three';
import { clamp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import { augapfel, pupille } from '../../augen.ts';
import type { Eye, Site } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { SIEDLUNG } from '../lage.ts';
import { chimneys } from './index.ts';
import { C } from './kit.ts';
import { HOLT, kamin } from './kronkorken.ts';
import { dosenrohr, kamine } from './siedlung.ts';

/** Die drei Kamine und das Rohr auf der Dose: Sie blasen Ringe, wachen dabei auf und wiegen sich beim Lied. */
type Bau = {
  readonly fuß: V3; readonly ry: number; readonly fein: (g: Geo) => void; readonly grob: (g: Geo) => void;
  /** Öffnung und wohin sie bläst (Neigung nach +x) */ readonly mund: V3; readonly neigt: number;
  /** Höhe des Gesichts, Halbmesser des Kamins dort, Größe der Augen */ readonly blick: readonly [y: number, r: number, k: number];
  readonly farbe: number;
};
const an = (i: number): Pick<Bau, 'fuß' | 'ry'> => { const [x, z, ry] = chimneys[i]!; return { fuß: [SIEDLUNG.x + x, SIEDLUNG.y, SIEDLUNG.z + z], ry }; };
const steht = (i: number): Pick<Bau, 'fuß' | 'ry' | 'fein' | 'grob'> => ({ ...an(i), grob: kamine[i]!.base, fein: (g) => { kamine[i]!.base(g); kamine[i]!.detail(g); } });
/** Reihenfolge wie RÄDER. Der Ring hat die Farbe des Kronkorkens, daran erkennt man, wer zu wem gehört. */
const BAUTEN: readonly Bau[] = [
  { ...steht(1), mund: [0, 8.3, 0], neigt: 0, blick: [6.1, 1.02, 1.5], farbe: 0xffd470 },
  { ...steht(0), mund: [0, 6.6, 0], neigt: 0, blick: [4.55, 1.02, 1.4], farbe: 0x8fc0ff },
  { fuß: [SIEDLUNG.x, SIEDLUNG.y + 4.3, SIEDLUNG.z], ry: 0, fein: dosenrohr, grob: dosenrohr, mund: [0.4, 1.8, 0], neigt: 1.08, blick: [0.3, 1.62, 1.9], farbe: 0xff8a7a },
  { ...steht(2), mund: [1.6, 7.9, 0], neigt: 1.03, blick: [5.4, 0.44, 1.3], farbe: 0x7fe0d0 },
];
const RINGE = 5, LEBT = 2.7;

export function kaminbild(site: Site): { readonly group: THREE.Group; update(w: World, eye: Eye): void } {
  const group = new THREE.Group();
  const mund = (g: Geo): void => { g.ball(0.2, 0, 0, 0, C.rot, { snow: 0, sz: 0.4 }, 9); g.ball(0.14, 0, 0, 0.04, C.russ, { snow: 0, sz: 0.4 }, 9); };
  // Nachts kommt das Lampenlicht vom Boden nicht bis zu den Augen hinauf.
  const auge = (g: Geo): void => { g.glow = 0.35; g.q = -1; augapfel(g); };
  const alle = BAUTEN.map((b, i) => {
    const leib = site.part([{ draw: b.fein, until: 95 }, { draw: b.grob, until: Infinity }]), dreht = new THREE.Group(), kopf = new THREE.Group();
    const [, r, k] = b.blick, x = Math.min(0.3 * k, r * 0.62), z = Math.sqrt(Math.max(0, r * r - x * x));
    const augen = [-1, 1].map((s) => { const a = site.part(auge), p = site.part(pupille); p.position.z = 0.1; a.add(p); a.position.set(s * x, 0, z); a.rotation.y = s * Math.asin(clamp(x / r)) * 0.5; kopf.add(a); return a; });
    const o = site.part(mund);
    o.position.set(0, -0.42 * k, r + 0.02);
    kopf.add(o);
    dreht.position.set(...b.fuß);
    dreht.rotation.y = b.ry;
    dreht.add(leib, kopf);
    const ring = (g: Geo): void => void g.torus(1, 0.17, 0, 0, 0, b.farbe, { snow: 0, glow: -0.35, rx: Math.PI / 2 });
    const ringe = Array.from({ length: RINGE }, () => site.part(ring));
    dreht.add(...ringe);
    group.add(dreht);
    return { b, i, leib, kopf, augen, o, ringe, dreht };
  });
  return {
    group,
    update: (w, eye) => {
      for (const { b, i, leib, kopf, augen, o, ringe, dreht } of alle) {
        const { stöße, wach, wiegt } = kamin(w, i), t = stöße.at(-1)?.t ?? Infinity, kraft = stöße.at(-1)?.kraft ?? 0, k = eye.calm ? 0.25 : 1;
        // Luft holen, sich strecken, nachfedern
        const streckt = t === Infinity ? 0 : k * kraft * (t < HOLT ? -0.12 * Math.sin((t / HOLT) * Math.PI * 0.5) : -0.12 * Math.exp(-14 * (t - HOLT)) + 0.2 * Math.exp(-4.5 * (t - HOLT)) * Math.sin(13 * (t - HOLT)));
        leib.scale.set(1 - streckt * 0.5, 1 + streckt, 1 - streckt * 0.5);
        const neigung = eye.calm ? 0 : 0.07 * wiegt;
        dreht.rotation.set(0, b.ry, neigung);
        const [y, , gr] = b.blick, zu = Math.atan2(eye.x - b.fuß[0], eye.z - b.fuß[2]) - b.ry;
        kopf.visible = wach > 0.02;
        kopf.position.y = y * (1 + (y > 0 ? streckt : 0));
        kopf.rotation.y = zu;
        const zwinkert = (w.time + i * 0.7) % 2.3 < 0.12 ? 0.12 : 1, bläst = smooth(0, HOLT, t) * (1 - smooth(0.3, 0.55, t));
        for (const a of augen) a.scale.set(gr * wach, gr * wach * zwinkert * (1 - 0.25 * bläst), gr);
        o.scale.setScalar(gr * wach * (0.45 + 0.75 * bläst));
        ringe.forEach((r, j) => {
          const s = stöße.at(-1 - j), u = s ? s.t - HOLT : -1;
          r.visible = u > 0 && u < LEBT;
          if (!s || !r.visible) return;
          const weit = 0.35 + (eye.calm ? 0.5 : 3.4) * (1 - Math.exp(-1.1 * u)), gross = s.kraft * (0.45 + 1.25 * (1 - Math.exp(-2.2 * u))), dick = 1 - smooth(LEBT * 0.6, LEBT, u);
          // Erst dahin, wohin die Öffnung zeigt, dann nach oben
          const a = b.neigt * (1 - 0.6 * smooth(0, 1.2, u));
          r.position.set(b.mund[0] + Math.sin(a) * weit, b.mund[1] + Math.cos(a) * weit, b.mund[2]);
          r.rotation.set(eye.calm ? 0 : 0.12 * Math.sin(u * 5), 0, -a);
          r.scale.set(gross, gross * dick, gross);
        });
      }
    },
  };
}
