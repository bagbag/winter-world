import * as THREE from 'three';
import { TAU, clamp, damp, lerp, smooth } from '../core/math.ts';
import { pose } from '../core/path.ts';
import { WORKSHOP } from '../world/layout.ts';
import { Shade } from '../regions/stadt/werkstatt/schatten.ts';
import { BELT_LEN, beltAt, type Parcel } from '../sim/parcels.ts';
import { BELT_H, BOX, FLOOR, LEGS, LIFT, LIFT_TOP, LINE_Z, NIGHT, PODIUM, STUMP, TOP_RUN, legNo, testPose, topPose, type Factory, type StationId, type ToyKind } from '../sim/workshop.ts';
import type { World } from '../sim/world.ts';
import type { Lights } from './lightmap.ts';
import { matStatic, sign } from './material.ts';
import type { Festes } from './geo.ts';
import { graded } from './zellen.ts';
import { FIGUREN, KLEIN } from '../sim/spielnacht.ts';
import { griff } from '../sim/griffe.ts';
import { FARBTOPF, RAD } from '../sim/wunsch.ts';
import { houses } from '../world/layout.ts';
import { ELF_SHAPES, TALLER, putElf } from './workshop-crew.ts';
import { Puppets, ROOMS, gear, mat, matFactory, roomLevel, roomOwn, shadeRooms, type Shape } from './workshop-kit.ts';
import { CHIMNEY, CLOCK, COCOA_BELL, FLY, LIFTWHEEL, MARBLE, MARBLE_Z, POT, RAIL_Y, TANKS, TRAIN, bayPos, buildRooms } from './workshop-rooms.ts';
import { BOX_W, TALL, TOY_SHAPES, WARE, lookOf, type Look } from './workshop-toys.ts';

const HALF = Math.PI / 2;
const IRON = 0x59636e, BRASS = 0xd8a94a, STEEL = 0xc3ccd3, RED = 0xc23a30, CREAM = 0xf4ead2;
const RAINBOW = [0xd8413a, 0xee8a34, 0xf4cc3e, 0x56a85a, 0x3f86d0, 0x8a5cc0, 0xe58ab0].map((c) => new THREE.Color(c));
/** So viel größer sind Karton und Spielzeug auf den Bahnen der Fabrik. Im Stollen schrumpfen sie auf ihr Maß für die Reise. */
const BIG = 1.12;
/** Lauflicht an den Balken: Etage, Anfang und Ende in Laufrichtung der Bahn */
const ARROWS = [[3, -65, -97], [2, -112.6, -67], [0, -65.4, -98.4]] as const;
const ARROW_GAP = 1.6, ARROW_ON = new THREE.Color(0xffd86a), ARROW_OFF = new THREE.Color(0x7a5426);
/** Ab diesem Kameraabstand fallen die Nahdetails weg. */
const NEAR = 92;

