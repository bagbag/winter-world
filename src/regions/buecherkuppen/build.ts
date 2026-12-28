import { Path, meets } from '../../core/path.ts';
import { ring } from '../../world/table/network.ts';
import { RIBBON, RIBBON_DIP, RIBBON_HALF, books } from '../../world/table/shapes.ts';
import type { World } from '../../sim/world.ts';
import { heightAt } from '../../world/layout.ts';
import type { Draw, RegionScene } from '../contract.ts';
import { setPose } from '../model.ts';
import { scene as aufklappbuch } from './aufklappbuch/build.ts';
import { scene as bibliothek } from './bibliothek/build.ts';
import { EINBAND, SEITEN, TITEL, bleistift, buchForm } from './buecher.ts';
import { scene as buchstabenweide } from './buchstabenweide/build.ts';
import { scene as druckerei } from './druckerei/build.ts';
import { scene as papiermuehle } from './papiermuehle/build.ts';
import { titel } from './schrift.ts';
import { scene as stempelstelle } from './stempelstelle/build.ts';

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

/** Bleistiftlaternen an den Wegen, wo sie abbiegen oder lange dunkel wären. Petroleum: Sie brennen auch bei Stromausfall. */
const LATERNEN: readonly (readonly [x: number, z: number, ry: number])[] = [
  [-227.1, -127.6, -2.4], [-232.6, -116, 1.7], [-231, -104.5, -1.7], [-231.9, -90.9, -0.6], [-236.5, -136.4, 0.8], [-247, -131.2, 3.1], [-260.6, -130.9, 3.1], [-288.8, -128.3, 3], [-238.4, -150.3, 0.7],
  // Zur Buchstabenweide und darin, damit der Osten nicht im Dunkeln liegt
  [-214.5, -159.4, 3.1], [-208.6, -156, -2.4], [-205.2, -156.5, 1.57], [-184.6, -160.6, -1.57],
];
const laterne: Draw = (g) => {
  bleistift(g, [0, -0.2, 0], [0, 2.7, 0], 0.09, EINBAND.tanne);
  g.beam([0, 2.1, 0], [0, 2.25, 0.62], 0.035, EINBAND.tinte, { snow: 0 });
  g.box(0.3, 0.42, 0.3, 0, 1.66, 0.6, 0xffc67a, { snow: 0, glow: 1.6, q: -1 });
  g.box(0.36, 0.05, 0.36, 0, 1.62, 0.6, EINBAND.tinte, { snow: 0 }).cone(0.28, 0.2, 0, 2.08, 0.6, EINBAND.tinte, { snow: 0.6 }, 6);
};

/** Falz faltet unter der Decke weiter: Im Giebelfenster von Haus Bogen leuchtet ein Zelt aus Bettdecke, auf dem Schatten wandern. */
const FALZ = 'Fliegerkind Falz', GIEBEL = { x: -257, y: 5.35, z: -136.86 } as const;
const zelt: Draw = (g) => void g.cyl(0.36, 0.36, 0.03, 0, 0, 0, 0xffb347, { rx: Math.PI / 2, snow: 0, glow: 1.3 }, 18).cyl(0.17, 0.17, 0.02, 0, -0.02, 0.025, 0xfff4c8, { rx: Math.PI / 2, snow: 0, glow: 3 }, 14);
const schatten: Draw = (g) => void g.box(0.24, 0.05, 0.02, 0, 0, 0, 0x3a2418, { rz: 0.5, snow: 0 }).box(0.24, 0.05, 0.02, 0.05, 0.07, 0, 0x3a2418, { rz: -0.35, snow: 0 });
/** Er ist daheim, und alle anderen Kinder schlafen schon. */
const liest = (w: World): boolean => w.hour >= 21.8 && w.hour < 23.4 && w.people.list.some((p) => p.name === FALZ && !p.visible);

export const scene: RegionScene = {
  build: (site) => {
    bruecke(site.g);
    for (const [x, z, ry] of LATERNEN) {
      site.g.at(x, heightAt(x, z), z, ry, () => laterne(site.g));
      site.lamp({ x: x + Math.sin(ry) * 0.6, z: z + Math.cos(ry) * 0.6, r: 6, color: 0xffb868, power: 0.8, q: -1 });
    }
    site.schrift(-242, -186, stapelTitel);
    const decke = site.part(zelt), hand = site.part(schatten);
    let wach = false, flackern = 1;
    // Der Schein fällt bis auf den Weg vor dem Haus. Von dort verrät er ihn.
    site.lamp({ x: GIEBEL.x, z: GIEBEL.z + 4, r: 5.5, color: 0xffe6a8, power: 0.9, q: -1, on: () => (wach ? flackern : 0) });
    return {
      update: (w) => {
        wach = liest(w);
        flackern = 0.75 + 0.25 * Math.sin(w.time * 2.1) * Math.sin(w.time * 0.7);
        const { x, y, z } = GIEBEL, OHNE = { name: 'falz', at: [x, y, z] as const, draw: zelt };
        setPose(decke, OHNE, { show: wach });
        setPose(hand, OHNE, { x: Math.sin(w.time * 1.3) * 0.12, y: Math.sin(w.time * 2.7) * 0.08, z: 0.05, show: wach });
      },
    };
  },
  districts: { 'buecherkuppen/aufklappbuch': aufklappbuch, 'buecherkuppen/buchstabenweide': buchstabenweide, 'buecherkuppen/papiermuehle': papiermuehle, 'buecherkuppen/druckerei': druckerei, 'buecherkuppen/bibliothek': bibliothek, 'buecherkuppen/stempelstelle': stempelstelle },
};
