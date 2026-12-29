/** Kleiderkammer: macht aus einem Aussehen die Bauteile einer Figur, in drei Feinheiten. */
import * as THREE from 'three';
import type { Geo } from '../geo.ts';
import { TINT, bake, loft, radius, shell, turned, type Detail, type Hang, type Layer, type Row, type Tint } from './cloth.ts';
import type { Coat, Outfit } from './outfit.ts';
import { FACE, HIP, type Build } from './skeleton.ts';

const HALF = Math.PI / 2;
const FLAT = 0.86;
const DARKER = 0xc4c4c4, SHADE = 0xe2e2e2;
const L: readonly (readonly [1 | -1, 'L' | 'R'])[] = [[1, 'L'], [-1, 'R']];

/* ------------------------------------------------------------------ Kopf */
const R = 0.165, Y = 1;
/** Tiefe der Gesichtsfläche an der Stelle (x, y) */
const front = (x: number, y: number): number => Math.sqrt(Math.max(0, R * R - x * x - (y - Y) ** 2));

function head(o: Outfit): Layer[] {
  const out: Layer[] = [];
  const add = (hang: Hang, key: string, make: Layer['make']) => void out.push({ hang, key, make });
  const ears = o.hair !== 'bob' && o.hair !== 'lang' && o.hat !== 'kopftuch';
  // Er lacht so breit, dass man es über dem Bart sieht.
  const froh = o.extras.includes('weihnachtsmann');
  add('head', `kopf-${o.nose}-${ears}${froh ? '-froh' : ''}`, (g, d) => {
    g.q = TINT.skin;
    g.ball(R, 0, Y, 0, 0xffffff, { sy: 0.98 }, [18, 11, 7][d]);
    if (d > 1) return;
    g.cyl(0.062, 0.07, 0.09, 0, 0.8, 0, 0xf0e0d8, {}, [10, 6][d]!);
    const nose = 0xf3c3b2;
    if (o.nose === 'knolle') g.ball(0.041, 0, 0.972, front(0, 0.972) + 0.014, nose, { sx: 1.1, sy: 0.92 }, [10, 5][d]);
    else if (o.nose === 'knopf') g.ball(0.027, 0, 0.974, front(0, 0.974) + 0.009, nose, {}, [8, 5][d]);
    else g.cone(0.028, 0.075, 0, 0.945, front(0, 0.974) + 0.01, nose, { rx: 1.32 }, [8, 5][d]);
    if (d) return;
    for (const [s] of L) {
      if (ears) g.ball(0.038, s * R, 0.985, -0.005, 0xf6dcd0, { sx: 0.55, sy: 1.15 }, 7);
      g.ball(froh ? 0.045 : 0.036, s * 0.103, froh ? 0.958 : 0.948, front(0.103, 0.948) - (froh ? 0 : 0.004), froh ? 0xf0705c : 0xf28f7c, { sz: froh ? 0.6 : 0.42, sy: 0.8, ry: s * 0.6 }, 8);
    }
  });
  if (o.freckles)
    add('head', 'sprossen', (g, d) => {
      g.q = TINT.skin;
      if (!d) for (const [s] of L) for (const [x, y] of [[0.05, 0.965], [0.074, 0.972], [0.066, 0.952]] as const) g.ball(0.0062, s * x, y, front(x, y) + 0.001, 0xb06a48, {}, 4);
    });
  add('eyes', 'augen', (g, d) => {
    for (const [s] of L) {
      const x = 0.061, z = front(x, FACE.eyeY);
      g.ball(d ? 0.027 : 0.0255, s * x, FACE.eyeY, z - 0.003, 0x1d1513, { sy: 1.3, sz: 0.5, ry: s * 0.38 }, [10, 5, 4][d]);
      if (!d) g.ball(0.0078, s * x + 0.008, FACE.eyeY + 0.013, z + 0.0095, 0xffffff, { glow: -0.35 }, 5);
    }
  });
  for (const [s, n] of L)
    add(`brow${n}`, 'braue', (g, d) => {
      g.q = TINT.hair;
      if (d < 2) g.ball(0.026, s * FACE.browX, FACE.browY, front(0.066, FACE.browY) + 0.003, 0xb8b0a8, { sy: 0.3, sz: 0.35, ry: s * 0.4, rz: -s * 0.12 }, [8, 4][d]);
    });
  add('mouth', froh ? 'mund-froh' : 'mund', (g, d) => {
    if (d < 2 && froh) g.add(new THREE.TorusGeometry(0.056, 0.0125, d ? 3 : 5, d ? 5 : 9, Math.PI * 0.8).toNonIndexed(), 0, 0.928, 0.172, 1, 1, 1, 0xb23a34, { rz: Math.PI * 1.1, rx: 0.2 });
    else if (d < 2) g.add(new THREE.TorusGeometry(0.041, 0.0068, d ? 3 : 5, d ? 5 : 9, Math.PI * 0.84).toNonIndexed(), 0, 0.957, front(0, 0.94) - 0.002, 1, 1, 1, 0x8e3a32, { rz: Math.PI * 1.08, rx: 0.36 });
  });
  add('open', 'rachen', (g, d) => {
    if (d === 2) return;
    g.ball(0.031, 0, FACE.mouthY, front(0, FACE.mouthY) - 0.001, 0x5e1f1d, { sx: 1.15, sy: 0.95, sz: 0.36, rx: 0.4 }, [10, 6][d]);
    if (!d) g.ball(0.019, 0, FACE.mouthY - 0.012, front(0, FACE.mouthY - 0.012) + 0.0055, 0xe0776c, { sy: 0.6, sz: 0.35, rx: 0.4 }, 7);
  });
  hair(o, add);
  beard(o, add);
  glasses(o, add);
  if (o.extras.includes('wichtel'))
    add('head', 'spitzohren', (g, d) => {
      g.q = TINT.skin;
      for (const [s] of L) g.cone(0.045, 0.17, s * 0.215, 0.91, -0.01, 0xf6dcd0, { rz: -s * 1.25 }, [7, 5, 4][d]);
    });
  return out;
}
type Add = (hang: Hang, key: string, make: Layer['make']) => void;