/** Bewegliche Maschinenteile, jeweils um ihren Dreh- oder Haltepunkt gebaut */
const MACHINE: Record<string, Shape> = {
  kugel: (g) => void g.ball(1, 0, 0, 0, 0xffffff, {}, 8),
  murmel: (g) => {
    g.ball(0.15, 0, 0, 0, 0xffffff, { snow: 1 }, 12);
    g.torus(0.13, 0.035, 0, 0, 0, 0xf6f1e6, { rx: 0.7 });
  },
  // Einheitsstab entlang z, für Seile, Pleuel und Gestänge
  stab: (g) => void g.beam([0, 0, -0.5], [0, 0, 0.5], 1, 0xffffff, { snow: 0.7 }),
  stern: (g) => {
    for (let i = 0; i < 5; i++) g.cone(0.13, 0.34, Math.sin((i / 5) * TAU) * 0.16, Math.cos((i / 5) * TAU) * 0.16 - 0.17, 0, 0xffd84a, { rz: -(i / 5) * TAU, sz: 0.4, glow: -1.1 }, 5);
  },
  // Bestanden. Ein goldener Stern sähe hier aus wie der am eigenen Geschenk.
  haken: (g) => {
    for (const [a, b] of [[[-0.2, 0.02, 0], [-0.05, -0.15, 0]], [[-0.05, -0.15, 0], [0.24, 0.21, 0]]] as const) g.beam(a, b, 0.05, 0x43b566, { snow: 1, glow: -1.1 });
  },
  // Goldener Stern am Stab: steckt hinten im Karton, damit man das eigene Geschenk überall wiederfindet
  sternstab: (g) => {
    g.cyl(0.022, 0.022, 1.2, 0, 0, 0, BRASS, { snow: 1 }, 6);
    g.at(0, 1.34, 0, 0, () => MACHINE.stern!(g), 1.25);
  },
  // Volle Farbe schwappt über den Rand des Topfs
  farbe: (g) => {
    g.cyl(0.325, 0.325, 0.12, 0, 0, 0, 0xffffff, { snow: 1 }, 18);
    for (const [a, l] of [[-0.9, 0.2], [-0.2, 0.32], [0.35, 0.16], [0.9, 0.26]] as const) {
      g.box(0.09, l, 0.05, Math.sin(a) * 0.31, -l + 0.02, Math.cos(a) * 0.31, 0xffffff, { ry: a, snow: 1 });
      g.ball(0.05, Math.sin(a) * 0.31, -l + 0.02, Math.cos(a) * 0.31, 0xffffff, { snow: 1 }, 8);
    }
  },
  glocke: (g) => {
    g.torus(0.06, 0.018, 0, -0.03, 0, BRASS, { snow: 1 });
    g.ball(0.17, 0, -0.24, 0, BRASS, { snow: 1 }, 14);
    g.cyl(0.17, 0.27, 0.26, 0, -0.5, 0, BRASS, { snow: 1 }, 18);
    g.torus(0.27, 0.03, 0, -0.5, 0, BRASS, { rx: HALF, snow: 1 });
    g.ball(0.07, 0, -0.55, 0, IRON, {}, 8);
  },
  katze: (g) => {
    g.box(0.9, 0.26, 0.7, 0, 0, 0, 0xf2b93a, { snow: 0.8 });
    g.box(0.5, 0.2, 0.5, 0, 0.26, 0, IRON);
    for (const s of [-1, 1]) g.cyl(0.13, 0.13, 0.08, s * 0.3, -0.13, 0.38, IRON, { rx: HALF }, 12);
  },
  brücke: (g) => {
    for (const s of [-1, 1]) g.box(0.12, 0.14, 5.3, s * 0.3, 0, 0, 0xf2b93a, { snow: 0.7 });
    for (const s of [-1, 1]) g.box(0.9, 0.21, 0.3, 0, -0.01, s * 2.505, IRON);
  },
  greifer: (g) => {
    g.cyl(0.2, 0.26, 0.2, 0, 0.06, 0, 0xf2b93a, { snow: 0.9 }, 12);
    g.ball(0.09, 0, 0.3, 0, RED, { snow: 1 }, 9);
  },
  kralle: (g) => {
    g.beam([0, 0.1, 0], [0.42, -0.05, 0], 0.045, STEEL, { snow: 1 });
    g.beam([0.42, -0.05, 0], [0.4, -0.46, 0], 0.04, STEEL, { snow: 1 });
    g.beam([0.4, -0.46, 0], [0.28, -0.52, 0], 0.036, STEEL, { snow: 1 });
  },
  sägeblatt: (g) => {
    g.cyl(0.52, 0.52, 0.035, 0, -0.0175, 0, STEEL, { rx: HALF, snow: 1 }, 26);
    for (let i = 0; i < 18; i++) g.cone(0.07, 0.13, Math.sin((i / 18) * TAU) * 0.55, Math.cos((i / 18) * TAU) * 0.55 - 0.065, 0, STEEL, { rz: -(i / 18) * TAU + 0.3, sz: 0.25, snow: 1 }, 4);
    g.cyl(0.14, 0.14, 0.12, 0, -0.06, 0, RED, { rx: HALF }, 12);
    for (let i = 0; i < 4; i++) g.ball(0.05, Math.sin(i * HALF) * 0.32, Math.cos(i * HALF) * 0.32, 0.02, 0xf4cc3e, { sz: 0.4 }, 7);
  },
  spindel: (g) => {
    g.cyl(0.11, 0.11, 2, 0, 0, 0, STEEL, { snow: 1 }, 10);
    g.cyl(0.26, 0.2, 0.17, 0, -0.01, 0, BRASS, { snow: 1 }, 14);
    for (let i = 0; i < 3; i++) g.box(0.09, 0.14, 0.09, Math.sin(i * 2.1) * 0.17, -0.1, Math.cos(i * 2.1) * 0.17, RED);
  },
  zwinge: (g) => {
    g.box(0.1, 0.55, 0.6, 0, -0.27, 0, 0xe2b45a);
    g.cyl(0.055, 0.055, 0.8, 0.44, -0.4, 0, STEEL, { rz: HALF, snow: 1 }, 9);
    g.torus(0.16, 0.035, 0.86, 0, 0, RED, { ry: HALF });
  },
  nadel: (g) => {
    g.cyl(0.05, 0.05, 0.8, 0, 0.35, 0, STEEL, { snow: 1 }, 8);
    g.cone(0.03, 0.4, 0, -0.05, 0, STEEL, { rx: Math.PI, snow: 1 }, 6);
    g.cyl(0.1, 0.1, 0.1, 0, 0.33, 0, BRASS, { snow: 1 }, 10);
  },
  handrad: (g) => {
    g.torus(0.52, 0.075, 0, 0, 0, BRASS, { snow: 1 });
    for (let i = 0; i < 3; i++) g.box(0.07, 1, 0.06, 0, -0.5, 0, BRASS, { rz: (i * Math.PI) / 3 });
    g.cyl(0.05, 0.05, 0.3, 0.42, -0.15, 0.17, RED, { rx: HALF }, 9);
  },
  düse: (g) => {
    g.cyl(0.14, 0.08, 0.34, 0, 0, 0, BRASS, { snow: 1 }, 12);
    g.cyl(0.12, 0.12, 0.5, 0, 0.32, 0, 0xc75c7a, {}, 12);
    for (let i = 0; i < 4; i++) g.torus(0.125, 0.02, 0, 0.4 + i * 0.11, 0, CREAM, { rx: HALF });
  },
  duschring: (g) => {
    g.torus(0.72, 0.07, 0, 0, 0, BRASS, { rx: HALF, snow: 1 });
    for (let i = 0; i < 10; i++) g.cone(0.06, 0.12, Math.sin((i / 10) * TAU) * 0.68, -0.14, Math.cos((i / 10) * TAU) * 0.68, STEEL, { snow: 1 }, 7);
    for (const s of [-1, 1]) g.cyl(0.035, 0.035, 2.4, s * 0.72, 0, 0, STEEL, { snow: 1 }, 7);
  },
  flügel: (g) => {
    for (let i = 0; i < 4; i++) g.box(0.2, 0.46, 0.03, Math.sin(i * HALF) * 0.25, Math.cos(i * HALF) * 0.25 - 0.23, 0, i % 2 ? RED : CREAM, { rz: -i * HALF, ry: 0.35 });
    g.ball(0.09, 0, 0, 0.04, 0xf4cc3e, {}, 9);
  },
  bandrad: (g) => {
    g.torus(0.92, 0.07, 0, 0, 0, 0xf4cc3e, { snow: 0.9 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      g.box(0.09, 0.9, 0.07, Math.sin(a) * 0.45, Math.cos(a) * 0.45 - 0.45, 0, 0xf4cc3e, { rz: -a });
      g.cyl(0.24, 0.24, 0.2, Math.sin(a) * 0.92, Math.cos(a) * 0.92 - 0.1, 0.08, WARE.band, { rx: HALF, snow: 0.6 }, 14);
      for (const s of [0, 1]) g.cyl(0.29, 0.29, 0.03, Math.sin(a) * 0.92, Math.cos(a) * 0.92 - 0.015, -0.03 + s * 0.23, CREAM, { rx: HALF }, 14);
    }
    g.cyl(0.18, 0.18, 0.2, 0, -0.1, 0, RED, { rx: HALF }, 14);
  },
  zeiger: (g) => void g.box(0.045, 0.4, 0.03, 0, -0.04, 0, RED),
  uhrzeiger: (g) => void g.box(0.05, 1, 0.03, 0, -0.12, 0, 0x2a211c),
  stempelkopf: (g) => {
    g.cyl(0.09, 0.09, 1.4, 0, 0.3, 0, STEEL, { snow: 1 }, 9);
    g.cyl(0.13, 0.3, 0.3, 0, 0, 0, RED, { snow: 0.8 }, 16);
    g.cyl(0.32, 0.32, 0.06, 0, -0.03, 0, 0x3a2a20, {}, 16);
  },
  kabine: (g) => {
    g.box(1.32, 0.1, 1.2, 0, -0.17, 0, 0x9b3b2f);
    g.box(1.4, 0.12, 1.3, 0, 1.36, 0, 0xf2c14e, { snow: 0.8 });
    g.cone(0.85, 0.3, 0, 1.48, 0, 0xf2c14e, { ry: Math.PI / 4, snow: 0.8 }, 4);
    for (const x of [-1, 1]) for (const z of [-0.55, 0.55]) g.box(0.07, 1.5, 0.07, x * 0.63, -0.1, z, BRASS, { snow: 1 });
    g.torus(0.1, 0.025, 0, 1.86, 0, BRASS);
    g.ball(0.07, 0, 1.28, 0, 0xffe9a8, { glow: -2.4 }, 8);
  },
  gewicht: (g) => {
    g.box(0.5, 0.75, 0.2, 0, -0.75, 0, IRON, { snow: 0.7 });
    g.box(0.52, 0.12, 0.22, 0, -0.42, 0, RED);
    g.box(0.52, 0.12, 0.22, 0, -0.68, 0, CREAM);
  },
  seilrad: (g) => {
    g.torus(0.36, 0.06, 0, 0, 0, RED, { snow: 0.8 });
    for (let i = 0; i < 3; i++) g.box(0.07, 0.66, 0.05, 0, -0.33, 0, CREAM, { rz: (i * Math.PI) / 3 });
  },
  schwungrad: (g) => {
    g.torus(FLY.r - 0.08, 0.11, 0, 0, 0, 0x3f8078, { snow: 0.8 });
    g.torus(FLY.r - 0.24, 0.03, 0, 0, 0, BRASS, { snow: 1 });
    for (let i = 0; i < 6; i++) g.box(0.12, FLY.r - 0.1, 0.1, Math.sin((i / 6) * TAU) * 0.55, Math.cos((i / 6) * TAU) * 0.55 - (FLY.r - 0.1) / 2, 0, BRASS, { rz: -(i / 6) * TAU, snow: 1 });
    g.cyl(0.24, 0.24, 0.26, 0, -0.13, 0, RED, { rx: HALF }, 16);
    g.cyl(0.08, 0.08, 0.3, 0, 0.5 - 0.15, 0.16, STEEL, { rx: HALF, snow: 1 }, 10);
  },
  kolben: (g) => {
    g.cyl(0.24, 0.24, 0.16, 0, -0.08, 0, STEEL, { snow: 1 }, 16);
    g.cyl(0.07, 0.07, 0.9, 0, 0.05, 0, STEEL, { snow: 1 }, 9);
  },
  welle: (g) => {
    for (let i = 0; i < 40; i++) g.box(0.15, 0.125, 0.15, 0, i * 0.125, 0, i % 4 < 2 ? RED : CREAM, { ry: i * 0.16 });
  },
  schale: (g) => {
    g.cyl(0.24, 0.15, 0.18, 0, -0.24, 0, 0xf4cc3e, { snow: 0.8 }, 12);
  },
  deckel: (g) => {
    g.box(1.64, 0.26, 1.34, 0, 0, 0, 0x5fb48c, { snow: 0.4 });
    g.box(0.24, 0.28, 1.36, 0, -0.005, 0, WARE.band, { snow: 0.6 });
    g.box(1.66, 0.28, 0.22, 0, -0.005, 0, WARE.band, { snow: 0.6 });
  },
  ballon: (g) => {
    for (let i = 0; i < 8; i++) {
      const s = new THREE.SphereGeometry(0.62, 3, 12, (i / 8) * TAU, TAU / 8).toNonIndexed();
      g.add(s, 0, 0.95, 0, 1, 1.12, 1, i % 2 ? 0xf4ead2 : 0xe0566a, { snow: 0.8 });
    }
    g.cone(0.13, 0.16, 0, 0.2, 0, 0xe0566a, { rx: Math.PI }, 10);
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.beam([x * 0.1, 0.24, z * 0.1], [x * 0.4, -0.5, z * 0.4], 0.013, 0xc9a873);
  },
  // Stirnseite einer Rolle; das Pünktchen macht die Drehung sichtbar
  rolle: (g) => {
    g.cyl(0.075, 0.075, 0.03, 0, -0.015, 0, 0xf2c14e, { rx: HALF, snow: 0.7 }, 8);
    g.box(0.028, 0.09, 0.012, 0, 0.005, 0.02, 0x7a3a20);
  },
  // Messingpfeil mit Lämpchenglas, zeigt nach +x
  pfeil: (g) => {
    for (const s of [-1, 1]) g.box(0.44, 0.12, 0.07, 0, s * 0.12 - 0.06, 0, 0xffffff, { rz: -s * 0.72, glow: -1.4 });
  },
  latte: (g) => void g.box(0.1, 0.05, 1.1, 0, 0, 0, 0x6c727a),
  ...Object.fromEntries(TRAIN.map((w, i) => [`rad${i}`, ((g) => gear(g, w.teeth, w.color, w.hub)) as Shape])),
};

/** Runder, weicher Schatten unter allem, was steht oder rollt */
const matBlob = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  vertexShader: 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0); }',
  fragmentShader: 'varying vec2 vP; void main(){ float k=max(0.0,1.0-dot(vP,vP)); gl_FragColor=vec4(0.05,0.03,0.04,0.46*k*k); }',
});
const matGlass = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vN=normal; vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float f=1.0-abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(mix(vec3(0.55,0.78,0.86),vec3(0.95,1.0,1.0),f), 0.07+0.42*pow(f,2.2)); }',
});

const A = new THREE.Matrix4(), B = new THREE.Matrix4(), T = new THREE.Matrix4(), K = new THREE.Matrix4(), I = new THREE.Matrix4(), LID = new THREE.Matrix4();
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), AXIS = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
const tint = new THREE.Color(), hue = new THREE.Color(), WOOD = new THREE.Color(WARE.holz), PAPER = new THREE.Color(0xa9c9ee), RIBBON = new THREE.Color(WARE.band), GOLD = new THREE.Color(0xf2c14e), WHITE = new THREE.Color(1, 1, 1), DUST = new THREE.Color(0xf2d080), STRING = new THREE.Color(0xe9dcc0), COCOA = new THREE.Color(0x6b3f26), METAL = new THREE.Color(STEEL), ROPE = new THREE.Color(0x4a4038);
/** Farbe zu einem Farbton 0…1. Reines Rot würde im Lampenlicht rosa, deshalb ist es satter und dunkler. */
const farbton = (c: THREE.Color, h: number, s: number, l: number): THREE.Color => (h < 0.02 || h > 0.98 ? c.setHex(0xc42226) : c.setHSL(h, s, l));
const gap = (r: Factory, id: StationId) => r.at(id);

