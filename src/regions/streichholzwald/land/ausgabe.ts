import type { Geo } from '../../../view/geo.ts';
import { C, DRY, WARE } from '../kit.ts';
import { EINWURF, SCHACHTEL } from './lage.ts';

const W = 12.4, T = 1.7, H = 2.1, BLAU = 0x2b5fae;
/** Große Streichholzschachtel als Spender: Unten rutscht vorn ein Holz nach dem anderen heraus und bleibt auf den Schienen liegen, oben kommen neue hinein. Mitte am Boden, der Schlitz zeigt nach +z. */
export function ausgabe(g: Geo): void {
  // Deckel und Boden ragen vorn nicht vor den Schlitz.
  g.box(W, 0.12, T, 0, 0, 0, C.balken, DRY);
  g.box(W, 1.54, 0.12, 0, 0.12, -T / 2 + 0.06, BLAU, DRY);
  g.box(W, H - 1.66, T, 0, 1.66, 0, BLAU, { snow: 0.7 });
  for (const s of [-1, 1]) g.box(0.12, 1.54, T - 0.12, s * (W / 2 - 0.06), 0.12, 0.06, BLAU, DRY);
  // Innen ist es dunkel.
  g.box(W - 0.3, 1.5, 0.04, 0, 0.14, -T / 2 + 0.16, C.dunkel, DRY);
  // Reibefläche über dem Schlitz, darum ein heller Rand
  for (const s of [-1, 1]) g.box(W + 0.02, 0.36, 0.03, 0, 1.7, s * (T / 2 + 0.005), WARE.papier, DRY);
  g.box(W - 0.3, 0.24, 0.03, 0, 1.76, T / 2 + 0.02, C.balken, DRY);
  // Filzlappen halten den Schnee draußen.
  for (let i = 0; i < 16; i++) g.box(0.7, 0.3 + (i % 3) * 0.05, 0.03, -W / 2 + 0.55 + i * 0.753, 1.38 - (i % 3) * 0.05, T / 2 - 0.02, C.kopf, DRY);
  // Oben der Schlitz, in den das Sägewerk die fertigen Hölzer wirft, und zwei Schrägen vom Schlitten hinauf
  const sx = EINWURF.x - 0.6 - SCHACHTEL.x, sz = EINWURF.z1 - SCHACHTEL.z;
  g.box(9.5, 0.05, 1.12, sx, H, sz, WARE.papier, { snow: 0.1 });
  g.box(9.2, 0.06, 0.86, sx, H, sz, C.dunkel, DRY);
  for (const x of [-242.2, -238.55]) {
    g.beam([x - SCHACHTEL.x, 0.1, -T / 2 - 0.95], [x - SCHACHTEL.x, H + 0.02, -T / 2 + 0.02], 0.09, C.brett, DRY);
    g.box(0.14, 1, 0.1, x - SCHACHTEL.x, 0, -T / 2 - 0.44, C.brettDunkel, DRY);
  }
  // Etikett davor: ein Streichholz
  g.box(5.4, 0.03, 0.4, 0, H + 0.02, 0.62, C.papier, DRY);
  g.box(3.6, 0.05, 0.12, 0.3, H + 0.02, 0.62, C.spanDunkel, DRY);
  g.box(0.5, 0.06, 0.24, -1.6, H + 0.02, 0.62, C.kopf, DRY);
  // Schienen mit Anschlag
  for (const x of [-2.6, 2.9]) {
    g.box(0.16, 0.12, 1.9, x, 0.17, T / 2 + 0.75, C.brettDunkel, { rx: 0.12, snow: 0 });
    g.box(0.2, 0.34, 0.14, x, 0, T / 2 + 1.45, C.brettDunkel, DRY);
    g.box(0.2, 0.62, 0.12, x, 0, T / 2 + 1.36 + 0.24, C.kopf, DRY);
  }
}
