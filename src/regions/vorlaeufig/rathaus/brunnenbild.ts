import type * as THREE from 'three';
import { TAU, clamp } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Eye, Site } from '../../contract.ts';
import { BRUNNEN, DAUER, HEIM, HERR, KINDER, PLATSCHER, auftritt, offen, strahl } from './brunnen.ts';
import { truppe, unterwegs } from './truppe.ts';

const BLAU = 0x4fa9dc, HELL = 0xbfe6f7, NASS = { snow: 0, glow: 0.12 } as const, TEMPO = 2.2, TROPFEN = 10;
/** Bis hierher reicht das Wasser, wenn es offen ist. */
const RAND = BRUNNEN.r * 0.96;
function wasser(g: Geo): void {
  g.cyl(RAND, RAND, 0.012, 0, 0, 0, BLAU, NASS, 30);
  g.cyl(RAND * 0.62, RAND * 0.62, 0.006, 0, 0.012, 0, 0x6dbde6, NASS, 24);
}
/** Sechs Bögen und einer in der Mitte, Höhe 1 */
function bögen(g: Geo): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, p = (k: number): readonly [number, number, number] => [Math.cos(a) * (0.16 + 0.75 * k), 4 * 0.72 * k * (1 - k), Math.sin(a) * (0.16 + 0.75 * k)];
    for (let k = 0; k < 5; k++) g.beam(p(k / 5), p((k + 1) / 5), 0.045, HELL, NASS);
  }
  g.cyl(0.05, 0.1, 0.95, 0, 0, 0, HELL, NASS, 7);
  g.ball(0.14, 0, 0.98, 0, HELL, { ...NASS, sy: 0.7 }, 7);
}
const welle = (g: Geo): void => void g.torus(1, 0.05, 0, 0, 0, HELL, { ...NASS, rx: Math.PI / 2 });
const tropfen = (g: Geo): void => void g.ball(0.11, 0, 0, 0, HELL, { ...NASS, sy: 1.3 }, 5);
const figur = (size: number, i: number, coat: number, hat: number, name: string): Folk => ({ x: 0, y: 0, z: 0, heading: 0, phase: i * 1.7, size, coat, hat, pose: 'steh', hold: '', carry: false, alpha: 0, name, kind: size < 0.9 ? 'kind' : 'mensch' });

export function badebrunnen(site: Site): { readonly figures: Folk[]; readonly update: (w: World, eye: Eye) => void } {
  const teich = site.part(wasser), sprudel = site.part(bögen), ring = site.part(welle), spritzer: THREE.Object3D[] = Array.from({ length: TROPFEN }, () => site.part(tropfen));
  const rollen = [...KINDER, HERR], figures = [figur(0.8, 1, 0.58, 0.1, 'Badekind'), figur(0.76, 2, 0.02, 0.6, 'Badekind'), figur(0.82, 3, 0.36, 0.95, 'Badekind'), figur(1.04, 4, 0.72, 0.02, 'Herr am Brunnen')];
  const zuhause = rollen.map((r): XZ => { const { x, z } = auftritt(r, 0); return [x, z]; }), von = [...zuhause];
  const wege = (i: number): XZ[] => [von[i]!, ...HEIM], weit = 38;
  const folge = truppe(DAUER, weit / TEMPO, (w) => w.hour > 8.6 && w.hour < 18.6);
  let zeit = 0, auf = 0, steigt = 0, tief = rollen.map(() => 0);
  return {
    figures,
    update: (w, { calm }) => {
      const stand = folge(w), { t, fern, geht, brichtAuf } = stand, dt = w.time - zeit, sprung = !(dt >= 0 && dt < 0.5);
      zeit = w.time;
      // Brechen sie mitten im Bad auf, geht das Wasser zu, sobald alle herausgeklettert sind.
      const zu = (ist: number, schnell: number): number => (sprung ? 0 : Math.max(0, ist - schnell * dt));
      auf = t === null ? (fern > 1.2 || !geht ? zu(auf, 1) : auf) : offen(t);
      steigt = t === null ? zu(steigt, 0.8) : strahl(t);
      teich.visible = auf > 0.01;
      teich.position.set(BRUNNEN.x, 0.062, BRUNNEN.z);
      teich.scale.set(Math.max(0.01, auf), 1, Math.max(0.01, auf));
      sprudel.visible = steigt > 0.02;
      sprudel.position.set(BRUNNEN.x, 0.06, BRUNNEN.z);
      sprudel.scale.set(1, Math.max(0.02, steigt * (1.75 + (calm ? 0 : 0.12 * Math.sin(w.time * 5)))), 1);

      const p = t === null ? undefined : PLATSCHER.findLast(([s]) => t >= s), q = p ? t! - p[0] : Infinity, stark = p?.[3] ?? 0, k = clamp(q / 1.1);
      ring.visible = q < 1.1;
      if (p) ring.position.set(p[1], 0.085, p[2]);
      ring.scale.set(0.2 + k * 0.75 * stark ** 0.5, 1 - k, 0.2 + k * 0.75 * stark ** 0.5);
      spritzer.forEach((o, i) => {
        const a = i * 2.4, r = (0.5 + (i % 3) * 0.35) * q * stark, y = (3.4 + (i % 4) * 0.8) * Math.sqrt(stark) * q - 7 * q * q;
        o.visible = !!p && y > 0 && !calm;
        if (p) o.position.set(p[1] + Math.cos(a) * r, 0.1 + y, p[2] + Math.sin(a) * r);
      });

      if (brichtAuf) figures.forEach((f, i) => { [von[i], tief[i]] = [[f.x, f.z], f.y]; });
      else if (!geht) von.splice(0, von.length, ...zuhause);
      const gang = t === null ? unterwegs(figures.map((_, i) => wege(i)), stand, TEMPO) : [];
      figures.forEach((f, i) => {
        if (t === null) {
          // Vom Rand des Brunnens an geht es zu Fuß, vorher wird geklettert.
          const { x, z, heading, alpha, da } = gang[i]!;
          Object.assign(f, { x, y: geht ? tief[i]! * (1 - clamp(fern / 0.7)) : 0, z, heading: da ? Math.atan2(BRUNNEN.x - x, BRUNNEN.z - z) : heading, pose: da ? 'steh' : geht ? 'renn' : 'geh', mood: 'froh', alpha });
        } else Object.assign(f, auftritt(rollen[i]!, t), { alpha: 1 });
      });
    },
  };
}
