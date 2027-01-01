import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Eye, Site } from '../../contract.ts';
import type { Model } from '../../model.ts';
import { WARE } from '../../model.ts';
import { dusk, place } from '../../place.ts';
import { C, DRY, button, lathe } from '../bauplaetze/kit.ts';
import { board, lath, pencil, plate, tape } from '../rathaus/kit.ts';
import { ABSTELL, FELD, MOTIVE, STUECK, WEGE, bild, steht, stiftAt, voll } from './bild.ts';

/** Der Zeichenstift: ein Rotstift auf drei Garnrollen. Ursprung ist die Spitze am Boden. Der Wagen steht immer gleich herum wie der eines Plotters, sonst schlüge sein Heck bei jeder Ecke aus. */
const LANG = 15, NEIGUNG = 0.42, HALF = Math.PI / 2, ROT = 0xd5342b;
/** Drehpunkt in der Mitte des Stifts: Umgeschwenkt berührt der Radiergummi denselben Punkt wie vorher die Mine. */
const ACHSE = [-Math.sin(NEIGUNG) * (LANG / 2), Math.cos(NEIGUNG) * (LANG / 2), 0] as const;
/** Zylinder vom Radius 1 und der Höhe 1 um seine Mitte */
const ROLLE = lathe([[0, -0.5], [1, -0.5], [1, 0.5], [0, 0.5]], 14);
type Stand = { readonly x: number; readonly z: number; readonly hebt: number; readonly gummi: number };

const rolle = (g: Geo, x: number, z: number, farbe: number): void => {
  g.add(ROLLE, x, 0.95, z, 0.62, 0.8, 0.62, farbe, { snow: 0, rx: HALF });
  for (const s of [-1, 1]) g.add(ROLLE, x, 0.95, z + s * 0.45, 0.95, 0.16, 0.95, C.holz, { snow: 0, rx: HALF });
};
const wagen: Model<Stand> = {
  name: 'Zeichenstift', area: { x0: -9.5, x1: 1, z0: -2.6, z1: 2.6, top: 14 }, base: () => {}, detail: () => {},
  parts: [
    { name: 'wagen', at: [0, 0, 0], draw: (g) => {
      const [ax, ay] = ACHSE;
      // Die Mitte bleibt frei, dort schwenkt der Stift durch.
      for (const s of [-1, 1]) {
        rolle(g, -2.2, s * 2, s > 0 ? WARE.papier : WARE.glas);
        rolle(g, -8.6, s * 2, s > 0 ? WARE.holz : WARE.salz);
        lath(g, [-1.6, 1.1, s * 1.3], [-9.2, 1.1, s * 1.3], 0.3, 0.5, C.leiste, { snow: 0.3 });
        for (const x of [-2.2, -8.6]) lath(g, [x, 1.1, s * 1.3], [ax, ay + 0.3, s * 1], 0.3, 0.5, x < -5 ? C.leisteDunkel : C.leiste, { snow: 0.3 });
        button(g, 0.62, ax, ay, s * 1.18, s > 0 ? WARE.holz : WARE.band);
      }
      // Laterne an der Seite, eine Leiste ist mit Klebeband geflickt
      g.beam([-9, 1.2, 1.3], [-9, 3.5, 1.3], 0.07, C.stahl, DRY);
      g.ball(0.34, -9, 3.75, 1.3, 0xffe0a8, { glow: 2.2, snow: 0.3 }, 10);
      tape(g, -5.4, 1.1, 1.48, 1.6, 0.5, { rz: 0.2 });
    } },
    { name: 'stift', parent: 'wagen', at: ACHSE, draw: (g) => {
      pencil(g, [0, LANG / 2, 0], [0, -LANG / 2, 0], 0.72, ROT);
      for (const y of [-1.4, 1.4]) g.add(ROLLE, 0, y, 0, 0.82, 0.32, 0.82, C.messing, DRY);
    } },
  ],
  // Beim Umschwenken hebt er so weit an, dass er senkrecht nicht ins Papier sticht.
  pose: ({ x, z, hebt, gummi }) => ({ wagen: { x, z }, stift: { y: 0.55 * hebt + 1.8 * Math.sin(gummi * Math.PI), rz: NEIGUNG + gummi * Math.PI } }),
  lamps: [], windows: [], signs: [], smokes: [],
};

const strich = (g: Geo): void => void g.box(STUECK, 0.05, 0.52, 0, 0.05, 0, ROT, DRY);
/** Nachts hängt an jedem zweiten Stück eine Birne, reihum in vier Farben. */
const BIRNEN = [0xffc04a, 0xff4a3a, 0x5fb4ff, 0x6fdc62].map((farbe) => (g: Geo): void => {
  g.ball(0.34, 0, 0.34, 0, farbe, { glow: 1.7, snow: 0 }, 5);
});
const LICHTER = [[-12, 0], [0, 0], [12, 0]] as const;

/** Stellt Wagen, Schild und alle Strichstücke auf. Bewegt wird nur, was sich geändert hat. */
export function zeichenstift(site: Site): (w: World, eye: Eye) => void {
  const most = Math.max(...WEGE.map((q) => q.striche.length)), cart = place(site, wagen, [0, 0, 0]);
  const stuecke = Array.from({ length: most }, () => site.part(strich)), birnen = Array.from({ length: Math.ceil(most / 2) }, (_, i) => site.part(BIRNEN[i % BIRNEN.length]!));
  const lampen = LICHTER.map(([x, z]) => site.lamp({ x: FELD.x + x, z: FELD.z + z, r: 14, color: C.warm, power: 0 }));
  const [ax, az] = ABSTELL, tafel = plate(MOTIVE[0]!.text, ax + 0.4, 2.7, az + 3.2, 0, 5.4, 1.35);
  for (const s of [-1, 1]) site.g.box(0.16, 2.6, 0.16, ax + 0.4 + s * 2.3, 0, az + 3.02, C.leisteDunkel, { snow: 0.4 });
  board(site.g, tafel);
  const schild = site.sign({ ...tafel, wechselt: true });
  let war = '', motiv = -1, krümelt = -Infinity;
  return (w, eye) => {
    const b = bild(w), { striche } = WEGE[b.motiv]!, dunkel = dusk(w) > 0, spitze = stiftAt(b);
    cart.pose({ ...spitze, gummi: b.gummi });
    if (b.wisch && !spitze.hebt && !eye.calm && Math.abs(w.time - krümelt) > 0.12) {
      krümelt = w.time;
      site.puff(spitze.x, 0.3, spitze.z, 0.16, 0.5, 0.7, 0.9);
    }
    const jetzt = [b.motiv, b.ab, b.bis, b.wisch?.u, dunkel].join();
    if (jetzt === war) return;
    war = jetzt;
    if (b.motiv !== motiv) {
      motiv = b.motiv;
      schild.write(MOTIVE[motiv]!.text);
      striche.forEach((q, i) => {
        stuecke[i]!.position.set(q.x, 0, q.z);
        stuecke[i]!.rotation.y = q.ry;
        stuecke[i]!.scale.x = (q.l + 0.3) / STUECK;
        if (i % 2 === 0) birnen[i / 2]!.position.set(q.x, 0, q.z);
      });
    }
    const da = steht(b);
    stuecke.forEach((o, i) => {
      o.visible = da(i);
      if (i % 2 === 0) birnen[i / 2]!.visible = dunkel && o.visible;
    });
    for (const l of lampen) l.power = 0.75 * voll(b);
  };
}
