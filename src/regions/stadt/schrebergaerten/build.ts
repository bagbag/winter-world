import * as THREE from 'three';
import type { World } from '../../../sim/world.ts';
import type { Draw, Puff, Scene } from '../../contract.ts';
import { place, type Placed } from '../../place.ts';
import type { Auftritt } from '../auftritte.ts';
import { PRUST, NIES, ELEFANT } from './eisspiel.ts';
import { lage } from './index.ts';
import type { V3, Zeit } from './kit.ts';
import { GARTENBAHN } from './meisenzug.ts';
import { GARTEN, ZWERGE, staub } from './zwergenspiel.ts';

/** Bis hierher erkennt man Zug, Vögel und Pforten. */
const NAH = 130;
/** Der kleine Eispinguin in Tischkoordinaten, dorthin prustet der Elefant. */
const PINGU: V3 = [18.75, 0.75, 73.35], ELEFANTENFUSS: V3 = [20.35, 0.15, 72.1];

/** Schnee und Dampf zu den Auftritten. `zuvor` ist die Weltzeit des letzten Bildes: So stiebt alles genau einmal. */
function stiebt(w: World, zuvor: number, puff: Puff, rüssel: THREE.Object3D, lok: THREE.Object3D, ruhig: boolean): void {
  const p = new THREE.Vector3(), jetzt = (a: Auftritt, t: number): boolean => zuvor < a.ab + t && a.ab + t <= w.time;
  if (!ruhig) for (const a of ZWERGE.folge(w)) for (const [t, x, z, n] of staub(a)) if (jetzt(a, t))
    for (let i = 0; i < n; i++) puff(GARTEN[0] + x + Math.cos(i * 2.4) * 0.2, 0.12, GARTEN[1] + z + Math.sin(i * 2.4) * 0.2, 0.09, 1.15, 0.7, 0.35, Math.cos(i * 2.4) * 0.35, Math.sin(i * 2.4) * 0.35, 0.3);
  for (const a of ELEFANT.folge(w)) {
    const t = w.time - a.ab;
    if (a.stufe === 0 && t > PRUST.ab && t < PRUST.bis) {
      rüssel.updateWorldMatrix(true, false);
      p.set(0, 0.1, 0.24).applyMatrix4(rüssel.matrixWorld);
      const weit = Math.min(1, (t - PRUST.ab) / 0.3);
      for (let i = 0; i < (ruhig ? 1 : 3); i++) { const u = ((Math.floor(w.time * 60) * 3 + i) * 0.618 % 1) * weit; puff(p.x + (PINGU[0] - p.x) * u, p.y + (PINGU[1] - p.y) * u + 0.9 * u * (1 - u), p.z + (PINGU[2] - p.z) * u, 0.05 + 0.05 * u, 1.2, 0.35, -0.2, 0, 0, 0.7); }
    }
    if (a.stufe === 2 && (jetzt(a, NIES.ab) || jetzt(a, NIES.landet))) for (let i = 0; i < (ruhig ? 5 : 14); i++) { const q = i * 0.45; puff(ELEFANTENFUSS[0] + Math.cos(q) * 0.8, ELEFANTENFUSS[1], ELEFANTENFUSS[2] + Math.sin(q) * 0.7, 0.13, 1.2, 0.9, 0.3, Math.cos(q) * 0.8, Math.sin(q) * 0.8, 0.4); }
  }
  for (const a of GARTENBAHN.folge(w)) for (const t of [0.02, 0.3]) if (jetzt(a, t)) {
    lok.updateWorldMatrix(true, false);
    p.set(0, 0.28, 0.12).applyMatrix4(lok.matrixWorld);
    for (let i = 0; i < 3; i++) puff(p.x, p.y + i * 0.05, p.z, 0.05, 1.1, 1, 0.5, 0.05, 0, 0.8);
  }
}

export const scene: Scene = {
  build: (site) => {
    const orte = lage.map((l) => place(site, l.model, l.at, l.ry)), nah = new THREE.Group();
    for (const { raum, at: [x, y, z], ry } of lage) if (raum) {
      // Die Laube steht im Garten, der Garten auf dem Tisch.
      const [rx, hoch, rz] = raum.at, s = Math.sin(ry), c = Math.cos(ry), dreh = ry + (raum.ry ?? 0), at: V3 = [x + c * rx + s * rz, y + hoch, z - s * rx + c * rz];
      const stube = site.interior({ ...raum.plan, at, ry: dreh }), hier = (d: Draw): Draw => stube((g) => g.at(...at, dreh, () => d(g)));
      hier(raum.fest)(site.g);
      site.near(at[0], at[2], hier(raum.nah));
    }
    // Kohl und Elefant sind die Blickfänge und bleiben auch von weitem stehen.
    const fern = new THREE.Group(), wo = (id: string): Placed<Zeit> => orte[lage.findIndex((l) => l.spiel?.id === id)]!, elefant = wo(ELEFANT.id);
    orte.forEach((o, i) => (i && o !== elefant ? nah : fern).add(o.group));
    const rüssel = elefant.parts.get('rüssel2')!, lok = wo(GARTENBAHN.id).parts.get('lok')!;
    let zuvor = Infinity;
    return {
      group: fern,
      detail: { group: nah, until: NAH },
      update: (w, _, eye) => {
        const { time, day, hour } = w;
        orte.forEach((o, i) => { const { spiel } = lage[i]!; o.pose({ time, day, hour, ruhig: eye.calm, ...(spiel && { folge: spiel.folge(w) }) }); });
        if (time > zuvor && time - zuvor < 0.5) stiebt(w, zuvor, site.puff, rüssel, lok, eye.calm);
        zuvor = time;
      },
    };
  },
};