function hair(o: Outfit, add: Add): void {
  const h = o.hair, bald = h === 'glatze', open = !o.hat || o.hat === 'stirnband' || o.hat === 'ohrenwärmer', long = h === 'lang' || h === 'bob';
  if (bald || o.hat === 'kopftuch') return;
  // Eine breite Krempe sitzt tief: Die Büschel bleiben darunter.
  const tief = h === 'wuschel' && (o.hat === 'krempe' || o.hat === 'förster' || o.hat === 'südwester') ? 0.07 : 0;
  add('head', `haar-${h}-${open}-${tief}`, (g, d) => {
    g.q = TINT.hair;
    const seg = [14, 8, 6][d]!;
    if (h === 'kranz') {
      g.add(shell(seg, 1.25, 0.4, 0.62), 0, Y, -0.004, R + 0.017, R + 0.01, R + 0.017, 0xffffff);
      if (!d) for (const [s] of L) g.ball(0.044, s * 0.158, 1.0, 0.012, 0xffffff, { sx: 0.62, sy: 1.35 }, 7);
      return;
    }
    g.add(shell(seg, long ? 1.06 : 1.18, 0.12, long ? 0.66 : 0.64), 0, Y, -0.008, R + 0.016, R + 0.018, R + 0.018, 0xffffff);
    if (d === 2) return void (open && turned(g, d, [[1.06, 0.176], [1.15, 0.12], [1.186, 0]], 0xffffff, { z: -0.012 }));
    if (open) {
      // Schopf bis zum Haaransatz über den Brauen
      g.add(new THREE.SphereGeometry(1, seg, d ? 4 : 6, 0, Math.PI * 2, 0, Math.PI * 0.34).toNonIndexed(), 0, Y, -0.006, R + 0.019, R + 0.021, R + 0.019, 0xffffff, { rx: 0.06 });
      if (h === 'kurz' && !d) for (const [x, r] of [[-0.06, 0.05], [0.01, 0.055], [0.075, 0.045]] as const) g.ball(r, x, 1.112, 0.105, 0xf4f4f4, { sy: 0.55, rz: -x * 2 }, 7);
      if ((h === 'bob' || h === 'lang' || h === 'dutt' || h === 'zöpfe' || h === 'schwanz') && !d)
        for (const [s] of L) g.ball(0.085, s * 0.062, 1.108, 0.078, 0xf6f6f6, { sy: 0.45, rz: s * -0.5, sz: 0.85 }, 8);
    }
    if (!open && !d && (h === 'kurz' || h === 'wuschel' || h === 'locken' || long)) for (const [s] of L) g.ball(0.04, s * 0.1, 1.062, 0.118, 0xffffff, { sy: 0.62, sz: 0.6, rz: -s * 0.7 }, 7);
    if (h === 'wuschel') {
      const n = open ? 11 : 6;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4, y = open ? 1.17 - i * 0.012 : 0.985 - tief + (i % 3) * (tief ? 0.015 : 0.03), r = open ? 0.03 + i * 0.011 : 0.17;
        const back = open ? a : Math.PI * (0.62 + (i / (n - 1)) * 0.76);
        g.cone(0.045, 0.1, Math.sin(back) * r, y - 0.03, Math.cos(back) * r - 0.01, i % 2 ? 0xffffff : 0xe6e6e6, { rx: Math.cos(back) * 0.9, rz: -Math.sin(back) * 0.9 }, d ? 4 : 5);
      }
    }
    if (h === 'locken') {
      const n = d ? 7 : 12;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (0.36 + (i / (n - 1)) * 1.28), y = 0.945 + (i % 2) * 0.062;
        g.ball(0.05, Math.sin(a) * 0.162, y, Math.cos(a) * 0.162 - 0.01, i % 2 ? 0xffffff : 0xe8e8e8, {}, d ? 4 : 7);
      }
      if (open) for (let i = 0; i < (d ? 5 : 9); i++) g.ball(0.055, Math.sin(i * 2.4) * 0.03 * Math.sqrt(i) * 1.25, 1.165 - i * 0.008, Math.cos(i * 2.4) * 0.03 * Math.sqrt(i) * 1.25, i % 2 ? 0xffffff : 0xe8e8e8, {}, d ? 4 : 7);
    }
    if (h === 'bob') turned(g, d, [[0.865, 0.02], [0.868, 0.166], [0.92, 0.186], [1.0, 0.182]], 0xffffff, { z: -0.03, flat: 0.86, seg: 0.9 });
    if (h === 'lang') turned(g, d, [[0.66, 0.02], [0.67, 0.115], [0.76, 0.14], [0.88, 0.168], [1.0, 0.178]], 0xffffff, { z: -0.055, flat: 0.72, seg: 0.9 });
    if (h === 'dutt') {
      g.ball(0.068, 0, open ? 1.19 : 1.0, open ? -0.055 : -0.205, 0xf6f6f6, {}, d ? 5 : 9);
      if (!d) g.torus(0.04, 0.014, 0, open ? 1.145 : 1.0, open ? -0.045 : -0.17, 0xe0e0e0, { rx: open ? HALF - 0.25 : 0 });
    }
  });
  if (h === 'zöpfe')
    for (const [s] of L)
      add('head', `zopf${s}`, (g, d) => {
        g.q = TINT.hair;
        const n = d ? 2 : 4;
        for (let i = 0; i < n; i++) g.ball(d ? 0.05 : 0.041 - i * 0.003, s * (0.165 + i * (d ? 0.02 : 0.008)), 0.9 - i * (d ? 0.09 : 0.056), 0.035 + i * 0.006, i % 2 ? 0xdcdcdc : 0xffffff, { sy: d ? 1.4 : 1 }, d ? 4 : 8);
        g.q = TINT.extra;
        if (!d) g.ball(0.02, s * 0.2, 0.69, 0.057, 0xffffff, { sx: 1.7, sy: 0.7 }, 6);
      });
  if (h === 'schwanz')
    add('tip', 'schwanz', (g, d) => {
      g.q = TINT.hair;
      if (d < 2) turned(g, d, [[0.76, 0.0], [0.79, 0.04], [0.9, 0.056], [0.99, 0.036], [1.02, 0.02]], 0xf4f4f4, { z: -0.2, seg: 0.6 });
    });
}

function beard(o: Outfit, add: Add): void {
  const b = o.beard;
  if (!b) return;
  add('head', `bart-${b}`, (g, d) => {
    g.q = TINT.hair;
    const n = [9, 5, 4][d]!, w = 0xffffff, s2 = 0xe9e6e2;
    const stache = (r: number, y: number) => {
      for (const [s] of L) {
        g.ball(r, s * r * 1.02, y, front(0.03, y) + 0.012, w, { sx: 1.35, sy: 0.6, sz: 0.62, rz: -s * 0.22, ry: s * 0.3 }, n);
        if (!d) g.ball(r * 0.55, s * r * 2.15, y - r * 0.12, front(r * 2, y) + 0.007, w, { sx: 1.3, sy: 0.6, sz: 0.7, rz: s * 0.45 }, 6);
      }
    };
    if (d === 2) return void (b === 'schnauzer' || g.ball(0.1, 0, 0.88, 0.1, w, { sy: b === 'rauschebart' ? 1.5 : 0.8, sz: 0.6 }, 5));
    if (b === 'schnauzer') stache(0.04, 0.95);
    if (b === 'kinnbart') g.ball(0.036, 0, 0.873, 0.112, w, { sy: 1.25, sz: 0.8 }, n);
    if (b === 'backenbart') {
      for (const [s] of L) for (let i = 0; i < (d ? 2 : 4); i++) g.ball(0.043, s * (0.158 - i * i * 0.0065), 1.005 - i * (d ? 0.06 : 0.036), 0.03 + i * (d ? 0.03 : 0.02), i % 2 ? s2 : w, { sx: 0.6 }, n - 2);
      stache(0.034, 0.952);
    }
    if (b === 'vollbart' || b === 'rauschebart') {
      const big = b === 'rauschebart';
      // Kranz um das Kinn, der Mund bleibt frei
      const k = d ? 5 : 9;
      for (let i = 0; i < k; i++) {
        const a = ((i / (k - 1)) * 2 - 1) * 1.42, y = 0.873 + Math.abs(a) ** 2 * 0.062;
        g.ball(0.047, Math.sin(a) * 0.146, y, Math.cos(a) * 0.128 + 0.004, i % 2 ? s2 : w, { sy: 1.1, sz: 0.8 }, n - 1);
      }
      if (big) turned(g, d, [[0.645, 0.0], [0.68, 0.045], [0.77, 0.095], [0.85, 0.115], [0.89, 0.09]], w, { z: 0.082, flat: 0.62, seg: 0.7 });
      stache(big ? 0.041 : 0.034, 0.952);
    }
  });
}

function glasses(o: Outfit, add: Add): void {
  const k = o.glasses;
  if (!k) return;
  add('head', `brille-${k}`, (g, d) => {
    if (d === 2) return;
    const z = 0.168, wire = k === 'dick' || k === 'eckig' ? 0x3a2a24 : k === 'schutz' ? 0x7a5230 : 0xd29a3a;
    for (const [s] of L) {
      if (k === 'monokel' && s > 0) continue;
      const x = s * 0.063;
      if (k === 'schutz') {
        // hochgeschoben auf Mütze oder Stirn
        g.cyl(0.043, 0.047, 0.03, x * 1.02, 1.095, 0.158, 0xb8793a, { rx: HALF - 0.45 }, d ? 6 : 12);
        g.cyl(0.034, 0.034, 0.028, x * 1.02, 1.1, 0.161, 0x9fd0dc, { rx: HALF - 0.45 }, d ? 6 : 12);
        continue;
      }
      if (k === 'eckig') for (const [w, h, px, py] of [[0.088, 0.01, 0, 0.033], [0.088, 0.01, 0, -0.043], [0.01, 0.08, -0.042, -0.04], [0.01, 0.08, 0.042, -0.04]] as const) g.box(w, h, 0.012, x + px, FACE.eyeY + py, z, wire);
      else if (k === 'sonne') g.ball(0.044, x, FACE.eyeY, z - 0.012, 0x2b2430, { sz: 0.35, sy: 0.9 }, d ? 6 : 10);
      else g.add(new THREE.TorusGeometry(k === 'dick' ? 0.045 : 0.041, k === 'dick' ? 0.0095 : 0.0058, d ? 3 : 5, d ? 8 : 16).toNonIndexed(), x, FACE.eyeY, z, 1, 1, 1, wire);
      if (!d) g.beam([s * 0.1, FACE.eyeY + 0.008, z - 0.006], [s * 0.166, FACE.eyeY + 0.012, 0.0], 0.005, wire);
    }
    if (k === 'monokel') g.beam([-0.1, 0.97, z - 0.01], [-0.115, 0.79, 0.12], 0.003, wire);
    else if (k === 'schutz') g.add(new THREE.TorusGeometry(R + 0.012, 0.012, 4, d ? 10 : 20).toNonIndexed(), 0, 1.075, -0.004, 1, 1, 1, 0x4a342a, { rx: HALF - 0.12 });
    else g.beam([-0.022, FACE.eyeY + 0.01, z + 0.002], [0.022, FACE.eyeY + 0.01, z + 0.002], 0.005, wire);
  });
}