/** Wie hoch das Geschenk `t` s nach dem Auspacken springt. Sein Stern springt mit und stünde bei mehr oben aus dem Bild. */
export const hüpft = (t: number): number => { const k = smooth(0, 1.1, t); return Math.sin(k * Math.PI) * 0.3 + Math.abs(Math.sin(t * 5)) * 0.25 * (1 - smooth(1, 4, t)) * k; };

/** Die Geschenkefabrik im aufgeschnittenen Berg. Zeigt ausschließlich den Zustand von `w.workshop` und `w.parcels`. */
export class Workshop {
  readonly group = new THREE.Group();
  /** Kleinkram und kleine Bewegungen; `update` blendet ihn nach Kameraabstand aus. */
  readonly near = new THREE.Group();
  private inner = new Puppets({ ...MACHINE, ...TOY_SHAPES, ...ELF_SHAPES }, 1500, false);
  /** Was auf Reisen geht und Schatten wirft: Päckchen in aller Welt, Förderband, Verlader */
  private outer = new Puppets({ latte: MACHINE.latte!, sternstab: MACHINE.sternstab!, ...pick(TOY_SHAPES, ['paket', 'zeitung', 'band1', 'band2', 'schleife', 'schnur', 'zettel', ...['teddy', 'bahn', 'kreisel', 'haus', 'drachen', 'steine', 'pferd'].flatMap((k) => [`${k}:form`, `${k}:zier`]), 'bahn:räder', 'drachen:schweif']), ...ELF_SHAPES }, 1100, true);
  private shade: Shade;
  private blobs: THREE.InstancedMesh;
  private blobN = 0;
  private rollers: { x: number; y: number; z: number; ry: number }[] = [];
  private drive = 0;
  private roll = 0;
  private belt = 0;
  private balloon = new THREE.Vector3(-95.6, 9.2, 69.4);
  private accident: ReturnType<typeof sign>;
  private accidentText = '';
  private o = pose();
  private frustum = new THREE.Frustum();
  private bounds = new THREE.Sphere(new THREE.Vector3(-88, 5.5, 69), 34);

