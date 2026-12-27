import * as THREE from 'three';
import { Geo } from '../../../view/geo.ts';
import { DRY, F, bauble, dab, lathe, threadEnd, tube, turned, zone, type GlassModel, type V3 } from './kit.ts';

/** Eierkarton: Lager für Zerbrechliches, eine Kugel pro Mulde. In der zwölften liegt ein Ei. */
export type KartonState = {
  /** Kugeln im Lager, 0…MULDEN. Grüne Ware. */
  readonly kugeln: number;
  /** Nummer der ältesten Kugel im Lager; jede hundertste trägt eine Flocke */
  readonly erste: number;
};
const P = 1.75, NX = 6, NZ = 3, W = NX * P + 0.5, D = NZ * P + 0.5, H = 0.98, LID = 0.62, TILT = 0.2, HINGE = -D / 2 - LID - 0.1;
const spot = (i: number): V3 => [((i % NX) - (NX - 1) / 2) * P, 0, (Math.floor(i / NX) - (NZ - 1) / 2) * P];
const EI = 11, R = 0.6, SIT = 0.83;
/** Von hinten nach vorn, das Ei bleibt ausgespart. */
const SLOT = Array.from({ length: NX * NZ }, (_, i) => i).filter((i) => i !== EI);
export const MULDEN = SLOT.length;
const GREEN = [F.gruen, 0x2c8657, 0x5cb57c, 0x3a9270];