/* ------------------------------------------------------------------ Hüte */
/** Hüte sitzen auf der Stirnlinie, leicht in den Nacken geschoben: So bleibt das Gesicht auch von oben zu sehen. */
function hat(o: Outfit): Layer[] {
  const k = o.hat;
  if (!k) return [];
  const out: Layer[] = [], y = 1.076, z = -0.012, tilt = -0.13;
  const cap = (g: Geo, d: Detail, rows: readonly Row[], c = 0xffffff, more: { rx?: number; rz?: number; flat?: number; seg?: number } = {}) => turned(g, d, rows, c, { y, z, rx: tilt, ...more });
  const band = (g: Geo, d: Detail, r: number, t: number, at = 0, c = 0xffffff) => g.add(new THREE.TorusGeometry(r, t, [6, 4, 3][d]!, [18, 10, 6][d]!).toNonIndexed(), 0, y + at, z - at * tilt, 1, 1, 1, c, { rx: HALF + tilt });
  const pom = (g: Geo, d: Detail, r: number, py: number, pz: number, px = 0) => {
    g.ball(r, px, py, pz, 0xffffff, {}, [9, 6, 4][d]);
    if (!d) for (let i = 0; i < 9; i++) g.ball(r * 0.42, px + Math.sin(i * 2.4) * r * 0.75 * Math.sqrt(1 - ((i / 4.5) - 1) ** 2 * 0.9), py + r * 0.8 * (i / 4.5 - 1), pz + Math.cos(i * 2.4) * r * 0.75 * Math.sqrt(1 - ((i / 4.5) - 1) ** 2 * 0.9), i % 2 ? 0xf2f2f2 : 0xffffff, {}, 5);
  };
  const add = (hang: Hang, key: string, make: Layer['make']) => void out.push({ hang, key: `${k}-${key}`, make });
  const dome: Row[] = [[0, 0.181], [0.04, 0.18], [0.085, 0.158], [0.125, 0.108], [0.145, 0.05], [0.15, 0]];
  add(o.loose ? 'tip' : 'head', 'hut', (g, d) => {
    g.q = TINT.hat;
    switch (k) {
      case 'bommel':
        cap(g, d, d ? dome : [[0, 0.182], [0.03, 0.183], [0.032, 0.178], [0.065, 0.171], [0.067, 0.165], [0.098, 0.146], [0.1, 0.139], [0.128, 0.104], [0.15, 0.04], [0.154, 0]]);
        g.q = TINT.hatTrim;
        cap(g, d, d ? [[-0.022, 0.186], [0.035, 0.192]] : [[-0.022, 0.172], [-0.02, 0.189], [0.032, 0.193], [0.04, 0.178]]);
        if (!d) for (let i = 0; i < 18; i++) g.box(0.012, 0.05, 0.012, Math.sin((i / 18) * 6.283) * 0.19, y - 0.018 + Math.cos((i / 18) * 6.283) * 0.024, z + Math.cos((i / 18) * 6.283) * 0.19, DARKER, { ry: (i / 18) * 6.283 });
        break;
      case 'schieber':
        cap(g, d, [[-0.01, 0.176], [0.03, 0.2, -0.005], [0.06, 0.196, 0.004], [0.088, 0.13, 0.012], [0.098, 0, 0.014]], 0xffffff, { flat: 1.06 });
        g.ball(0.115, 0, y + 0.012, 0.13, DARKER, { sy: 0.16, sz: 0.85, rx: 0.12 }, [12, 7, 5][d]);
        if (!d) g.ball(0.017, 0, y + 0.1, -0.002, 0xffffff, {}, 6);
        break;
      case 'barett':
        cap(g, d, [[-0.012, 0.168], [0.015, 0.176], [0.03, 0.235, -0.02], [0.062, 0.232, -0.03], [0.088, 0.14, -0.025], [0.098, 0, -0.02]], 0xffffff, { rz: 0.12 });
        if (!d) g.cyl(0.01, 0.012, 0.035, 0.012, y + 0.09, -0.04, DARKER, {}, 6);
        break;
      case 'zylinder':
        cap(g, d, [[-0.01, 0.0], [-0.008, 0.25], [0.012, 0.255], [0.02, 0.172], [0.13, 0.163], [0.245, 0.178], [0.25, 0.17], [0.252, 0]]);
        g.q = TINT.hatTrim;
        cap(g, d, [[0.022, 0.176], [0.068, 0.172]]);
        break;
      case 'melone':
        // Wer ihn abnimmt, zeigt auch das Futter.
        cap(g, d, [...(o.loose ? [[0.06, 0], [-0.012, 0.16]] as const : []), [-0.014, 0.17], [0.012, 0.236], [0.022, 0.232], [0.014, 0.172], [0.075, 0.166], [0.125, 0.128], [0.15, 0.06], [0.156, 0]]);
        g.q = TINT.hatTrim;
        cap(g, d, [[0.018, 0.177], [0.05, 0.175]]);
        break;
      case 'krempe':
        // Auch von unten zu sehen, wenn er nach oben schaut
        cap(g, d, [[-0.018, 0.16], [-0.03, 0.262], [-0.012, 0.268], [0.004, 0.18], [0.07, 0.165], [0.115, 0.14], [0.13, 0.08], [0.118, 0]]);
        g.q = TINT.hatTrim;
        cap(g, d, [[0.004, 0.186], [0.044, 0.178]]);
        if (!d) for (const [a, r] of [[0, 0.03], [1.2, 0.022], [-1.2, 0.022]] as const) g.ball(r, 0.17 + Math.sin(a) * 0.02, y + 0.03 + Math.cos(a) * 0.02, 0.055, 0xffffff, { sx: 0.6 }, 6);
        break;
      case 'förster':
        cap(g, d, [[-0.022, 0.238], [-0.004, 0.246], [0.008, 0.178], [0.085, 0.15], [0.125, 0.105], [0.122, 0]], 0xffffff, { flat: 1.1 });
        g.q = TINT.hatTrim;
        cap(g, d, [[0.008, 0.184], [0.034, 0.176]], 0xffffff, { flat: 1.08 });
        if (d < 2) {
          g.q = 0;
          g.cone(0.024, 0.17, 0.165, y + 0.02, -0.02, 0xf4efe6, { rz: -0.25, rx: -0.4, sz: 0.4 }, 5);
          g.cone(0.018, 0.13, 0.175, y + 0.01, 0.0, 0x4f7a9a, { rz: -0.3, rx: -0.2, sz: 0.4 }, 5);
        }
        break;
      case 'topfhut':
        cap(g, d, [[-0.045, 0.206, -0.01], [-0.032, 0.21, -0.01], [0.0, 0.184], [0.07, 0.17], [0.12, 0.12], [0.14, 0.05], [0.143, 0]]);
        g.q = TINT.hatTrim;
        cap(g, d, [[0.0, 0.19], [0.036, 0.184]]);
        if (!d) for (let i = 0; i < 5; i++) g.ball(0.022, 0.178 + Math.sin(i * 1.257) * 0.012, y + 0.025 + Math.cos(i * 1.257) * 0.026, 0.05 + Math.sin(i * 1.257) * 0.022, 0xffffff, {}, 5);
        break;
      case 'kapitän': case 'schaffner':
        cap(g, d, k === 'kapitän' ? [[0.03, 0.176], [0.05, 0.215, 0.01], [0.085, 0.222, 0.012], [0.112, 0.15, 0.015], [0.118, 0, 0.015]] : [[0.0, 0.176], [0.1, 0.172], [0.108, 0.16], [0.112, 0]]);
        g.q = TINT.hatTrim;
        cap(g, d, k === 'kapitän' ? [[-0.018, 0.176], [0.036, 0.18]] : [[0.012, 0.18], [0.034, 0.179]]);
        g.q = TINT.none;
        g.ball(0.128, 0, y + 0.006, 0.122, 0x231f22, { sy: 0.13, sz: 0.82, rx: 0.3 }, [12, 7, 5][d]);
        if (!d) {
          g.ball(0.023, 0, y + (k === 'kapitän' ? 0.045 : 0.062), 0.178, 0xe8b84a, { sz: 0.5 }, 8);
          g.beam([-0.1, y + 0.006, 0.148], [0.1, y + 0.006, 0.148], 0.007, 0xe8b84a);
        }
        break;
      case 'bäcker':
        g.q = TINT.hatTrim;
        cap(g, d, [[-0.015, 0.176], [0.075, 0.18]]);
        g.q = TINT.hat;
        cap(g, d, [[0.07, 0.18], [0.105, 0.225], [0.15, 0.232], [0.195, 0.17], [0.212, 0.06], [0.214, 0]]);
        if (!d) for (let i = 0; i < 8; i++) g.ball(0.075, Math.sin(i * 0.785) * 0.155, y + 0.145, z - 0.018 + Math.cos(i * 0.785) * 0.155, i % 2 ? 0xffffff : 0xf0ede6, { sy: 0.9 }, 7);
        break;
      case 'helm': case 'stirnlampe':
        cap(g, d, [[-0.012, 0.184], [0.05, 0.186], [0.1, 0.154], [0.135, 0.09], [0.148, 0]]);
        cap(g, d, [[-0.02, 0.206, 0.012], [-0.006, 0.216, 0.014], [0.004, 0.186]], SHADE);
        if (d < 2) {
          g.q = TINT.hatTrim;
          if (k === 'helm') g.box(0.034, 0.02, 0.27, 0, y + 0.122, z - 0.015, 0xffffff, { rx: tilt });
          else {
            band(g, d, 0.187, 0.011, 0.03);
            g.cyl(0.04, 0.034, 0.05, 0, y + 0.03, 0.185, 0x6a6660, { rx: HALF, q: 0 }, 9);
            g.ball(0.034, 0, y + 0.055, 0.212, 0xfff0b8, { sz: 0.4, glow: -1.6, q: 0 }, 8);
          }
        }
        break;
      case 'kopftuch':
        g.add(shell([14, 8, 6][d]!, 1.02, 0, 0.7), 0, Y, -0.012, 0.188, 0.19, 0.188, 0xffffff, { rx: -0.05 });
        g.ball(0.185, 0, 1.075, 0.0, 0xffffff, { sy: 0.6, sz: 0.98 }, [12, 7, 5][d]);
        g.q = TINT.hatTrim;
        if (!d) {
          for (const [s] of L) g.ball(0.04, s * 0.035, 0.83, 0.13, 0xffffff, { sx: 1.35, sy: 0.6, sz: 0.6, rz: -s * 0.5 }, 7);
          for (let i = 0; i < 12; i++) g.ball(0.012, Math.sin(i * 2.4) * 0.14, 1.13 + (i % 3) * 0.022, Math.cos(i * 2.4) * 0.135, 0xffffff, {}, 4);
        }
        break;
      case 'stirnband':
        cap(g, d, [[-0.026, 0.176], [-0.02, 0.187], [0.022, 0.188], [0.03, 0.175]]);
        g.q = TINT.hatTrim;
        if (!d) for (let i = -2; i <= 2; i++) g.box(0.022, 0.022, 0.008, Math.sin(i * 0.3) * 0.187, y - 0.01, z + Math.cos(i * 0.3) * 0.187, 0xffffff, { ry: i * 0.3, rz: 0.785 });
        break;
      case 'ohrenwärmer':
        g.add(new THREE.TorusGeometry(0.186, 0.012, 5, d ? 8 : 14, Math.PI).toNonIndexed(), 0, 1.0, -0.01, 1, 1, 1, SHADE);
        for (const [s] of L) g.ball(0.066, s * 0.18, 0.99, 0.0, 0xffffff, { sx: 0.62 }, [9, 6, 4][d]);
        break;
      case 'fell':
        cap(g, d, [[0.0, 0.18], [0.09, 0.175], [0.125, 0.13], [0.138, 0]]);
        g.q = TINT.hatTrim;
        cap(g, d, [[-0.022, 0.17], [-0.015, 0.2], [0.03, 0.212], [0.062, 0.2], [0.068, 0.178]]);
        for (const [s] of L) g.ball(0.062, s * 0.182, 0.985, -0.012, 0xffffff, { sx: 0.5, sy: 1.5 }, [8, 5, 4][d]);
        break;
      case 'südwester':
        cap(g, d, [[-0.075, 0.262, -0.055], [-0.06, 0.268, -0.055], [-0.005, 0.183], [0.06, 0.17], [0.11, 0.125], [0.135, 0.05], [0.138, 0]]);
        if (!d) g.box(0.03, 0.012, 0.3, 0, y + 0.13, z - 0.01, SHADE, { rx: tilt });
        break;
      case 'turban':
        for (let i = 0; i < (d ? 2 : 3); i++) band(g, d, 0.165 - i * 0.03, 0.045, 0.02 + i * 0.045, i % 2 ? SHADE : 0xffffff);
        g.ball(0.13, 0, y + 0.09, z - 0.01, 0xffffff, { sy: 0.7 }, [10, 6, 4][d]);
        g.q = TINT.hatTrim;
        if (!d) g.ball(0.034, 0, y + 0.045, 0.2, 0xffffff, { sz: 0.6 }, 7);
        break;
      case 'zipfel':
        cap(g, d, [[0, 0.181], [0.07, 0.17], [0.15, 0.135], [0.23, 0.09], [0.26, 0.07]]);
        g.q = TINT.hatTrim;
        cap(g, d, [[-0.026, 0.17], [-0.018, 0.196], [0.026, 0.202], [0.04, 0.18]]);
        break;
    }
  });
  const weit = o.extras.includes('weihnachtsmann');
  if (k === 'bommel' || k === 'zipfel')
    // Seine Mütze kippt zur Seite: So ist der Bommel auch von vorn und von weitem zu sehen.
    add('tip', weit ? 'bommel-weit' : 'bommel', (g, d) => {
      if (k === 'zipfel') {
        g.q = TINT.hat;
        if (weit) g.cone(0.076, 0.26, 0.075, 1.28, -0.05, 0xffffff, { rz: -1.05, rx: -0.2 }, [10, 6, 4][d]);
        else g.cone(0.074, 0.22, 0, 1.3, -0.105, 0xffffff, { rx: -0.85 }, [10, 6, 4][d]);
      }
      g.q = TINT.hatTrim;
      if (weit) return pom(g, d, 0.095, 1.435, -0.075, 0.2);
      pom(g, d, 0.058, k === 'zipfel' ? 1.47 : 1.262, k === 'zipfel' ? -0.235 : -0.035);
    });
  return out;
}

