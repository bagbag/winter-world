import type { SignOpts } from '../../view/material.ts';
import { houseOf, type Role } from '../../world/layout.ts';
import type { Site } from '../contract.ts';

/** Schild über der Haustür */
export function shopSign(site: Site, role: Role, text: string, o: SignOpts): void {
  const h = houseOf(role), d = h.d / 2 + 0.16;
  site.sign({ text, w: 3.1, h: 0.52, o: { px: 110, ...o }, at: [h.x + d * Math.sin(h.ry), h.y + 2.26, h.z + d * Math.cos(h.ry)], ry: h.ry });
}
