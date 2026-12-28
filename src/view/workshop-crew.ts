import * as THREE from 'three';
import { TAU, lerp } from '../core/math.ts';
import { muetze, type Elf, type ElfHold, type ElfPose } from '../sim/workshop.ts';
import type { Puppets, Shape } from './workshop-kit.ts';
import { mat } from './workshop-kit.ts';

const SKIN = 0xf0bd94, CHEEK = 0xe88f7c, EYE = 0x241a16, FUR = 0xf6f1e6;
const HALF = Math.PI / 2;
const face = (g: Parameters<Shape>[0], augen: 'auf' | 'zu' | 'lachen'): void => {
  const awake = augen === 'auf';
  g.ball(0.215, 0, 0, 0, SKIN, {}, 14);
  g.ball(0.05, 0, -0.03, 0.215, 0xe39a7c, {}, 8);
  for (const s of [-1, 1]) {
    g.cone(0.06, 0.2, s * 0.25, -0.09, 0, SKIN, { rz: -s * 1.3 }, 7);
    g.ball(0.055, s * 0.13, -0.065, 0.158, CHEEK, { sz: 0.45 }, 8);
    if (awake) {
      g.ball(0.034, s * 0.078, 0.028, 0.19, EYE, { sy: 1.3, sz: 0.6, snow: 1 }, 10);
      g.ball(0.012, s * 0.078 + 0.01, 0.046, 0.21, 0xffffff, { glow: -0.6 }, 6);
    } else if (augen === 'lachen') for (let i = -4; i <= 4; i++) g.ball(0.0125, s * 0.082 + i * 0.0105, 0.058 - i * i * 0.0028, 0.202 - Math.abs(s * 0.082 + i * 0.0105) * 0.12, EYE, {}, 6);
    else g.torus(0.036, 0.009, s * 0.08, 0.03, 0.192, EYE, { sy: 0.45 });
  }
  if (augen === 'zu') g.ball(0.032, 0, -0.105, 0.187, 0xb86a58, { sx: 0.8, sy: 0.5, sz: 0.4 }, 7);
  else for (let i = -3; i <= 3; i++) g.ball(0.0125, i * 0.018, -0.118 + i * i * 0.0035, 0.184 - i * i * 0.0012, 0xa8483e, {}, 6);
};