  /** `fest` nimmt Räume und Möbel auf. Ihr Licht rechnet `matFactory`. */
  constructor(light: Lights, fest: Festes) {
    const r = buildRooms();
    const add = (m: THREE.Mesh, to: THREE.Group = this.group) => {
      m.matrixAutoUpdate = false;
      to.add(m);
      return m;
    };
    fest.eigen = { name: 'fabrik', material: matFactory, schatten: false };
    fest.parts.push(...r.base.parts);
    add(graded(r.near, matFactory, false), this.near);
    add(r.outside.mesh(matStatic));
    add(new THREE.Mesh(merge(r.glass), matGlass)).renderOrder = 3;
    this.shade = new Shade([...r.base.parts, ...r.near.parts], shadeRooms());
    this.group.add(this.near, this.inner.mesh, this.outer.mesh);
    this.inner.mesh.boundingSphere = this.bounds.clone();
    this.inner.mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-122, -6, 55), new THREE.Vector3(-54, 34, 84));
    const blob = new THREE.CircleGeometry(1, 14).rotateX(-HALF);
    this.blobs = new THREE.InstancedMesh(blob, matBlob, 90);
    this.blobs.frustumCulled = false;
    // Bis jemand die Fabrik ansieht, lägen sonst alle Schatten im Nullpunkt der Welt, mitten auf dem Markt.
    this.blobs.count = 0;
    this.blobs.renderOrder = 1;
    this.near.add(this.blobs);

    // Stirnseiten der Rollen an der Vorderkante der Bahnen
    for (const id of ['d1', 'd2', 'd3', 'd4', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'a2', 'a3', 'a4']) {
      const t = LEGS[legNo(id)]!.track;
      for (let d = 0.18; d < t.len; d += 0.36) {
        const p = t.at(d);
        this.rollers.push({ x: p[0], y: p[1] - 0.075, z: p[2] + 0.675, ry: t.at(t.len)[0] > t.at(0)[0] ? 1 : -1 });
      }
    }
    const s = sign('Geschenkefabrik', 9.4, 1.15, { bg: '#7d1f27', fg: '#ffe9bd' });
    s.position.set(-81, WORKSHOP.y1 + 0.82, 75.14);
    glow(s, 0.55);
    this.group.add(s);
    this.accident = sign('Tage ohne Schleifenunfall: 3', 3.4, 0.62, { bg: '#f1e6cc', fg: '#8c2f2b', border: '#8c2f2b', px: 120, lamp: 0.3 });
    this.accident.position.set(-91.7, FLOOR[0] + 3.8, 65.2);
    glow(this.accident, 0.25);
    this.near.add(this.accident);

    for (const [x, z, rad, k] of [[-102, 55.4, 7, 0.9], [-69.8, 55.4, 7, 0.9], [-91, 55.6, 6, 0.6], [-81, 55.6, 7, 0.8]] as const) light.add(x, z, rad, 0xffb765, -1, k);
  }

  /** `cam` steuert nur, wie viel gezeichnet wird; das Geschehen kommt allein aus der Weltzeit. */
  update(w: World, dt: number, cam?: THREE.Camera): void {
    const f = w.workshop;
    let far = false, seen = true;
    if (cam) {
      const p = V.setFromMatrixPosition(cam.matrixWorld);
      far = p.distanceTo(V2.set(clamp(p.x, WORKSHOP.x0, WORKSHOP.x1), clamp(p.y, WORKSHOP.y0, WORKSHOP.y1), 72)) > NEAR;
      seen = this.frustum.setFromProjectionMatrix(A.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth).intersectsSphere(this.bounds);
    }
    this.near.visible = !far;
    this.drive += dt * (0.35 + 0.75 * f.running);
    this.roll += dt * 3.2 * f.running;
    this.belt = (this.belt + w.parcels.beltSpeed * 1.5 * dt) % 0.55;
    this.light(w, dt);
    this.shade.update(dt);
    this.travel(w, cam);
    if (seen) this.scene(w, dt, far);
    const days = Math.max(0, w.day - f.bowDay), text = `Tage ohne Schleifenunfall: ${days}`;
    if (text !== this.accidentText) this.accident.write((this.accidentText = text));
  }

  private light(w: World, dt: number): void {
    const h = w.hour, n = h > 12 ? smooth(NIGHT[0] - 0.4, NIGHT[0] + 0.4, h) : 1 - smooth(NIGHT[1] - 0.3, NIGHT[1] + 0.3, h);
    const watch = w.workshop.elves.find((e) => e.hold === 'laterne');
    const napping = w.workshop.elves.some((e) => e.asleep && e.bed >= 0);
    ROOMS.forEach((r, i) => {
      let k = { schlaf: lerp(napping ? 0.6 : 1, 0.13, n), kessel: lerp(1, 0.62, n), getriebe: lerp(1, 0.22, n), kakao: lerp(1, 0.38, n) }[r.id] ?? lerp(1, 0.09, n);
      // Wo gespielt wird, glimmt es
      if (r.id === 'test' && (w.workshop.spiel.wach || w.workshop.spiel.station === 'allein')) k = Math.max(k, w.workshop.laterne === null ? 0.48 : 0.36);
      const { laterne } = w.workshop;
      // Im Film fällt ihr Schein schon herein, bevor sie da ist: Daran sieht man, warum alle erstarren.
      if (laterne !== null) {
        if (watch && watch.floor === r.floor) k = lerp(k, lerp(0.14, 0.85, laterne), 1 - smooth(0, 6, Math.max(r.x0 - watch.x, watch.x - r.x1, 0)));
      } else if (watch && watch.floor === r.floor && watch.x > r.x0 && watch.x < r.x1) k = watch.pose === 'pst' ? 0.24 : Math.max(k, r.id === 'schlaf' ? 0.22 : 0.5);
      roomLevel.value[i] = damp(roomLevel.value[i]!, k, 1.4, dt);
    });
    roomOwn(w.time);
  }

  /* ------------------------------------------------------------ Päckchen */

  /** Alles nach dem Aufzug: Band, Rampe, Waggon, Halle, Lieferwagen, Haustür. */
  private travel(w: World, cam?: THREE.Camera): void {
    const O = this.outer, at = this.o;
    O.begin();
    for (let d = 5 + this.belt; d < BELT_LEN; d += 0.55) {
      const p = beltAt(d), r = beltAt(Math.min(BELT_LEN, d + 0.06));
      O.put('latte', mat(A, p[0], p[1] - 0.07, p[2], 0, Math.abs(r[2] - p[2]) > Math.abs(r[0] - p[0]) ? HALF : 0, 0));
    }
    for (const p of w.parcels.list) {
      if (p.state === 'werk' || !w.parcels.visible(p)) continue;
      const [x, y, z] = w.parcels.position(p);
      let ry = 0;
      if (p.state === 'waggon') {
        w.rail.carPose(w.rail.trains[1]!, 1 + (p.slot % 3), at);
        ry = Math.atan2(-at.dz, at.dx) * p.t;
      } else if (p.state === 'getragen') ry = w.people.list[p.carrier]!.heading;
      else if (p.state !== 'band') ry = ((p.id * 0.7) % 0.5) - 0.25;
      const s = p.state === 'band' ? lerp(BIG, 1, smooth(2.6, 6, p.belt)) : p.state === 'wagen' ? 1 - p.t * 0.7 : p.state === 'getragen' ? 0.8 : p.state === 'schlitten' ? w.weihnachtsmann.paket(p).größe : 1;
      mat(B, x, y, z, 0, ry, 0, s);
      // Über den Dächern steht keine Straßenlaterne: Dort hellt die Laterne am Schlitten es auf.
      this.gift(O, p, B, FULL, 0, p.state === 'schlitten' && y > 3 ? 1 + 3.5 * (1 - w.daylight) : 1);
      this.star(O, p, w);
      // Das gemalte Kärtchen erkennt man nur von Nahem
      if (!cam || V.setFromMatrixPosition(cam.matrixWorld).distanceToSquared(V2.set(x, y, z)) < 45 * 45) this.card(O, p, mat(K, -0.25, 0.3, 0.485, 0, 0, 0.12, 0.5));
    }
    this.arrived(w);
    for (const e of w.workshop.elves) if (e.z < 60) putElf(O, e, w.time, false);
    O.end();
  }
  /** Eingepacktes Geschenk, je nach Fortschritt mit Band und Schleife */
  private gift(O: Puppets, p: Parcel, base: THREE.Matrix4, L: Look, lift = 0, hell = 1): void {
    const h = TALL[p.kind], s = BOX_W + 0.02;
    const put = (n: string, m: THREE.Matrix4, c?: THREE.Color) => O.put(n, T.multiplyMatrices(base, m), c);
    farbton(hue, p.hue, 0.6, 0.5).multiplyScalar(hell);
    if (p.paper) put('paket', mat(A, 0, lift, 0, 0, 0, 0, s, h, s), hue);
    else put('zeitung', mat(A, 0, lift, 0, 0, 0, 0, s, h, s));
    const red = p.hue < 0.04 || p.hue > 0.95;
    tint.copy(red ? GOLD : RIBBON).multiplyScalar(hell);
    if (p.ribbon) {
      if (L.band1 > 0) put('band1', mat(A, 0, 0, 0, 0, 0, 0, s * 1.012, h * L.band1 * 1.008, s), tint);
      if (L.band2 > 0) put('band2', mat(A, 0, 0, 0, 0, 0, 0, s, h * L.band2 * 1.008, s * 1.012), tint);
      if (L.bow > 0) put('schleife', mat(A, 0, h + (1 - L.bow) * 0.7, 0, 0, (1 - L.bow) * 2, 0, 0.4 + L.bow * 0.75), tint);
    } else if (L.band1 > 0) put('schnur', mat(A, 0, 0, 0, 0, 0, 0, s * 1.02, h * smooth(0, 1, (L.band1 + L.band2 + L.bow) / 3), s * 1.02));
    if (L.oops > 0) put('schleife', mat(A, 0, h * 0.75, 0.1, 0, Math.sin(p.u * 40) * 0.12, 0, 3.1 * L.oops), tint);
  }
  /** Der goldene Stern steckt hinten im Karton. Auf der Wendelrutsche wächst er und bleibt dem Betrachter zugewandt, sonst verschwände er mit dem Geschenk hinter ihren Windungen. */
  private star(O: Puppets, p: Parcel, w: World): void {
    if (!w.workshop.wunsch.eigen(p)) return;
    const { id, track: { len } } = LEGS[p.leg]!, k = p.state === 'werk' && id === 'wendel' ? smooth(0, 3, p.d) * smooth(0, 3, len - p.d) : 0;
    O.put('sternstab', T.multiplyMatrices(B, mat(A, 0.34, 0.04, -0.36, 0, Math.sin(w.time * 1.3) * 0.5 - (k && w.workshop.yaw(p)), 0, 1 + 0.75 * k)));
  }
  /** Das angekommene Geschenk springt aus dem Papier und sitzt dann neben der Haustür. Im Lieferwagen steckt der Stern oben auf dem Dach. */
  private arrived(w: World): void {
    const O = this.outer, { daheim: d, gift } = w.workshop.wunsch;
    if (gift?.state === 'wagen' && gift.t >= 1) {
      w.traffic.pose(w.traffic.cars[gift.carrier]!, this.o);
      O.put('sternstab', mat(A, this.o.x - this.o.dx * 0.9, 1.5, this.o.z - this.o.dz * 0.9, 0, Math.atan2(this.o.dx, this.o.dz), 0));
    }
    if (!d) return;
    // So groß, wie es ins Päckchen passt. Geht das Kind hinein, nimmt es sein Geschenk mit.
    const { draußen } = w.workshop.wunsch, h = houses[d.house]!, t = w.time - d.at, da = t < 9 ? 1 : draußen, k = smooth(0, 1.1, t);
    if (da < 0.12) return;
    const hop = hüpft(t);
    const side = lerp(0.62, -0.42, k) * da, out = lerp(0.1, 0.75, k) * da, s = 0.72 * smooth(0.12, 0.5, da), c = Math.cos(h.ry), n = Math.sin(h.ry);
    mat(B, h.door[0] + c * side + n * out, h.y + 0.02 + hop, h.door[1] - n * side + c * out, 0, h.ry + (1 - k) * TAU, 0, s);
    farbton(tint, d.hue, 0.7, 0.52);
    O.put(`${d.kind}:form`, B, d.kind === 'teddy' ? undefined : tint);
    O.put(`${d.kind}:zier`, B);
    if (d.kind === 'bahn') O.put('bahn:räder', B);
    if (d.kind === 'drachen') O.put('drachen:schweif', B);
    O.put('sternstab', T.multiplyMatrices(B, mat(A, -0.5, 0, -0.3, 0, Math.sin(w.time * 1.3) * 0.5, 0, 1.35)));
  }
  /** Gemalter Wunschzettel: Papier plus flachgedrücktes Spielzeug. `at` liegt relativ zu B. */
  private card(O: Puppets, p: Parcel, at: THREE.Matrix4): void {
    I.multiplyMatrices(B, at);
    O.put('zettel', I);
    farbton(hue, p.hue, 0.72, 0.5);
    O.put(`${p.kind}:form`, T.multiplyMatrices(I, mat(A, 0, 0.12, 0.014, 0, 0, 0, 0.62, 0.62, 0.05)), p.kind === 'teddy' ? undefined : hue);
    // Erst Gesicht, Räder und Schornstein machen aus den Klötzen etwas, das man erkennt.
    T.multiplyMatrices(I, mat(A, 0, 0.12, 0.018, 0, 0, 0, 0.62, 0.62, 0.05));
    O.put(`${p.kind}:zier`, T);
    if (p.kind === 'bahn') O.put('bahn:räder', T);
  }

  /* ------------------------------------------------------------- Fabrikhalle */

  private put(n: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, c?: THREE.Color): void {
    this.inner.put(n, mat(A, x, y, z, rx, ry, rz, sx, sy, sz), c);
  }
  /** Stab von a nach b */
  private rod(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, c: THREE.Color): void {
    V.set(bx - ax, by - ay, bz - az);
    const l = V.length();
    Q.setFromUnitVectors(FWD, V.divideScalar(l || 1));
    this.inner.put('stab', A.compose(V2.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), Q, V.set(r, r, l)), c);
  }
  private puff(x: number, y: number, z: number, r: number, c = WHITE): void {
    if (r > 0.004) this.put('kugel', x, y, z, 0, 0, 0, r, r * 0.86, r, c);
  }
  private blob(x: number, y: number, z: number, r: number): void {
    if (this.blobN >= 90) return;
    this.blobs.setMatrixAt(this.blobN++, mat(A, x, y + 0.012, z, 0, 0, 0, r, 1, r));
  }

  private scene(w: World, dt: number, far: boolean): void {
    const f = w.workshop, t = w.time;
    this.inner.begin();
    this.blobN = 0;
    for (const p of w.parcels.list) if (p.state === 'werk') this.item(w, p, far);
    this.machines(w, dt, far);
    for (const e of f.elves) {
      if (e.z < 60 || (e === f.apprentice && f.surprise > 4.15 && f.surprise < 10)) continue;
      const sink = e === f.apprentice && f.surprise >= 0 ? smooth(3.4, 4.15, f.surprise) * (1 - smooth(10, 10.35, f.surprise)) : 0;
      if (sink > 0) e.y -= sink * 0.95;
      putElf(this.inner, e, t, far, TALLER);
      if (sink > 0) e.y += sink * 0.95;
      if (e.pose !== 'liegt' && e.pose !== 'klettert' && e.pose !== 'rutscht') this.blob(e.x, FLOOR[e.floor]! + (e.pose === 'reitet' ? 0.62 : 0), e.z, 0.42);
      if (e.act === 'trinkt' && !far) for (let i = 0; i < 2; i++) {
        const u = (t * 0.5 + i * 0.5 + e.id * 0.3) % 1;
        this.puff(e.x + Math.sin(e.heading) * 0.36 - Math.cos(e.heading) * 0.2, e.y + 0.95 + u * 0.4, e.z + Math.cos(e.heading) * 0.36, 0.05 * Math.sin(u * Math.PI));
      }
    }
    if (!far) this.spielzeug(w);
    this.arrows();
    if (!far) for (const r of this.rollers) this.put('rolle', r.x, r.y, r.z, 0, 0, -this.roll * r.ry);
    this.inner.end();
    this.blobs.count = this.blobN;
    this.blobs.instanceMatrix.needsUpdate = true;
  }

  /** Fünf Spielzeuge aus dem Prüfregal. Tags stehen sie still, nachts tanzen sie. */
  private spielzeug(w: World): void {
    FIGUREN.forEach(({ kind, hue: farbe }, i) => {
      const p = w.workshop.spiel.haltung(i);
      mat(B, p.x, p.y, p.z, p.rx, p.ry, p.rz, KLEIN);
      this.inner.put(`${kind}:form`, B, kind === 'teddy' ? undefined : tint.setHSL(farbe, 0.62, 0.52));
      this.inner.put(`${kind}:zier`, B);
      if (kind === 'bahn') this.inner.put('bahn:räder', B);
      if (p.zu > 0.8) this.inner.put('teddy:wimpern', B);
      if (p.zu > 0.02) this.inner.put('teddy:lider', p.zu < 1 ? B.multiply(LID.makeScale(1, p.zu, 1).setPosition(0, 0.684 * (1 - p.zu), 0)) : B);
      if (p.z > 67) this.blob(p.x, p.y < FLOOR[1] - 0.2 ? FLOOR[0] : FLOOR[1], p.z, 0.32);
    });
  }

  /** Kleine Pfeile an den Balken laufen mit der Bahn, damit man den Weg eines Geschenks schon von weitem sieht. */
  private arrows(): void {
    const at = this.roll * 0.6;
    for (const [f, a, b] of ARROWS) {
      const dir = Math.sign(b - a), n = Math.floor(Math.abs(b - a) / ARROW_GAP);
      for (let i = 0; i <= n; i++) {
        // Ein weiches Licht wandert, dazwischen ruhen elf Pfeile
        const k = ((((i - at) % 12) + 12) % 12) / 12;
        tint.copy(ARROW_OFF).lerp(ARROW_ON, 1 - smooth(0, 0.13, Math.min(k, 1 - k)));
        this.put('pfeil', a + dir * i * ARROW_GAP, FLOOR[f]! + (f ? -0.19 : -0.09), 75.02, 0, 0, dir > 0 ? 0 : Math.PI, 1, 1, 1, tint);
      }
    }
  }

  private item(w: World, p: Parcel, far: boolean): void {
    const f = w.workshop, leg = LEGS[p.leg]!, [x, y, z] = f.position(p), P = this.inner, s = f.station(p)?.id;
    const t = w.time;
    if (leg.id === 'himmel' || (leg.id === 'rohr' && p.d < leg.track.len - 1e-3)) {
      this.letter(p, x, y, z, t, f.wunsch.eigen(p));
      return;
    }
    // Karton folgt der Neigung der Rutsche, an den Enden liegt er wieder flach wie auf dem Band
    const a = leg.track.at(Math.max(0, p.d - 0.4)), b = leg.track.at(Math.min(leg.track.len, p.d + 0.4)), flat = Math.hypot(b[0] - a[0], b[2] - a[2]);
    Q.setFromAxisAngle(UP, f.yaw(p));
    if (['rutsche1', 'rutsche2', 'wendel'].includes(leg.id) && flat > 0.05) Q.premultiply(Q2.setFromAxisAngle(AXIS.set((a[2] - b[2]) / flat, 0, (b[0] - a[0]) / flat), Math.atan2(b[1] - a[1], flat) * smooth(0, 0.5, p.d) * (1 - smooth(leg.track.len - 0.5, leg.track.len, p.d))));
    B.compose(V.set(x, y, z), Q, V2.set(BIG, BIG, BIG));
    if (!['ballon', 'aufzug', 'wendel', 'rutsche1', 'rutsche2'].includes(leg.id)) this.blob(x, y - 0.03, z, 0.8);
    const L = lookOf(p);
    farbton(hue, p.hue, 0.6, 0.5);
    if (L.lid < 0.995) {
      P.put('karton', B, hue);
      this.toy(w, p, L, s);
    }
    if (p.leg > legNo('a2') || (s === 'packen' && p.u > 0)) {
      const up = (1 - L.lid) * 2.05;
      this.gift(P, p, B, L, up);
      if (s === 'packen') for (const i of [-1, 1]) this.rod(x + i * 0.4, y + (TALL[p.kind] + up) * BIG, z, x + i * 0.4, y + 3.3, z, 0.035, METAL);
    }
    // Wunschzettel: vorn am Karton, beim Lesen in der Hand, am Ende auf dem Päckchen
    let cx = -0.27, cy = 0.05, cz = 0.49, cs = 0.5, cr = 0;
    if (s === 'post') {
      const k = smooth(0.15, 0.6, p.u);
      cx = lerp(0, cx, k);
      cy = lerp(0.12, cy, k) + Math.sin(k * Math.PI) * 0.45;
      cz = lerp(0, cz, k);
      cs = lerp(0.8, cs, k);
    } else if (s === 'lesen') {
      const k = smooth(0, 0.2, p.u) * (1 - smooth(0.82, 1, p.u));
      cx = lerp(cx, 0.86, k);
      cy = lerp(cy, 0.95, k);
      cz = lerp(cz, -0.75, k);
      cs = lerp(cs, 0.72, k);
      cr = Math.sin(t * 1.4) * 0.05 * k;
    } else if (p.leg >= legNo('a4')) {
      const k = p.leg > legNo('a4') ? 1 : smooth(0.05, 0.4, p.u);
      cx = lerp(cx, -0.25, k);
      cy = lerp(cy, 0.3, k);
      cz = lerp(cz, 0.485, k);
      cr = 0.12 * k;
    }
    this.card(P, p, mat(K, cx, cy, cz, 0, 0, cr, cs));
    this.star(P, p, w);
    if (leg.id === 'ballon') this.balloon.set(x, y + 1.15, z);
    if (far) return;
    // Kleine Wölkchen, wenn aus Teilen ein Ganzes wird
    const pop = s === 'leim' ? smooth(0.36, 0.44, p.u) * (1 - smooth(0.55, 0.8, p.u)) : 0;
    if (pop > 0) for (let i = 0; i < 9; i++) {
      const g = (p.u - 0.36) * 2.2, q = (i / 9) * TAU;
      this.puff(x + Math.sin(q) * (0.4 + g * 0.5), y + 0.35 + (i % 3) * 0.15 + g * 0.2, z + Math.cos(q) * (0.35 + g * 0.3), 0.17 * pop);
    }
  }

  private letter(p: Parcel, x: number, y: number, z: number, t: number, mine: boolean): void {
    if (mine) {
      // Der eigene Brief fliegt vom Wunschrad geradewegs in den Karton
      const [bx, by, bz] = LEGS[legNo('d1')]!.track.at(0), k = smooth(0, 1, p.d / LEGS[p.leg]!.track.len);
      mat(B, lerp(-72.9, bx, k), lerp(FLOOR[3] + 2.1, by + 0.12, k) + Math.sin(k * Math.PI) * 1.1, lerp(67.9, bz, k), 0, Math.sin(k * TAU) * 0.7, Math.sin(k * TAU * 1.5) * 0.35, lerp(1.7, 0.8, k));
      this.card(this.inner, p, K.identity());
      return;
    }
    const inTube = LEGS[p.leg]!.id === 'rohr' && y > FLOOR[3] + 1.7;
    if (inTube) {
      const tr = LEGS[p.leg]!.track, a = tr.at(Math.max(0, p.d - 0.2)), b = tr.at(p.d + 0.2);
      Q.setFromUnitVectors(UP, V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize());
      this.inner.put('kapsel', A.compose(V.set(x, y, z), Q, V2.set(1, 1, 1)));
      return;
    }
    const k = LEGS[p.leg]!.id === 'himmel' ? smooth(0, 3, p.d) * smooth(0, 3, LEGS[p.leg]!.track.len - p.d) : 0;
    mat(B, x + Math.sin(t * 1.7 + p.id) * 0.9 * k, y + Math.sin(t * 2.6 + p.id) * 0.35 * k + (k ? 0 : 0.12), z, Math.sin(t * 2.1) * 0.35 * k, Math.sin(t * 1.3 + p.id) * 0.6 * k, Math.sin(t * 1.9 + 1) * 0.35 * k, LEGS[p.leg]!.id === 'himmel' ? 1.35 - 0.55 * smooth(3, 0, LEGS[p.leg]!.track.len - p.d) : 0.8);
    this.card(this.inner, p, K.identity());
  }

  /** Das Spielzeug im Karton, auf dem Podest oder in der Maschine */
  private toy(w: World, p: Parcel, L: Look, s: StationId | undefined): void {
    const k = p.kind, u = p.u, P = this.inner;
    let x = 0, y = 0.05, z = 0, ry = 0, rz = 0, sy = 1;
    if (s === 'test') {
      const q = testPose(p);
      x = q.x / BIG;
      y += q.y / BIG;
      z = q.z / BIG;
      ry = q.ry;
      rz = q.rz;
      if (k === 'drachen' && q.stage >= 0) {
        const e = w.workshop.elves.find((o) => o.station === 'test' && o.ready), [bx, by, bz] = [B.elements[12]!, B.elements[13]!, B.elements[14]!];
        if (e) this.rod(e.x + 0.25, e.y + 1.15, e.z + 0.15, bx + x * BIG, by + (y + 0.4) * BIG, bz + z * BIG, 0.012, STRING);
      }
      if (u > 0.72 && u < 0.93) {
        const g = smooth(0.72, 0.78, u) * (1 - smooth(0.88, 0.93, u));
        this.put('haken', PODIUM[0], PODIUM[1] + 1.75 + g * 0.3, PODIUM[2], 0, Math.sin(u * 30) * 0.3, 0, g * 1.7);
      }
    } else if (s === 'drehbank' && k === 'kreisel') ry = smooth(0.05, 0.95, u) * TAU * 14;
    else if (s === 'leim') y += smooth(0.44, 0.5, u) * (1 - smooth(0.5, 0.62, u)) * 0.18;
    else if (s === 'malen') ry = smooth(0.05, 0.95, u) * TAU;
    if (k === 'teddy' && L.form > 0) sy = L.puff;
    const put = (n: string, m: THREE.Matrix4, c?: THREE.Color) => P.put(n, T.multiplyMatrices(B, m), c);
    const g = (v: number) => Math.max(0.02, v);
    if (L.raw > 0.01) put(k === 'teddy' ? 'roh:stoff' : k === 'drachen' ? 'roh:papier' : 'roh:holz', mat(A, 0, 0.05, 0, 0, ry, 0, 0.92 * (0.5 + 0.5 * L.raw), 0.92 * g(L.raw), 0.92 * (0.5 + 0.5 * L.raw)));
    if (L.parts > 0.01) put(`${k}:teile`, mat(A, 0, 0.05, 0, 0, 0, 0, 0.95 * (0.6 + 0.4 * L.parts), 0.95 * g(L.parts), 0.95 * (0.6 + 0.4 * L.parts)));
    if (L.form > 0.01) {
      const q = 0.55 + 0.45 * L.form;
      K.copy(mat(A, x, y, z, 0, ry, rz, q, q * sy * g(L.form), q));
      farbton(tint, p.hue, 0.7, 0.52);
      hue.copy(k === 'drachen' ? PAPER : WOOD).lerp(tint, L.paint);
      put(`${k}:form`, K, k === 'teddy' ? undefined : hue);
      if (L.trim > 0.01) put(`${k}:zier`, K2.copy(K).scale(V.set(1, g(L.trim), 1)));
      if (L.tail > 0.01) put('drachen:schweif', K2.copy(K).scale(V.set(g(L.tail), 1, 1)));
    }
    if (k === 'bahn' && L.wheels > 0.01) {
      // Räder warten neben den Teilen und wandern an der Leimbank unter die Lok
      if (L.form > 0.01) put('bahn:räder', K);
      else put('bahn:räder', mat(A, 0, 0.05 + (1 - L.wheels) * 1.1, 0, 0, 0, 0, 0.95));
    }
  }

  private machines(w: World, dt: number, far: boolean): void {
    const f = w.workshop, t = w.time, D = FLOOR[3], C = FLOOR[2], G = FLOOR[1], E = FLOOR[0];
    const list = w.parcels.list;

    /* Karton schiebt sich unter das Rohr, sobald die Post im Anflug ist */
    const incoming = list.find((p) => p.state === 'werk' && LEGS[p.leg]!.id === 'rohr' && p.d < LEGS[p.leg]!.track.len - 1e-3);
    if (incoming) {
      farbton(hue, incoming.hue, 0.6, 0.5);
      this.put('karton', LEGS[legNo('d1')]!.track.at(0)[0], D + BELT_H, lerp(69.1, LINE_Z, smooth(0.05, 0.75, incoming.d / LEGS[incoming.leg]!.track.len)), 0, 0, 0, BIG, BIG, BIG, hue);
    }

    /* Bildtafel im Lesezimmer: der zuletzt gelesene Wunsch */
    const read = gap(f, 'lesen');
    const shown = read && read.u > 0.2 ? read : list.filter((p) => p.state === 'werk' && p.leg > legNo('d1')).sort((a, b) => a.leg - b.leg || a.d - b.d)[0];
    const { wunsch } = f, dreh = griff(w, RAD);
    if (wunsch.offen || dreh.mal || (wunsch.gift?.state === 'werk' && wunsch.gift.leg <= legNo('d1'))) {
      // Jemand dreht: Das Rad schnellt weiter und zeigt den eigenen Wunsch, bis sein Brief hier gelesen wird
      const k = smooth(0, 0.3, t - (dreh.tipps.at(-1)?.zeit ?? -1));
      this.icon(wunsch.kind, wunsch.hue, -72.9, D + 1.74, 67.6, 0.6 + 1.15 * k, 'fertig');
      this.put('stern', -72.9, D + 3.78, 67.62, 0, 0, Math.sin(t * 3) * 0.2, 1.5);
    } else if (shown) {
      const k = shown === read ? smooth(0.2, 0.36, read.u) : 1;
      this.icon(shown.kind, shown.hue, -72.9, D + 2.4 - 0.66 * k, 67.6, 1.75 * k, 'fertig');
    }
    /* Bauplan: Rohstoff → Teile → fertig */
    const plan = gap(f, 'plan'), planned = plan ?? list.filter((p) => p.state === 'werk' && p.leg > legNo('d2')).sort((a, b) => a.leg - b.leg || a.d - b.d)[0];
    if (planned) {
      const u = plan ? plan.u : 1;
      this.icon(planned.kind, planned.hue, -82.65, D + 2.42, 67.22, 1.15 * smooth(0.05, 0.2, u), 'roh');
      this.icon(planned.kind, planned.hue, -80.8, D + 2.35, 67.22, 1.15 * smooth(0.35, 0.5, u), 'teile');
      this.icon(planned.kind, planned.hue, -78.95, D + 2.35, 67.22, 1.15 * smooth(0.65, 0.8, u), 'fertig');
    }
    farbton(hue, wunsch.hue, 0.75, 0.52);
    this.put('farbe', POT[0], POT[1] + 0.42, POT[2], 0, griff(w, FARBTOPF).schwung * Math.sin(t * 6) * 0.3, 0, 1, 1, 1, hue);
    // Uhr geht richtig
    this.put('uhrzeiger', CLOCK[0], CLOCK[1], CLOCK[2] + 0.03, 0, 0, -(w.hour / 12) * TAU, 1.3, 0.26, 1);
    this.put('uhrzeiger', CLOCK[0], CLOCK[1], CLOCK[2] + 0.05, 0, 0, -(w.hour % 1) * TAU, 0.9, 0.38, 1);

    this.crane(w);

    /* Warenregal zeigt den echten Bestand */
    for (const [bay, r] of [['holz', 'holz'], ['papier', 'papier'], ['band', 'band']] as const) {
      const k = Math.floor(f.lager[r].menge);
      for (let i = 0; i < k; i++) {
        const q = bayPos(bay, i);
        this.put(`roh:${bay}`, q[0], q[1], q[2], 0, 0, 0, 0.95, 0.95, 0.95);
      }
    }

    /* Ballon wartet am Schacht */
    const cloth = list.find((p) => p.state === 'werk' && (LEGS[p.leg]!.id === 'ballon' || (LEGS[p.leg]!.id === 'rutsche1' && (p.kind === 'teddy' || p.kind === 'drachen'))));
    if (!cloth || LEGS[cloth.leg]!.id !== 'ballon') {
      const g = cloth ? V.set(-97.9, 9.9, 72.7) : V.set(-95.6, C + 3.1 + Math.sin(t * 0.8) * 0.08, 69.4);
      const d = g.distanceTo(this.balloon), k = d > 1e-3 ? Math.min(1, (2.6 * dt) / d) : 1;
      this.balloon.lerp(g, k);
    }
    this.put('ballon', this.balloon.x, this.balloon.y - 0.25, this.balloon.z, 0, 0, Math.sin(t * 1.1) * 0.03, 1);

    /* Holzwerkstatt */
    const saw = gap(f, 'säge'), su = saw?.u ?? 0, cut = smooth(0.12, 0.35, su) * (1 - smooth(0.84, 1, su));
    const by = C + BELT_H + lerp(2.1, 0.62, cut), bx = -109.4 + Math.sin(su * TAU * 2) * 0.22 * cut;
    this.put('sägeblatt', bx, by, LINE_Z - 0.05, 0, 0, -this.drive * 2 - su * 60);
    this.rod(-111.2, C + 2.7, LINE_Z - 0.5, bx, by, LINE_Z - 0.5, 0.09, GOLD);
    this.rod(-111.2, C + 2.7, 69.4, -111.2, C + 2.7, LINE_Z - 0.42, 0.12, METAL);
    this.rod(bx, by, LINE_Z - 0.55, bx, by, LINE_Z, 0.06, METAL);
    if (cut > 0.8 && !far) for (let i = 0; i < 14; i++) {
      const u = (t * 1.3 + i / 14) % 1, a = i * 2.4;
      this.puff(bx + Math.cos(a) * u * 0.9, C + BELT_H + 0.5 + u * 0.5 - u * u * 1.3, LINE_Z + 0.2 + Math.abs(Math.sin(a)) * u * 0.8, 0.05 * (1 - u), DUST);
    }
    const lathe = gap(f, 'drehbank'), lu = lathe?.u ?? 0, down = smooth(0.02, 0.16, lu) * (1 - smooth(0.86, 1, lu));
    this.put('spindel', -105.9, C + BELT_H + lerp(1.75, lathe?.kind === 'bahn' ? 0.95 : 0.84, down), LINE_Z, 0, this.drive + smooth(0.05, 0.95, lu) * TAU * 14, 0);
    if (lathe?.kind === 'kreisel' && down > 0.8 && !far) for (let i = 0; i < 10; i++) {
      const u = (t * 1.5 + i / 10) % 1, a = i * 1.9 + t * 3;
      this.puff(-105.9 + Math.cos(a) * (0.3 + u * 0.6), C + BELT_H + 0.5 + u * 0.3 - u * u * 0.9, LINE_Z + Math.sin(a) * (0.3 + u * 0.5), 0.045 * (1 - u), DUST);
    }
    const glue = gap(f, 'leim'), gu = glue?.u ?? 0, squeeze = smooth(0.2, 0.4, gu) * (1 - smooth(0.72, 0.9, gu));
    for (const s of [-1, 1]) this.put('zwinge', -102.6 + s * lerp(0.98, 0.5, squeeze), C + BELT_H + 0.4, LINE_Z, 0, s > 0 ? 0 : Math.PI, 0, 0.85);

    /* Nähstube */
    const sew = gap(f, 'nähen'), eu = sew?.u ?? 0, on = smooth(0.05, 0.14, eu) * (1 - smooth(0.86, 0.96, eu));
    this.put('nadel', -93, C + BELT_H + lerp(1.15, 0.38 + (0.5 + 0.5 * Math.sin(t * 13)) * 0.3, on), LINE_Z);
    this.put('handrad', -91.28, C + 2.66, 69.6, 0, HALF, -this.drive * 0.3 - eu * 26);
    const fill = gap(f, 'stopfen'), fu = fill?.u ?? 0, near = smooth(0.02, 0.15, fu) * (1 - smooth(0.88, 1, fu));
    const ny = C + BELT_H + lerp(1.5, 0.92, near);
    this.put('düse', -88.6, ny, LINE_Z - 0.05, 0, 0, Math.sin(t * 9) * 0.05 * near);
    this.rod(-88.05, C + 2.75, 70.6, -88.6, ny + 0.78, LINE_Z - 0.05, 0.1, CREAM_C);
    // Bei jedem dritten Stück platzt der Wollsack: Es schneit in der Nähstube
    if (fill && fill.id % 3 === 0 && fu > 0.55 && !far) for (let i = 0; i < 26; i++) {
      const u = (fu - 0.55) / 0.45, los = clamp(u * 1.25 - (i % 5) * 0.05), q = i * 2.4, weit = 0.35 + (i % 7) * 0.17;
      this.puff(-88.6 + Math.cos(q) * weit * smooth(0, 0.5, los), C + BELT_H + 0.75 + Math.sin(Math.min(1, los * 1.7) * Math.PI * 0.62) * (0.8 + (i % 4) * 0.2) - los * los * 1.1, LINE_Z + 0.1 + Math.sin(q) * weit * 0.75 * smooth(0, 0.5, los), 0.12 * smooth(0, 0.08, los) * (1 - smooth(0.8, 1, los)), i % 4 ? WHITE : CREAM_C);
    }
    if (!far) for (let i = 0; i < 12; i++) {
      // Wolle tanzt im Glas, beim Stopfen schneller
      const a = i * 2.4 + t * (0.5 + near * 2.4), r = 0.25 + 0.25 * Math.sin(i * 1.7);
      this.puff(-88.6 + Math.cos(a) * r, C + 1.6 + ((i * 0.37 + t * (0.06 + near * 0.5)) % 1) * 0.95, 69 + Math.sin(a) * r, 0.13, i % 3 ? WHITE : CREAM_C);
      if (near > 0.8 && i < 6) {
        const u = (t * 1.8 + i / 6) % 1;
        this.puff(-88.6 + Math.sin(i * 4) * 0.08, ny - u * 0.5, LINE_Z, 0.075 * (1 - u * 0.5), fill?.kind === 'drachen' ? STRING : WHITE);
      }
    }

    /* Farbdusche */
    const wash = gap(f, 'dusche'), wu = wash?.u ?? 0, spray = smooth(0.1, 0.2, wu) * (1 - smooth(0.85, 0.95, wu));
    const ry = C + BELT_H + 1.85 - Math.sin(smooth(0.05, 0.95, wu) * Math.PI) * 0.85;
    this.put('duschring', -79.4, ry, LINE_Z, 0, 0, 0);
    if (wash) farbton(hue, wash.hue, 0.75, 0.52);
    if (spray > 0) for (let i = 0; i < (far ? 12 : 40); i++) {
      const u = (t * 1.7 + i * 0.618) % 1, a = i * 2.4, r = lerp(0.66, 0.4, u);
      this.put('kugel', -79.4 + Math.sin(a) * r, ry - 0.12 - u * (ry - C - 0.2), LINE_Z + Math.cos(a) * r, 0, 0, 0, 0.032 * spray, 0.075 * spray, 0.032 * spray, hue);
    }
    // Blubbern in den Tanks
    if (!far) TANKS.forEach((_, i) => {
      const u = (t * 0.4 + i * 0.37) % 1;
      this.puff(-80.4 + i * 0.4, C + 3.95 + u * 0.35, LINE_Z - 0.1, 0.07 * Math.sin(u * Math.PI), RAINBOW[i]!);
    });

    /* Räderwerk: ein Antrieb, sechs Räder, die ihm folgen */
    TRAIN.forEach((g, i) => this.put(`rad${i}`, g.x, g.y, g.z, 0, 0, this.drive * 0.42 * g.ratio + g.phase));
    this.put('welle', -112.6, G - 0.3, 70, 0, this.drive, 0);
    /* Aufzug mit Seilrad und Gegengewicht */
    const cy = f.cabin, span = LIFT_TOP - (E + BELT_H);
    this.put('kabine', LIFT[0], cy, LIFT[1]);
    this.rod(LIFT[0], cy + 1.95, LIFT[1], LIFT[0], 4.4, LIFT[1], 0.022, ROPE);
    const wy = LIFT_TOP + 1.4 - (cy - (E + BELT_H)) * (5.4 / span);
    this.put('gewicht', LIFT[0], wy, LIFT[1] - 0.93);
    this.rod(LIFT[0], wy, LIFT[1] - 0.93, LIFT[0], 4.4, LIFT[1] - 0.93, 0.018, ROPE);
    this.put('seilrad', LIFT[0], 4.05, LIFT[1] + 0.85, 0, 0, -(cy - E) / 0.36);

    /* Murmelbahn */
    for (let i = 0; i < 9; i++) {
      const q = marbleAt((t * 0.034 + i / 9) % 1);
      this.put('murmel', q[0], q[1], MARBLE_Z, 0, 0, -q[2] * 6, 1, 1, 1, RAINBOW[i % 7]);
      if (q[0] === LIFTWHEEL.x) this.put('schale', q[0], q[1] - 0.02, MARBLE_Z);
    }

    this.put('glocke', COCOA_BELL[0], COCOA_BELL[1], COCOA_BELL[2], 0, 0, Math.sin(t * 7) * 0.55 * griff(w, 'ding:kakaoglocke').schwung);
    /* Kakao dampft, bei der Pause kräftig */
    for (let i = 0; i < (far ? 4 : 9); i++) {
      const u = (t * 0.22 + i / 9) % 1, k = f.cocoa >= 0 ? 2 : 1;
      this.puff(-78.4 + Math.sin(i * 2 + t * 0.4) * 0.25, G + 2.35 + u * 1.25, 66.5 + Math.cos(i * 3) * 0.2, 0.11 * k * Math.sin(u * Math.PI));
      if (i < 3) this.puff(-78.4 + Math.sin(i * 2.1) * 0.3, G + 2.28, 66.5 + Math.cos(i * 2.1) * 0.3, 0.07 * (1 + Math.sin(t * 2 + i * 2)), COCOA);
    }

    /* Kessel: Schwungrad, Kolben, Pfeife */
    const a = -this.drive * 1.4, px = FLY.x - Math.sin(a) * 0.5, py = FLY.y + Math.cos(a) * 0.5, rodL = 1.35, head = py + Math.sqrt(rodL * rodL - (px - FLY.x) ** 2);
    this.put('schwungrad', FLY.x, FLY.y, FLY.z, 0, 0, a);
    this.rod(px, py, FLY.z + 0.3, FLY.x, head, FLY.z + 0.3, 0.055, METAL);
    this.put('kolben', FLY.x, head, FLY.z + 0.3);
    const blow = f.whistle >= 0 ? smooth(0, 0.2, f.whistle) * (1 - smooth(2.6, 3.4, f.whistle)) : 0;
    this.put('zeiger', -110.6, E + 2.8, 68.88, 0, 0, 0.9 - f.running * 0.7 + Math.sin(t * 2.3) * 0.05 - blow * 1.4, 0.8, 0.8, 1);
    if (blow > 0) for (let i = 0; i < 26; i++) {
      const u = (t * 0.9 + i / 26) % 1;
      this.puff(-108.6 + (i % 3) * 0.28 + Math.sin(i * 5) * u * 0.8, E + 3.8 + (i % 3) * 0.14 + u * 0.9, 68.1 + Math.abs(Math.cos(i * 3)) * u * 1.4, (0.1 + u * 0.26) * blow * (1 - u * u));
    }
    for (let i = 0; i < 12; i++) {
      const u = (t * 0.11 + i / 12) % 1, r = (0.22 + u * 0.75) * Math.min(1, u * 8) * (1 - u ** 3) * (0.7 + 0.3 * f.running + blow * 0.7);
      this.puff(CHIMNEY[0] + u * u * 3.4 + Math.sin(i * 4 + t * 0.3) * u * 0.5, CHIMNEY[1] + u * (6.5 + blow * 2), CHIMNEY[2] + Math.cos(i * 5) * u * 0.7, r);
    }

    /* Schleife, Siegel, Windmaschine */
    const bow = gap(f, 'schleife');
    this.put('bandrad', -89, E + 1.55, 70.16, 0, 0, this.drive * 0.25 + (bow?.u ?? 0) * TAU * 3);
    if (bow && bow.u > 0.03 && bow.u < 0.97) this.rod(-89, E + 2.5, 70.3, -89, E + BELT_H + TALL[bow.kind] * BIG + 0.05, LINE_Z, 0.03, RIBBON);
    const seal = gap(f, 'siegel'), hit = seal ? smooth(0.4, 0.55, seal.u) * (1 - smooth(0.62, 0.85, seal.u)) : 0;
    this.put('stempelkopf', -93.6, E + lerp(2.35, BELT_H + (seal ? TALL[seal.kind] * BIG : 0.8) + 0.3, hit), LINE_Z - 0.05);
    this.rod(-94.55, E + 3.25, 69.8, -93.6, E + 3.25, LINE_Z - 0.05, 0.1, GOLD);
    this.put('zeiger', -94.55, E + 2.1, 69.95, 0, 0, seal ? 1 - smooth(0, 0.2, seal.u) * (0.6 + TALL[seal.kind]) + Math.sin(seal.u * 30) * 0.1 * (1 - seal.u) : 1);
    const test = gap(f, 'test'), wind = test?.kind === 'drachen' ? smooth(0.1, 0.25, test.u) * (1 - smooth(0.8, 0.95, test.u)) : 0;
    this.gust += dt * (0.8 + wind * 15);
    this.put('flügel', -71.3, E + 1.6, 68.66, 0, -0.8, this.gust);

    /* Werkskreisel und Krümels Kiste */
    const top = topPose(f), run = f.topRun;
    K.compose(V.set(...top.pos), Q.setFromAxisAngle(AXIS.set(Math.sin(t * 2.2), 0, Math.cos(t * 2.2)), top.lean).multiply(Q2.setFromAxisAngle(UP, top.spin % TAU)), V2.set(0.95, 0.95, 0.95));
    this.inner.put('kreisel:form', K, RAINBOW[4]);
    this.inner.put('kreisel:zier', K);
    this.blob(top.pos[0], run > 0.7 && run < TOP_RUN - 1 ? E : STUMP[1], top.pos[2], 0.34);
    const s = f.surprise, rest = [BOX[0] + 1.22, E + 0.72, BOX[2] - 0.1, -1.32] as const, shut = [BOX[0], E + 0.72, BOX[2], 0] as const;
    let lid: number[] = [...rest];
    if (s >= 0) {
      const k = smooth(3.4, 4.2, s), o = smooth(10, 11.2, s);
      lid = rest.map((v, i) => lerp(lerp(v, shut[i]!, k), v, o));
      lid[1]! += Math.sin(k * Math.PI) * 0.9 + Math.sin(o * Math.PI) * 1.9;
      lid[3]! += o * (1 - o) * 4;
      if (s > 5.4 && s < 10) lid[1]! += Math.abs(Math.sin(s * 9)) * 0.09 * smooth(5.4, 6, s) * (Math.sin(s * 2.1) > -0.2 ? 1 : 0.2);
    }
    this.put('deckel', lid[0]!, lid[1]!, lid[2]!, 0, 0, lid[3]!);
    const knot = s >= 0 ? smooth(4.3, 5.2, s) * (1 - smooth(10, 10.4, s)) : 0;
    if (knot > 0) this.put('schleife', lid[0]!, lid[1]! + 0.26 + (1 - knot) * 0.8, lid[2]!, 0, 0, lid[3]!, 1.9 * knot, 1.9 * knot, 1.9 * knot, RIBBON);
    if (s > 10 && s < 11.6) for (let i = 0; i < 22; i++) {
      const u = (s - 10) / 1.6, q = i * 2.4;
      this.put('kugel', BOX[0] + Math.cos(q) * u * 1.5, E + 1.1 + u * 2.4 - u * u * 2.2 + (i % 4) * 0.12, BOX[2] + Math.sin(q) * u * 0.8, q, q, 0, 0.07 * (1 - u), 0.07 * (1 - u), 0.02, RAINBOW[i % 7]);
    }
  }
  private gust = 0;

  /** Flaches Bild eines Spielzeugs für Tafel und Bauplan */
  private icon(k: ToyKind, h: number, x: number, y: number, z: number, s: number, what: 'roh' | 'teile' | 'fertig'): void {
    if (s < 0.02) return;
    const cloth = k === 'teddy' ? 'roh:stoff' : k === 'drachen' ? 'roh:papier' : 'roh:holz';
    if (what === 'roh') {
      this.put(cloth, x, y + 0.18, z, 0.45, 0, 0, s, s, 0.16);
      return;
    }
    const parts = k === 'bahn' || k === 'haus' || k === 'pferd';
    if (what === 'teile' && parts) {
      this.put(`${k}:teile`, x, y + 0.12, z, 0.5, 0, 0, s, s, 0.16);
      return;
    }
    farbton(hue, h, 0.72, 0.5);
    if (what === 'teile') hue.copy(k === 'drachen' ? PAPER : WOOD);
    const sy = what === 'teile' && k === 'teddy' ? 0.45 : 1;
    this.put(`${k}:form`, x, y, z, 0, 0, 0, s, s * sy, 0.14, k === 'teddy' ? undefined : hue);
    if (what === 'fertig') {
      this.put(`${k}:zier`, x, y, z, 0, 0, 0, s, s, 0.16);
      if (k === 'bahn') this.put('bahn:räder', x, y, z, 0, 0, 0, s, s, 0.16);
      if (k === 'drachen') this.put('drachen:schweif', x, y, z, 0, 0, 0, s, s, 0.16);
    }
  }

  /** Greifarm: fährt zum Fach der richtigen Ware, holt ein Gebinde und setzt es in den Karton. */
  private crane(w: World): void {
    const f = w.workshop, p = gap(f, 'kran'), u = p?.u ?? 0, y0 = FLOOR[3] + BELT_H + 0.05;
    const home: [number, number, number] = [-91.8, 69, RAIL_Y - 0.7];
    let [x, z, y] = home, open = 1;
    if (p) {
      const bay = p.kind === 'teddy' ? 'stoff' : p.kind === 'drachen' ? 'papier' : 'holz';
      const slot = bayPos(bay, bay === 'stoff' ? 4 : clamp(Math.floor(f.lager[bay].menge), 0, 11)), front = 67.35, gy = slot[1] + 0.52;
      const a = smooth(0, 0.16, u), b = smooth(0.16, 0.27, u), c = smooth(0.32, 0.42, u), d = smooth(0.42, 0.63, u), e = smooth(0.63, 0.76, u), g = smooth(0.79, 0.88, u), h = smooth(0.88, 1, u);
      x = lerp(lerp(home[0], slot[0], a), -90.4, d);
      z = lerp(lerp(home[1], front, a), LINE_Z, d);
      y = lerp(home[2], gy, b * (1 - c));
      if (u > 0.5) y = lerp(home[2], y0 + 0.52, e * (1 - g));
      x = lerp(x, home[0], h);
      z = lerp(z, home[1], h);
      open = 1 - smooth(0.26, 0.31, u) + smooth(0.77, 0.8, u);
      if (u > 0.2 && u < 0.77) {
        const k = smooth(0.2, 0.31, u);
        this.put(bay === 'stoff' ? 'roh:stoff' : `roh:${bay}`, x, lerp(slot[1], y - 0.52, k), lerp(slot[2], z, k), 0, 0, 0, 0.92);
      }
    }
    this.put('brücke', x, RAIL_Y + 0.42, 69.1);
    this.put('katze', x, RAIL_Y + 0.56, z);
    this.rod(x, y + 0.3, z, x, RAIL_Y + 0.5, z, 0.026, ROPE);
    this.put('greifer', x, y, z);
    for (let i = 0; i < 4; i++) {
      K.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, i * HALF + HALF / 2).multiply(Q2.setFromAxisAngle(FWD, 0.5 * open)), V2.set(1.25, 1, 1));
      this.inner.put('kralle', K);
    }
  }
}
const CREAM_C = new THREE.Color(CREAM), K2 = new THREE.Matrix4();
const FULL: Look = { raw: 0, parts: 0, form: 1, wheels: 1, tail: 1, trim: 1, paint: 1, puff: 1, lid: 1, band1: 1, band2: 1, bow: 1, oops: 0 };