/* ---------------------------------------------------------------- Mäntel */
const TOP: Row[] = [[0.6, 0.163], [0.67, 0.157], [0.73, 0.127], [0.775, 0.078], [0.8, 0.052]];
const CUT: Record<Coat, Row[]> = {
  mantel: [[0.245, 0.224], [0.27, 0.222], [0.33, 0.206], [0.4, 0.186], [0.47, 0.168], [0.53, 0.158], ...TOP],
  uniform: [[0.275, 0.206], [0.3, 0.204], [0.36, 0.19], [0.43, 0.172], [0.485, 0.162], [0.54, 0.16], ...TOP],
  jacke: [[0.365, 0.168], [0.375, 0.184], [0.42, 0.186], [0.48, 0.174], [0.54, 0.168], [0.6, 0.171], [0.67, 0.163], ...TOP.slice(2)],
  stepp: [[0.36, 0.172], [0.37, 0.19], [0.425, 0.206], [0.468, 0.18], [0.525, 0.206], [0.57, 0.178], [0.627, 0.198], [0.67, 0.166], [0.715, 0.158], [0.75, 0.115], ...TOP.slice(3)],
  pulli: [[0.375, 0.158], [0.385, 0.174], [0.42, 0.174], [0.48, 0.166], [0.54, 0.162], ...TOP],
  latz: [[0.4, 0.15], [0.48, 0.156], [0.54, 0.158], ...TOP],
  kleid: [[0.185, 0.264], [0.205, 0.266], [0.26, 0.244], [0.34, 0.206], [0.42, 0.172], [0.485, 0.15], [0.54, 0.153], ...TOP],
  kittel: [[0.29, 0.198], [0.31, 0.197], [0.4, 0.182], [0.47, 0.17], [0.53, 0.163], ...TOP],
  talar: [[0.05, 0.222], [0.08, 0.222], [0.2, 0.204], [0.33, 0.186], [0.44, 0.168], [0.53, 0.158], ...TOP],
  poncho: [[0.375, 0.17], [0.44, 0.172], [0.53, 0.16], ...TOP],
};
/** Weite Hosen und Beine sind sichtbar, der Mantel endet darüber */
const SHORT = new Set<Coat>(['jacke', 'stepp', 'pulli', 'latz', 'poncho']);

