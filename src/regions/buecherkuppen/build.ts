import { Path, meets } from '../../core/path.ts';
import { ring } from '../../world/table/network.ts';
import { RIBBON, RIBBON_DIP, RIBBON_HALF, books } from '../../world/table/shapes.ts';
import type { Draw, RegionScene } from '../contract.ts';
import { scene as bibliothek } from './bibliothek/build.ts';
import { EINBAND, SEITEN, TITEL, bleistift, buchForm } from './buecher.ts';
import { scene as druckerei } from './druckerei/build.ts';
import { scene as papiermuehle } from './papiermuehle/build.ts';
import { titel } from './schrift.ts';

/** Titel auf den Schildern der großen Stapel. Die Bücher selbst zeichnet `buildBooks` in view/table/bodies.ts, das Schild ist dort 0,42 breit und 0,34 hoch. */
const stapelTitel: Draw = (g) => books.forEach((b, i) => {
  const h = b.y1 - b.y0;
  g.at(b.x, b.y0, b.z, b.ry, () => titel(g, TITEL.landschaft[i]!, 0, h * 0.51, b.d / 2 + 0.5, 0x3a2a20, { breite: b.w * 0.4, hoehe: h * 0.24 }));
});

/** Wo das Gleis das Lesebändchen quert: drei Bücher und zwei Bleistifte. x läuft am Gleis entlang, y = 0 ist die Bettung. */
const bruecke: Draw = (g) => {
  const [m] = meets(ring, new Path(RIBBON));
  if (!m) throw new Error('Das Lesebändchen quert das Gleis nicht mehr');
  const o = ring.at(m.sa, { x: 0, y: 0, z: 0, dx: 0, dz: 0 }), half = RIBBON_HALF + 0.5, deck = 0.3;
  g.at(o.x, o.y - 0.04, o.z, Math.atan2(-o.dz, o.dx), () => {
    g.at(0, -deck, 0, 0, () => buchForm(g, { w: half * 2 + 3, h: deck, d: 4.6, farbe: EINBAND.weinrot, schnitt: SEITEN }));
    for (const s of [-1, 1]) {
      g.at(s * (half + 0.7), -deck - RIBBON_DIP, 0, 0, () => buchForm(g, { w: 1.4, h: RIBBON_DIP, d: 4.4, farbe: s < 0 ? EINBAND.tanne : EINBAND.ocker, schnitt: SEITEN }));
      for (const x of [-half - 0.6, 0, half + 0.6]) g.box(0.16, 0.62, 0.16, x, 0, s * 2.2, EINBAND.leder, { snow: 0.3 });
      bleistift(g, [-half - 1.3, 0.6, s * 2.2], [half + 1.5, 0.6, s * 2.2], 0.11, s < 0 ? EINBAND.tanne : EINBAND.rost);
    }
  });
};

export const scene: RegionScene = {
  build: (site) => {
    bruecke(site.g);
    site.schrift(-242, -186, stapelTitel);
    return null;
  },
  districts: { 'buecherkuppen/papiermuehle': papiermuehle, 'buecherkuppen/druckerei': druckerei, 'buecherkuppen/bibliothek': bibliothek },
};
