/** Zwei Wohnungen: Familie Dübel im Feld zwischen zwei Pfosten, Frau Elle in der Kapsel ihres Maßbands. Fuß bei y = 0, Schauseite +z. */
import * as THREE from 'three';
import { KIND } from '../../../view/windows.ts';
import { HUE, WARM, area, dot, lampAt, line, prism, sag, signAt, still, windowAt } from '../kit.ts';
import { CASE_SIZE, HOUSE } from './masse.ts';

const ROT = 0xa8483a, CREME = 0xf1e4c8, GRÜN = 0x3f7a62, W = HOUSE.w, GLAS = 0.18;
/** Türlampe: hängt am Strom des Wasserrads, nicht am Netz */
const TÜRLICHT = { glow: 4, q: -1, snow: 0 } as const;
const FENSTER = [[-2.2, 1, 1.15, 0.95, KIND.familie], [2.2, 1, 1.15, 0.95, KIND.baum], [-2.2, 2.92, 1, 0.72, KIND.pflanze], [0, 2.92, 1, 0.72, KIND.leser], [2.2, 2.92, 1, 0.72, KIND.regal]] as const;
/** Bezug: Türmitte auf Höhe des Stegs, z = Vorderseite der Wand */
export const feldhaus = still({
  name: 'Haus Dübel', area: area(-W / 2, W / 2, -0.1, 0.4, 3.45),
  base: (g) => {
    g.box(W, 4.1, 0.2, 0, -0.6, 0.02, ROT, { stuff: 'bretter', snow: 0.2 });
    // Laube oben
    g.box(W + 0.012, 0.12, 0.95, 0, 1.92, 0.5, HUE.wood, { stuff: 'holz', snow: 0.7 });
    for (const x of [-W / 2 + 0.15, -1.2, 1.2, W / 2 - 0.15]) g.box(0.12, 0.72, 0.12, x, 2.04, 0.9, CREME, { snow: 0.3 });
    g.box(W, 0.1, 0.14, 0, 2.68, 0.9, CREME, { snow: 0.8 });
    g.box(0.98, 1.72, 0.12, 0, 0, 0.12, CREME, { snow: 0.3 });
    g.box(0.76, 1.55, 0.08, 0, 0.02, 0.18, GRÜN, { stuff: 'latten', snow: 0 });
    for (const [x, y, w, h] of FENSTER) {
      g.box(w + 0.22, h + 0.22, 0.1, x, y - h / 2 - 0.11, 0.12, CREME, { snow: 0.3 });
      for (const s of [-1, 1]) g.box(0.34, h + 0.12, 0.06, x + s * (w / 2 + 0.3), y - h / 2 - 0.06, 0.15, GRÜN, { stuff: 'latten', snow: 0.2 });
    }
    // Ofenrohr: steigt vor dem Schneerand hoch und raucht oben neben der Wiese
    g.cyl(0.13, 0.13, 3.9, 3.1, 2.75, 1.02, 0x4c5358, { stuff: 'metall', snow: 0.2 }, 8);
    g.beam([3.1, 2.82, 0.1], [3.1, 2.82, 1.02], 0.13, 0x4c5358, { stuff: 'metall', snow: 0.2 });
    g.cone(0.27, 0.22, 3.1, 6.72, 1.02, 0x4c5358, { snow: 0.8 }, 9);
    g.ball(0.12, 0.72, 1.62, 0.42, WARM, TÜRLICHT, 8);
  },
  detail: (g) => {
    for (let x = -W / 2 + 0.45; x < W / 2 - 0.2; x += 0.3) g.box(0.07, 0.6, 0.05, x, 2.06, 0.9, CREME, { snow: 0 });
    g.ball(0.045, 0.27, 0.8, 0.26, HUE.brass, { snow: 0 }, 6);
    g.beam([0.72, 1.86, 0.12], [0.72, 1.74, 0.42], 0.025, HUE.iron);
    g.box(1, 0.07, 0.3, 0, -0.04, 0.42, HUE.woodDark, { snow: 0.4 });
    // Ein Eimer Dübel
    g.cyl(0.24, 0.19, 0.36, 1.25, -0.04, 0.6, HUE.steel, { snow: 0.1 }, 10);
    for (let i = 0; i < 6; i++) prism(g, 6, 0.045, 0.045, 0.42, 1.25 + Math.cos(i) * 0.12, 0.14, 0.6 + Math.sin(i) * 0.1, i % 2 ? HUE.wood : 0xe8c98e, { rz: Math.cos(i) * 0.16, rx: Math.sin(i * 2) * 0.12, snow: 0.2 });
    // Socken an der Laube
    line(g, sag([-3.4, 2.5, 1.02], [-1.25, 2.5, 1.02], 0.06, 5), 0.012, HUE.rope);
    for (const [x, c] of [[-3, HUE.band], [-2.68, HUE.band], [-2.2, HUE.paper], [-1.75, HUE.rule]] as const) { g.box(0.16, 0.36, 0.05, x, 2.1, 1.02, c, { snow: 0.1 }); g.box(0.26, 0.13, 0.05, x + 0.05, 2.04, 1.02, c, { snow: 0.1 }); }
    for (const x of [-2.2, 2.2]) { g.box(1.1, 0.16, 0.18, x, 0.26, 0.26, HUE.woodDark, { snow: 0.9 }); for (let i = 0; i < 5; i++) g.ball(0.09, x - 0.42 + i * 0.21, 0.46, 0.27, i % 2 ? HUE.band : 0x3d6b3c, { snow: 0.4 }, 6); }
  },
  windows: FENSTER.map(([x, y, w, h, kind]) => windowAt(x, y, GLAS, 0, w, h, kind)),
  lamps: [{ ...lampAt(0.6, 1.6, 2.3, 7, 0.95), q: -1 }],
  signs: [signAt('Dübel. Bitte klopfen.', 0, 1.8, 0.27, 0, 1.9, 0.24, { bg: '#f1e4c8', fg: '#5a2a20', border: '', px: 240 })],
  smokes: [[3.1, 7, 1.02]],
});