function clothes(o: Outfit): Layer[] {
  const out: Layer[] = [], c = o.coat, rows = CUT[c], short = SHORT.has(c);
  const add = (hang: Hang, key: string, make: Layer['make']) => void out.push({ hang, key: `${c}-${key}`, make });
  const fz = (y: number) => radius(rows, y) * FLAT;
  const button = (g: Geo, x: number, y: number, r = 0.0165) => g.ball(r, x, y, Math.sqrt(Math.max(0, 1 - (x / radius(rows, y)) ** 2)) * fz(y) + 0.004, 0xffffff, { sz: 0.55 }, 7);
  add('torso', 'rumpf', (g, d) => {
    g.q = c === 'latz' || c === 'poncho' ? TINT.trim : TINT.coat;
    turned(g, d, d === 2 ? rows.filter((_, i) => i === 0 || i === rows.length - 1 || i % 3 === 1) : d ? rows.filter((_, i) => i !== 1 && (c === 'stepp' || i % 2 === 0 || i === rows.length - 1)) : rows, 0xffffff, { flat: FLAT, seg: 1.1 });
    if (d === 2) return;
    // Unterseite, damit man beim Hinsetzen nicht hineinsieht
    if (!short) turned(g, d, [[rows[0]![0] + 0.03, 0], [rows[0]![0] + 0.004, rows[0]![1] - 0.004]], 0x7a7a7a, { flat: FLAT, seg: 0.8 });
    if (short) {
      g.q = c === 'latz' ? TINT.coat : TINT.legs;
      turned(g, d, c === 'latz' ? [[0.35, 0.05], [0.365, 0.15], [0.42, 0.172], [0.5, 0.17], [0.512, 0.158]] : [[0.35, 0.05], [0.365, 0.14], [0.42, 0.152], [0.5, 0.15]], 0xffffff, { flat: FLAT });
    }
    if (d) return;
    g.q = TINT.trim;
    if (c === 'mantel') {
      for (const y of [0.35, 0.44, 0.53, 0.62]) button(g, 0.022, y);
      g.q = TINT.coat;
      wrap(g, rows, 0.252, 0.735, (y) => 0.007 / radius(rows, y), 0.0035, 2, 12, -0.09, 0xa8a8a8);
      for (const [s] of L) g.box(0.09, 0.022, 0.02, s * 0.125, 0.425, fz(0.43) * 0.76, SHADE, { ry: s * 0.75 });
    }
    if (c === 'uniform') {
      for (const y of [0.5, 0.575, 0.65]) for (const [s] of L) button(g, s * (0.048 + (y - 0.5) * 0.08), y);
      g.q = 0;
      turned(g, 0, [[0.468, 0.17], [0.47, 0.178], [0.5, 0.176], [0.502, 0.166]], 0x3a2a22, { flat: FLAT });
      g.box(0.05, 0.042, 0.014, 0, 0.464, 0.178 * FLAT - 0.002, 0xe8b84a);
    }
    if (c === 'jacke' || c === 'stepp' || c === 'pulli') {
      if (c !== 'pulli') wrap(g, rows, 0.385, 0.75, (y) => 0.0105 / radius(rows, y), 0.005, 2, 16);
      else {
        // Strickmuster quer über die Brust
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * 6.283, r = radius(CUT.pulli, 0.61) + 0.001;
          g.box(0.026, 0.026, 0.008, Math.sin(a) * r, 0.6, Math.cos(a) * r * FLAT, 0xffffff, { ry: a, rz: 0.785 });
        }
        for (const y of [0.57, 0.655]) turned(g, 0, [[y - 0.007, 0.158], [y - 0.006, radius(CUT.pulli, y) + 0.003], [y + 0.006, radius(CUT.pulli, y) + 0.003], [y + 0.007, 0.15]], 0xffffff, { flat: FLAT });
      }
      // Die Jacke ist unten so weit wie die Borte. Lägen beide aufeinander, stäche der Stoff in Zacken hindurch.
      const rand = c === 'jacke' ? 0.196 : 0.186;
      turned(g, 0, [[0.362, 0.15], [0.366, rand - (c === 'jacke' ? 0 : 0.006)], [0.395, rand], [0.4, 0.17]], 0xffffff, { flat: FLAT });
      if (c === 'jacke') for (const [s] of L) g.box(0.075, 0.07, 0.018, s * 0.1, 0.43, fz(0.46) * 0.84, SHADE, { ry: s * 0.6, q: TINT.coat });
    }
    if (c === 'latz') {
      g.q = TINT.coat;
      g.box(0.19, 0.17, 0.016, 0, 0.5, fz(0.6) + 0.004, 0xffffff);
      g.box(0.1, 0.065, 0.012, 0, 0.565, fz(0.6) + 0.013, SHADE);
      for (const [s] of L) {
        g.beam([s * 0.082, 0.66, 0.143], [s * 0.095, 0.775, 0.055], 0.0135, 0xffffff);
        g.beam([s * 0.095, 0.775, 0.055], [s * 0.05, 0.6, -0.147], 0.0135, 0xffffff);
        g.ball(0.015, s * 0.08, 0.655, 0.152, 0xe8b84a, { sz: 0.6, q: 0 }, 6);
      }
    }
    if (c === 'kleid') {
      turned(g, 0, [[0.215, 0.255], [0.216, 0.268], [0.24, 0.26], [0.241, 0.24]], 0xffffff, { flat: FLAT });
      turned(g, 0, [[0.462, 0.15], [0.465, 0.166], [0.497, 0.158], [0.5, 0.14]], 0xffffff, { flat: FLAT });
      for (const y of [0.56, 0.62, 0.68]) button(g, 0, y, 0.013);
    }
    if (c === 'kittel') for (const y of [0.38, 0.5, 0.6]) button(g, 0.02, y, 0.014);
    if (c === 'talar') for (let y = 0.2; y < 0.74; y += 0.06) button(g, 0, y, 0.01);
  });
  // Ohne diese Schulterkugeln steht der Ärmel beim Winken offen
  // Was am Ärmel anders ist, gehört in seinen Namen: Gleichnamige Teile werden nur einmal gebaut.
  const ärmel = ['ärmel', ...(['streifen', 'flicken'] as const).filter((e) => o.extras.includes(e)), ...(c === 'kleid' && o.neck === 'pelz' ? ['pelz'] : [])].join('-');
  for (const [s, n] of L) {
    add(`arm${n}`, ärmel, (g, d) => {
      const x = s * 0.175, wide = c === 'talar' || c === 'kittel' ? 0.014 : c === 'stepp' ? 0.01 : 0;
      g.q = c === 'latz' || c === 'poncho' ? TINT.trim : TINT.coat;
      if (d === 2) return void turned(g, d, [[0.395, 0.052], [0.575, 0.05], [0.78, 0.05]], 0xffffff, { x, seg: 0.7 });
      // Unter dem Überwurf endet der Ärmel am Oberarm, die Schulter ist sein Stoff.
      if (c === 'poncho') return void turned(g, d, d ? [[0.432, 0.054], [0.575, 0.052], [0.7, 0.05]] : [[0.432, 0.03], [0.436, 0.056], [0.46, 0.057], [0.475, 0.05], [0.575, 0.052], [0.65, 0.053], [0.7, 0.048]], 0xffffff, { x, seg: 0.72 });
      if (d) return void turned(g, d, [[0.432, 0.054 + wide], [0.575, 0.054 + wide], [0.715, 0.059], [0.785, 0.02]], 0xffffff, { x, seg: 0.72 });
      const puff = c === 'stepp' && !d;
      turned(g, d, puff
        ? [[0.44, 0.045], [0.46, 0.062], [0.5, 0.068], [0.535, 0.055], [0.575, 0.066], [0.61, 0.056], [0.66, 0.07], [0.71, 0.066], [0.755, 0.052], [0.785, 0.022], [0.79, 0]]
        : [[0.432, 0.03], [0.435, 0.053 + wide * 1.6], [0.49, 0.051 + wide], [0.55, 0.052], [0.6, 0.054], [0.66, 0.057], [0.715, 0.058], [0.755, 0.05], [0.783, 0.024], [0.788, 0]], 0xffffff, { x, seg: 0.72 });
      if (d) return;
      g.q = TINT.trim;
      if (c !== 'kleid' || o.neck !== 'pelz') turned(g, 0, [[0.436, 0.04], [0.438, 0.06 + wide * 1.5], [0.462, 0.0595 + wide * 1.4], [0.464, 0.045]], 0xffffff, { x, seg: 0.72 });
      if (c === 'uniform') g.box(0.075, 0.016, 0.07, s * 0.158, 0.775, 0, 0xffffff, { rz: -s * 0.42 });
      if (o.extras.includes('streifen')) for (const y of [0.52, 0.56]) turned(g, 0, [[y, 0.05], [y + 0.001, 0.0585], [y + 0.018, 0.0585], [y + 0.019, 0.05]], 0xffffff, { x, seg: 0.72 });
      if (o.extras.includes('flicken')) g.ball(0.032, s * 0.176, 0.575, -0.042, 0xffffff, { sz: 0.45, q: TINT.extra }, 7);
    });
    add(`hand${n}`, 'hand', (g, d) => {
      const x = s * 0.175;
      g.q = TINT.gloves;
      g.ball(0.0475, x, 0.392, 0.002, 0xffffff, { sx: 0.88, sy: 1.12 }, [9, 5, 4][d]);
      if (d) return;
      g.ball(0.021, x - s * 0.014, 0.4, 0.043, 0xffffff, { sy: 1.35 }, 6);
      turned(g, 0, [[0.422, 0.03], [0.424, 0.05], [0.44, 0.05]], SHADE, { x, seg: 0.7 });
    });
    add(`leg${n}`, short ? 'hose' : 'bein', (g, d) => {
      const x = s * 0.075, w = short ? 0.013 : 0;
      g.q = c === 'latz' ? TINT.coat : TINT.legs;
      if (d === 2) return void turned(g, d, [[0.1, 0.052], [0.42, 0.06]], 0xffffff, { x, seg: 0.7 });
      if (d) return void turned(g, d, [[0.12, 0.05 + w * 0.5], [0.24, 0.056 + w * 0.7], [0.42, 0.06 + w]], 0xffffff, { x, seg: 0.66 });
      turned(g, d, [[0.12, 0.046 + w * 0.5], [0.18, 0.052 + w * 0.6], [0.24, 0.055 + w * 0.7], [0.3, 0.059 + w], [0.37, 0.062 + w], [0.42, 0.055 + w]], 0xffffff, { x, seg: 0.66 });
    });
    const odd = n === 'R' && o.extras.includes('weihnachtsmann'), boot = odd ? TINT.extra : TINT.shoes, other = odd ? '-zwei' : '';
    add(`b${n === 'L' ? 13 : 16}`, `schaft${other}`, (g, d) => {
      if (d === 2) return;
      const x = s * 0.075;
      g.q = boot;
      turned(g, d, d ? [[0.055, 0.046], [0.148, 0.064]] : [[0.055, 0.044], [0.09, 0.053], [0.142, 0.063], [0.15, 0.05]], 0xffffff, { x, seg: 0.66 });
      g.q = TINT.gloves;
      if (!d) turned(g, 0, [[0.138, 0.055], [0.14, 0.0665], [0.155, 0.0665], [0.158, 0.05]], 0xffffff, { x, seg: 0.66 });
    });
    add(`foot${n}`, `schuh${other}`, (g, d) => {
      const x = s * 0.075;
      g.q = boot;
      g.ball(0.061, x, 0.047, 0.032, 0xffffff, { sx: 0.95, sy: 0.7, sz: 1.52 }, [11, 6, 4][d]);
      if (d) return;
      g.ball(0.055, x, 0.06, 0.0, 0xffffff, {}, 7);
      g.add(loft([[0, 0.001], [0.002, 0.0585], [0.022, 0.0585], [0.024, 0.05]], 12, 1.56), x, 0, 0.032, 1, 1, 1, 0x3a302c, { q: 0 });
      for (const z of [0.05, 0.072]) g.beam([x - 0.022, 0.088 - (z - 0.05) * 0.35, z], [x + 0.022, 0.088 - (z - 0.05) * 0.35, z], 0.005, 0xe9dcc3, { q: 0 });
    });
  }
  if (c === 'poncho') add('drape', 'überwurf', poncho);
  return out;
}

