import * as THREE from 'three';
import { TAU, approach, clamp, lerp, smooth } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import { greife, type Folk } from '../../../view/folk/folk.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Eye, Site } from '../../contract.ts';
import { place } from '../../place.ts';
import { LAGE } from './index.ts';
import { C, DRY, turn } from './kit.ts';
import { länge, truppe, unterwegs } from './truppe.ts';
import { DAUER, FÄDEN, FUSS, HEIM, HÄLT, LEIMSPIEGEL, PLATSCH, RISS, STIEFEL, WURF, ZIEHER, ZUM_STIEFEL, am, griffhöhe, hält, kippt, kommando, platz, ruckt, schlaufe, seite, sohle, tut } from './zug.ts';

type Punkt = readonly [x: number, y: number, z: number];
/** Stücke vom Knoten bis zum Ersten, dahinter eines je Zieher */
const SEIL = 14, /** Schritt auf dem Heimweg */ TEMPO = 2.3, HOCH = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3();
const seil = (g: Geo): void => void g.cyl(0.05, 0.05, 1, 0, 0, 0, 0xcdb084, DRY, 5);
/** Leim zieht sich in der Mitte dünn. Höhe 1. */
const faden = (g: Geo): void => void turn(g, [[0.42, 0], [0.2, 0.1], [0.09, 0.3], [0.06, 0.5], [0.08, 0.72], [0.17, 0.92], [0.34, 1]], 0, 0, 0, C.leim, { seg: 7, soft: true, snow: 0 });
const klecks = (g: Geo): void => void g.ball(0.2, 0, 0, 0, C.leim, { snow: 0, sy: 1.3 }, 6);
/** Spannt ein Teil der Höhe 1 von a nach b. */
function spannt(o: THREE.Object3D, a: Punkt, b: Punkt, dick = 1): void {
  V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const l = Math.max(0.001, V.length());
  o.position.set(...a);
  o.quaternion.setFromUnitVectors(HOCH, V.divideScalar(l));
  o.scale.set(dick, l, dick);
}
const FARBEN = [[0.62, 0.1], [0.02, 0.6], [0.33, 0.95], [0.12, 0.5], [0.86, 0.3]] as const;
const figur = (size: number, i: number, coat: number, hat: number, name: string): Folk => ({ x: 0, y: 0, z: 0, heading: 0, phase: i * 1.3, size, coat, hat, pose: 'steh', hold: '', carry: false, alpha: 0, name, kind: size < 0.9 ? 'kind' : 'mensch' });