/** Beleuchtetes Schild: leuchtet mit seinem eigenen Bild. */
function glow(m: THREE.Mesh, k: number): void {
  const s = m.material as THREE.MeshStandardMaterial;
  s.emissiveMap = s.map;
  s.emissive.setScalar(k);
}
function pick(o: Record<string, Shape>, keys: string[]): Record<string, Shape> {
  return Object.fromEntries(keys.map((k) => [k, o[k]!]));
}
function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.Float32BufferAttribute(list.flatMap((q) => [...q.getAttribute(n).array]), 3));
  return g;
}
/** Murmel bei Umlauf u ∈ [0,1): fünf Rinnen hinab, unten zurück, im Hebewerk hinauf. Dritter Wert: gerollter Weg. */
function marbleAt(u: number): [number, number, number] {
  const RUN = 0.13, y = 0.1;
  for (let i = 0; i < 5; i++) {
    if (u >= RUN * (i + 1)) continue;
    const k = (u - RUN * i) / RUN, a = MARBLE[i * 2]!, b = MARBLE[i * 2 + 1]!, n = i < 4 ? MARBLE[i * 2 + 2]! : ([b[0], b[1] - 0.36] as const);
    // Anrollen, schneller werden, am Ende eine Stufe tiefer fallen
    if (k < 0.86) {
      const e = (k / 0.86) ** 1.45;
      return [lerp(a[0], b[0], e), lerp(a[1], b[1], e) + y, lerp(a[0], b[0], e)];
    }
    const e = (k - 0.86) / 0.14;
    return [lerp(b[0], n[0], e), lerp(b[1], n[1], e * e) + y, lerp(b[0], n[0], e)];
  }
  const e = MARBLE[9]!, v = (u - RUN * 5) / (1 - RUN * 5);
  if (v < 0.25) return [lerp(e[0], LIFTWHEEL.x, v / 0.25), lerp(e[1] - 0.36, LIFTWHEEL.y0, v / 0.25) + y, lerp(e[0], LIFTWHEEL.x, v / 0.25)];
  if (v < 0.93) return [LIFTWHEEL.x, lerp(LIFTWHEEL.y0, LIFTWHEEL.y1, (v - 0.25) / 0.68) + y, LIFTWHEEL.x];
  const g = (v - 0.93) / 0.07, s = MARBLE[0]!;
  return [lerp(LIFTWHEEL.x, s[0], g), lerp(LIFTWHEEL.y1, s[1], g) + y, lerp(LIFTWHEEL.x, s[0], g)];
}