/** Vom Hals zum Saum: Anteil des Wegs, Breite, Tiefe / Breite. Über der Schulter ist er flach, denn darunter liegen die Arme. */
const CLOTH = [[0, 0.07, 1], [0.07, 0.12, 0.9], [0.16, 0.19, 0.7], [0.28, 0.236, 0.66], [0.44, 0.256, 0.7], [0.52, 0.262, 0.72], [0.6, 0.268, 0.74], [0.68, 0.274, 0.76], [0.76, 0.279, 0.78], [0.84, 0.284, 0.79], [1, 0.29, 0.8]] as const;
/** Zwischen diesen Ringen ist der Streifen eingewebt. */
const WOVEN = [4, 6, 8];
/** Ein Tuch mit Loch für den Kopf: fällt über Schultern und Oberarme, vorn und hinten länger als an den Seiten. */
function poncho(g: Geo, d: Detail): void {
  const seg = d ? 8 : 28, rings = d ? [0, 2, 3, 4, 5, 6, 7, 10] : CLOTH.map((_, i) => i), pos: number[] = [], idx: number[] = [];
  const ring = (t: number, r: number, flat: number): void => {
    for (let i = 0; i < seg; i++) {
      const a = ((i + 0.5) / seg) * Math.PI * 2, long = Math.abs(Math.cos(a)) ** 1.5;
      pos.push(Math.sin(a) * r, 0.812 - t * (0.242 + 0.105 * long * t), Math.cos(a) * r * flat);
    }
  };
  for (const [t, r, flat] of rings.map((k) => CLOTH[k]!)) ring(t, r, flat);
  // Futter: vom Saum an den Leib, damit man nie von unten hineinsieht
  ring(1, 0.29, 0.8);
  ring(0.4, 0.12, 0.8);
  const quads = (k: number): void => {
    for (let i = 0; i < seg; i++) {
      const a = k * seg + i, b = k * seg + ((i + 1) % seg);
      idx.push(a, a + seg, b + seg, a, b + seg, b);
    }
  };
  for (let k = 0; k + 1 < rings.length; k++) quads(k);
  quads(rings.length);
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cloth.setIndex(idx);
  cloth.computeVertexNormals();
  for (let k = 0; k < rings.length; k++) {
    const band = cloth.clone();
    band.setIndex(idx.slice(k * seg * 6, (k + 1) * seg * 6));
    g.q = k + 1 < rings.length && WOVEN.includes(rings[k]!) ? TINT.trim : TINT.coat;
    g.add(band.toNonIndexed(), 0, 0, 0, 1, 1, 1, k + 1 < rings.length ? 0xffffff : 0xd0d0d0);
  }
  if (d) return;
  // Fransen, von beiden Seiten
  const hem = (rings.length - 1) * seg, fringe: number[] = [];
  for (let i = 0; i < seg; i++) {
    const [a, b] = [i, (i + 1) % seg].map((k) => pos.slice((hem + k) * 3, (hem + k) * 3 + 3)) as [number[], number[]], tip = [0, 1, 2].map((k) => ((a[k]! + b[k]!) / 2) * (k === 1 ? 1 : 1.02) - (k === 1 ? 0.036 : 0));
    fringe.push(...a, ...tip, ...b, ...a, ...b, ...tip);
  }
  const f = new THREE.BufferGeometry();
  f.setAttribute('position', new THREE.Float32BufferAttribute(fringe, 3));
  f.computeVertexNormals();
  g.q = TINT.coat;
  g.add(f, 0, 0, 0, 1, 1, 1, 0xffffff);
}

/** Stoffbahn, die vorn dem Mantel folgt: Leisten und Schürzen. `half` ist die halbe Breite als Winkel. */
function wrap(g: Geo, rows: readonly Row[], y0: number, y1: number, half: (y: number) => number, lift: number, cols: number, n: number, mid = 0, color = 0xffffff): void {
  const pos: number[] = [], idx: number[] = [];
  for (let k = 0; k <= n; k++) {
    const y = y0 + ((y1 - y0) * k) / n, r = radius(rows, y) + lift;
    for (let i = 0; i < cols; i++) {
      const a = mid + ((i / (cols - 1)) * 2 - 1) * half(y);
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r * FLAT);
    }
  }
  for (let k = 0; k < n; k++) for (let i = 0; i < cols - 1; i++) {
    const a = k * cols + i;
    idx.push(a, a + 1, a + cols + 1, a, a + cols + 1, a + cols);
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  b.setIndex(idx);
  b.computeVertexNormals();
  g.add(b.toNonIndexed(), 0, 0, 0, 1, 1, 1, color);
}

/* ------------------------------------------------------------ Hals, Zubehör */
function neckwear(o: Outfit): Layer[] {
  const n = o.neck, out: Layer[] = [];
  if (!n) return out;
  out.push({
    hang: 'chest', key: `hals-${n}`, make: (g, d) => {
      g.q = TINT.neck;
      const ring = (r: number, t: number, y: number, c = 0xffffff, flat = 1) => g.add(new THREE.TorusGeometry(r, t, [7, 5, 3][d]!, [16, 9, 6][d]!).toNonIndexed(), 0, y, 0.004, 1, 1, 1, c, { rx: HALF, sy: flat });
      if (d === 2) return void (n === 'beffchen' || n === 'fliege' || ring(0.105, 0.05, 0.815));
      switch (n) {
        case 'schal':
          if (d) return void turned(g, d, [[0.765, 0.11], [0.8, 0.15], [0.85, 0.142], [0.875, 0.1]], 0xffffff);
          ring(0.104, 0.043, 0.805);
          ring(0.1, 0.038, 0.845, SHADE);
          if (!d) g.ball(0.05, 0.06, 0.8, 0.13, 0xffffff, { sy: 0.95, sz: 0.75 }, 8);
          break;
        case 'schlauch':
          turned(g, d, [[0.77, 0.12], [0.785, 0.148], [0.83, 0.156], [0.868, 0.14], [0.872, 0.11]], 0xffffff, { flat: 0.95 });
          if (!d) for (const y of [0.803, 0.84]) ring(0.151, 0.006, y, DARKER);
          break;
        case 'pelz':
          for (let i = 0; i < (d ? 7 : 12); i++) {
            const a = (i / (d ? 7 : 12)) * 6.283;
            g.ball(0.056, Math.sin(a) * 0.12, 0.8 - Math.cos(a) * 0.012, Math.cos(a) * 0.112, i % 2 ? 0xffffff : 0xeeeeee, {}, d ? 4 : 7);
          }
          break;
        case 'kragen':
          g.add(shell(d ? 8 : 14, 0.42, 0.3, 0.66), 0, 0.8, 0, 0.128, 0.075, 0.12, 0xffffff);
          for (const [s] of L) g.box(0.07, 0.09, 0.016, s * 0.052, 0.73, 0.122, SHADE, { rz: s * 0.42, rx: -0.35 });
          break;
        case 'beffchen':
          ring(0.075, 0.02, 0.815);
          for (const [s] of L) g.box(0.042, 0.1, 0.01, s * 0.026, 0.695, 0.135, 0xffffff, { rz: s * 0.12, rx: -0.12 });
          break;
        case 'fliege':
          ring(0.075, 0.018, 0.812, 0xf4efe6);
          for (const [s] of L) g.cone(0.042, 0.07, s * 0.04, 0.763, 0.122, 0xffffff, { rz: s * HALF, sz: 0.55 }, d ? 5 : 8);
          g.ball(0.018, 0, 0.798, 0.128, SHADE, {}, 6);
          break;
        case 'halstuch':
          ring(0.09, 0.032, 0.808);
          g.add(loft([[0.695, 0], [0.735, 0.045], [0.795, 0.095]], d ? 5 : 8, 0.36), 0, 0, 0.085, 1, 1, 1, SHADE);
          break;
      }
    },
  });
  if (n === 'schal')
    out.push({
      hang: 'scarf', key: 'schalende', make: (g, d) => {
        if (d === 2) return;
        g.q = TINT.neck;
        const seg = d ? 3 : 7;
        for (let i = 0; i < seg; i++) {
          const y = 0.79 - ((i + 1) * 0.245) / seg;
          g.box(0.082 + i * 0.001, 0.248 / seg, 0.03, 0.066, y, 0.158 + (i / seg) * 0.026, i % 2 && !d ? 0xd0d0d0 : 0xffffff);
        }
        if (!d) for (let i = 0; i < 5; i++) g.box(0.01, 0.034, 0.014, 0.034 + i * 0.016, 0.515, 0.18, 0xffffff);
      },
    });
  return out;
}

