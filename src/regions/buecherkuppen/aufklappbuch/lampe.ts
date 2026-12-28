import type { Geo, Opt } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';
import { EINBAND, GOLD } from '../buecher.ts';
import { DECKEL, HALB, LAMPE, seite } from './masse.ts';

const EISEN: Opt = { snow: 0, stuff: 'metall' }, GRAU = 0x3b3f46, [u, v] = LAMPE.fuss, [sx, sy, sz] = LAMPE.schirm;
/** Schirm schräg: Er schaut nach rechts auf die Zuhörer. */
const NEIGE = 0.42;
/** Große Klemmleselampe, wie man sie sich abends ins Buch steckt */
export function lampe(g: Geo): void {
  const y = seite(u);
  g.box(3, 0.7, 3, u, y, v + 0.1, GRAU, { ...EISEN, snow: 0.6 });
  g.box(3, y - DECKEL + 1.6, 0.6, u, DECKEL - 0.9, -HALB.d - 1.2, GRAU, EISEN);
  const p: V3[] = [[u, y + 0.6, v], [u - 2.5, 10.5, v - 1], [u + 3, 17.8, v + 6], [sx - 1, sy + 3, sz]];
  for (let i = 1; i < p.length; i++) g.beam(p[i - 1]!, p[i]!, 0.3, GRAU, EISEN);
  for (const q of p.slice(1, 3)) g.ball(0.62, ...q, GOLD, EISEN, 10);
  g.cyl(0.8, 3.1, 3, sx + 0.35, sy, sz, EINBAND.tanne, { rz: NEIGE, snow: 0.25 }, 20);
  g.cyl(0.55, 0.8, 0.8, sx - 0.45, sy + 2.5, sz, GOLD, { ...EISEN, rz: NEIGE }, 14);
}
/** Öffnung des Schirms; die Birne schaut ein Stück heraus, sonst sähe man von vorn nicht, dass sie brennt. */
const scheibe = (farbe: number, glow: number) => (g: Geo): void => {
  const x = sx + 0.35 + Math.sin(NEIGE) * 1.5, y = sy + 1.5 - Math.cos(NEIGE) * 1.5;
  g.cyl(2.9, 2.9, 0.06, x, y - 0.03, sz, farbe, { snow: 0, glow, rz: NEIGE }, 20);
  g.ball(1.25, x + 0.1, y - 0.25, sz, farbe, { snow: 0, glow }, 14);
};
export const scheibeAus = scheibe(0xe9e2cf, 0), scheibeAn = scheibe(0xffdf9e, 2.2);