let hülle: THREE.BufferGeometry | null = null;
/** Umriss eines Bandmaßes: oben rund, unten flach */
function form(): THREE.BufferGeometry {
  if (hülle) return hülle;
  const { w, h, d } = CASE_SIZE, s = new THREE.Shape(), a = w / 2 - 0.12, t = h - 0.12, r = 1.75;
  s.moveTo(-a, 0.12).lineTo(a - 0.7, 0.12).quadraticCurveTo(a, 0.12, a, 0.82).lineTo(a, t - r).quadraticCurveTo(a, t, a - r, t).lineTo(-a + r, t).quadraticCurveTo(-a, t, -a, t - r).closePath();
  return (hülle = new THREE.ExtrudeGeometry(s, { depth: d - 0.24, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 2, curveSegments: 7 }).translate(0, 0, -d / 2 + 0.12));
}
const F = CASE_SIZE.d / 2, MITTE = 2.75, SCHWARZ = 0x2c2a2b;
export const kapsel = still({
  name: 'Maßbandkapsel', area: area(-CASE_SIZE.w / 2, CASE_SIZE.w / 2, -F, F, CASE_SIZE.h),
  base: (g) => {
    g.add(form(), 0, 0, 0, 1, 1, 1, 0xc6402e, { snow: 0.5 });
    // Gummirand und gelbe Scheibe; ihre Höhe liegt nach der Drehung in der Tiefe
    g.cyl(1.92, 1.92, 0.1, 0, MITTE - 0.05, F, SCHWARZ, { rx: Math.PI / 2, snow: 0 }, 32);
    g.cyl(1.76, 1.76, 0.14, 0, MITTE - 0.07, F, HUE.rule, { rx: Math.PI / 2, snow: 0 }, 32);
    g.box(0.98, 1.68, 0.16, 0, 0, F + 0.06, CREME, { snow: 0.3 });
    g.box(0.76, 1.5, 0.1, 0, 0.02, F + 0.12, 0x2f5d74, { stuff: 'latten', snow: 0 });
    for (const s of [-1, 1]) g.box(1.12, 1.12, 0.06, s * 0.66, 2.62, F + 0.08, CREME, { snow: 0.2 });
    // Feststeller
    g.box(1.3, 0.24, 0.8, -0.5, CASE_SIZE.h - 0.05, 0, SCHWARZ, { snow: 0.7 });
    g.box(0.6, 0.22, 0.6, -0.75, CASE_SIZE.h + 0.17, 0, HUE.rule, { snow: 0.7 });
    // Mundstück, in dem das Band verschwindet
    g.box(0.24, 0.42, CASE_SIZE.d - 0.1, -CASE_SIZE.w / 2, 0, 0, SCHWARZ, { snow: 0.3 });
    g.ball(0.12, 0.78, 1.72, F + 0.3, WARM, TÜRLICHT, 8);
  },
  detail: (g) => {
    g.ball(0.045, 0.27, 0.78, F + 0.2, HUE.brass, { snow: 0 }, 6);
    // Teilstriche rund um die Scheibe
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2, l = i % 5 ? 0.1 : 0.2, r = 1.72 - l / 2;
      if (Math.sin(a) > -0.6) g.box(i % 5 ? 0.025 : 0.05, l, 0.02, Math.cos(a) * r, MITTE + Math.sin(a) * r - l / 2, F + 0.075, HUE.ink, { rz: a - Math.PI / 2, snow: 0 });
    }
    for (const [x, y] of [[-2.15, 4.45], [2.15, 4.45], [-2.2, 0.6], [2.05, 0.8]] as const) { g.beam([x, y, F - 0.05], [x, y, F + 0.03], 0.13, HUE.steel, { snow: 0 }); dot(g, 0.05, x, y, F + 0.036, HUE.ink); }
    // Klebeband über dem Feststeller
    g.box(0.24, 0.02, 1.1, -0.75, CASE_SIZE.h + 0.4, 0, 0xe9dfc2, { snow: 0, ry: 0.2 });
    g.beam([0.78, 1.95, F], [0.78, 1.84, F + 0.3], 0.025, HUE.iron);
    // Bank vor der Tür: ein Bleistiftstummel auf zwei Knöpfen
    for (const x of [1.3, 2.2]) g.cyl(0.2, 0.2, 0.32, x, -0.04, F + 0.45, HUE.paper, { snow: 0.2 }, 10);
    g.beam([0.95, 0.38, F + 0.45], [2.55, 0.38, F + 0.45], 0.13, HUE.rule, { snow: 0.4 });
  },
  windows: [-1, 1].map((s) => windowAt(s * 0.66, 3.18, F + 0.12, 0, 0.92, 0.92, s < 0 ? KIND.leser : KIND.pflanze)),
  lamps: [{ ...lampAt(0.4, 2, 2.6, 7.5, 0.95), q: -1 }],
  signs: [signAt('Frau Elle\nmisst nach', 0, 2.1, F + 0.13, 0, 1.75, 0.46, { bg: '#f0c437', fg: '#2a2320', border: '', px: 180 }), signAt('Nicht einrollen!\nHier wohnen Leute.', -1.55, 0.62, F + 0.02, 0, 1.15, 0.42, { bg: '#f1e4c8', fg: '#8c2a22', px: 220 })],
});
