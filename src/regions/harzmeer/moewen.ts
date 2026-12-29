import { damp, lerp, smooth } from '../../core/math.ts';
import type { World } from '../../sim/world.ts';
import type { Model, V3 } from '../model.ts';
import { dusk, place } from '../place.ts';
import type { Site } from '../contract.ts';
import { gull } from './clutter.ts';
import { nothing } from './kit.ts';
import { FAEHRE, imBoot } from './fahrplan.ts';
import { CRANE, onQuay } from './hafen/masse.ts';

/* Papiermöwen. Drei kreisen über dem Kran, drei folgen der Fähre, und eine fährt lieber mit. Nachts und bei Sturm sitzen sie auf dem Kai. */
type Art = 'kran' | 'boot' | 'gast';
export const VOEGEL: readonly { readonly art: Art; readonly ruht: V3; readonly ph: number }[] = [
  { art: 'kran', ruht: onQuay(-17.2, -0.5), ph: 0 }, { art: 'kran', ruht: onQuay(-16.1, -0.4), ph: 2.3 }, { art: 'kran', ruht: onQuay(-9.4, -0.5), ph: 4.4 },
  { art: 'boot', ruht: onQuay(12.4, -0.5), ph: 0.7 }, { art: 'boot', ruht: onQuay(13.3, -0.4), ph: 2.9 }, { art: 'boot', ruht: onQuay(17.9, -0.5), ph: 5.1 },
  { art: 'gast', ruht: [0, 0, 0], ph: 1.6 },
];
/** Auf der Bank ganz vorn, neben der Laterne */
const LOGE = { at: [-0.75, 0.59, 1.05], ry: 0.5 } as const;
type Ziel = { readonly at: V3; /** Blick, wenn er nicht aus dem Flug folgt */ readonly ry?: number; readonly sitzt: boolean };
function ziel(w: World, v: (typeof VOEGEL)[number], ruhig: boolean): Ziel {
  const t = w.time, { ph } = v;
  if (v.art === 'gast') { const l = imBoot(w, LOGE); return { at: [l.x, l.y, l.z], ry: l.ry + Math.sin(t * 0.21) * 0.5, sitzt: true }; }
  if (ruhig) return { at: v.ruht, ry: Math.sin(ph * 7 + Math.floor(t / 9 + ph)) * 0.9, sitzt: true };
  if (v.art === 'kran') { const a = t * 0.32 + ph, r = 8.5 + 1.6 * Math.sin(t * 0.13 + ph); return { at: [CRANE[0] + Math.sin(a) * r, CRANE[1] + 9.4 + Math.sin(t * 0.4 + ph * 2) * 0.8, CRANE[2] + 2.5 + Math.cos(a) * r * 0.8], sitzt: false }; }
  // Hinter dem fahrenden Boot in einer lockeren Reihe, sonst in weiten Kreisen darüber
  const f = FAEHRE.wo(w), fahrt = smooth(0.6, 3, Math.abs(f.tempo)), a = t * 0.36 + ph, hinten = 4.2 + ph * 0.9 + Math.sin(t * 0.5 + ph) * 1.2, quer = Math.sin(t * 0.43 + ph * 2) * 2.2, s = Math.sin(f.ry), c = Math.cos(f.ry);
  return { at: [f.x + lerp(Math.sin(a) * 6.5, -s * hinten + c * quer, fahrt), -6 + lerp(6.4, 3.7, fahrt) + Math.sin(t * 0.7 + ph) * 0.6, f.z + lerp(Math.cos(a) * 6.5, -c * hinten - s * quer, fahrt)], sitzt: false };
}

/** Der Körper fliegt mit, darum ist auch er ein bewegtes Teil. */
const voegelchen: Model<number> = { ...gull, base: nothing, parts: [{ name: 'rumpf', at: [0, 0, 0], draw: gull.base }, ...gull.parts] };
const GROSS = 1.4;

export function moewen(site: Site): (w: World, dt: number) => void {
  const schar = VOEGEL.map((v) => ({ v, bild: place(site, voegelchen, v.ruht), at: null as [number, number, number] | null, ry: 0, neig: 0, schlag: 0 }));
  for (const m of schar) m.bild.group.scale.setScalar(GROSS);
  return (w, dt) => {
    const ruhig = dusk(w) > 0.6 || w.weather.kind === 'sturm';
    for (const m of schar) {
      const z = ziel(w, m.v, ruhig), a = m.at;
      // Beim ersten Bild und nach einem Zeitsprung sind sie einfach dort.
      if (!a || m.v.art === 'gast' || Math.hypot(z.at[0] - a[0], z.at[2] - a[2]) > 45) { m.at = [...z.at]; m.ry = z.ry ?? m.ry; m.schlag = z.sitzt ? 0 : 1; }
      else {
        const vor: V3 = [...a], weit = Math.hypot(z.at[0] - a[0], z.at[1] - a[1], z.at[2] - a[2]), zug = 1 - Math.exp(-1.6 * dt), schritt = weit > 0 ? Math.min(weit * zug, 9 * dt) / weit : 0;
        for (const i of [0, 1, 2] as const) a[i] += (z.at[i] - a[i]) * schritt;
        const dx = a[0] - vor[0], dz = a[2] - vor[2], fliegt = !z.sitzt || weit > 0.25, wohin = fliegt && Math.hypot(dx, dz) > 0.2 * dt ? Math.atan2(dx, dz) : (z.ry ?? m.ry), d = Math.atan2(Math.sin(wohin - m.ry), Math.cos(wohin - m.ry)), dreh = d * (1 - Math.exp(-3 * dt));
        m.ry += dreh;
        m.neig = damp(m.neig, fliegt && dt > 0 ? Math.max(-0.5, Math.min(0.5, (-dreh / dt) * 0.35)) : 0, 3, dt);
        m.schlag = damp(m.schlag, fliegt ? 1 : 0, 4, dt);
      }
      const g = m.bild.group, t = w.time + m.v.ph * 3;
      g.position.set(...m.at!);
      g.rotation.set(0, m.ry, m.neig);
      // Sitzend angelegt; im Flug drei Schläge, dann gleiten
      m.bild.pose(lerp(-1.25, 0.16 + 0.42 * Math.sin(t * 7) * smooth(0.1, 0.5, Math.sin(t * 0.9)), m.schlag));
    }
  };
}