function extras(o: Outfit): Layer[] {
  const out: Layer[] = [];
  const add = (hang: Hang, key: string, make: Layer['make'], far = false) => void out.push({ hang, key: `extra-${key}`, make: (g, d) => (d === 2 && !far ? undefined : make(g, d)) });
  const girdle = (g: Geo, d: Detail, c: number, y = 0.485) => turned(g, d, [[y - 0.018, 0.16], [y - 0.017, 0.181], [y + 0.017, 0.179], [y + 0.018, 0.158]], c, { flat: FLAT });
  for (const e of o.extras)
    switch (e) {
      case 'tasche':
        add('hips', e, (g, d) => {
          g.q = TINT.extra;
          g.box(0.05, 0.13, 0.17, 0.225, 0.36, 0.0, 0xffffff, { rz: 0.06 });
          g.box(0.058, 0.06, 0.178, 0.2236, 0.435, 0.0, SHADE, { rz: 0.06 });
          if (!d) g.ball(0.014, 0.257, 0.435, 0.0, 0xe8b84a, { q: 0 }, 6);
        });
        add('chest', 'gurt', (g) => {
          g.q = TINT.extra;
          const p = [[-0.105, 0.785, 0.02], [-0.03, 0.68, 0.152], [0.1, 0.55, 0.142], [0.195, 0.46, 0.05]];
          const q = [[-0.105, 0.785, 0.0], [-0.02, 0.67, -0.15], [0.11, 0.55, -0.138], [0.195, 0.46, -0.05]];
          for (const l of [p, q]) for (let i = 0; i < 3; i++) g.beam(l[i]!, l[i + 1]!, 0.012, SHADE);
        });
        break;
      case 'rucksack': case 'postsack':
        add('chest', e, (g, d) => {
          g.q = TINT.extra;
          g.ball(0.13, 0, 0.62, -0.2, 0xffffff, { sy: 1.25, sz: 0.72 }, [11, 6, 5][d]);
          if (d === 2) return;
          g.ball(0.115, 0, 0.72, -0.2, SHADE, { sy: 0.6, sz: 0.85 }, [10, 6][d]);
          g.ball(0.075, 0, 0.55, -0.275, SHADE, { sy: 0.8, sz: 0.5 }, [8, 5][d]);
          for (const [s] of L) {
            g.beam([s * 0.09, 0.775, 0.06], [s * 0.105, 0.6, 0.143], 0.013, DARKER);
            g.beam([s * 0.09, 0.775, 0.06], [s * 0.085, 0.75, -0.13], 0.013, DARKER);
          }
          if (!d && e === 'postsack') g.box(0.12, 0.08, 0.01, 0, 0.58, -0.308, 0xfaf4e4, { q: 0 });
          if (!d && e === 'postsack') for (const [s] of L) g.box(0.1, 0.13, 0.012, s * 0.04, 0.77, -0.19 - s * 0.02, 0xfaf4e4, { q: 0, rz: s * 0.2 });
          if (!d && e === 'rucksack') g.cyl(0.042, 0.042, 0.27, 0, 0.665, -0.2, 0xd9a24a, { rz: HALF, q: 0 }, 9);
        }, true);
        break;
      case 'schürze':
        add('torso', `${e}-${o.coat}`, (g, d) => {
          g.q = TINT.extra;
          const rows = CUT[o.coat];
          wrap(g, rows, Math.max(0.27, rows[0]![0] + 0.015), 0.69, (y) => (y > 0.5 ? 0.62 : 0.98), 0.011, 7, d ? 3 : 7);
          turned(g, d, [[0.482, 0.158], [0.484, radius(rows, 0.49) + 0.014], [0.508, radius(rows, 0.5) + 0.014], [0.51, 0.15]], SHADE, { flat: FLAT });
          if (d) return;
          for (const [s] of L) {
            g.beam([s * 0.085, 0.685, 0.13], [s * 0.075, 0.79, 0.04], 0.009, SHADE);
            g.ball(0.036, s * 0.035, 0.497, -0.155, 0xffffff, { sx: 1.3, sy: 0.7, sz: 0.5, rz: s * 0.4 }, 6);
          }
          g.box(0.12, 0.075, 0.012, 0, 0.36, radius(rows, 0.4) * FLAT + 0.012, SHADE, { rx: -0.12 });
        });
        break;
      case 'weihnachtsmann': {
        const rows = CUT[o.coat], low = rows[0]!, on = (x: number, y: number, more = 0): readonly [number, number, number] => [x, y, Math.sqrt(Math.max(0, 1 - (x / radius(rows, y)) ** 2)) * radius(rows, y) * FLAT + more];
        add('torso', `${e}-${o.coat}`, (g, d) => {
          g.q = TINT.neck;
          turned(g, d, [[low[0] - 0.008, low[1] - 0.03], [low[0] - 0.01, low[1] + 0.014], [low[0] + 0.042, low[1] + 0.008], [low[0] + 0.045, low[1] - 0.03]], 0xffffff, { flat: FLAT, seg: 1.1 });
          girdle(g, d, 0x4a3024, 0.475);
          g.box(0.07, 0.058, 0.016, 0, 0.446, 0.166, 0xe8b84a);
          if (d) return;
          // Zwei Flicken, von Hand aufgenäht: einer am Bauch, einer am Schoß
          for (const [x, y, w, rz, c, tint] of [[0.092, 0.565, 0.062, 0.2, 0xffffff, TINT.extra], [-0.118, 0.36, 0.074, -0.15, 0xe0a83a, 0]] as const) {
            const [px, py, pz] = on(x, y + w / 2, 0.002), ry = Math.atan2(x / FLAT, Math.sqrt(Math.max(0, radius(rows, y) ** 2 - x * x))), k = { ry, rz };
            g.box(w, w, 0.012, px, py - w / 2, pz, c, { ...k, q: tint });
            for (const [sx, sy] of tint ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : [[-1, 0], [1, 0]]) {
              const u = (sx! * w) / 2, v = (sy! * w) / 2, c2 = Math.cos(rz), s2 = Math.sin(rz), lx = u * c2 - v * s2, ly = u * s2 + v * c2;
              g.box(sx ? 0.014 : 0.005, sx ? 0.005 : 0.014, 0.006, px + lx * Math.cos(ry), py + ly - (sx ? 0.0025 : 0.007), pz - lx * Math.sin(ry) + 0.007, 0xf7f2ea, { ...k, q: 0 });
            }
          }
        });
        break;
      }
      case 'werkzeug':
        add('hips', e, (g, d) => {
          girdle(g, d, 0x6a4226);
          g.box(0.06, 0.1, 0.086, 0.192, 0.385, 0.012, 0x8a5a34);
          g.box(0.06, 0.085, 0.082, -0.192, 0.4, 0.012, 0x8a5a34);
          g.box(0.05, 0.04, 0.012, 0, 0.466, 0.155, 0xd9b04a);
          if (d) return;
          g.beam([0.195, 0.4, 0.01], [0.2, 0.545, 0.02], 0.011, 0xc8352b);
          g.beam([-0.195, 0.4, 0.02], [-0.2, 0.53, 0.03], 0.01, 0xf0b429);
          g.box(0.03, 0.032, 0.08, -0.2, 0.52, 0.03, 0xa9b0b8);
        });
        break;
      case 'leiter':
        add('chest', e, (g, d) => {
          for (const [s] of L) g.beam([0.16 + s * 0.055, 0.2, -0.17 - s * 0.0], [0.05 + s * 0.055, 1.12, -0.21], 0.013, 0xb58a5a);
          for (let i = 0; i < (d ? 3 : 6); i++) {
            const u = 0.08 + (i / (d ? 2.4 : 5.6)) * 0.95, x = 0.16 - 0.11 * u, y = 0.2 + 0.92 * u;
            g.beam([x - 0.055, y, -0.17 - 0.04 * u], [x + 0.055, y, -0.17 - 0.04 * u], 0.009, 0xc79a66);
          }
          // Kehrbesen im Kreis über der Schulter
          g.add(new THREE.TorusGeometry(0.17, 0.012, 4, d ? 10 : 20).toNonIndexed(), -0.13, 0.63, -0.02, 1, 1, 1, 0x3a3436, { ry: HALF - 0.35, rz: 0.2 });
          g.ball(0.055, -0.19, 0.48, 0.12, 0x2a2628, {}, d ? 5 : 8);
        }, true);
        break;
      case 'seil':
        add('chest', e, (g, d) => {
          const c = o.extraColor === 0xe9dcb8 ? 0xe9dcb8 : 0xd9b878;
          for (let i = 0; i < (d ? 1 : 3); i++) g.add(new THREE.TorusGeometry(0.205 - i * 0.012, 0.012, 4, d ? 10 : 22).toNonIndexed(), 0.012 * i, 0.625 - i * 0.008, 0.0, 1, 1, 1, i % 2 ? 0xc4a468 : c, { ry: HALF, rx: 0.72 + i * 0.02, sx: 0.86 });
        });
        break;
      case 'umhang':
        add('torso', e, (g, d) => {
          g.q = TINT.extra;
          g.add(shell(d ? 7 : 12, 1.05, 0.08, 0.9), 0, 0.52, -0.03, 0.235, 0.3, 0.215, 0xffffff);
          if (!d) for (const [s] of L) g.ball(0.022, s * 0.088, 0.78, 0.085, 0xe8b84a, { q: 0 }, 6);
        }, true);
        break;
      case 'orden':
        add('chest', e, (g) => {
          for (const [x, c] of [[0.07, 0xb5342f], [0.105, 0x2f5f8f]] as const) {
            g.box(0.026, 0.05, 0.01, x, 0.63, 0.146 - x * 0.1, c, { ry: 0.4 });
            g.ball(0.02, x + 0.002, 0.62, 0.15 - x * 0.1, 0xe8b84a, { sz: 0.45 }, 7);
          }
          g.beam([-0.105, 0.78, 0.06], [0.0, 0.62, 0.15], 0.014, 0xb5342f);
          g.beam([0.0, 0.62, 0.15], [0.15, 0.5, 0.075], 0.014, 0xf4ead6);
        });
        break;
      case 'kelle':
        add('hips', e, (g) => {
          girdle(g, 0, 0x3a2a22);
          g.cyl(0.055, 0.055, 0.014, 0.205, 0.35, 0.0, 0xf7f3ea, { rz: HALF }, 14);
          g.cyl(0.035, 0.035, 0.018, 0.204, 0.35, 0.0, 0xc8352b, { rz: HALF }, 12);
          g.beam([0.2, 0.4, 0.0], [0.19, 0.5, 0.0], 0.01, 0xf7f3ea);
        });
        break;
      case 'fernglas':
        add('chest', e, (g) => {
          for (const [s] of L) {
            g.cyl(0.026, 0.03, 0.075, s * 0.03, 0.575, 0.178, 0x33302f, { rx: 0.2 }, 8);
            g.beam([s * 0.035, 0.64, 0.165], [s * 0.085, 0.79, 0.075], 0.0055, 0x5a3a28);
          }
          g.box(0.05, 0.03, 0.02, 0, 0.6, 0.178, 0x4a4442);
        });
        break;
      case 'bänder':
        add('chest', e, (g) => {
          g.q = TINT.extra;
          for (const [s] of L) {
            g.beam([s * 0.09, 0.78, 0.07], [s * 0.08, 0.63, 0.142], 0.014, 0xffffff);
            g.beam([s * 0.08, 0.63, 0.142], [s * 0.085, 0.5, 0.135], 0.014, 0xffffff);
          }
          g.box(0.15, 0.024, 0.012, 0, 0.655, 0.15, SHADE);
        });
        break;
      case 'schlüssel':
        add('hips', e, (g) => {
          girdle(g, 0, 0x4a3226, 0.49);
          g.torus(0.034, 0.006, 0.186, 0.44, 0.06, 0xc9ccd2, { ry: 0.9 });
          for (const [a, c] of [[-0.3, 0xe8b84a], [0.05, 0xc9ccd2], [0.4, 0xb8793a]] as const) g.box(0.012, 0.075, 0.008, 0.188 + a * 0.04, 0.345, 0.06 + a * 0.05, c, { rx: a });
        });
        break;
      case 'maßband':
        add('chest', e, (g) => {
          for (const [s] of L) {
            g.beam([s * 0.095, 0.79, 0.03], [s * 0.085, 0.68, 0.142], 0.011, 0xf6d44a);
            g.beam([s * 0.085, 0.68, 0.142], [s * 0.09, 0.5 - s * 0.03, 0.15], 0.011, 0xf6d44a);
            for (let i = 0; i < 4; i++) g.box(0.02, 0.005, 0.006, s * 0.087, 0.53 + i * 0.036, 0.158, 0x3a3030);
          }
        });
        break;
      case 'stifte':
        add('head', e, (g) => {
          g.beam([0.172, 1.03, 0.09], [0.182, 1.055, -0.075], 0.009, 0xf0b429);
          g.cone(0.009, 0.026, 0.171, 1.013, 0.103, 0xf2dcb8, { rx: HALF + 0.1 }, 6);
        });
        break;
    }
  return out;
}