export const ELF_SHAPES: Record<string, Shape> = {
  rumpf: (g) => {
    g.cyl(0.15, 0.27, 0.46, 0, 0.29, 0, 0xffffff, {}, 14);
    g.ball(0.16, 0, 0.74, 0, 0xffffff, { sy: 0.6 }, 12);
    g.cyl(0.245, 0.255, 0.06, 0, 0.42, 0, 0x5b3d28, {}, 14);
    g.box(0.09, 0.08, 0.03, 0, 0.41, 0.25, 0xe2ab3c, { snow: 1 });
    for (const y of [0.55, 0.65]) g.ball(0.022, 0, y, 0.245 - (y - 0.42) * 0.24, 0xe2ab3c, { snow: 1 }, 6);
    g.torus(0.262, 0.032, 0, 0.3, 0, FUR, { rx: HALF });
  },
  schürze: (g) => {
    g.box(0.3, 0.34, 0.025, 0, 0.3, 0.245, 0xf2e3c4, { rx: -0.2 });
    g.box(0.16, 0.09, 0.03, 0, 0.36, 0.264, 0xd9c49a, { rx: -0.2 });
  },
  kopf: (g) => face(g, 'auf'),
  kopfzu: (g) => face(g, 'zu'),
  kopflach: (g) => face(g, 'lachen'),
  finger: (g) => void g.cyl(0.02, 0.024, 0.13, 0, 0.03, 0, SKIN, {}, 7),
  bart: (g) => {
    g.ball(0.17, 0, -0.17, 0.09, FUR, { sy: 1.05, sz: 0.75 }, 11);
    g.ball(0.09, 0, -0.33, 0.1, FUR, { sz: 0.7 }, 8);
    for (const s of [-1, 1]) {
      g.ball(0.09, s * 0.14, -0.12, 0.08, FUR, {}, 8);
      g.ball(0.055, s * 0.06, -0.07, 0.205, FUR, { sx: 1.5, sy: 0.7, sz: 0.6 }, 7);
    }
  },
  // Ein breites Lächeln unter dem Schnurrbart, sonst sähe man es hinter dem Bart nicht
  lächeln: (g) => {
    for (const s of [-1, 1]) {
      g.ball(0.062, s * 0.135, -0.05, 0.165, 0xf0907c, { sz: 0.5 }, 8);
    }
    for (let i = -4; i <= 4; i++) g.ball(0.019, i * 0.021, -0.158 + i * i * 0.0032, 0.232 - i * i * 0.0015, 0xb23a34, {}, 7);
  },
  zopf: (g) => {
    for (const s of [-1, 1]) {
      g.ball(0.07, s * 0.16, 0.1, 0.12, 0xffffff, { sx: 1.3 }, 7);
      for (let i = 0; i < 4; i++) g.ball(0.055 - i * 0.004, s * (0.2 + i * 0.012), -0.12 - i * 0.075, 0.09, i % 2 ? 0xdedede : 0xffffff, {}, 7);
      g.ball(0.035, s * 0.245, -0.4, 0.09, 0xd42f2a, {}, 6);
    }
  },
  brille: (g) => {
    for (const s of [-1, 1]) {
      g.torus(0.062, 0.011, s * 0.08, 0.03, 0.212, 0xc98a2c, { snow: 1 });
      g.beam([s * 0.14, 0.03, 0.2], [s * 0.21, 0.04, 0.04], 0.008, 0xc98a2c);
    }
    g.box(0.04, 0.012, 0.012, 0, 0.03, 0.222, 0xc98a2c);
  },
  // Zipfel hängt; die Farbe verrät den Beruf. Der Rand bleibt über den Augen, sonst schauen alle böse.
  mütze: (g) => {
    g.ball(0.218, 0, 0.095, -0.03, 0xffffff, { sy: 0.85 }, 13);
    g.cone(0.2, 0.34, 0, 0.175, -0.04, 0xffffff, { rx: -0.16 }, 13);
    g.cone(0.105, 0.26, 0.035, 0.405, -0.12, 0xffffff, { rx: -0.75, rz: -0.3 }, 9);
    g.ball(0.062, 0.095, 0.595, -0.245, FUR, {}, 9);
    g.torus(0.2, 0.042, 0, 0.135, -0.012, FUR, { rx: HALF + 0.12 });
  },
  arm: (g) => {
    g.cyl(0.062, 0.075, 0.27, 0, -0.27, 0, 0xffffff, {}, 9);
    g.cyl(0.08, 0.08, 0.045, 0, -0.3, 0, FUR, {}, 9);
    g.ball(0.066, 0, -0.345, 0, 0xf0bd94, {}, 8);
  },
  bein: (g) => {
    g.cyl(0.07, 0.065, 0.27, 0, -0.27, 0, 0x6b4a34, {}, 8);
    g.ball(0.088, 0, -0.29, 0.035, 0x9b2f28, { sy: 0.68, sz: 1.55, snow: 0.8 }, 9);
    g.ball(0.04, 0, -0.255, 0.17, 0x9b2f28, { snow: 0.8 }, 7);
  },
  decke: (g) => {
    g.ball(0.36, 0, 0, 0, 0xffffff, { sx: 1.75, sy: 0.6, sz: 1.35 }, 14);
    g.box(0.1, 0.1, 0.84, -0.52, 0.06, 0, 0xf4efe2);
    for (let i = 0; i < 3; i++) g.ball(0.05, -0.15 + i * 0.25, 0.2 - i * 0.03, 0.12, 0xfff2b0, { sy: 0.4 }, 6);
  },
  z: (g) => {
    for (const y of [0, 0.2]) g.box(0.22, 0.045, 0.04, 0, y, 0, 0xcfe0ff, { glow: -0.5 });
    g.box(0.045, 0.24, 0.04, 0, 0.0, 0, 0xcfe0ff, { rz: -0.75, glow: -0.5 });
  },
  klecks: (g) => {
    g.ball(0.05, 0, 0, 0, 0xffffff, { sz: 0.35, snow: 0.9 }, 9);
    g.ball(0.022, 0.05, 0.03, 0, 0xffffff, { sz: 0.4, snow: 0.9 }, 6);
    g.ball(0.018, -0.02, -0.062, 0, 0xffffff, { sy: 1.6, sz: 0.4, snow: 0.9 }, 6);
  },
  'hält:becher': (g) => {
    g.cyl(0.07, 0.06, 0.13, 0, -0.05, 0.07, 0xd6493c, { snow: 0.8 }, 12);
    g.cyl(0.058, 0.058, 0.02, 0, 0.066, 0.07, 0x6b3f26, {}, 10);
    g.torus(0.038, 0.013, 0.085, 0.01, 0.07, 0xd6493c);
    g.ball(0.022, 0.015, 0.09, 0.08, 0xffffff, {}, 6);
  },
  'hält:besen': (g) => {
    g.cyl(0.017, 0.017, 1.15, 0, -0.62, 0.1, 0x9a744a, {}, 6);
    g.cone(0.15, 0.24, 0, -0.76, 0.1, 0xd9ae5a, {}, 9);
    g.cyl(0.05, 0.06, 0.05, 0, -0.55, 0.1, 0xd42f2a, {}, 8);
  },
  'hält:laterne': (g) => {
    g.torus(0.07, 0.009, 0, -0.06, 0.08, 0x3a2a1c);
    g.cyl(0.075, 0.075, 0.17, 0, -0.32, 0.08, 0xffc25a, { glow: -2.6 }, 10);
    g.cone(0.1, 0.07, 0, -0.15, 0.08, 0x3a2a1c, {}, 10);
    g.cyl(0.09, 0.09, 0.03, 0, -0.35, 0.08, 0x3a2a1c, {}, 10);
  },
  'hält:funzel': (g) => {
    g.torus(0.07, 0.009, 0, -0.06, 0.08, 0x3a2a1c);
    g.cyl(0.075, 0.075, 0.17, 0, -0.32, 0.08, 0x8a5a2a, { glow: -0.35 }, 10);
    g.cone(0.1, 0.07, 0, -0.15, 0.08, 0x3a2a1c, {}, 10);
    g.cyl(0.09, 0.09, 0.03, 0, -0.35, 0.08, 0x3a2a1c, {}, 10);
  },
  'hält:buch': (g) => {
    for (const s of [-1, 1]) {
      g.box(0.19, 0.02, 0.26, 0.19 + s * 0.095, 0, 0.1, 0x2f6b8a, { rz: s * 0.28 });
      g.box(0.17, 0.025, 0.23, 0.19 + s * 0.09, 0.02, 0.1, 0xfdf5e2, { rz: s * 0.28 });
    }
  },
  'hält:ölkanne': (g) => {
    g.cone(0.1, 0.17, 0, -0.08, 0.08, 0xd8953a, { snow: 1 }, 12);
    g.beam([0, 0.02, 0.1], [0, 0.17, 0.32], 0.014, 0xd8953a, { snow: 1 });
    g.torus(0.05, 0.012, 0, 0.03, 0.02, 0xd8953a, { ry: HALF });
  },
  'hält:klemmbrett': (g) => {
    g.box(0.24, 0.32, 0.02, 0.08, -0.05, 0.1, 0x8a5f3c, { rx: -0.6 });
    g.box(0.2, 0.26, 0.015, 0.08, -0.03, 0.115, 0xfffaf0, { rx: -0.6 });
  },
  'hält:schaufel': (g) => {
    g.beam([0, 0.3, -0.15], [0, -0.32, 0.36], 0.018, 0x9a744a);
    g.box(0.22, 0.035, 0.27, 0, -0.42, 0.46, 0x9aa2ab, { rx: 0.5, snow: 0.9 });
    g.box(0.2, 0.09, 0.18, 0, -0.38, 0.47, 0x2c2826, { rx: 0.5 });
  },
  'hält:löffel': (g) => {
    g.beam([0, 0.12, 0], [0, -0.42, 0.26], 0.016, 0xc79a5a);
    g.ball(0.055, 0, -0.44, 0.27, 0xc79a5a, { sy: 0.6 }, 7);
  },
  'hält:pinsel': (g) => {
    g.beam([0, -0.05, -0.02], [0, 0.03, 0.3], 0.014, 0xd9ae5a);
    g.beam([0, 0.03, 0.3], [0, 0.05, 0.38], 0.026, 0xffffff);
  },
  'hält:hammer': (g) => {
    g.beam([0, -0.1, 0.02], [0, 0.12, 0.26], 0.02, 0x9a744a);
    g.box(0.1, 0.1, 0.24, 0, 0.08, 0.28, 0x9aa2ab, { rx: 0.75, snow: 1 });
  },
};