export function stiefelzug(site: Site): { readonly figures: Folk[]; readonly update: (w: World, eye: Eye) => void } {
  const { stiefel } = LAGE, schuh = place(site, stiefel.model, [stiefel.x, 0, stiefel.z], stiefel.ry);
  const stücke = Array.from({ length: SEIL + ZIEHER.length }, () => site.part(seil)), fäden = FÄDEN.map(() => site.part(faden)), kleckse = Array.from({ length: 9 }, () => site.part(klecks));
  const zieher = ZIEHER.map((size, i) => figur(size, i, FARBEN[i]![0], FARBEN[i]![1], 'Stiefelzieher')), ruft: Folk = { ...figur(0.8, 7, 0.14, 0.75, 'Kommandokind'), hold: 'fähnchen' }, alle = [...zieher, ruft];
  const steht = (i: number, t: number): XZ => (i < zieher.length ? am(platz(i, t), seite(i)) : kommando(t));
  /** Von wo jeder aufbricht. Alle gehen denselben Weg, einer hinter dem anderen. */
  const von = alle.map((_, i) => steht(i, 0)), wege = (i: number): XZ[] => [von[i]!, ...HEIM], weit = länge([am(platz(4, RISS)), ...HEIM]) + 6;
  let kipp = 0, dran = true, zeit = 0, spritzt = -Infinity;
  const folge = truppe(DAUER, weit / TEMPO, (w) => w.hour > 8.4 && w.hour < 17.2, () => (dran ? 0 : WURF - 1.2));
  return {
    figures: alle,
    update: (w, { calm }) => {
      const stand = folge(w), { t, geht, brichtAuf } = stand, dt = w.time - zeit, sprung = !(dt >= 0 && dt < 0.5), vorher = kipp;
      zeit = w.time;
      // Lassen sie los, sinkt er zurück. Nur im Ablauf reißt das Seil und hält wieder; brechen sie dazwischen auf, bleibt es liegen.
      if (t === null) kipp = sprung ? 0 : approach(kipp, 0, 0.45 * dt);
      else kipp = kippt(t) + (calm ? 0 : 0.004 * Math.sin(w.time * 31) * ruckt(t));
      if (t !== null) dran = t < RISS || t >= HÄLT;
      else if (sprung) dran = true;
      schuh.pose({ kipp });
      if (!sprung && vorher > 0.02 && kipp <= 0.02 && (t === null || t > RISS)) {
        spritzt = w.time;
        for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; site.puff(FUSS[0] + Math.sin(STIEFEL.ry) + Math.cos(a) * 3, 0.4, FUSS[1] + Math.cos(STIEFEL.ry) + Math.sin(a) * 3, 0.5, 1, 1.4, 0.7, Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0.5); }
      }
      kleckse.forEach((o, i) => {
        const q = w.time - spritzt, a = i * 2.4, r = 2 + (2.2 + (i % 3) * 0.8) * q, y = 0.4 + (6 + (i % 4)) * q - 9 * q * q;
        o.visible = q >= 0 && q < 1.6 && y > 0.1 && !calm;
        o.position.set(FUSS[0] + Math.cos(a) * r, y, FUSS[1] + Math.sin(a) * r);
      });
      fäden.forEach((o, i) => {
        const [x, z, reißt] = FÄDEN[i]!, oben = sohle(z, kipp), ab = kipp > reißt || (t !== null && t >= RISS && reißt < 1), hoch = Math.max(0, oben.y - LEIMSPIEGEL);
        // Gerissen schnurrt der Faden in den Leim zurück.
        const h = !ab ? hoch : t !== null && t < RISS ? 0.8 * clamp((reißt + 0.05 - kipp) / 0.05) : 0, [ax, az] = am(z, -x), [bx, bz] = am(ab ? z : oben.d, -x);
        o.visible = h > 0.06;
        spannt(o, [ax, LEIMSPIEGEL - 0.03, az], [bx, LEIMSPIEGEL + h + 0.05, bz], clamp(1.9 / Math.sqrt(0.6 + h), 0.6, 2));
      });

      if (brichtAuf) alle.forEach((f, k) => { von[k] = [f.x, f.z]; });
      else if (!geht) alle.forEach((_, k) => { von[k] = steht(k, 0); });
      const gang = t === null ? unterwegs(alle.map((_, k) => wege(k)), stand, TEMPO) : [];
      alle.forEach((f, i) => {
        f.gruss = 0;
        if (t === null) {
          const { da, ...ort } = gang[i]!;
          Object.assign(f, ort, { pose: da ? 'steh' : 'geh', mood: 'froh' }, da && { heading: ZUM_STIEFEL });
          return;
        }
        const [x, z] = steht(i, t), jetzt = tut(t);
        Object.assign(f, { x, z, heading: ZUM_STIEFEL, alpha: 1, pose: jetzt, mood: t > 55.4 && t < 62 ? 'lacht' : t > 36 && t < PLATSCH + 1 ? 'staunt' : 'froh' });
        if (f === ruft) f.pose = jetzt === 'zieh' ? 'jubel' : jetzt === 'hinfall' ? 'verdutzt' : jetzt;
      });

      // Das Seil: vom Knoten zum Ersten, dann von Hand zu Hand. Losgelassen liegt es am Boden, abgerissen das vordere Ende auch.
      const tz = t ?? 0, liegt = t === null ? 1 : hält(t) ? 0 : smooth(0, 0.35, t - RISS) * (1 - smooth(WURF - 2, WURF - 1, t)), s = schlaufe(kipp), [lx, lz] = am(s.d), vorn = platz(0, tz) - 3.1, [gx, gz] = am(vorn, 0.4);
      const ende = (): Punkt => {
        if (dran) return [lx, s.y, lz];
        const flug = t === null ? 0 : smooth(WURF, HÄLT, t);
        if (flug > 0) return [lerp(gx, lx, flug), lerp(0.07, s.y, flug) + 3.4 * Math.sin(flug * Math.PI), lerp(gz, lz, flug)];
        const k = t === null ? 1 : clamp((t - RISS) / 0.9), ab = schlaufe(kippt(RISS)), [x, z] = am(lerp(ab.d, vorn, k), 0.4 * k);
        return [x, Math.max(0.07, lerp(ab.y, 0.07, k * k)), z];
      };
      const hand = (i: number): Punkt => { const [x, z] = am(platz(i, tz), liegt * (0.75 + Math.sin(i * 2.3) * 0.15)); return [x, lerp(griffhöhe(i), 0.06, liegt), z]; };
      const e = ende(), h0 = hand(0), schlaff = t === null || !dran ? 1 : 0, [nx, nz] = [Math.cos(STIEFEL.ry), Math.sin(STIEFEL.ry)];
      const punkt = (k: number): Punkt => {
        const q = Math.sin(k * Math.PI) * schlaff, quer = Math.sin(k * 9) * 0.5 * q;
        return [lerp(e[0], h0[0], k) - nx * quer, Math.max(0.06, lerp(e[1], h0[1], k) - q * (dran ? 2.6 : 0.6)), lerp(e[2], h0[2], k) + nz * quer];
      };
      stücke.forEach((o, i) => {
        const n = i - SEIL, [x, z] = am(platz(ZIEHER.length - 1, tz) + 1.1, 0.15 + liegt * 0.5);
        if (n < 0) spannt(o, punkt(i / SEIL), punkt((i + 1) / SEIL));
        else spannt(o, hand(n), n + 1 < ZIEHER.length ? hand(n + 1) : [x, 0.06, z]);
      });
      if (t === null || !hält(t)) return;
      const k = ruckt(t), wie = t < RISS ? 1 : smooth(WURF - 1, WURF - 0.4, t), [dx, dz] = [Math.sin(ZUM_STIEFEL), Math.cos(ZUM_STIEFEL)];
      zieher.forEach((f, i) => {
        const [x, y, z] = hand(i), an = (vor: number): { x: number; y: number; z: number } => ({ x: x + dx * vor * f.size, y, z: z + dz * vor * f.size });
        greife(f, { dreh: 0, neigt: -0.12 - 0.3 * k, nickt: 0.05 - 0.2 * smooth(0.2, 0.6, kipp), schaut: 0, l: an(0.4), r: an(0.2), wie });
      });
    },
  };
}