/** Spielfigur für die Ferne: Umriss und Farben, sonst nichts. Rund 100 Dreiecke. */
function pawn(o: Outfit): Layer[] {
  const rows = CUT[o.coat], c = o.coat, hem = rows[0]!, tall = o.hat === 'zylinder' || o.hat === 'bäcker', wide = o.hat === 'krempe' || o.hat === 'förster' || o.hat === 'südwester', bare = !o.hat || o.hat === 'stirnband' || o.hat === 'ohrenwärmer';
  const body: Row[] = c === 'poncho' ? [[0.5, 0.285], [0.72, 0.25], [0.8, 0.06]] : [[hem[0], Math.max(hem[1], 0.18)], [0.54, radius(rows, 0.54)], [0.72, 0.135], [0.8, 0.06]];
  const top: Row[] = tall ? [[0, 0.18], [0.24, 0.18], [0.25, 0]] : wide ? [[-0.03, 0.25], [0.04, 0.17], [0.13, 0]] : [[-0.01, 0.185], [0.08, 0.16], [0.16, 0]];
  const plain = (hang: Hang, key: string, tint: Tint, r: readonly Row[], seg: number, at: { x?: number; y?: number; z?: number; flat?: number } = {}): Layer => ({
    hang, key: `${key}-${tint}`, make: (g) => {
      g.q = TINT[tint];
      g.add(loft(r, seg, at.flat), at.x ?? 0, at.y ?? 0, at.z ?? 0, 1, 1, 1, 0xffffff);
    },
  });
  const collar: Tint = o.neck ? 'neck' : c === 'latz' ? 'trim' : 'coat';
  return [
    plain('torso', `fern-${c}`, c === 'latz' ? 'trim' : 'coat', body, 6, { flat: FLAT }), plain('chest', 'fern-hals', collar, [[0.76, 0.13], [0.86, 0.125]], 5),
    plain('head', 'fern-kopf', 'skin', [[0.85, 0.09], [0.94, 0.16], [1.08, 0.155]], 6), plain('head', `fern-hut-${tall}-${wide}-${bare}`, bare ? 'hair' : 'hat', top, 6, { y: bare ? 1.05 : 1.07, z: -0.012 }),
    ...L.flatMap(([s, n]) => [
      plain(`arm${n}`, c === 'poncho' ? 'fern-ärmel' : 'fern-arm', c === 'latz' || c === 'poncho' ? 'trim' : 'coat', [[0.36, 0.05], [c === 'poncho' ? 0.7 : 0.78, 0.055]], 3, { x: s * 0.175 }), plain(`leg${n}`, 'fern-bein', c === 'latz' ? 'coat' : 'legs', [[0.02, 0.055], [0.4, 0.06]], 3, { x: s * 0.075 }),
    ]),
  ];
}

/** Alle Schichten eines Aussehens */
export const layersOf = (o: Outfit, d: Detail = 0): Layer[] => d === 2 ? pawn(o) : [...clothes(o), ...neckwear(o), ...extras(o), ...head(o), ...hat(o)];
export const colorsOf = (o: Outfit): Partial<Record<Tint, number>> => ({
  skin: o.skin, hair: o.hairColor, hat: o.hatColor, hatTrim: o.hatTrim, coat: o.coatColor, trim: o.trim, neck: o.neckColor, legs: o.legs, shoes: o.shoes, gloves: o.gloves, extra: o.extraColor,
});
export const shapeOf = (o: Outfit): Build => ({ girth: o.girth, head: o.age === 'kind' ? 1.2 : 1.03, saum: HIP - CUT[o.coat][0]![0], weite: CUT[o.coat][0]![1] });
/**
 * Platz für das größte mögliche Aussehen, nah und mittel: Ecken und Eckenverweise. Folgt aus den Schichten oben mit
 * bis zu drei Extras; `folk.test.ts` rechnet alle Zutaten durch und verlangt mehr, sobald eine größere dazukommt.
 * Als Zahl, weil das Durchrechnen beim Start gut 0,1 s kostete.
 */
export const ROOM = [{ v: 5900, i: 25000 }, { v: 2100, i: 8250 }] as const;
export const dress = (o: Outfit, d: Detail): THREE.BufferGeometry => bake(layersOf(o, d), colorsOf(o), d, shapeOf(o));
/** Der Hut allein, sein Rand auf Höhe null. Ohne Hut leer. */
export const hatOf = (o: Outfit): THREE.BufferGeometry => bake(hat(o), colorsOf(o), 0, shapeOf(o)).translate(0, -1.076, 0.012);