const B = new THREE.Matrix4(), H = new THREE.Matrix4(), T = new THREE.Matrix4(), A = new THREE.Matrix4();
const LX = new THREE.Vector3(0, 0, -1), LY = new THREE.Vector3(-1, 0, 0), LZ = new THREE.Vector3(0, 1, 0), L = new THREE.Vector3();
const coat = new THREE.Color(), hat = new THREE.Color(), hair = new THREE.Color(), dye = new THREE.Color(), quilt = new THREE.Color();
const HAIR = [0xc9803a, 0x6b3f22, 0xe2b45a, 0x8a3a20];
/** Wo die Farbspritzer sitzen: Winkel um den Kittel und Höhe; die letzten zwei landen auf Nase und Mütze */
const FLECK: readonly (readonly [number, number])[] = [[0.35, 0.5], [-0.6, 0.62], [0.9, 0.4], [-0.25, 0.36], [0.1, 0.68], [-1.1, 0.46], [1.4, 0.58]];
const HOLD = new Set<ElfHold>(['becher', 'besen', 'laterne', 'buch', 'ölkanne', 'klemmbrett', 'schaufel', 'löffel', 'pinsel', 'hammer']);

/** In der Fabrik sind Wichtel größer als draußen, damit man sie von weitem sieht. Der Kittel wächst nur nach oben, sonst streiften sie einander im Gang. */
export const TALLER = 1.28;
const SLIM = 0.8;
/** Einen Wichtel aus Einzelteilen aufstellen. `grow` macht ihn größer, ohne ihn breiter zu machen. */
export function putElf(out: Puppets, e: Elf, time: number, still: boolean, grow = 1): void {
  const pose: ElfPose = e.act ?? e.pose, t = e.phase, s = e.size * grow, slim = grow > 1 ? SLIM : 1;
  const walk = pose === 'geh', sit = pose === 'sitz' || pose === 'reitet', lie = pose === 'liegt';
  const hold: ElfHold = e.act === 'trinkt' ? 'becher' : e.act ? '' : e.hold;
  coat.setHSL(e.hue, 0.52, 0.4 + ((e.id * 7) % 5) * 0.025);
  hat.setHSL(...muetze(e));
  hair.set(HAIR[e.id % HAIR.length]!);
  const beat = Math.sin(t * 5.2), sw = Math.sin(t) * (walk ? 1 : 0);
  let y = e.y + (walk ? Math.abs(Math.cos(t)) * 0.045 : Math.sin(t * 1.3) * 0.004), lean = walk ? 0.06 : 0, roll = walk ? Math.sin(t) * 0.05 : 0;
  // Arme: Winkel nach vorn (negativ) und Abspreizung, links/rechts
  let l = -sw * 0.75, r = sw * 0.75, lz = 0.2, rz = -0.2, ll = sw * 0.7, rl = -sw * 0.7, look = 0, neige = 0, turn = walk ? 0 : Math.sin(t * 0.37 + e.id) * 0.3;
  switch (pose) {
    case 'arbeit':
      l = -1 + beat * 0.32;
      r = -1 - beat * 0.32;
      lean = 0.14 + beat * 0.02;
      look = 0.22;
      turn *= 0.3;
      break;
    case 'näht':
      l = -1.25 + Math.sin(t * 3) * 0.12;
      r = -1.25 + Math.sin(t * 3 + 0.6) * 0.12;
      lean = 0.2;
      look = 0.3;
      turn = 0.1;
      break;
    case 'malt':
      r = -1.35 + Math.sin(t * 4) * 0.22;
      rz = -0.1 + Math.cos(t * 4) * 0.2;
      l = -0.6;
      lean = 0.16;
      look = 0.22;
      turn = Math.sin(t * 0.7) * 0.15;
      break;
    case 'jubel':
      l = r = Math.PI * 0.94;
      lz = 0.35 + Math.sin(t * 8) * 0.22;
      rz = -0.35 - Math.sin(t * 8) * 0.22;
      y += Math.abs(Math.sin(t * 5)) * 0.1;
      look = -0.25;
      break;
    case 'wink':
      r = Math.PI * 0.95;
      rz = -0.35 + Math.sin(t * 7) * 0.32;
      look = -0.12;
      break;
    case 'staunt':
      l = r = -2.05;
      lz = -0.28;
      rz = 0.28;
      look = -0.24;
      break;
    case 'trinkt':
      r = -1.5 - Math.max(0, Math.sin(t * 0.9)) * 0.45;
      look = -0.05;
      break;
    case 'schippt': {
      const k = Math.sin(t * 2.4);
      l = r = -0.95 - k * 0.45;
      lean = 0.24 - k * 0.2;
      turn = 0;
      break;
    }
    case 'fegt':
      l = -0.95 + Math.sin(t * 3.4) * 0.3;
      r = -0.8 + Math.sin(t * 3.4) * 0.3;
      rz = 0.12;
      lean = 0.12;
      look = 0.25;
      roll = Math.sin(t * 3.4) * 0.05;
      break;
    case 'trägt':
      l = r = -1.25;
      lz = -0.12;
      rz = 0.12;
      break;
    case 'klettert':
      l = -2.5 + Math.sin(t) * 0.45;
      r = -2.5 - Math.sin(t) * 0.45;
      ll = -0.55 - Math.sin(t) * 0.5;
      rl = -0.55 + Math.sin(t) * 0.5;
      turn = 0;
      break;
    case 'rutscht':
      l = r = -2.3;
      lz = -0.3;
      rz = 0.3;
      ll = rl = -0.35;
      turn = 0;
      break;
    case 'reitet':
      l = r = -1.15;
      look = -0.1;
      break;
    case 'sitz':
      l = r = -0.75;
      break;
    case 'leuchtet':
      look = 0.1;
      break;
    case 'kratzt':
      l = -2.05;
      lz = -0.62 + Math.sin(t * 7) * 0.07;
      look = 0.12;
      neige = 0.12;
      turn = 0;
      break;
    case 'rückt':
      l = -1.25;
      lean = 0.3;
      look = 0.15;
      turn = 0;
      break;
    case 'nickt':
      look = 0.12 + Math.sin(t * 5) * 0.2;
      turn = 0;
      break;
    case 'pst':
      // Mitten im Schritt, das Bein noch in der Luft, den Finger am Mund
      ll = -1.05;
      r = -1.05;
      lean = -0.04;
      roll = 0.05 + Math.sin(t * 2.1) * 0.012;
      look = 0.05;
      turn = -0.45;
      break;
  }
  if (sit) {
    ll = rl = pose === 'reitet' ? -0.7 : -1.35;
    y -= pose === 'reitet' ? 0.3 : 0.06;
  }
  if (!walk && !e.act && pose !== 'schippt' && pose !== 'fegt') {
    if (hold === 'becher') r = -1.45 - (Math.sin(t * 0.7) > 0.75 ? 0.45 : 0);
    else if (hold === 'laterne') r = pose === 'leuchtet' ? -2 : -1.05;
    else if (hold === 'buch') {
      l = r = -1.05;
      look = 0.35;
      turn = 0;
    }
  } else if (walk && hold) r = hold === 'laterne' ? -1.1 : -0.8;
  if (e.asleep && !lie) {
    look = 0.42;
    turn = 0.15;
    l = r = -0.6;
    if (hold === 'teddy') {
      l = r = lerp(l, -1.05, e.umarmt);
      lz = lerp(lz, -0.38, e.umarmt);
      rz = -lz;
      look = lerp(look, 0.1, e.umarmt);
      neige = 0.24 * e.umarmt;
    }
  } else if (hold === 'teddy') {
    l = r = -1.3;
    lz = -0.3;
    rz = 0.3;
  }
  if (lie) {
    // Auf dem Rücken, Kopf links auf dem Kissen
B.makeBasis(LX, LY, LZ).scale(L.setScalar(s)).setPosition(e.x + 0.6 * s, e.y + 0.24, e.z);
    turn = Math.sin(e.id * 5) * 0.5;
    look = l = r = 0;
  } else mat(B, e.x, y, e.z, lean, e.heading, roll, s);
  const add = (name: string, m: THREE.Matrix4, c?: THREE.Color) => out.put(name, T.multiplyMatrices(B, m), c);
  if (!lie) {
    add('rumpf', mat(A, 0, 0, 0, 0, 0, 0, slim, 1, slim), coat);
    if (e.post || (e.job.includes('köchin') && !sit) || e.job.includes('meister')) add('schürze', A);
    add('bein', mat(A, 0.1, sit ? 0.32 : 0.33, sit ? 0.06 : pose === 'pst' ? 0.2 : 0, ll, 0, pose === 'reitet' ? 0.5 : 0));
    add('bein', mat(A, -0.1, sit ? 0.32 : 0.33, sit ? 0.06 : 0, rl, 0, pose === 'reitet' ? -0.5 : 0));
    // Beim „Pst“ quer vor die Brust bis unter den Mund
    add('arm', pose === 'pst' ? mat(A, 0.2, 0.74, 0.12, -1.62, -1.02, 0) : mat(A, 0.2, 0.74, 0, l, 0, lz), coat);
    add('arm', mat(A, -0.2, 0.74, 0, r, 0, rz), coat);
    if (!still) e.kleckse.slice(0, FLECK.length).forEach((farbe, i) => {
      const [w, h] = FLECK[i]!, rad = (0.285 - (h - 0.3) * 0.26) * slim + (Math.abs(w) < 0.65 && h < 0.52 ? 0.03 : 0);
      add('klecks', mat(A, Math.sin(w) * rad, h, Math.cos(w) * rad, 0, w, i * 1.3, 1.35), dye.setHSL(farbe, 0.8, 0.55));
    });
    if (hold && HOLD.has(hold)) {
      // Hand am Ende des rechten Arms; das Werkzeug bleibt aufrecht
      const hx = -0.2 + Math.sin(rz) * 0.33, hy = 0.74 - Math.cos(r) * 0.33, hz = -Math.sin(r) * 0.33;
      add(e.funzelt > 0.98 ? 'hält:funzel' : `hält:${hold}`, mat(A, hx, hy, hz, -lean, 0, pose === 'fegt' ? Math.sin(t * 3.4) * 0.35 : 0), e.funzelt > 0 && e.funzelt <= 0.98 ? dye.setScalar(lerp(1, 0.2, e.funzelt)) : undefined);
    }
  } else if (!still) {
    quilt.setHSL((e.bed * 0.23 + 0.02) % 1, 0.45, 0.42);
    const br = Math.sin(time * 1.5 + e.id) * 0.05;
    out.put('decke', mat(A, e.x + 0.22, e.y + 0.2, e.z, 0, 0, 0, 1, 1 + br, 1), quilt);
  }
  H.multiplyMatrices(B, mat(A, 0, 0.98, 0.02, look, turn, neige));
  const head = (name: string, c?: THREE.Color) => out.put(name, H, c);
  head(e.lacht ? 'kopflach' : e.asleep || (Math.sin(t * 0.83 + e.id * 1.7) > 0.992 && !walk) ? 'kopfzu' : 'kopf');
  head('mütze', hat);
  if (!still && !lie) for (let i = FLECK.length; i < e.kleckse.length; i++)
    out.put('klecks', T.multiplyMatrices(H, i === FLECK.length ? mat(A, 0.02, -0.02, 0.262, 0, 0, 0, 0.8) : mat(A, -0.07, 0.26, 0.12, -0.5, -0.3, 0, 1.3)), dye.setHSL(e.kleckse[i]!, 0.8, 0.55));
  if (e.lacht) head('lächeln');
  if (pose === 'pst') out.put('finger', T.multiplyMatrices(H, mat(A, 0, -0.2, 0.3)));
  if (e.look === 'bart') head('bart');
  else if (e.look === 'zopf') head('zopf', hair);
  else if (e.look === 'brille') head('brille');
  if (e.asleep && !still)
    for (let i = 0; i < 2; i++) {
      const u = (time * 0.24 + i * 0.5 + e.id * 0.37) % 1, k = Math.sin(u * Math.PI) * (0.5 + u * 0.6);
      out.put('z', mat(A, e.x - (lie ? 0.5 : 0) + Math.sin(u * TAU) * 0.08 + u * 0.15, e.y + (lie ? 0.55 : 1.35) + u * 0.6, e.z + 0.3, 0, 0, 0.2, k));
    }
}