/** Gelochte Pappe mit Näpfen darunter. Schaut nach +y. */
function tray(g: Geo, depth: number, color: number, snow: number): void {
  const s = new THREE.Shape([[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (let i = 0; i < NX * NZ; i++) {
    const [x, , z] = spot(i);
    s.holes.push(new THREE.Path(Array.from({ length: 16 }, (_, k) => new THREE.Vector2(x + Math.sin((k / 16) * Math.PI * 2) * 0.76, -z + Math.cos((k / 16) * Math.PI * 2) * 0.76))));
  }
  const top = new THREE.ShapeGeometry(s, 1).toNonIndexed();
  g.add(top, 0, depth, 0, 1, 1, 1, color, { rx: -Math.PI / 2, snow });
  top.dispose();
  const cup = lathe([[0.76, depth], [0.62, depth * 0.4], [0.44, 0.05], [0, 0.05]], 16);
  for (let i = 0; i < NX * NZ; i++) g.add(cup, spot(i)[0], 0, spot(i)[2], 1, 1, 1, F.pappeDunkel, DRY);
  cup.dispose();
}
/** Außenwand mit den runden Bäuchen der Näpfe */
function skirt(g: Geo, h: number, color: number, snow: number): void {
  for (const s of [-1, 1]) {
    g.box(W - 0.3, h - 0.06, 0.08, 0, 0, s * (D / 2 - 0.2), F.pappeDunkel, { snow });
    g.box(0.08, h - 0.06, D - 0.4, s * (W / 2 - 0.2), 0, 0, F.pappeDunkel, { snow });
  }
  const n = lathe([[0.55, 0], [0.86, h - 0.05]], 14);
  for (let i = 0; i < NX * NZ; i++) {
    const [x, , z] = spot(i);
    if (i % NX === 0 || i % NX === NX - 1 || i < NX || i >= NX * (NZ - 1)) g.add(n, x, 0, z, 1, 1, 1, color, { snow });
  }
  n.dispose();
  for (const s of [-1, 1]) {
    g.box(W + 0.14, 0.1, 0.14, 0, h - 0.06, (s * D) / 2, color, { snow });
    g.box(0.14, 0.1, D, (s * W) / 2, h - 0.06, 0, color, { snow });
  }
}
/** Deckel: gleicher Napfkarton, hinten hochgeklappt. Lokal liegt er offen nach oben, das Scharnier bei z = 0. */
function lid(g: Geo): void {
  const q = new Geo();
  q.at(0, 0, -D / 2, 0, () => {
    skirt(q, LID, F.pappe, 1);
    tray(q, LID, F.pappe, 1);
    // Außenseite: geschlossene Pappe mit runden Buckeln
    q.box(W - 0.34, 0.05, D - 0.34, 0, -0.03, 0, F.pappe);
    for (let i = 0; i < NX * NZ; i++) q.cyl(0.62, 0.42, 0.16, spot(i)[0], -0.18, spot(i)[2], F.pappeDunkel, {}, 14);
  });
  const b = q.build();
  g.add(b, 0, H - 0.12, HINGE, 1, 1, 1, 0xffffff, { rx: Math.PI / 2 - TILT, snow: 0.35 });
  b.dispose();
}
/** Punkt auf der Innenseite des Deckels: x quer, u nach oben ab Scharnier, v davor */
const onLid = (x: number, u: number, v: number): V3 => [x, H - 0.12 + u * Math.cos(TILT) + v * Math.sin(TILT), HINGE - u * Math.sin(TILT) + v * Math.cos(TILT)];
const FRONT = D / 2 + 0.45;

export const eierkarton: GlassModel<KartonState> = {
  name: 'Eierkarton',
  area: { x0: -6.3, x1: 7.3, z0: -4.9, z1: 5.3, top: 7.3 },
  base: (g) => {
    skirt(g, H, F.pappe, 0.5);
    tray(g, H, F.pappe, 0.25);
    // Spitzen zwischen den Näpfen
    for (let x = 0; x < NX - 1; x++) for (let z = 0; z < NZ - 1; z++) g.cyl(0.13, 0.32, 0.6, (x - (NX - 2) / 2) * P, H - 0.03, (z - (NZ - 2) / 2) * P, F.pappe, { snow: 0.7 }, 9);
    lid(g);
    // Laufbrett an der Vorderkante, zwei Rampen
    g.box(W - 2.4, 0.12, 0.8, 0, H - 0.16, FRONT + 0.5, F.holz, { snow: 0.3 });
    for (const x of [-3.6, 0, 3.6]) g.box(0.16, H - 0.16, 0.6, x, 0, FRONT + 0.5, F.holzDunkel, DRY);
    for (const s of [-1, 1]) g.box(1.75, 0.1, 0.8, s * (W / 2 - 0.42), 0.36, FRONT + 0.5, F.holzHell, { rz: -s * 0.5, snow: 0.3 });
  },
  detail: (g) => {
    // Laufbrett: Fugen, Seil zum Festhalten
    for (let i = 0; i < 16; i++) g.box(0.03, 0.02, 0.8, -4.05 + i * 0.54, H - 0.045, FRONT + 0.5, F.holzDunkel, DRY);
    for (let i = 0; i < 5; i++) {
      const x = -4.1 + i * 2.05;
      g.beam([x, H - 0.1, FRONT + 0.84], [x, H + 0.62, FRONT + 0.84], 0.04, F.holzDunkel, { snow: 0.3 });
      if (i < 4) tube(g, [[x, H + 0.55, FRONT + 0.84], [x + 1.02, H + 0.4, FRONT + 0.84], [x + 2.05, H + 0.55, FRONT + 0.84]], 0.025, F.rot, DRY, 8, 5);
    }
    // Holzwolle in jedem Napf, man sieht sie nur, wenn er leer ist
    for (let i = 0; i < NX * NZ; i++) {
      const [x, , z] = spot(i);
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4 + i, r = 0.2 + (k % 3) * 0.1, y = 0.08 + (k % 3) * 0.09;
        g.beam([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(a + 1.9) * r * 1.2, y + 0.07, z + Math.sin(a + 1.9) * r * 1.2], 0.022, 0xe3c27e, DRY);
      }
    }
    // Lichterkette an der Deckelkante. Glas verträgt Wärme, Pappe weniger, deshalb elektrisch.
    for (let i = 0; i < 15; i++) {
      const x = (i / 14 - 0.5) * (W - 0.6), p = onLid(x, D + 0.12, LID - 0.06 - (i % 2) * 0.08);
      g.ball(0.095, p[0], p[1], p[2], i % 2 ? F.warm : 0xaee8c0, { snow: 0, glow: 2.4 }, 7);
      if (i) g.beam(onLid(((i - 1) / 14 - 0.5) * (W - 0.6), D + 0.16, LID - 0.06), onLid(x, D + 0.16, LID - 0.06), 0.014, F.dunkel, DRY);
    }
    // Lasche und Schleife vorn
    g.box(1.5, 0.5, 0.06, 0, 0.3, D / 2 + 0.17, F.pappe, DRY);
    // Das Ei: Kissen, Absperrung, Fadenende
    const [x, , z] = spot(EI);
    g.ball(0.56, x, 0.34, z, F.rot, { snow: 0, sy: 0.42 }, 14);
    for (let i = 0; i < 4; i++) g.ball(0.06, x + Math.cos(i * 1.57 + 0.78) * 0.55, 0.42, z + Math.sin(i * 1.57 + 0.78) * 0.55, F.gold, DRY, 6);
    turned(g, [[0, 0.4], [0.24, 0.45], [0.4, 0.62], [0.45, 0.85], [0.4, 1.12], [0.26, 1.38], [0.12, 1.5], [0, 1.53]], x, 0, z, 0xeccaa4, { snow: 0, rz: 0 }, 18);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, h = 0.75 + (i % 4) * 0.15, r = [0.437, 0.44, 0.415, 0.345][i % 4]!;
      g.ball(0.022, x + Math.cos(a) * r, h, z + Math.sin(a) * r, 0xc99468, DRY, 5);
    }
    const post = (i: number): V3 => [x + Math.cos(i * 1.571 + 0.785) * 1.12, H, z + Math.sin(i * 1.571 + 0.785) * 1.12];
    for (let i = 0; i < 4; i++) {
      const a = post(i), b = post(i + 1);
      // rechts steht der Karton zu Ende, dort trägt der Rand
      a[0] > W / 2 || g.cyl(0.03, 0.05, 0.62, a[0], H - 0.02, a[2], F.messing, DRY, 8);
      if (a[0] > W / 2 || b[0] > W / 2) continue;
      g.ball(0.055, a[0], H + 0.63, a[2], F.messing, DRY, 7);
      tube(g, [[a[0], H + 0.55, a[2]], [(a[0] + b[0]) / 2, H + 0.4, (a[2] + b[2]) / 2], [b[0], H + 0.55, b[2]]], 0.03, F.rot, DRY, 8, 5);
    }
    threadEnd(g, W / 2 + 0.05, H + 0.02, z + 0.5, Math.PI / 2);
    // Laterne neben der Rampe, Zange und Filzhandschuhe auf einer Kiste
    g.at(6.45, 0, 3.7, -0.3, () => {
      g.box(0.8, 0.5, 0.6, 0, 0, 0, F.holz, { snow: 0.3 });
      g.box(0.24, 0.1, 0.34, -0.2, 0.5, 0, F.rot, DRY);
      g.box(0.1, 0.1, 0.14, -0.36, 0.5, 0.05, F.rot, DRY);
      g.beam([0.05, 0.53, 0.2], [0.35, 0.53, -0.2], 0.025, F.eisen, DRY);
      g.beam([0.2, 0.53, 0.22], [0.2, 0.53, -0.22], 0.025, F.eisen, DRY);
    });
  },
  glass: () => {},
  clear: () => {},
  parts: [{ name: 'flocke', at: [0, 0, 0], draw: (g) => {
    zone(g, R, 0, SIT, 0, 0.62, 0.7, F.kreme, DRY, 22);
    for (const a of [-0.5, 0.5, 1.6, 2.65, 3.75]) for (let k = 0; k < 6; k++) dab(g, R, 0, SIT, 0, 0.38 + Math.sin((k * Math.PI) / 3) * 0.12, a + (Math.cos((k * Math.PI) / 3) * 0.12) / 0.93, 0.045, 0xffffff, 4, { snow: 0, glow: -0.2 });
  } }],
  skins: {},
  heat: () => 0,
  pose: ({ kugeln, erste }) => {
    const i = (100 - (erste % 100)) % 100, p = SLOT[i];
    if (i >= kugeln || p === undefined) return { flocke: { show: false } };
    const [x, , z] = spot(p);
    return { flocke: { x, z } };
  },
  stacks: [{
    name: 'kugeln', skin: 'glas', near: false, size: MULDEN, count: (s) => s.kugeln,
    each: (g, i) => bauble(g, R, spot(SLOT[i]!)[0], SIT, spot(SLOT[i]!)[2], GREEN[(i * 5) % 4]!, { snow: 0.4, ry: i }, 18),
  }],
  lamps: [
    ...[-3.4, 0, 3.4].map((x) => ({ x, y: 2.2, z: 0.6, r: 5, color: 0xffc890, power: 0.62 })),
    { x: 0, y: 1.2, z: 4.4, r: 4, color: 0xffc890, power: 0.5 },
  ],
  windows: [],
  signs: [
    { text: '18 frische Kugeln', w: 3.6, h: 0.46, o: { bg: '#e8dcc0', fg: '#8c2a22', px: 110 }, at: [0, 0.42, D / 2 + 1.38], ry: 0 },
    { text: 'Ehrengast', w: 1.1, h: 0.26, o: { bg: '#e8dcc0', fg: '#3a2a1c', px: 170 }, at: [spot(EI)[0], H + 0.13, spot(EI)[2] + 0.81], ry: 0 },
  ],
  smokes: [],
};
