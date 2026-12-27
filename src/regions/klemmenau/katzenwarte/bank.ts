import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Geo } from '../../../view/geo.ts';
import { BANK } from './haltungen.ts';

/** Zimmerboden unter der Oberkante des Rahmens, wie in view/room.ts */
const BODEN_ZIMMER = -50.4;
export const BANKMASS = { x: 40, vorn: -1.6, hinten: -33 } as const;

/** Truhenbank an der rechten Tischkante mit Polster. Ursprung wie bei der Katze. Ohne Schnee zeichnen. */
export function bank(g: Geo): void {
  g.snow = 0;
  const { x: B, vorn, hinten } = BANKMASS, tief = vorn - hinten, mz = (vorn + hinten) / 2;
  const holz = 0x7a4f30, dunkel = 0x573622, stoff = 0x31576b, naht = 0xd9b77a;
  const rund = (w: number, h: number, d: number, r: number, x: number, y: number, z: number, c: number) => {
    const q: THREE.BufferGeometry = new RoundedBoxGeometry(w, h, d, 3, r);
    const p = q.index ? q.toNonIndexed() : q;
    p.deleteAttribute('uv');
    g.add(p, x, y, z, 1, 1, 1, c);
  };
  // Drei Polster, Paspel, Knöpfe
  for (let i = -1; i <= 1; i++) {
    const w = (2 * B) / 3 - 0.5, x = i * ((2 * B) / 3);
    rund(w, 5, tief, 2.1, x, BANK - 2.5, mz, stoff);
    for (const z of [vorn - 0.55, hinten + 0.55]) g.beam([x - w / 2 + 2, BANK - 0.62, z], [x + w / 2 - 2, BANK - 0.62, z], 0.2, naht);
    for (const s of [-1, 1]) g.beam([x + s * (w / 2 - 0.55), BANK - 0.62, vorn - 2], [x + s * (w / 2 - 0.55), BANK - 0.62, hinten + 2], 0.2, naht);
    for (const kx of [-6.5, 6.5]) for (const kz of [-7, 7]) g.ball(0.62, x + kx, BANK + 0.02, mz + kz, 0x24424f, { sy: 0.3 }, 10);
  }
  // Truhe
  g.box(2 * B + 1.6, 2.4, tief + 1.2, 0, BANK - 7.3, mz, holz);
  g.box(2 * B, BANK - 7.3 - BODEN_ZIMMER - 3, tief - 0.6, 0, BODEN_ZIMMER + 3, mz, dunkel);
  for (const s of [-1, 1]) {
    g.box(4, 3, tief, s * (B - 3), BODEN_ZIMMER, mz, holz);
    for (const z of [vorn - 0.4, hinten + 0.4]) g.box(2.6, BANK - 7.3 - BODEN_ZIMMER, 1.4, s * (B - 1), BODEN_ZIMMER, z, holz);
  }
  for (const x of [-20, 0, 20]) for (const z of [vorn - 0.35, hinten + 0.35]) g.box(16, 24, 0.7, x, BODEN_ZIMMER + 7, z, 0x6b442a);
}
