import * as THREE from 'three';
import { smooth } from '../../core/math.ts';
import type { Site } from '../../regions/contract.ts';
import { STAPEL, hirsch, type Mitspieler } from '../../sim/weihnachtsmann.ts';
import type { World } from '../../sim/world.ts';
import { heightAt } from '../../world/layout.ts';
import type { Folk } from '../folk/folk.ts';
import { outfitOf } from '../folk/outfit.ts';
import { HÜFTEN, hirsch as leib, lauf, palette, sack, schlitten } from './modell.ts';

/** Bis hierher haben die Hirsche Beine. Danach sieht man nur noch die Leiber. */
const NAH = 90;

/** Schlitten, Hirsche und wer dazugehört. Wo alles ist, sagt `sim/weihnachtsmann.ts`. */
export function gespann(site: Site): { readonly figuren: readonly Folk[]; update(w: World, calm: boolean): void } {
  const fahrzeug = site.part(schlitten), beutel = site.part(sack);
  fahrzeug.add(beutel);
  beutel.position.set(0, 0.46, 0.36);
  const tiere = HÜFTEN.map(() => {
    const o = site.part(leib), beine = HÜFTEN.map(([x, y, z]) => {
      const b = site.part(lauf, { until: NAH });
      b.position.set(x, y, z);
      o.add(b);
      return b;
    });
    return { o, beine };
  });
  site.near(STAPEL.x, STAPEL.z, (g) => g.at(STAPEL.x, heightAt(STAPEL.x, STAPEL.z), STAPEL.z, 0, () => palette(g)));
  const wer = (name: string, size: number, more: Partial<Folk>): Folk => ({ x: 0, y: 0, z: 0, heading: 0, phase: 0, size, coat: 0.02, hat: 0.02, pose: 'steh', hold: '', carry: false, alpha: 0, name, ...more });
  const mann = wer('Weihnachtsmann', 1.05, { outfit: outfitOf('Weihnachtsmann') }), wichtel = wer('Beifahrer', 0.72, { elf: true, coat: 0.36, mood: 'froh' }), kind = wer('Kind vor der Tür', 0.72, { kind: 'kind', coat: 0.13 });
  const paare = (w: World): readonly (readonly [Folk, Mitspieler])[] => [[mann, w.weihnachtsmann.mann], [wichtel, w.weihnachtsmann.wichtel], [kind, w.weihnachtsmann.kind]];
  const E = new THREE.Euler(0, 0, 0, 'YXZ');
  return {
    figuren: [mann, wichtel, kind],
    update: (w, calm) => {
      const { weihnachtsmann: s } = w, { fahrt, t, lage: l } = s;
      for (const [f, m] of paare(w)) Object.assign(f, m);
      fahrzeug.visible = !!fahrt;
      mann.schein = null;
      if (fahrt) {
        const luft = !calm && l.y > 3 ? Math.sin(t * 2.1) * 0.03 : 0;
        fahrzeug.position.set(l.x, l.y, l.z);
        fahrzeug.quaternion.setFromEuler(E.set(l.neigung, l.kurs, l.rolle + luft));
        // In der Halle steht er im Gegenlicht. Wer mitfliegt, sieht ihn dort zuerst.
        const { x, y, z, heading } = s.mann;
        if (s.gast && l.y < 1.2 && l.z < 58) mann.schein = [x + Math.sin(heading) * 0.8, y + 1.2, z + Math.cos(heading) * 0.8, w.daylight * 2.2];
        // Hoch über den Dächern leuchtet ihm nur die eigene Laterne.
        if (l.y > 3) {
          const c = Math.cos(l.kurs), n = Math.sin(l.kurs), zu = Math.hypot(s.wichtel.x - l.x, s.wichtel.z - l.z) < 1.25 ? -0.8 : 0;
          mann.schein = [l.x + c * zu + n * 0.45, l.y + (zu ? 1.75 : 1.35), l.z - n * zu + c * 0.45];
        }
        beutel.scale.setScalar(0.42 + s.sack * 0.42);
      }
      tiere.forEach(({ o, beine }, i) => {
        const h = hirsch(fahrt, t, i), lauft = smooth(0, 0.12, h.los) * (h.y > 1.2 ? 1 : 0), a = t * 6.5 + i * 1.7;
        o.position.set(h.x, h.y + (calm ? 0 : Math.sin(a) * 0.07 * lauft), h.z);
        o.quaternion.setFromEuler(E.set(h.neigung + (calm ? 0 : Math.cos(a) * 0.06 * lauft), h.kurs, h.rolle));
        // Galopp in der Luft: vorn und hinten im Wechsel
        beine.forEach((b, k) => (b.rotation.x = lauft * (calm ? 0.25 * (k < 2 ? -1 : 1) : Math.sin(a + (k < 2 ? 0 : 2.4) + (k % 2) * 0.5) * 0.6)));
      });
    },
  };
}
