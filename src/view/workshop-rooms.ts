import * as THREE from 'three';
import { TAU, makeRng } from '../core/math.ts';
import { WORKSHOP } from '../world/layout.ts';
import { BELT_H, BOX, FLOOR, FUNNEL, LADDER, LEGS, LIFT, LIFT_TOP, LINE_Z, PODIUM, POLE, SEATS, SPIRAL, STEP_UP, STUMP, TOYS, bed, legNo } from '../sim/workshop.ts';
import { buch, girlande, kerze, kranz, polster, schleife } from '../regions/einrichtung.ts';
import { Geo, type Opt } from './geo.ts';
import type { Stuff } from './surface.ts';
import { ROOMS, pitch, roomTop, sweep, type Room } from './workshop-kit.ts';
import { TOY_SHAPES, WARE } from './workshop-toys.ts';

const HALF = Math.PI / 2, ZF = 74.95, Z0 = WORKSHOP.z0;
const OAK = 0x8a5f3c, DARK = 0x5b3d28, BEAM = 0x9a6c44, IRON = 0x59636e, BRASS = 0xd8a94a, COPPER = 0xc07a46, CREAM = 0xf4ead2, RED = 0xb5342f;
const RAINBOW = [0xd8413a, 0xee8a34, 0xf4cc3e, 0x56a85a, 0x3f86d0, 0x8a5cc0, 0xe58ab0];
/** In der Fabrik sagt der Farbton, woraus etwas ist. Alles andere ist lackiert, wo nichts dabeisteht. */
const MADE_OF = new Map<number, Stuff>([
  ...[OAK, DARK, BEAM, WARE.holz, 0xc79a5a, 0xe2b878, 0xd9ae72, 0xb87a5a, 0x9a7038, 0xb5702c, 0x7a5232, 0xb8623c, 0xe2b45a, 0xd29a30, 0xf2c65c, 0xb58a50].map((c) => [c, 'holz'] as const),
  ...[IRON, BRASS, COPPER, 0xb9c2c9, 0x9aa2ab, 0x3f6f78].map((c) => [c, 'metall'] as const),
]);
class Fittings extends Geo {
  override add(g: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o: Opt = {}): this {
    return super.add(g, x, y, z, sx, sy, sz, color, { ...o, stuff: o.stuff ?? MADE_OF.get(color) });
  }
}
/** Weiches glänzt nicht. */
const SOFT = { stuff: 'stoff', snow: 0 } as const;
type Rect = readonly [number, number, number, number];
/** Durchbrüche im Boden der jeweiligen Etage: x0, x1, z0, z1 */
const HOLES: Record<number, Rect[]> = {
  1: [[LADDER[0] - 0.55, LADDER[0] + 0.55, 65.2, 66.95], [POLE[0] - 0.5, POLE[0] + 0.5, 65.9, 67.2], [SPIRAL.x - 2, -64, 67.5, 71.9], [LIFT[0] - 0.85, LIFT[0] + 0.85, 66.2, 68.05]],
  2: [[LADDER[0] - 0.55, LADDER[0] + 0.55, 65.2, 66.95], [SPIRAL.x - 2, -64, 67.5, 71.9]],
  3: [[LADDER[0] - 0.55, LADDER[0] + 0.55, 65.2, 66.95], [-98, -94.15, 70.1, 73.6]],
};

export type Rooms = { base: Geo; near: Geo; glass: THREE.BufferGeometry[]; outside: Geo };

/** Alles, was sich nicht bewegt. `base` trägt die Räume, `near` nur Kleinkram, der aus der Ferne verschwinden darf. */
export function buildRooms(): Rooms {
  const base = new Fittings(), near = new Fittings(), outside = new Geo(), glass: THREE.BufferGeometry[] = [];
  base.snow = near.snow = 0.12;
  const F = FLOOR;

  /* Hülle */
  for (const r of ROOMS) shell(base, near, r);
  const W = WORKSHOP;
  base.box(0.4, W.y1 - W.wingY + 0.39, ZF - Z0, W.wingX - 0.205, W.wingY - 0.29, (ZF + Z0) / 2, 0x6b4a30);
  // Außenwände, sonst sähe man durch den Berg
  base.box(0.3, W.wingY - W.y0, ZF - Z0, W.x0 - 0.15, W.y0, (ZF + Z0) / 2, 0x8f6632);
  base.box(0.3, W.y1 - W.y0, ZF - Z0, W.x1 + 0.15, W.y0, (ZF + Z0) / 2, 0x6a7fa0);
  // Oben reicht die Farbe bis unter den Boden: Im Schacht der Wendelrutsche sähe man sonst die Außenwand.
  for (const e of ROOMS) if (e.x0 === W.x0 || e.x1 === W.x1) {
    const unten = FLOOR[e.floor]! - (e.floor ? 0.35 : 0);
    base.box(0.02, roomTop(e) - unten, ZF - Z0, e.x0 === W.x0 ? e.x0 + 0.01 : e.x1 - 0.01, unten, (ZF + Z0) / 2, e.wall, { stuff: e.stuff[0], snow: 0 });
  }
  // Rahmen der Schnittkante
  const beamX = (x0: number, x1: number, y: number, h = 0.42) => base.box(x1 - x0 - 0.02, h, 0.42, (x0 + x1) / 2, y, ZF - 0.18, BEAM, { snow: 0.25 });
  // Eine Spur vor der Schnittkante: In einer Ebene mit ihr verschwand der Pfosten stellenweise.
  const post = (x: number, y0: number, y1: number) => base.box(0.4, y1 - y0, 0.47, x, y0, ZF - 0.165, BEAM, { snow: 0.25 });
  beamX(W.x0 - 0.2, W.x1 + 0.2, W.y0);
  beamX(W.x0 - 0.2, W.x1 + 0.2, F[1] - 0.4);
  beamX(W.x0 - 0.2, W.x1 + 0.2, F[2] - 0.4);
  beamX(W.x0 - 0.2, W.wingX + 0.2, W.wingY - 0.42);
  beamX(W.wingX - 0.2, W.x1 + 0.2, F[3] - 0.4);
  beamX(W.wingX - 0.2, W.x1 + 0.2, W.y1 - 0.42);
  post(W.x0, W.y0, W.wingY);
  post(W.x1, W.y0, W.y1);
  post(W.wingX, W.wingY - 0.5, W.y1);
  for (const r of ROOMS) if (r.x1 !== W.x1) {
    const y0 = F[r.floor]!, y1 = r.floor === 3 ? W.y1 : F[r.floor + 1]!;
    post(r.x1, y0 - 0.2, y1 - 0.2);
    // Kopfbänder
    for (const s of [-1, 1]) near.beam([r.x1 + s * 0.1, y1 - 1.15, ZF - 0.2], [r.x1 + s * 0.8, y1 - 0.38, ZF - 0.2], 0.07, BEAM);
  }
  // Lichterkette am oberen Rand
  const chain = (x0: number, x1: number, y: number) => {
    const n = Math.round((x1 - x0) / 0.8);
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * (x1 - x0) / 5.6, sag = Math.abs(Math.sin(u * Math.PI)) * 0.34;
      near.ball(0.085, x0 + (i / n) * (x1 - x0), y - 0.12 - sag, ZF + 0.1, RAINBOW[(i * 3) % 7]!, { glow: -1.7 }, 7);
    }
  };
  chain(W.x0, W.wingX, W.wingY - 0.3);
  chain(W.wingX, W.x1, W.y1 - 0.3);

  /* Rollenbahnen */
  const track = (ids: string[]) => ids.flatMap((id) => LEGS[legNo(id)]!.track.pts).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1]![0], p[1] - a[i - 1]![1], p[2] - a[i - 1]![2]) > 1e-3);
  conveyor(base, track(['d1', 'd2', 'd3', 'd4']), F[3]);
  conveyor(base, track(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9']), F[2]);
  conveyor(base, track(['a1', 'a2', 'a3', 'a4', 'a5']), F[0]);
  const lift0 = track(['aufzug'])[0]!;
  conveyor(base, [lift0, [LIFT[0], lift0[1], LIFT[1] + 0.62]], F[0]);
  conveyor(base, [[LIFT[0], LIFT_TOP, LIFT[1] - 0.62], [LIFT[0], LIFT_TOP, 64.2]], F[1]);

  /* Rutschen */
  const chute = (pts: number[][], c: number, lip: number, w = 0.56) => {
    base.add(sweep(pts, [[-w - 0.08, 0.3], [-w, 0.3], [-w, -0.02], [w, -0.02], [w, 0.3], [w + 0.08, 0.3], [w + 0.08, -0.1], [-w - 0.08, -0.1]]), 0, 0, 0, 1, 1, 1, c, { snow: 0.8 });
    for (const s of [-w - 0.04, w + 0.04]) base.add(sweep(pts, [[s - 0.06, 0.29], [s - 0.06, 0.37], [s + 0.06, 0.37], [s + 0.06, 0.29]]), 0, 0, 0, 1, 1, 1, lip, { snow: 0.6 });
  };
  const s1 = track(['rutsche1', 'rutsche2']);
  chute(s1.filter((p) => p[0] > -112 || p[2] < LINE_Z - 0.65), 0x2f8f8a, 0xf2c14e);
  for (const x of [-103.4, -106.6, -109.4]) {
    const i = s1.findIndex((p) => p[0] < x), a = s1[i - 1]!, b = s1[i]!, k = (x - a[0]) / (b[0] - a[0]), y = a[1] + (b[1] - a[1]) * k, z = a[2] + (b[2] - a[2]) * k;
    for (const s of [-1, 1]) base.beam([x, y - 0.1, z + s * 0.6], [x, 10, z + s * 0.66], 0.035, IRON);
  }
  // Etwas breiter: In der engen Kurve ragen die Ecken der Kartons weiter hinaus
  chute(track(['wendel']), 0xd0443c, CREAM, 0.6);
  base.cyl(0.2, 0.2, F[2] + 0.9 - F[0], SPIRAL.x, F[0], SPIRAL.z, CREAM, { snow: 0.5 }, 14);
  base.ball(0.34, SPIRAL.x, F[2] + 1.05, SPIRAL.z, BRASS, { snow: 1 }, 14);
  for (let i = 0; i < 20; i++) near.box(0.42, 0.1, 0.42, SPIRAL.x, F[0] + 0.3 + i * 0.55, SPIRAL.z, RED, { ry: i * 0.5 });
  for (let i = 4; i < 80; i += 6) {
    const p = track(['wendel'])[i]!;
    base.beam([SPIRAL.x, p[1] - 0.25, SPIRAL.z], [p[0], p[1] - 0.09, p[2]], 0.035, BRASS);
  }

  /* Trittbretter hinter den Bahnen: Wichtel sind klein */
  for (const l of LEGS) if (l.station?.post && l.station.id !== 'test') {
    const q = l.station;
    base.box(1.1, STEP_UP, 0.8, q.at[0], FLOOR[q.floor]!, q.at[1] - 0.02, 0xc79a5a);
    base.box(1.16, 0.05, 0.86, q.at[0], FLOOR[q.floor]! + STEP_UP - 0.04, q.at[1] - 0.02, 0xe2b878);
  }

  /* Leiter und Rutschstange */
  for (const s of [-0.3, 0.3]) base.box(0.09, F[3] + 1.3 - F[0], 0.09, LADDER[0] + s, F[0], LADDER[1], OAK);
  for (let y = F[0] + 0.35; y < F[3] + 1.2; y += 0.36) base.cyl(0.035, 0.035, 0.6, LADDER[0], y - 0.3, LADDER[1], 0xc79a5a, { rz: HALF }, 6);
  base.cyl(0.06, 0.06, F[2] - F[0] - 0.4, POLE[0], F[0], POLE[1], BRASS, { snow: 1 }, 10);
  base.cyl(0.5, 0.55, 0.16, POLE[0], F[0], POLE[1], RED, {}, 16);

  post3(base, near, glass);
  plan3(base, near);
  store3(base, near);
  wood2(base, near);
  sew2(base, near, glass);
  paint2(base, near, glass);
  gears1(base, near);
  lift(base, near);
  dorm1(base, near);
  cocoa1(base, near);
  marbles1(base, near);
  boiler0(base, near);
  bow0(base, near);
  pack0(base, near);
  test0(base, near);
  signs(base);
  exterior(outside);
  festive(near);
  mess(near);
  return { base, near, glass, outside };
}

function shell(g: Geo, n: Geo, r: Room): void {
  const y0 = FLOOR[r.floor]!, y1 = roomTop(r), w = r.x1 - r.x0, cx = (r.x0 + r.x1) / 2, D = ZF - Z0;
  const plain = { stuff: 'putz', snow: 0 } as const, wall = { stuff: r.stuff[0], snow: 0 } as const;
  // Boden mit Durchbrüchen
  const holes = (HOLES[r.floor] ?? []).filter((h) => h[1] > r.x0 && h[0] < r.x1);
  const cuts = (a: number, b: number, v: number[]) => [...new Set([a, b, ...v.filter((q) => q > a && q < b)])].sort((p, q) => p - q);
  const xs = cuts(r.x0, r.x1, holes.flatMap((h) => [h[0], h[1]])), zs = cuts(Z0, ZF - 0.35, holes.flatMap((h) => [h[2], h[3]]));
  const slab = r.floor ? 0.35 : 0.3;
  for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < zs.length - 1; k++) {
    const mx = (xs[i]! + xs[i + 1]!) / 2, mz = (zs[k]! + zs[k + 1]!) / 2;
    if (holes.some((h) => mx > h[0] && mx < h[1] && mz > h[2] && mz < h[3])) continue;
    g.box(xs[i + 1]! - xs[i]!, slab, zs[k + 1]! - zs[k]!, mx, y0 - slab, mz, r.ground, { stuff: r.stuff[1], snow: r.stuff[1] === 'stein' ? 0.1 : 0.2 });
    if (r.floor) g.box(xs[i + 1]! - xs[i]!, 0.012, zs[k + 1]! - zs[k]!, mx, y0 - slab - 0.012, mz, 0xd9c8a8, plain);
  }
  for (const h of holes) if (h[1] - h[0] < 2) for (const [x, z, a, b] of [[(h[0] + h[1]) / 2, h[3], h[1] - h[0] + 0.12, 0.08], [h[0], (h[2] + h[3]) / 2, 0.08, h[3] - h[2]], [h[1], (h[2] + h[3]) / 2, 0.08, h[3] - h[2]]] as const) g.box(a, 0.07, b, x, y0, z, 0xd8a94a);
  if (r.floor === 3 || r.id === 'holz') g.box(w, 0.3, D, cx, y1, (Z0 + ZF) / 2, 0xd9c8a8, plain);
  // Rückwand mit Sockel und Leiste
  g.box(w, y1 - y0, 0.3, cx, y0, Z0 - 0.15, r.wall, wall);
  g.box(w, 0.95, 0.07, cx, y0, Z0 + 0.03, r.trim, { stuff: 'latten' });
  g.box(w, 0.08, 0.12, cx, y0 + 0.95, Z0 + 0.05, 0xe2cfa4);
  g.box(w, 0.12, 0.1, cx, y1 - 0.12, Z0 + 0.05, r.trim);
  // Wandmuster: jeder Raum seines
  const light = new THREE.Color(r.wall).lerp(new THREE.Color(0xffffff), 0.16).getHex(), from = y0 + 1.03, h = y1 - 0.12 - from;
  if (['post', 'kakao', 'nähen'].includes(r.id)) for (let x = r.x0 + 0.45; x < r.x1 - 0.2; x += 0.9) g.box(0.36, h, 0.02, x, from, Z0 + 0.01, light, plain);
  else if (r.stuff[0] === 'putz') for (let k = 0; k * 0.75 < h - 0.4; k++) for (let x = r.x0 + (k % 2 ? 0.5 : 0.95); x < r.x1 - 0.3; x += 0.9) n.box(0.12, 0.12, 0.02, x, from + 0.3 + k * 0.75, Z0 + 0.01, light, { rz: HALF / 2, ...plain });
  // Deckenbalken; im Lager läuft dort der Kran, über Schächten bleibt frei
  const above = r.floor < 3 && r.id !== 'holz' ? HOLES[r.floor + 1] ?? [] : [];
  if (r.id !== 'lager' && w > 5) for (let x = r.x0 + 1.25; x < r.x1 - 0.6; x += 2.3) if (!above.some((q) => x > q[0] - 0.15 && x < q[1] + 0.15)) g.box(0.17, 0.17, D - 0.4, x, y1 - 0.17, (Z0 + ZF) / 2, BEAM);
  // Trennwand zum rechten Nachbarn mit weitem Durchgang für Bahn und Gang
  if (r.x1 !== WORKSHOP.x1) {
    const q = ROOMS.find((o) => o.floor === r.floor && o.x0 === r.x1);
    const top = r.floor === 2 && r.id === 'holz' ? 9.75 : y1;
    for (const [s, c] of [[-1, r], [1, q ?? r]] as const) {
      const x = r.x1 + s * 0.07;
      g.box(0.14, top - y0, 2.2, x, y0, Z0 + 1.1, c.wall, { stuff: c.stuff[0], snow: 0 });
      g.box(0.145, 0.95, 2.22, x + s * 0.0025, y0, Z0 + 1.1, c.trim, { stuff: 'latten' });
      if (r.id === 'holz') continue;
      g.box(0.14, top - y0 - 3.3, 4.9, x, y0 + 3.3, Z0 + 4.65, c.wall, { stuff: c.stuff[0], snow: 0 });
    }
    g.box(0.34, 3.3, 0.16, r.x1, y0, Z0 + 2.26, 0xe2cfa4);
    if (r.id !== 'holz') g.box(0.34, 0.16, 4.92, r.x1, y0 + 3.2, Z0 + 4.66, 0xe2cfa4);
  }
  for (const [x, y, z] of r.lamps) {
    const at = y0 + y;
    if (r.id.startsWith('schacht') && y < 2) continue;
    g.cyl(0.018, 0.018, y1 - at, x, at, z, 0x2a2a2e, {}, 5);
    const c = r.id === 'malen' || r.id === 'plan' ? 0xf2f4f0 : r.id === 'schlaf' ? 0x6c7fc0 : r.id === 'nähen' ? 0xc75c7a : r.id === 'kakao' ? RED : 0x2f6b4a;
    g.cone(0.44, 0.3, x, at - 0.02, z, c, { snow: 0.9 }, 16);
    g.ball(0.17, x, at - 0.05, z, r.light, { glow: -3, q: 7 }, 10);
  }
}

function conveyor(g: Geo, pts: readonly (readonly number[])[], floor: number): void {
  for (const s of [-0.6, 0.6]) g.add(sweep(pts, [[s - 0.05, -0.16], [s - 0.05, 0.04], [s + 0.05, 0.04], [s + 0.05, -0.16]]), 0, 0, 0, 1, 1, 1, 0x3f6f78, { snow: 0.6 });
  let run = 0, leg = 0.4;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!, l = Math.hypot(b[0]! - a[0]!, b[2]! - a[2]!), ry = Math.atan2(b[0]! - a[0]!, b[2]! - a[2]!);
    for (; run < l; run += 0.36) {
      const u = run / l, x = a[0]! + (b[0]! - a[0]!) * u, z = a[2]! + (b[2]! - a[2]!) * u, y = a[1]!;
      g.add(rollGeo, x, y - 0.075, z, 0.065, 0.065, 1.1, 0xb9c2c9, { ry: ry + HALF, snow: 0.7 });
      leg -= 0.36;
      if (leg <= 0) {
        leg = 2.5;
        for (const s of [-0.6, 0.6]) g.box(0.09, y - 0.14 - floor, 0.09, x + Math.cos(ry) * s, floor, z - Math.sin(ry) * s, IRON);
      }
    }
    run -= l;
  }
}
const rollGeo = new THREE.CylinderGeometry(1, 1, 1, 8).rotateX(HALF).toNonIndexed();

/** Regal mit offenen Fächern */
function shelf(g: Geo, x: number, y: number, z: number, w: number, rows: number, rowH: number, d: number, c: number): void {
  for (let i = 0; i <= rows; i++) g.box(w, 0.08, d - 0.01, x, y + 0.12 + i * rowH, z, c);
  for (const s of [-1, 1]) g.box(0.1, rows * rowH + 0.24, d, x + s * (w / 2), y, z, c);
  g.box(w, rows * rowH + 0.18, 0.04, x, y + 0.01, z - d / 2 + 0.03, new THREE.Color(c).multiplyScalar(0.7).getHex());
}
function toy(g: Geo, k: (typeof TOYS)[number], x: number, y: number, z: number, s: number, ry: number, hue: number): void {
  const c = new THREE.Color().setHSL(hue, 0.62, 0.52);
  g.at(x, y, z, ry, () => {
    const f = new Geo();
    TOY_SHAPES[`${k}:form`]!(f);
    const b = f.build();
    g.add(b, 0, 0, 0, 1, 1, 1, k === 'teddy' ? 0xffffff : c.getHex());
    TOY_SHAPES[`${k}:zier`]!(g);
    if (k === 'bahn') TOY_SHAPES['bahn:räder']!(g);
  }, s);
}
function stool(g: Geo, x: number, y: number, z: number, c = 0xc79a5a): void {
  g.cyl(0.26, 0.24, 0.08, x, y + 0.34, z, c, {}, 14);
  for (let i = 0; i < 3; i++) g.beam([x + Math.sin(i * 2.1) * 0.12, y + 0.34, z + Math.cos(i * 2.1) * 0.12], [x + Math.sin(i * 2.1) * 0.22, y, z + Math.cos(i * 2.1) * 0.22], 0.03, DARK);
}
function armchair(g: Geo, x: number, y: number, z: number, ry: number, c: number): void {
  g.at(x, y, z, ry, () => {
    polster(g, 0.9, 0.3, 0.7, 0, 0.08, 0, c, SOFT);
    polster(g, 0.62, 0.16, 0.62, 0, 0.34, 0.04, new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.12).getHex(), SOFT);
    polster(g, 0.92, 0.95, 0.24, 0, 0.1, -0.42, c, { rx: -0.12, ...SOFT });
    for (const s of [-1, 1]) {
      polster(g, 0.22, 0.5, 0.76, s * 0.46, 0.08, 0, c, SOFT);
      for (const z1 of [-0.3, 0.28]) g.box(0.08, 0.1, 0.08, s * 0.42, 0, z1, DARK);
    }
  });
}

/* ---------------------------------------------------------------- 3. Etage */

function post3(g: Geo, n: Geo, glass: THREE.BufferGeometry[]): void {
  const y = FLOOR[3], [fx] = FUNNEL;
  // Rohrpost: vom Trichter auf dem Berg bis über die Bahn
  const pts = LEGS[legNo('rohr')]!.track.pts.filter((p) => p[1] > y + 1.75).map((p) => new THREE.Vector3(...p));
  pts.push(new THREE.Vector3(fx, y + 1.75, LINE_Z));
  glass.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.42, 14).toNonIndexed());
  for (const [py, pz, rx] of [[y + 4.42, 73.4, HALF], [y + 3.1, 73.15, HALF - 0.4], [y + 2.42, 72.3, 0.15], [y + 1.78, 71, HALF]] as const) g.torus(0.45, 0.065, fx, py, pz, BRASS, { rx, snow: 1 });
  // Kartonpresse schiebt den offenen Karton unter das Rohr
  g.box(2.3, 1.9, 1.3, fx, y, 68.95, 0xa83a34);
  g.box(2.5, 0.16, 1.5, fx, y + 1.9, 68.95, BRASS, { snow: 1 });
  g.box(1.25, 0.62, 0.06, fx, y + BELT_H - 0.03, 69.61, 0x2a1c18);
  g.box(1.45, 0.1, 0.12, fx, y + BELT_H + 0.6, 69.64, BRASS, { snow: 1 });
  for (let i = 0; i < 3; i++) g.ball(0.1, fx - 0.7 + i * 0.35, y + 1.5, 69.62, [0xff5a3c, 0xffd060, 0x7cff9a][i]!, { glow: -1.4 }, 9);
  g.box(0.5, 0.5, 0.03, fx + 0.6, y + 1.24, 69.61, CREAM);
  g.box(0.3, 0.22, 0.03, fx + 0.6, y + 1.34, 69.63, RED);
  // Sortierfächer mit gemalten Zetteln
  shelf(g, -69.6, y + 1.05, 65.45, 4.2, 4, 0.66, 0.7, OAK);
  for (let i = 0; i < 28; i++) {
    const x = -71.4 + (i % 7) * 0.6, py = y + 1.25 + Math.floor(i / 7) * 0.66;
    for (let k = 0; k < 1 + (i * 5) % 3; k++) n.box(0.36, 0.44, 0.02, x + k * 0.03, py, 65.62 + k * 0.05, [CREAM, 0xf6d9a0, 0xe9c9c0, 0xcfe0ee][(i + k) % 4]!, { rz: ((i * 3) % 5 - 2) * 0.05 });
  }
  for (let i = 0; i < 6; i++) g.box(0.05, 2.6, 0.6, -71.1 + i * 0.6, y + 1.15, 65.45, OAK);
  // Postsäcke
  for (const [x, z, s] of [[-65.4, 72.9, 1], [-66.4, 73.6, 0.8], [-65.2, 74, 0.7]] as const) {
    g.ball(0.48 * s, x, y + 0.42 * s, z, 0xc9a873, { sy: 0.95, ...SOFT }, 14);
    g.cyl(0.26 * s, 0.18 * s, 0.26 * s, x, y + 0.8 * s, z, 0xb8955e, SOFT, 10);
    for (let i = 0; i < 4; i++) n.box(0.24, 0.32, 0.02, x - 0.15 + i * 0.1, y + 0.82 * s, z + (i % 2) * 0.1 - 0.05, [CREAM, 0xf2b8c0, 0xbfe0c8, 0xf6e0a0][i]!, { rz: (i - 1.5) * 0.3, ry: i });
  }
  // Große Bildtafel: So sieht der Wunsch aus
  const bx = -72.9;
  g.cyl(1.3, 1.3, 0.12, bx, y + 2.34, 67.4, BRASS, { rx: HALF, snow: 1 }, 32);
  g.cyl(1.16, 1.16, 0.14, bx, y + 2.33, 67.42, 0xfffaf0, { rx: HALF }, 32);
  g.box(0.14, 1.6, 0.14, bx, y, 67.3, DARK);
  g.box(1, 0.1, 0.5, bx, y, 67.3, DARK);
  for (let i = 0; i < 12; i++) n.ball(0.07, bx + Math.sin((i / 12) * TAU) * 1.23, y + 2.4 + Math.cos((i / 12) * TAU) * 1.23, 67.5, 0xffdf9a, { glow: -2 }, 7);
  // Farbtopf am Arm der Tafel: Damit färbt man seinen Wunsch
  g.box(1.25, 0.09, 0.1, bx - 0.62, POT[1] - 0.09, POT[2] - 0.06, DARK);
  g.cyl(0.31, 0.26, 0.46, POT[0], POT[1], POT[2], BRASS, { snow: 1 }, 18);
  g.beam([POT[0] + 0.05, POT[1] + 0.3, POT[2]], [POT[0] - 0.24, POT[1] + 0.98, POT[2] - 0.05], 0.035, 0xb98448);
  // Vorn: Lesesessel und Lampe
  armchair(g, -74.3, y, 73.3, 0.7, 0x2f6b5a);
  g.cyl(0.03, 0.03, 1.6, -75.2, y, 72.9, BRASS, { snow: 1 }, 7);
  g.cone(0.32, 0.32, -75.2, y + 1.5, 72.9, 0xf2d6a0, { glow: -0.9 }, 14);
  g.ball(0.11, -75.2, y + 1.53, 72.9, 0xffe2a8, { glow: -2.6 }, 8);
  for (let i = 0; i < 5; i++) n.box(0.3, 0.06, 0.22, -73.1, y + i * 0.06, 73.7, RAINBOW[i]!, { ry: i * 0.3 });
  clock(g, -65.6, y + 3.1);
}
/** Farbtopf neben dem Wunschrad und Glocke der Kakaoküche */
export const POT: readonly [number, number, number] = [-74.02, FLOOR[3] + 1, 67.42], COCOA_BELL: readonly [number, number, number] = [-80, FLOOR[1] + 4.3, 73.9];
export const CLOCK: readonly [number, number, number] = [-65.6, FLOOR[3] + 3.1, Z0 + 0.12];
function clock(g: Geo, x: number, y: number): void {
  g.cyl(0.55, 0.55, 0.1, x, y - 0.05, Z0 + 0.06, DARK, { rx: HALF }, 24);
  g.cyl(0.46, 0.46, 0.12, x, y - 0.06, Z0 + 0.06, 0xfffaf0, { rx: HALF }, 24);
  for (let i = 0; i < 12; i++) g.box(0.035, 0.09, 0.02, x + Math.sin((i / 12) * TAU) * 0.38, y - 0.045 + Math.cos((i / 12) * TAU) * 0.38, Z0 + 0.125, 0x3a2a20, { rz: -(i / 12) * TAU });
}

function plan3(g: Geo, n: Geo): void {
  const y = FLOOR[3];
  // Bauplan-Tafel mit drei Feldern: Rohstoff → Teile → Spielzeug
  g.box(5.6, 2.1, 0.1, -80.8, y + 1.75, 67.1, DARK);
  g.box(5.4, 1.9, 0.12, -80.8, y + 1.85, 67.12, 0x2c5f94);
  for (const s of [-1, 1]) g.box(0.12, 3.9, 0.12, -80.8 + s * 2.6, y, 67.05, DARK);
  for (let i = 1; i < 12; i++) n.box(0.012, 1.89, 0.125, -83.5 + i * 0.45, y + 1.855, 67.125, 0x4d7fb2);
  for (let i = 1; i < 5; i++) n.box(5.39, 0.012, 0.125, -80.8, y + 1.85 + i * 0.38, 67.125, 0x4d7fb2);
  for (const x of [-81.75, -79.9]) {
    g.box(0.34, 0.07, 0.02, x, y + 2.74, 67.2, 0xffe27a);
    for (const s of [-1, 1]) g.box(0.2, 0.07, 0.02, x + 0.12, y + 2.74 + s * 0.06, 67.2, 0xffe27a, { rz: -s * 0.75 });
  }
  // Zeichentisch, Zirkel, Rollen
  g.box(2, 0.08, 1.1, -78.4, y + 0.85, 73.1, 0xc79a5a, { rx: 0.35 });
  for (const s of [-1, 1]) g.box(0.1, 0.85, 0.7, -78.4 + s * 0.85, y, 73, OAK);
  n.box(1.5, 0.012, 0.8, -78.4, y + 0.93, 73.1, 0xdfeefa, { rx: 0.35 });
  n.box(0.9, 0.02, 0.06, -78.3, y + 0.98, 73.0, RED, { rx: 0.35, ry: 0.4 });
  g.cyl(0.34, 0.28, 0.7, -76.8, y, 72.6, COPPER, { snow: 0.9 }, 14);
  for (let i = 0; i < 6; i++) g.cyl(0.055, 0.055, 1.1, -76.95 + (i % 3) * 0.14, y + 0.2, 72.5 + Math.floor(i / 3) * 0.16, [WARE.papier, CREAM, 0x9ec5ea][i % 3]!, { rz: (i - 2.5) * 0.09 }, 9);
  // Arbeitslampe am Tisch
  g.cyl(0.13, 0.15, 0.05, -79.25, y + 1.02, 72.7, RED, {}, 10);
  g.beam([-79.25, y + 1.05, 72.7], [-79.5, y + 1.55, 72.7], 0.02, BRASS);
  g.beam([-79.5, y + 1.55, 72.7], [-79.15, y + 1.92, 72.95], 0.02, BRASS);
  g.cone(0.17, 0.2, -79.1, y + 1.78, 73, RED, {}, 12);
  g.ball(0.075, -79.1, y + 1.77, 73, 0xffdf9e, { glow: -3, q: 7 }, 8);
  // Globus und Bücherbord
  g.torus(0.42, 0.03, -84.6, y + 1.1, 72.8, BRASS, { snow: 1 });
  g.ball(0.37, -84.6, y + 1.1, 72.8, 0x4a90c0, { snow: 0.9 }, 16);
  for (const [a, b, c] of [[0.2, 0.15, 0.3], [-0.2, -0.05, 0.28], [0.05, -0.22, 0.26]] as const) n.ball(0.15, -84.6 + a, y + 1.1 + b, 72.8 + c, 0x7fb060, { sz: 0.3 }, 8);
  g.cyl(0.05, 0.3, 0.68, -84.6, y, 72.8, DARK, {}, 12);
  shelf(g, -77.4, y + 1.6, 65.4, 2.4, 2, 0.8, 0.6, OAK);
  for (let i = 0; i < 22; i++) n.box(0.12, 0.4 + ((i * 5) % 4) * 0.06, 0.32, -78.4 + (i % 11) * 0.19, y + 1.76 + Math.floor(i / 11) * 0.8, 65.45, RAINBOW[(i * 3) % 7]!, { rz: i % 5 === 4 ? 0.16 : 0 });
  // Erfindung unter der Decke: ein Fahrrad mit Flügeln
  g.at(-83.6, y + 3.5, 71.6, 0.3, () => {
    for (const x of [-0.4, 0.4]) g.torus(0.26, 0.028, x, 0, 0, 0x3a3a40);
    g.beam([-0.4, 0, 0], [0, 0.3, 0], 0.025, RED);
    g.beam([0.4, 0, 0], [0, 0.3, 0], 0.025, RED);
    g.beam([-0.4, 0, 0], [0.4, 0, 0], 0.025, RED);
    for (const s of [-1, 1]) g.box(0.5, 0.025, 1.1, 0, 0.42, s * 0.62, CREAM, { rx: -s * 0.22 });
    g.beam([0, 0.3, 0], [0, 1.1, 0], 0.01, 0x2a2a2e);
  });
}

export const BAY = { holz: [-96.4, 66.1], papier: [-93.4, 66.1], stoff: [-90.4, 66.1], band: [-88, 66.1] } as const;
/** Lagerplatz eines Gebindes im Regal */
export const bayPos = (bay: keyof typeof BAY, i: number): readonly [number, number, number] => {
  return [BAY[bay][0] + ((i % 3) - 1) * (bay === 'band' ? 0.52 : 0.84), FLOOR[3] + 0.17 + Math.floor(i / 3) * 0.72, BAY[bay][1]];
};
export const RAIL_Y = FLOOR[3] + 4.05;
function store3(g: Geo, n: Geo): void {
  const y = FLOOR[3];
  for (const [k, w] of [['holz', 2.7], ['papier', 2.7], ['stoff', 2.7], ['band', 1.75]] as const) {
    const c = k === 'stoff' ? 0xa9713f : WARE[k];
    shelf(g, BAY[k][0], y, BAY[k][1], w, 4, 0.72, 0.95, OAK);
    // Schild nur mit Warenfarbe und Bild
    g.box(0.9, 0.5, 0.06, BAY[k][0], y + 3.15, 66.55, CREAM);
    g.box(0.8, 0.4, 0.07, BAY[k][0], y + 3.2, 66.56, c);
  }
  for (let i = 0; i < 12; i++) {
    const [x, py, z] = bayPos('stoff', i);
    g.cyl(0.13, 0.13, 0.72, x, py - 0.2, z, [0xa9713f, 0xc79a6a, 0x8a5a3a][i % 3]!, { rz: HALF, ...SOFT }, 10);
    n.cyl(0.13, 0.13, 0.72, x, py + 0.02, z - 0.14, [0xe9c9a0, 0xa9713f, 0xdcb48a][i % 3]!, { rz: HALF, ...SOFT }, 10);
    if (i % 2) n.ball(0.15, x, py + 0.17, z + 0.25, CREAM, {}, 9);
  }
  // Kranschiene
  for (const z of [66.6, 71.6]) g.box(10.4, 0.16, 0.12, -92.2, RAIL_Y + 0.25, z, IRON, { snow: 0.8 });
  for (const x of [-97.2, -87.2]) for (const z of [66.6, 71.6]) g.box(0.1, 0.5, 0.1, x, RAIL_Y + 0.3, z, IRON);
  // Wareneingang: Tor mit den drei Warenfarben und Sackkarre
  g.box(0.1, 2.5, 2.3, -97.9, y, 69.2, 0x4c683a);
  for (const [i, c] of [WARE.holz, WARE.band, WARE.papier].entries()) g.box(0.12, 0.5, 2, -97.88, y + 0.55 + i * 0.6, 69.2, c);
  g.at(-88.2, y, 73.3, 0.5, () => {
    g.box(0.7, 0.05, 0.42, 0, 0.1, 0.1, IRON);
    for (const s of [-1, 1]) {
      g.beam([s * 0.3, 0.1, -0.1], [s * 0.3, 1.25, -0.32], 0.03, RED);
      g.cyl(0.14, 0.14, 0.06, s * 0.38, 0.11, -0.12, 0x2a2a2e, { rz: HALF }, 12);
    }
    TOY_SHAPES['roh:holz']!(offset(g, 0, 0.16, 0.12));
  });
  // Lagerkatze-Kissen und Leiter
  for (let i = 0; i < 6; i++) g.box(0.62, 0.05, 0.12, -92, y + 0.4 + i * 0.42, 67.05 - i * 0.045, 0xc79a5a);
  for (const s of [-1, 1]) g.beam([-92 + s * 0.3, y, 67.15], [-92 + s * 0.3, y + 2.95, 66.75], 0.035, 0xc79a5a);
}
/** Grundformen setzen eigene Koordinaten; so rutschen sie an ihren Platz. */
function offset(g: Geo, x: number, y: number, z: number, s = 1): Geo {
  const proxy = new Geo();
  proxy.snow = 0.12;
  proxy.add = (geo, px, py, pz, sx, sy, sz, c, o) => {
    g.add(geo, x + px * s, y + py * s, z + pz * s, sx * s, sy * s, sz * s, c, o);
    return proxy;
  };
  return proxy;
}

/* ---------------------------------------------------------------- 2. Etage */

function wood2(g: Geo, n: Geo): void {
  const y = FLOOR[2];
  // Säge: Ständer und Tisch
  g.box(0.5, 3, 0.6, -111.2, y, 69.4, 0x3d7a5a);
  g.box(0.9, 0.2, 1, -111.2, y, 69.4, 0x2f5e46);
  g.cyl(0.2, 0.2, 0.7, -111.2, y + 2.35, 69.4, BRASS, { rx: HALF, snow: 1 }, 14);
  // Drehbank: Säule mit Kopf
  g.box(0.7, 3.4, 0.7, -105.9, y, 69.4, 0x3f6f9a);
  g.box(1.3, 0.25, 1.1, -105.9, y, 69.3, 0x2f557a);
  g.box(0.6, 0.5, 2, -105.9, y + 3, 70.2, 0x3f6f9a);
  g.cyl(0.36, 0.36, 0.5, -105.9, y + 2.6, LINE_Z, BRASS, { snow: 1 }, 16);
  n.ball(0.09, -105.6, y + 3.25, 71.23, 0x7cff9a, { glow: -1.2 }, 8);
  // Leimbank: zwei Schraubzwingen-Gestelle, Leimtopf
  for (const s of [-1, 1]) {
    g.box(0.24, 1.7, 0.5, -102.6 + s * 1.05, y, 69.7, 0xb5642f);
    g.box(0.24, 0.3, 1.5, -102.6 + s * 1.05, y + 1.05, 70.3, 0xb5642f);
  }
  g.cyl(0.26, 0.22, 0.4, -100.2, y + 0.75, 69.1, COPPER, { snow: 1 }, 14);
  g.box(0.9, 0.75, 0.7, -100.2, y, 69.1, OAK);
  n.cyl(0.22, 0.22, 0.03, -100.2, y + 1.14, 69.1, 0xf2dfa0, {}, 12);
  n.beam([-100.3, y + 1.1, 69.1], [-100, y + 1.7, 69.15], 0.025, 0xc79a5a);
  // Werkzeugwand
  g.box(5.4, 1.5, 0.08, -109.6, y + 0.98, Z0 + 0.08, 0x9a7038);
  for (let i = 0; i < 9; i++) {
    const x = -111.8 + i * 0.56, k = i % 4;
    n.box(0.07, 0.62, 0.05, x, y + 1.2, Z0 + 0.18, 0xe0b060);
    if (k === 0) n.box(0.32, 0.16, 0.09, x, y + 1.8, Z0 + 0.18, 0x9aa2ab, { snow: 0.9 });
    else if (k === 1) n.box(0.26, 0.5, 0.03, x, y + 1.65, Z0 + 0.18, 0xb9c2c9, { rz: 0.1, snow: 0.9 });
    else if (k === 2) n.torus(0.13, 0.03, x, y + 1.92, Z0 + 0.19, 0x9aa2ab);
    else n.cone(0.07, 0.3, x, y + 1.8, Z0 + 0.18, 0xb9c2c9, {}, 7);
  }
  // Fensterbrett-Regal mit unbemalten Musterstücken
  g.box(5, 0.09, 0.6, -103, y + 3.4, Z0 + 0.3, OAK);
  for (const [i, k] of (['bahn', 'pferd', 'haus', 'kreisel', 'steine'] as const).entries()) {
    const f = new Geo();
    TOY_SHAPES[`${k}:form`]!(f);
    n.add(f.build(), -105 + i * 1, y + 3.49, Z0 + 0.35, 0.85, 0.85, 0.85, WARE.holz);
  }
  // Bretterstapel und Späne
  for (let i = 0; i < 14; i++) g.box(3.2, 0.1, 0.3, -103.4 + (i % 2) * 0.05, y + Math.floor(i / 4) * 0.12, 73.1 + (i % 4) * 0.34, [WARE.holz, 0xd29a30, 0xf2c65c][i % 3]!);
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, r = Math.sqrt(i) * 0.13;
    n.ball(0.05 + (i % 3) * 0.02, -108.7 + Math.cos(a) * r * 1.5, y + 0.03, 72.4 + Math.sin(a) * r, i % 2 ? 0xf2d080 : 0xe2b45a, { sy: 0.5 }, 5);
  }
  g.cyl(0.4, 0.3, 0.62, -106.6, y, 73.4, 0xb58a50, {}, 14);
  for (let i = 0; i < 6; i++) n.torus(0.1, 0.025, -106.8 + (i % 3) * 0.2, y + 0.66, 73.3 + Math.floor(i / 3) * 0.2, 0xf2d080, { rx: i, ry: i * 2 });
}

function sew2(g: Geo, n: Geo, glass: THREE.BufferGeometry[]): void {
  const y = FLOOR[2], x = -93;
  // Landeplatz für die Ballonfracht
  g.torus(0.72, 0.05, -96.4, y + BELT_H + 0.03, LINE_Z, 0xffe27a, { rx: HALF, glow: -0.5 });
  // Riesen-Nähmaschine
  g.box(3.2, 0.3, 1.1, x, y + 0.1, 69.5, 0x2d7d86, { snow: 1 });
  g.box(0.8, 2.3, 0.8, x + 1.1, y + 0.4, 69.4, 0x2d7d86, { snow: 1 });
  g.box(2.9, 0.75, 0.7, x + 0.1, y + 2.3, 69.6, 0x2d7d86, { snow: 1 });
  g.box(0.62, 0.95, 1.5, x - 0.9 + 0.9, y + 2.2, 70.4, 0x2d7d86, { snow: 1 });
  for (const [a, b] of [[-0.9, 2.62], [0, 2.62], [0.9, 2.62]] as const) g.ball(0.12, x + a, y + b, 69.97, 0xe8a0b0, { sz: 0.3 }, 10);
  n.torus(0.2, 0.02, x - 0.5, y + 2.66, 69.97, BRASS);
  for (const [i, c] of [WARE.band, 0x3f86d0, 0xf4cc3e].entries()) {
    g.cyl(0.03, 0.03, 0.5, x - 0.9 + i * 0.55, y + 3.05, 69.5, IRON, {}, 6);
    g.cyl(0.15, 0.17, 0.3, x - 0.9 + i * 0.55, y + 3.08, 69.5, c, {}, 12);
  }
  g.cone(0.13, 0.12, x - 0.5, y + 2.2, 70.35, BRASS, {}, 10);
  g.ball(0.07, x - 0.5, y + 2.18, 70.35, 0xffe2b0, { glow: -3, q: 7 }, 8);
  // Stopfmaschine: Glaszylinder voller Wolle
  const sx = -88.6;
  g.cyl(0.8, 0.9, 0.5, sx, y, 69, 0xc75c7a, { snow: 0.7 }, 20);
  g.cyl(0.78, 0.78, 0.18, sx, y + 2.7, 69, 0xc75c7a, { snow: 0.7 }, 20);
  g.cone(0.5, 0.5, sx, y + 2.88, 69, BRASS, { snow: 1 }, 18);
  glass.push(new THREE.CylinderGeometry(0.74, 0.74, 2.2, 24, 1, true).translate(sx, y + 1.6, 69).toNonIndexed());
  for (let i = 0; i < 16; i++) g.ball(0.24 + (i % 3) * 0.05, sx + Math.sin(i * 2.42) * 0.36, y + 0.7 + (i % 4) * 0.2, 69 + Math.cos(i * 2.42) * 0.36, [0xfff6ea, 0xf6dfe4, 0xf2e6c8][i % 3]!, SOFT, 9);
  g.beam([sx + 0.5, y + 2.9, 69.3], [sx + 0.55, y + 2.75, 70.6], 0.12, BRASS, { snow: 1 });
  // Stoffballen-Wand und Garnrollenregal
  for (let i = 0; i < 12; i++) g.cyl(0.17, 0.17, 2.4, -94.6 + (i % 6) * 0.38, y + 1.2 + Math.floor(i / 6) * 0.42 - 1.2 + 0.2, 65.5, [0xd8627e, 0xf2c14e, 0x6fb0c8, 0xa9713f, 0x86b070, 0xf4ead2][(i * 5) % 6]!, { rx: 0.05, ...SOFT }, 12);
  g.box(2.6, 0.1, 0.7, -93.6, y + 2.75, 65.4, OAK);
  shelf(g, -90, y + 1.4, 65.35, 3, 3, 0.6, 0.5, 0xb87a5a);
  for (let i = 0; i < 30; i++) n.cyl(0.09, 0.1, 0.3, -91.3 + (i % 10) * 0.29, y + 1.6 + Math.floor(i / 10) * 0.6, 65.42, RAINBOW[(i * 4) % 7]!, {}, 9);
  // Schneiderpuppe in Wichtelgröße, Knopfkiste, Teddy-Probesitz
  g.cyl(0.03, 0.03, 0.8, -95.2, y, 73.5, DARK, {}, 6);
  g.cone(0.28, 0.12, -95.2, y, 73.5, DARK, {}, 12);
  g.ball(0.28, -95.2, y + 0.98, 73.5, 0xe8c0b0, { sy: 1.35, ...SOFT }, 14);
  g.torus(0.25, 0.03, -95.2, y + 0.86, 73.5, WARE.band, { rx: HALF });
  g.box(1.1, 0.35, 0.6, -86, y, 73.6, 0xb87a5a);
  for (let i = 0; i < 26; i++) n.cyl(0.07, 0.07, 0.03, -86.45 + (i % 9) * 0.115, y + 0.35 + (i % 2) * 0.02, 73.42 + Math.floor(i / 9) * 0.17, RAINBOW[i % 7]!, { rx: (i % 3) * 0.2 }, 9);
  for (let i = 0; i < 3; i++) toy(n, 'teddy', -91.2 + i * 0.75, y, 73.7, 0.85, 0.2 - i * 0.2, 0);
  bunting(n, -97.6, -84, y + 3.6, 66.2);
}
function bunting(n: Geo, x0: number, x1: number, y: number, z: number): void {
  const k = Math.round((x1 - x0) / 0.55);
  for (let i = 0; i < k; i++) {
    const u = i / k, sag = Math.sin(((u * 3) % 1) * Math.PI) * 0.4;
    n.cone(0.17, 0.3, x0 + u * (x1 - x0), y - sag - 0.3, z, RAINBOW[i % 7]!, { rx: Math.PI, sz: 0.12 }, 4);
  }
}

export const TANKS = RAINBOW.slice(0, 6);
function paint2(g: Geo, n: Geo, glass: THREE.BufferGeometry[]): void {
  const y = FLOOR[2], x = -79.4;
  // Farbdusche: gläsernes Häuschen mit Regenbogentanks
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.14, 2.75, 0.14, x + a * 1.15, y, LINE_Z + b * 0.95, 0xe9eef0, { snow: 0.9 });
  g.box(2.6, 0.2, 2.2, x, y + 2.75, LINE_Z, 0xe9eef0, { snow: 0.9 });
  g.box(2.5, 0.1, 2.1, x, y, LINE_Z, 0x5f8f96);
  for (const b of [-1, 1]) glass.push(new THREE.BoxGeometry(2.16, 2, 0.03).translate(x, y + 1.75, LINE_Z + b * 0.95).toNonIndexed());
  TANKS.forEach((c, i) => {
    const tx = x - 1 + i * 0.4;
    g.cyl(0.17, 0.17, 0.75, tx, y + 3.05, LINE_Z - 0.1, c, { snow: 1 }, 14);
    g.ball(0.17, tx, y + 3.8, LINE_Z - 0.1, c, { snow: 1, sy: 0.6 }, 12);
    g.cyl(0.05, 0.05, 0.14, tx, y + 2.93, LINE_Z - 0.1, BRASS, {}, 8);
  });
  g.ball(0.3, x + 1.6, y + 0.3, 72.7, 0x4a90d8, { sy: 0.12 }, 14);
  // Malplatz
  const mx = -73.6;
  g.at(mx - 1.7, y, 69.2, 0.35, () => {
    for (const s of [-1, 1]) g.beam([s * 0.45, 0, 0.1], [s * 0.1, 1.9, -0.05], 0.035, 0xc79a5a);
    g.beam([0, 0, -0.5], [0, 1.8, -0.08], 0.035, 0xc79a5a);
    g.box(1.1, 0.85, 0.05, 0, 0.9, 0.05, 0xfffaf0, { rx: -0.1 });
    g.box(1.1, 0.06, 0.16, 0, 0.84, 0.1, 0xc79a5a);
  });
  // Das Bild darauf. Nahdetails haben ihren eigenen Rahmen.
  n.at(mx - 1.7, y, 69.2, 0.35, () => {
    n.ball(0.16, -0.2, 1.42, 0.1, 0xf4cc3e, { sz: 0.1 }, 12);
    n.box(0.9, 0.2, 0.02, 0, 0.98, 0.094, 0x7fb060, { rx: -0.1 });
    n.box(0.3, 0.26, 0.02, 0.2, 1.12, 0.1, RED, { rx: -0.1 });
    n.cone(0.24, 0.18, 0.2, 1.38, 0.07, 0x7a4a30, { sz: 0.08 }, 4);
  });
  // Regenbogenregal
  for (let r = 0; r < 3; r++) {
    g.box(6.2, 0.09, 0.5, -73.4, y + 1.35 + r * 0.75, 65.3, 0xf2f0ea);
    for (let i = 0; i < 14; i++) {
      const c = new THREE.Color().setHSL(i / 14, 0.68, 0.38 + r * 0.14).getHex();
      n.cyl(0.15, 0.15, 0.32, -76.2 + i * 0.43, y + 1.44 + r * 0.75, 65.35, 0xe9eef0, { snow: 0.9 }, 10);
      n.cyl(0.155, 0.155, 0.2, -76.2 + i * 0.43, y + 1.48 + r * 0.75, 65.35, c, {}, 10);
      if (!r) n.cyl(0.13, 0.13, 0.02, -76.2 + i * 0.43, y + 1.765, 65.35, c, { snow: 1 }, 10);
    }
  }
  // Kleckse auf dem Boden, Eimer, Pinselglas
  for (let i = 0; i < 22; i++) n.ball(0.08 + (i % 4) * 0.05, -77.6 + ((i * 37) % 80) * 0.1, y + 0.008, 72.1 + ((i * 53) % 20) * 0.11, RAINBOW[i % 7]!, { sy: 0.06 }, 9);
  for (let i = 0; i < 5; i++) {
    const bx = -76.7 + i * 0.62;
    g.cyl(0.22, 0.18, 0.36, bx, y, 73.7, 0xdfe5e8, { snow: 0.9 }, 14);
    g.cyl(0.2, 0.2, 0.02, bx, y + 0.35, 73.7, RAINBOW[i + 1]!, { snow: 1 }, 14);
    n.beam([bx + 0.05, y + 0.3, 73.7], [bx + 0.18, y + 0.75, 73.6], 0.022, 0xc79a5a);
  }
  g.box(1, 0.62, 0.7, -72.1, y, 68.7, 0xf2f0ea);
  g.cyl(0.13, 0.11, 0.26, -72.3, y + 0.62, 68.8, 0x9ec5ea, { snow: 1 }, 10);
  for (let i = 0; i < 5; i++) n.beam([-72.3, y + 0.75, 68.8], [-72.45 + i * 0.08, y + 1.2, 68.75 + (i % 2) * 0.12], 0.016, 0xd9ae5a);
  // Trockenleine mit bunten Musterdrachen
  for (let i = 0; i < 4; i++) {
    const f = new Geo();
    TOY_SHAPES['drachen:form']!(f);
    n.add(f.build(), -76 + i * 1.5, y + 3.35, 67.4, 0.9, 0.9, 0.9, RAINBOW[(i * 2 + 1) % 7]!, { rz: 0.12 - i * 0.07 });
  }
  g.beam([-77, y + 4.14, 67.4], [-70.6, y + 4.14, 67.4], 0.012, 0x4a4a50);
}

/* ---------------------------------------------------------------- 1. Etage */

/** Räderwerk an der Rückwand: Mittelpunkt und Zähnezahl, jedes greift ins vorige. */
export type Wheel = { x: number; y: number; z: number; teeth: number; ratio: number; phase: number; color: number; hub: number };
export const TRAIN: Wheel[] = (() => {
  const spec: [number, number, number, number][] = [[22, 0, 0xd8a94a, 0x8a3a2c], [10, 0.48, 0xc07a46, 0x3f6f78], [18, -0.79, 0x5fa39a, 0xd8a94a], [9, -0.5, 0xe2cfa4, 0x8a3a2c], [20, 0.59, 0xb5563c, 0xe2cfa4], [11, 0.5, 0xd8a94a, 0x3f6f78]];
  const out: Wheel[] = [];
  spec.forEach(([teeth, phi, color, hub], i) => {
    if (!i) {
      out.push({ x: -111.75, y: FLOOR[1] + 2.45, z: Z0 + 0.45, teeth, ratio: 1, phase: 0, color, hub });
      return;
    }
    const a = out[i - 1]!, d = pitch(a.teeth) + pitch(teeth);
    // Zahn auf Lücke: θ₂ = φ + π + π/z₂ − (θ₁ − φ)·z₁/z₂
    out.push({ x: a.x + Math.cos(phi) * d, y: a.y + Math.sin(phi) * d, z: a.z, teeth, ratio: (-a.ratio * a.teeth) / teeth, phase: phi + Math.PI + Math.PI / teeth - ((a.phase - phi) * a.teeth) / teeth, color, hub });
  });
  return out;
})();
function gears1(g: Geo, n: Geo): void {
  const y = FLOOR[1];
  for (const w of TRAIN) {
    g.cyl(0.1, 0.1, 0.6, w.x, w.y - 0.3, w.z - 0.2, IRON, { rx: HALF }, 10);
    n.box(0.5, 0.5, 0.06, w.x, w.y - 0.25, Z0 + 0.06, IRON, { rz: HALF / 2 });
  }
  // Transmissionswelle hinauf zur Holzwerkstatt und hinab zum Kessel
  g.box(1, 0.3, 1, -112.6, y, 70, IRON);
  // Schalttafel mit Lämpchen und Hebeln
  g.box(2.6, 1.2, 0.6, -107.4, y, 73.2, 0xa83f32, { snow: 0.4 });
  g.box(2.62, 0.7, 0.08, -107.4, y + 1.1, 73, 0xc25a44, { rx: -0.5, snow: 0.4 });
  g.box(2.72, 0.09, 0.7, -107.4, y + 0.06, 73.2, BRASS);
  g.box(2.72, 0.07, 0.66, -107.4, y + 1.0, 73.2, BRASS);
  for (const [i, x] of [-108.2, -107.4, -106.6].entries()) {
    g.cyl(0.25, 0.25, 0.05, x, y + 0.55, 73.52, BRASS, { rx: HALF }, 16);
    g.cyl(0.2, 0.2, 0.06, x, y + 0.55, 73.525, 0xfffaf0, { rx: HALF, snow: 0.3 }, 16);
    n.box(0.025, 0.17, 0.02, x, y + 0.55, 73.57, RED, { rz: [0.7, -0.4, 0.1][i]! });
  }
  for (let i = 0; i < 8; i++) n.ball(0.07, -108.4 + i * 0.29, y + 1.45, 73.05, RAINBOW[i % 7]!, { glow: -1.1 }, 8);
  for (let i = 0; i < 4; i++) {
    n.beam([-108.3 + i * 0.6, y + 1.18, 73.4], [-108.3 + i * 0.6 + (i % 2 ? 0.1 : -0.1), y + 1.5, 73.5], 0.025, IRON);
    n.ball(0.06, -108.3 + i * 0.6 + (i % 2 ? 0.1 : -0.1), y + 1.52, 73.5, RED, {}, 8);
  }
  armchair(g, -103, y, 70.4, -0.5, 0x9a5a3a);
  g.box(0.7, 0.6, 0.6, -101.8, y, 72.6, OAK);
  for (let i = 0; i < 4; i++) n.cyl(0.09, 0.1, 0.26, -102 + i * 0.16, y + 0.6, 72.5 + (i % 2) * 0.2, i % 2 ? 0xd8953a : 0x4f86a8, { snow: 1 }, 9);
  // Grubenlampe auf der Kiste: Hier wird auch nachts geölt.
  g.cyl(0.09, 0.09, 0.2, -101.62, y + 0.64, 72.8, 0xffc25a, { glow: -2.4 }, 9);
  for (const h of [0.6, 0.84]) g.cyl(0.12, 0.12, 0.05, -101.62, y + h, 72.8, IRON, {}, 9);
  n.torus(0.09, 0.012, -101.62, y + 0.97, 72.8, IRON);
  // Ölstandsgläser und Regal an der Rückwand
  g.box(2.2, 0.08, 0.42, -102.6, y + 2.5, 65.28, OAK);
  for (let i = 0; i < 6; i++) {
    g.cyl(0.12, 0.13, 0.28 + (i % 3) * 0.08, -103.5 + i * 0.36, y + 2.58, 65.3, [RED, 0xd8953a, 0x4f86a8][i % 3]!, { snow: 0.5 }, 10);
    n.cyl(0.05, 0.05, 0.07, -103.5 + i * 0.36, y + 2.86 + (i % 3) * 0.08, 65.3, BRASS, {}, 7);
  }
  // Ersatzräder lehnen an der Wand
  for (const [x, r, c] of [[-113.2, 0.5, COPPER], [-112.5, 0.36, BRASS]] as const) {
    g.torus(r, r * 0.16, x, y + r, 73.7, c, { rx: -0.3, snow: 0.8 });
    g.box(r * 2, 0.08, 0.08, x, y + r - 0.04, 73.7, c);
  }
}
function lift(g: Geo, n: Geo): void {
  const [x, z] = LIFT, y0 = FLOOR[0], y1 = 4.4;
  for (const a of [-0.78, 0.78]) for (const b of [-0.72]) {
    g.box(0.12, y1 - y0, 0.12, x + a, y0, z + b, 0xd8a94a, { snow: 0.8 });
    for (let y = y0 + 0.3; y < y1; y += 0.5) n.box(0.16, 0.05, 0.16, x + a, y, z + b, 0x8a6a2a);
  }
  for (const a of [-0.78, 0.78]) g.box(0.1, y1 - y0, 0.1, x + a, y0, z + 0.72, 0xd8a94a, { snow: 0.8 });
  g.box(2, 0.2, 1.9, x, y1, z, IRON);
  g.box(0.3, 0.35, 0.3, x - 1.1, y0, 71.9 + 1, RED);
  n.ball(0.12, x - 1.1, y0 + 0.45, 72.9, 0x7cff9a, { glow: -1.6 }, 10);
  // Schild: Pfeil nach oben
  g.box(1.3, 1, 0.08, x, y0 + 3.4, 73.6, CREAM);
  g.box(0.2, 0.42, 0.1, x, y0 + 3.5, 73.6, 0x3f9a5c);
  g.cone(0.32, 0.34, x, y0 + 3.9, 73.6, 0x3f9a5c, { sz: 0.2 }, 4);
}
function dorm1(g: Geo, n: Geo): void {
  const y = FLOOR[1];
  const Q = [0xb5463c, 0x4a78b0, 0x4f9a6a, 0xd8a03e, 0x8a62b0];
  for (let c = 0; c < 5; c++) {
    const x = bed(c)[0];
    for (let t = 0; t < 3; t++) {
      const b = bed(c + t * 5);
      g.box(1.84, 0.12, 1.05, x, b[1] - 0.16, b[2], OAK);
      g.box(1.78, 0.16, 0.98, x, b[1] - 0.05, b[2], 0xf2ead8, SOFT);
      polster(g, 0.46, 0.17, 0.72, x - 0.62, b[1] + 0.1, b[2], 0xffffff, SOFT);
      g.box(1.86, 0.26, 0.06, x, b[1] - 0.2, b[2] + 0.53, Q[(c + t * 2) % 5]!);
      polster(n, 0.62, 0.09, 0.98, x + 0.54, b[1] + 0.1, b[2], Q[(c + t * 2) % 5]!, SOFT);
      n.box(0.12, 0.13, 0.02, x + 0.3, b[1] - 0.14, b[2] + 0.57, 0xffe27a, { rz: HALF / 2 });
    }
  }
  for (let c = 0; c <= 5; c++) for (const z of [65.5, 66.52]) g.box(0.11, 3.75, 0.11, bed(0)[0] - 0.99 + c * 1.98, y, z, DARK);
  // Mond und Sterne
  g.add(moonGeo, -90.8, y + 3.6, 69.6, 0.62, 0.62, 0.62, 0xffe9a8, { glow: -1.5 });
  g.beam([-90.8, y + 4.2, 69.6], [-90.8, y + 4.65, 69.6], 0.01, 0x2a2a2e);
  for (let i = 0; i < 16; i++) {
    const x = -97 + ((i * 29) % 100) * 0.115, z = 67.4 + ((i * 17) % 60) * 0.1, l = 0.3 + (i % 4) * 0.16;
    n.beam([x, y + 4.65, z], [x, y + 4.65 - l, z], 0.006, 0x2a2a2e);
    n.ball(0.055, x, y + 4.6 - l, z, 0xffefb0, { glow: -1.6 }, 6);
    n.box(0.14, 0.14, 0.02, x, y + 4.53 - l, z, 0xffefb0, { glow: -1.1, rz: HALF / 2 });
  }
  // Teppich, Pantoffeln, Kommode, Nachttopf mit Blume
  g.cyl(2.3, 2.3, 0.03, -92.8, y, 71.2, 0x7a4a78, SOFT, 32);
  g.cyl(1.8, 1.8, 0.035, -92.8, y, 71.2, 0xc98a9a, SOFT, 32);
  g.cyl(1.1, 1.1, 0.04, -92.8, y, 71.2, 0xf2dcc0, SOFT, 32);
  for (let i = 0; i < 8; i++) for (const s of [-0.09, 0.09]) n.ball(0.09, -96.6 + i * 1.15 + s, y + 0.05, 67.25 - (i % 2) * 0.08, RAINBOW[(i * 3) % 7]!, { sy: 0.6, sz: 1.5 }, 8);
  g.box(1.5, 0.95, 0.7, -96.9, y, 72.9, 0x8f9fd0);
  for (let i = 0; i < 3; i++) {
    n.box(1.36, 0.25, 0.03, -96.9, y + 0.07 + i * 0.29, 73.26, 0xa9b8e2);
    n.ball(0.04, -96.9, y + 0.2 + i * 0.29, 73.29, BRASS, {}, 7);
  }
  toy(g, 'teddy', -97.2, y + 0.95, 72.9, 0.7, 0.3, 0);
  g.cyl(0.14, 0.11, 0.22, -96.4, y + 0.95, 72.9, COPPER, {}, 10);
  for (let i = 0; i < 4; i++) n.ball(0.075, -96.48 + (i % 2) * 0.15, y + 1.3 + (i > 1 ? 0.12 : 0), 72.9, i % 2 ? 0xe58ab0 : 0xf4cc3e, {}, 7);
}
const moonGeo = (() => {
  const s = new THREE.Shape();
  s.absarc(0, 0, 1, 0.9, TAU - 0.9, false);
  s.absarc(0.62, 0, 0.785, TAU - 1.53, 1.53, true);
  return new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false, curveSegments: 20 });
})();

function cocoa1(g: Geo, n: Geo): void {
  const y = FLOOR[1];
  // Kakaokessel auf dem Kachelofen
  const kx = -78.4;
  g.box(2.4, 1.05, 1.5, kx, y, 66.4, 0x3f8078, { snow: 0.7 });
  for (let i = 0; i < 12; i++) n.box(0.34, 0.42, 0.03, kx - 1 + (i % 6) * 0.4, y + 0.08 + Math.floor(i / 6) * 0.47, 67.15, i % 2 ? 0x5fa39a : 0xd9ece4, { snow: 0.9 });
  g.box(0.62, 0.42, 0.05, kx, y + 0.3, 67.18, 0xff7a2c, { glow: -1.6 });
  g.box(0.78, 0.07, 0.12, kx, y + 0.72, 67.2, IRON);
  g.box(2.6, 0.12, 1.65, kx, y + 1.05, 66.4, IRON, { snow: 0.7 });
  g.ball(0.72, kx, y + 1.72, 66.5, COPPER, { sy: 0.9, snow: 1 }, 20);
  g.cyl(0.6, 0.62, 0.18, kx, y + 2.1, 66.5, COPPER, { snow: 1 }, 20);
  g.cyl(0.54, 0.54, 0.05, kx, y + 2.25, 66.5, 0x6b3f26, { snow: 0.8 }, 20);
  g.cyl(0.16, 0.16, 2.2, kx - 0.95, y + 1.17, 65.6, IRON, {}, 10);
  g.cone(1.1, 0.6, kx, y + 3.7, 66.3, 0x3f8078, { snow: 0.6 }, 18);
  g.beam([kx + 0.5, y + 1.55, 67], [kx + 0.62, y + 1.5, 67.35], 0.07, BRASS, { snow: 1 });
  g.box(0.5, 0.1, 0.12, COCOA_BELL[0], COCOA_BELL[1] + 0.3, COCOA_BELL[2], DARK);
  g.cyl(0.02, 0.02, 0.34, COCOA_BELL[0], COCOA_BELL[1], COCOA_BELL[2], IRON);
  // Tisch mit Keksen
  g.cyl(0.95, 0.95, 0.08, -82, y + 0.66, 71.6, 0xd9ae72, {}, 26);
  g.cyl(0.1, 0.3, 0.66, -82, y, 71.6, OAK, {}, 12);
  g.cyl(0.36, 0.3, 0.05, -82, y + 0.74, 71.6, 0xffffff, { snow: 0.9 }, 16);
  for (let i = 0; i < 9; i++) n.ball(0.085, -82 + Math.sin(i * 2.2) * 0.18, y + 0.82 + Math.floor(i / 6) * 0.05, 71.6 + Math.cos(i * 2.2) * 0.18, i % 3 ? 0xb87a40 : 0xe0b070, { sy: 0.45 }, 8);
  for (const [x, z, c] of [[-82.5, 71.9, RED], [-81.5, 71.3, 0x4a90d8], [-81.6, 72.05, 0x3f9a5c]] as const) {
    n.cyl(0.075, 0.065, 0.14, x, y + 0.74, z, c, { snow: 0.9 }, 11);
    n.cyl(0.063, 0.063, 0.02, x, y + 0.865, z, 0x6b3f26, {}, 10);
  }
  for (const [x, z] of SEATS) stool(g, x, y, z, 0xc75c4a);
  // Becherbord
  for (let r = 0; r < 2; r++) {
    g.box(3.6, 0.08, 0.42, -82.2, y + 1.75 + r * 0.62, 65.25, OAK);
    for (let i = 0; i < 9; i++) {
      n.cyl(0.11, 0.095, 0.2, -83.8 + i * 0.4, y + 1.83 + r * 0.62, 65.3, RAINBOW[(i + r * 3) % 7]!, { snow: 0.9 }, 10);
      n.torus(0.055, 0.017, -83.66 + i * 0.4, y + 1.93 + r * 0.62, 65.3, RAINBOW[(i + r * 3) % 7]!);
    }
  }
  g.box(3.4, 0.9, 0.8, -82.2, y, 65.6, 0x4f8078, { stuff: 'latten' });
  g.box(3.6, 0.09, 0.95, -82.2, y + 0.9, 65.65, 0xf2e0c0);
  for (let i = 0; i < 4; i++) n.box(0.72, 0.62, 0.03, -83.4 + i * 0.82, y + 0.14, 66.01, 0xe0cfa2);
  // Kuchen, Kakaodose, Lebkuchenherz
  g.cyl(0.3, 0.3, 0.26, -83.3, y + 0.99, 65.7, 0x8a4a2c, {}, 16);
  g.cyl(0.31, 0.31, 0.06, -83.3, y + 1.24, 65.7, 0xffffff, {}, 16);
  n.ball(0.05, -83.3, y + 1.34, 65.7, 0xd42f2a, {}, 7);
  for (let i = 0; i < 3; i++) g.cyl(0.14, 0.14, 0.34, -82.4 + i * 0.36, y + 0.99, 65.6, [0x6b3f26, 0xf4cc3e, 0x3f8078][i]!, { snow: 0.7 }, 12);
  armchair(g, -77.2, y, 70.9, -0.6, 0xb5463c);
  // Helle Decke über der Lehne: Davor heben sich die Köchin und der Teddy ab, sonst säßen beide Rot auf Rot.
  g.at(-77.2, y, 70.9, -0.6, () => polster(g, 0.98, 0.66, 0.3, 0, 0.44, -0.42, 0xf3e6c8, { rx: -0.12, ...SOFT }));
  n.ball(0.22, -76.2, y + 0.12, 72, 0xe58ab0, {}, 12);
  for (let i = 0; i < 3; i++) n.torus(0.21, 0.012, -76.2, y + 0.12, 72, 0xf2b8d0, { rx: i, ry: i * 1.3 });
}

/** Murmelbahn: Zickzack an der Rückwand, rechts hebt ein Schaufelrad die Murmeln wieder hinauf. */
export const MARBLE: readonly (readonly [number, number])[] = (() => {
  const y = FLOOR[1], p: [number, number][] = [];
  const L = -75.4, R = -70.4;
  for (let i = 0; i < 5; i++) {
    const a = i % 2 ? L : R, b = i % 2 ? R - 0.7 : L + 0.7, t = y + 4 - i * 0.68;
    p.push([a + (i ? 0 : 0.5), t], [b, t - 0.42]);
  }
  return p;
})();
export const MARBLE_Z = 66.3;
export const LIFTWHEEL = { x: -69.4, y0: FLOOR[1] + 0.75, y1: FLOOR[1] + 4.15 };
function marbles1(g: Geo, n: Geo): void {
  const y = FLOOR[1];
  for (let i = 0; i < 5; i++) {
    const a = MARBLE[i * 2]!, b = MARBLE[i * 2 + 1]!, c = RAINBOW[i]!;
    for (const s of [-1, 1]) g.beam([a[0], a[1] - 0.12, MARBLE_Z + s * 0.16], [b[0], b[1] - 0.12, MARBLE_Z + s * 0.16], 0.045, c, { snow: 0.7 });
    for (let k = 0; k <= 10; k++) {
      const u = k / 10, x = a[0] + (b[0] - a[0]) * u, yy = a[1] + (b[1] - a[1]) * u - 0.17;
      n.box(0.07, 0.04, 0.4, x, yy, MARBLE_Z, 0xe2cfa4);
      if (k % 5 === 0) g.box(0.08, yy - y, 0.08, x, y, MARBLE_Z - 0.24, OAK);
    }
  }
  // Rückleitung unten zum Hebewerk
  const e = MARBLE[MARBLE.length - 1]!;
  for (const s of [-1, 1]) g.beam([e[0], e[1] - 0.5, MARBLE_Z + s * 0.16], [LIFTWHEEL.x, LIFTWHEEL.y0 - 0.16, MARBLE_Z + s * 0.16], 0.045, 0xf4ead2);
  for (const s of [-1, 1]) g.box(0.1, 4.45, 0.1, LIFTWHEEL.x + s * 0.42, y, MARBLE_Z, 0xd8a94a, { snow: 0.8 });
  // Sitzstufen und Sitzsäcke
  g.box(4.4, 0.24, 0.9, -72.9, y, 72.6, 0x9a80c4);
  for (const [i, x] of [-74.6, -73.2, -71.8].entries()) g.ball(0.42, x, y + 0.42, 72.6, [0xf4cc3e, 0x56a85a, 0xee8a34][i]!, { sy: 0.62, ...SOFT }, 14);
  // Schale voller Murmeln
  g.cyl(0.42, 0.28, 0.3, -69.4, y, 72.4, 0x4a90d8, { snow: 0.9 }, 16);
  for (let i = 0; i < 14; i++) n.ball(0.09, -69.4 + Math.sin(i * 2.4) * 0.09 * Math.sqrt(i), y + 0.32, 72.4 + Math.cos(i * 2.4) * 0.09 * Math.sqrt(i), RAINBOW[i % 7]!, { snow: 1 }, 8);
  bunting(n, -76, -69, y + 4.5, 69.4);
}

/* --------------------------------------------------------------- Erdgeschoss */

export const FLY = { x: -112.4, y: FLOOR[0] + 1.9, z: 68.4, r: 1.3 };
export const STACK: readonly [number, number] = [-109, 66.2];
function boiler0(g: Geo, n: Geo): void {
  const y = FLOOR[0], x = -108.6, z = 67.2;
  // Liegender Kessel
  g.cyl(1.45, 1.45, 4.4, x, y + 1.95 - 2.2, z, 0xb5463c, { rz: HALF, snow: 0.7, stuff: 'metall' }, 30);
  for (const d of [-2, -0.7, 0.7, 2]) g.cyl(1.49, 1.49, 0.16, x + d, y + 1.95 - 0.08, z, BRASS, { rz: HALF, snow: 1 }, 30);
  for (const s of [-1, 1]) g.cyl(1.3, 1.3, 0.2, x + s * 2.22, y + 1.85, z, 0x8a2f28, { rz: HALF, snow: 0.8 }, 26);
  for (const d of [-1.5, 1.4]) g.box(0.6, 0.8, 1.9, x + d, y, z, 0x4a4440);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 14; i++) n.ball(0.04, x - 2 + [0, 1.3, 2.7, 4][k]!, y + 1.95 + Math.cos((i / 14) * TAU) * 1.5, z + Math.sin((i / 14) * TAU) * 1.5, 0xf2d690, { snow: 1 }, 5);
  // Feuerbüchse mit Herzfenster
  g.box(1.6, 1.9, 1.6, -106.6, y, 69, 0x4a4440);
  g.box(1.75, 0.16, 1.75, -106.6, y + 1.9, 69, BRASS, { snow: 1 });
  g.box(0.06, 0.85, 0.9, -105.78, y + 0.4, 69.1, 0xff8a34, { glow: -2.1 });
  g.box(0.7, 0.66, 0.06, -106.6, y + 0.6, 69.82, 0xff8a34, { glow: -1.8 });
  for (const s of [-0.2, 0, 0.2]) g.box(0.05, 0.7, 0.08, -106.6 + s, y + 0.58, 69.84, 0x35302d);
  for (const s of [-0.38, 0.38]) g.box(0.1, 0.86, 0.1, -106.6 + s, y + 0.5, 69.84, BRASS, { snow: 1 });
  for (const s of [0.5, 1.28]) g.box(0.86, 0.1, 0.1, -106.6, y + s, 69.84, BRASS, { snow: 1 });
  // Kohlen, Druckanzeigen, Rohre
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4, r = Math.sqrt(i) * 0.15;
    g.ball(0.17 + (i % 3) * 0.04, -103 + Math.cos(a) * r, y + Math.max(0.08, 0.55 - r * 0.62), 70.4 + Math.sin(a) * r * 0.8, i % 3 ? 0x2f2c2b : 0x45403d, { snow: 0.5 }, 6);
  }
  g.cyl(0.42, 0.42, 0.1, -110.6, y + 2.75, 68.75, BRASS, { rx: HALF, snow: 1 }, 20);
  g.cyl(0.35, 0.35, 0.12, -110.6, y + 2.74, 68.77, 0xfffaf0, { rx: HALF }, 20);
  for (let i = 0; i < 7; i++) n.box(0.03, 0.09, 0.02, -110.6 + Math.sin(-2 + i * 0.66) * 0.28, y + 2.76 + Math.cos(-2 + i * 0.66) * 0.28, 68.85, i > 4 ? RED : 0x3a7a4a, { rz: 2 - i * 0.66 });
  const pipe = (pts: number[][], r: number, c: number) => {
    for (let i = 1; i < pts.length; i++) {
      g.beam(pts[i - 1]!, pts[i]!, r, c, { snow: 1 });
      g.ball(r * 1.25, ...(pts[i]! as [number, number, number]), c, { snow: 1 }, 10);
    }
  };
  pipe([[STACK[0], y + 3.3, STACK[1]], [STACK[0], y + 4.9, STACK[1]]], 0.3, IRON);
  pipe([[-107.4, y + 3.3, 67.6], [-107.4, y + 4.3, 68], [-103, y + 4.3, 68], [-103, y + 4.3, 65.6], [-103, y + 4.8, 65.6]], 0.12, COPPER);
  pipe([[-110, y + 3.2, 67.8], [-110, y + 3.9, 68.4], [-112.6, y + 3.9, 68.4], [-112.6, y + 3.3, 68.9]], 0.1, BRASS);
  // Dampfpfeifen
  for (let i = 0; i < 3; i++) {
    g.cyl(0.09, 0.09, 0.4 + i * 0.14, -108.6 + i * 0.28, y + 3.35, 68.1, BRASS, { snow: 1 }, 10);
    g.cyl(0.12, 0.12, 0.05, -108.6 + i * 0.28, y + 3.75 + i * 0.14, 68.1, BRASS, { snow: 1 }, 10);
  }
  g.box(0.5, 1, 0.6, FLY.x + 0.1, y, FLY.z - 0.35, IRON);
  armchair(g, -112.4, y, 69.4 + 1.6, 0.7, 0x5a7a58);
  armchair(g, -112.4, y, 69.35, 0.7, 0x5a7a58);
  g.box(1.1, 0.75, 0.6, -110.4, y, 73.3, OAK);
  n.cyl(0.1, 0.09, 0.18, -110.6, y + 0.75, 73.3, 0x4a90d8, { snow: 0.9 }, 10);
  n.box(0.4, 0.2, 0.26, -110.1, y + 0.75, 73.3, RED);
}
function bow0(g: Geo, n: Geo): void {
  const y = FLOOR[0], x = -89;
  // Schleifenmaschine: Sockel und Bogen, der Ring selbst dreht sich
  g.box(1.9, 0.5, 0.6, x, y, 70.1, 0x8a62b0);
  for (const s of [-1, 1]) g.box(0.3, 2.6, 0.34, x + s * 1.35, y, 69.8, 0x8a62b0, { snow: 0.7 });
  g.box(3, 0.34, 0.4, x, y + 2.55, 69.8, 0x8a62b0, { snow: 0.7 });
  g.cyl(0.4, 0.4, 0.5, x, y + 2.95 - 0.2, 69.8, 0xf4cc3e, { rx: HALF }, 20);
  // Bandrollenwand
  for (let i = 0; i < 12; i++) {
    const rx = -92.2 + (i % 6) * 0.86, ry = y + 1.95 + Math.floor(i / 6) * 0.95, c = i % 2 ? 0xf2c14e : WARE.band;
    g.cyl(0.33, 0.33, 0.24, rx, ry - 0.12, 65.35, c, { rx: HALF, snow: 0.5 }, 18);
    g.cyl(0.1, 0.1, 0.28, rx, ry - 0.14, 65.35, OAK, { rx: HALF }, 10);
    n.box(0.18, 0.5 + (i % 3) * 0.15, 0.02, rx + 0.3, ry - 0.54 - (i % 3) * 0.15, 65.4, c);
  }
  g.box(5.4, 0.1, 0.4, -90.05, y + 1.4, 65.25, OAK);
  // Waage mit Zeiger und Stempelpresse
  const sx = -93.6;
  g.box(1.5, 0.36, 0.5, sx, y, 70.05, 0x3f8078);
  g.box(0.5, 1.9, 0.4, sx - 0.95, y, 69.7, 0x3f8078, { snow: 0.6 });
  g.cyl(0.55, 0.55, 0.16, sx - 0.95, y + 2.1, 69.8, BRASS, { rx: HALF, snow: 1 }, 24);
  g.cyl(0.47, 0.47, 0.18, sx - 0.95, y + 2.09, 69.82, 0xfffaf0, { rx: HALF }, 24);
  for (let i = 0; i < 9; i++) n.box(0.03, 0.1, 0.02, sx - 0.95 + Math.sin((i - 4) * 0.5) * 0.38, y + 2.13 + Math.cos((i - 4) * 0.5) * 0.38, 69.92, 0x3a2a20, { rz: -(i - 4) * 0.5 });
  // Missglückte Schleifen als Sammlung
  for (let i = 0; i < 3; i++) {
    const f = new Geo();
    TOY_SHAPES.schleife!(f);
    n.add(f.build(), -95.8 + i * 0.2, y + 0.1 + i * 0.05, 73.5 - i * 0.3, 1.5 + i * 0.5, 1.5 + i * 0.3, 1.5, [WARE.band, 0xf4cc3e, 0x56a85a][i]!, { ry: i, rz: 0.2 * i });
  }
  // Fertige Musterpäckchen
  for (const [i, [px, pz, s]] of ([[-96.8, 72.6, 0.8], [-97, 73.6, 0.6], [-91.4, 73.95, 0.7], [-90.6, 74.05, 0.5]] as const).entries()) {
    g.box(s, s * 0.85, s, px, y, pz, RAINBOW[(i * 2 + 2) % 7]!, { ry: 0.2 * i, snow: 0.4 });
    g.box(s * 1.03, s * 0.88, s * 0.18, px, y, pz, WARE.band, { ry: 0.2 * i });
    g.box(s * 0.18, s * 0.88, s * 1.03, px, y, pz, WARE.band, { ry: 0.2 * i });
  }
}
function pack0(g: Geo, n: Geo): void {
  const y = FLOOR[0], x = -83;
  // Packmaschine: Turm mit Trichter, aus dem der Deckel kommt
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.2, 2.4, 0.2, x + a * 1.1, y, LINE_Z + b * 0.92, 0xf2c14e, { snow: 0.7 });
  // Rahmen statt Deckel: Durch die Öffnung kommt der Karton
  for (const s of [-1, 1]) {
    g.box(2.7, 1.45, 0.34, x, y + 2.4, LINE_Z + s * 0.85, 0x2f66a3, { snow: 0.7 });
    g.box(0.44, 1.45, 1.4, x + s * 1.12, y + 2.4, LINE_Z, 0x2f66a3, { snow: 0.7 });
  }
  g.box(2.9, 0.16, 2.2, x, y + 3.85, LINE_Z, 0xf2c14e, { snow: 0.9 });
  g.cyl(0.6, 0.3, 0.5, x, y + 4.0, LINE_Z, 0xf2c14e, { snow: 0.9 }, 4);
  // Freundliches Gesicht
  for (const s of [-1, 1]) {
    g.cyl(0.24, 0.24, 0.08, x + s * 0.5, y + 3.2, 72.04, 0xffffff, { rx: HALF, glow: -0.5 }, 18);
    g.ball(0.1, x + s * 0.5, y + 3.24, 72.1, 0x241a16, { snow: 1 }, 10);
  }
  for (let i = -4; i <= 4; i++) g.box(0.13, 0.08, 0.06, x + i * 0.11, y + 2.6 + i * i * 0.014, 72.04, 0xf2c14e, { rz: i * 0.12 });
  // Papierrollen in Blau und Bunt
  for (let i = 0; i < 8; i++) g.cyl(0.18, 0.18, 1.5 + (i % 3) * 0.2, -80.6 + (i % 4) * 0.38, y + 0.1, 65.6 + Math.floor(i / 4) * 0.4, [WARE.papier, 0x7fb0e6, 0xf4ead2, WARE.papier][i % 4]!, { rx: -0.08 }, 12);
  g.box(1.8, 0.5, 1, -80, y, 65.8, OAK);
  // Packtisch vorn mit Papierbögen
  g.box(2, 0.1, 0.9, -81.2, y + 0.62, 73.6, 0xd9ae72);
  for (const s of [-0.85, 0.85]) g.box(0.12, 0.62, 0.7, -81.2 + s, y, 73.6, OAK);
  n.box(0.9, 0.02, 0.6, -81.5, y + 0.73, 73.6, WARE.papier, { ry: 0.15 });
  n.box(0.7, 0.02, 0.5, -80.9, y + 0.75, 73.6, 0xf2b8c8, { ry: -0.3 });
  for (const s of [-1, 1]) n.torus(0.06, 0.015, -80.6 + s * 0.06, y + 0.78, 73.85, RED, { rx: HALF });
  // Zeitungsstapel für den Notfall
  for (let i = 0; i < 7; i++) g.box(0.8, 0.07, 0.6, -85.3, y + i * 0.075, 73.5, i % 2 ? 0xd9d5ca : 0xc2beb2, { ry: ((i * 7) % 5) * 0.04 });
}
/** Emailleschild an zwei Ketten vor der Rückwand. `draw` malt um die Schildmitte, flach auf z = 0. */
function plate(g: Geo, x: number, y: number, drop: number, c: number, draw: (g: Geo) => void, w = 1.55): void {
  const h = w * 0.84, size = w / 1.55;
  const z = Z0 + 0.42;
  g.box(w, h, 0.06, x, y - h / 2, z, c, { snow: 0.6 });
  g.box(w - 0.14, h - 0.14, 0.06, x, y - h / 2 + 0.07, z + 0.009, 0xfffaf0, { snow: 0.6 });
  for (const s of [-1, 1]) {
    for (let k = 0; k * 0.12 < drop; k++) g.torus(0.045, 0.012, x + s * (w / 2 - 0.16), y + h / 2 + 0.05 + k * 0.12, z, BRASS, { ry: k % 2 ? HALF : 0 });
    g.ball(0.035, x + s * (w / 2 - 0.16), y + h / 2 - 0.07, z + 0.05, BRASS, {}, 7);
  }
  g.at(x, y, z + 0.045, 0, () => draw(g), size);
}
/** Was in diesem Raum mit dem Geschenk geschieht, als Bild. Prüfung und Aufzug haben ihre Tafel schon. */
function signs(g: Geo): void {
  const flat = { snow: 0.4 } as const;
  // Wunschbrief mit Herz
  plate(g, -75.05, FLOOR[3] + 2.95, 0.95, 0xc23a30, (o) => {
    o.box(1, 0.66, 0.03, 0, -0.33, 0, 0xf2d9a4, flat);
    for (const s of [-1, 1]) o.box(0.62, 0.035, 0.03, s * 0.25, 0.1, 0.018, 0xa9834c, { rz: s * 0.6, ...flat });
    for (const s of [-1, 1]) o.ball(0.11, s * 0.075, 0, 0.03, RED, { sz: 0.25, ...flat }, 12);
    o.cone(0.165, 0.2, 0, -0.21, 0.03, RED, { rx: Math.PI, sz: 0.2, ...flat }, 14);
  });
  // Sägeblatt
  plate(g, -99.2, FLOOR[2] + 2.6, 1.1, 0x3d7a5a, (o) => {
    o.cyl(0.4, 0.4, 0.03, 0, 0, 0, 0x8f9aa3, { rx: HALF, ...flat }, 24);
    for (let i = 0; i < 14; i++) o.cone(0.075, 0.14, Math.sin((i / 14) * TAU) * 0.43, Math.cos((i / 14) * TAU) * 0.43 - 0.07, 0.015, 0x8f9aa3, { rz: -(i / 14) * TAU + 0.3, sz: 0.2, ...flat }, 4);
    o.cyl(0.13, 0.13, 0.05, 0, 0, 0, RED, { rx: HALF, ...flat }, 14);
  }, 1.7);
  // Nadel mit Faden und Knopf
  plate(g, -87.1, FLOOR[2] + 2.7, 0.95, 0xc75c7a, (o) => {
    o.beam([-0.42, -0.4, 0.01], [0.36, 0.38, 0.01], 0.032, 0x77828c, flat);
    o.torus(0.075, 0.022, 0.41, 0.43, 0.01, 0x77828c, flat);
    let q: readonly number[] = [0.41, 0.43, 0.03];
    for (let i = 1; i <= 14; i++) {
      const u = i / 14, e = [0.41 - u * 0.86, 0.43 - Math.sin(u * 9) * 0.13 - u * 0.12, 0.03];
      o.beam(q, e, 0.02, RED, flat);
      q = e;
    }
    o.cyl(0.19, 0.19, 0.04, 0.3, -0.26, 0, 0x4a90d8, { rx: HALF, ...flat }, 18);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) o.ball(0.032, 0.3 + a * 0.06, -0.26 + b * 0.06, 0.04, 0x1f3f66, { sz: 0.4, ...flat }, 6);
  }, 1.75);
  // Farbtopf mit Pinsel
  plate(g, -82.1, FLOOR[2] + 2.65, 0.95, 0x3f86d0, (o) => {
    o.box(0.62, 0.46, 0.03, -0.08, -0.5, 0, 0x9fb0ba, flat);
    o.box(0.7, 0.16, 0.035, -0.08, -0.1, 0, RED, flat);
    for (const [x, h] of [[-0.3, 0.22], [-0.05, 0.12], [0.14, 0.28]] as const) {
      o.box(0.1, h, 0.036, x, -0.08 - h, 0, RED, flat);
      o.ball(0.05, x, -0.08 - h, 0.018, RED, { sz: 0.35, ...flat }, 8);
    }
    o.beam([0.05, 0.02, 0.02], [0.4, 0.46, 0.02], 0.035, 0xb98448, flat);
    o.ball(0.1, 0.02, 0, 0.02, 0xf4cc3e, { sz: 0.3, sy: 1.3, rz: -0.65, ...flat }, 10);
  }, 1.85);
  // Schleife
  plate(g, -96.75, FLOOR[0] + 2.75, 0.95, 0x8a62b0, (o) => {
    for (const s of [-1, 1]) {
      o.torus(0.19, 0.075, s * 0.26, 0.06, 0.02, WARE.band, { sx: 1.3, sz: 0.35, ...flat });
      o.box(0.13, 0.42, 0.03, s * 0.17, -0.5, 0.01, WARE.band, { rz: s * 0.4, ...flat });
    }
    o.ball(0.12, 0, 0.05, 0.03, 0xb02420, { sz: 0.5, ...flat }, 12);
  });
}
function test0(g: Geo, n: Geo): void {
  const y = FLOOR[0], [px, py, pz] = PODIUM;
  // Prüfpodest mit Stern
  g.cyl(1.05, 1.15, py - y - 0.05, px, y, pz, 0xd8413a, { snow: 0.6 }, 30);
  g.cyl(1.08, 1.08, 0.07, px, py - 0.07, pz, CREAM, { snow: 0.6 }, 30);
  g.cyl(0.8, 0.8, 0.075, px, py - 0.07, pz, 0xf4cc3e, { snow: 0.6 }, 5);
  for (let i = 0; i < 16; i++) n.ball(0.06, px + Math.sin((i / 16) * TAU) * 1.13, py - 0.2, pz + Math.cos((i / 16) * TAU) * 1.13, 0xffefb0, { glow: -1.6 }, 6);
  // Wand der Geprüften: ein Regal, je Fach ein Lieblingsstück
  shelf(g, -76.4, y + 1.2, 65.45, 4.6, 3, 0.95, 0.75, 0xb5702c);
  // Fünf davon sind nachts unterwegs, die zeichnet view/workshop.ts
  for (const i of [1, 6, 7, 8, 9, 10, 11, 12, 13, 14]) toy(n, TOYS[(i * 3) % 7]!, -78.2 + (i % 5) * 0.9, y + 1.4 + Math.floor(i / 5) * 0.95, 65.55, 0.85, ((i * 7) % 5 - 2) * 0.18, (i * 0.37) % 1);
  // Große Messlatte und Urkunde mit Häkchen
  g.box(0.3, 3, 0.08, -73.4, y + 0.96, Z0 + 0.08, CREAM);
  for (let i = 0; i < 14; i++) n.box(i % 2 ? 0.12 : 0.22, 0.03, 0.02, -73.46 + (i % 2 ? 0 : 0.03), y + 1.1 + i * 0.2, Z0 + 0.13, 0xd8413a);
  g.box(1.3, 1.1, 0.08, -71.9, y + 2.3, Z0 + 0.08, 0xfffaf0);
  g.box(0.16, 0.5, 0.05, -72.1, y + 2.45, Z0 + 0.14, 0x3f9a5c, { rz: 0.75 });
  g.box(0.16, 0.85, 0.05, -71.72, y + 2.4, Z0 + 0.14, 0x3f9a5c, { rz: -0.6 });
  // Windmaschine für Drachen
  g.box(0.7, 0.3, 0.7, -71.3, y, 68.6, 0x3f86d0);
  g.box(0.16, 1.1, 0.16, -71.3, y + 0.3, 68.6, 0x3f86d0);
  g.torus(0.55, 0.05, -71.3, y + 1.6, 68.62, 0xe9eef0, { ry: -0.8, snow: 0.9 });
  // Baumstumpf für den Werkskreisel, Krümels Kiste
  const s = STUMP[1] - y;
  g.cyl(0.46, 0.55, s, STUMP[0], y, STUMP[2], 0x7a5232, {}, 14);
  g.cyl(0.43, 0.43, 0.02, STUMP[0], y + s - 0.012, STUMP[2], 0xe2b878, {}, 14);
  for (const r of [0.3, 0.17]) n.torus(r, 0.012, STUMP[0], y + s + 0.004, STUMP[2], 0xb8864a, { rx: HALF });
  const [bx, , bz] = BOX, c = 0x4fa07a;
  g.box(1.5, 0.08, 1.2, bx, y, bz, c);
  for (const k of [-1, 1]) {
    g.box(1.5, 0.72, 0.07, bx, y, bz + k * 0.57, c, { snow: 0.4 });
    g.box(0.07, 0.72, 1.1, bx + k * 0.72, y, bz, c, { snow: 0.4 });
    g.box(0.22, 0.73, 0.09, bx, y, bz + k * 0.57, WARE.band, { snow: 0.6 });
    g.box(0.09, 0.73, 0.2, bx + k * 0.72, y, bz, WARE.band, { snow: 0.6 });
  }
  // Hüpfkästchen
  for (let i = 0; i < 5; i++) n.box(0.62, 0.012, 0.62, -75.6 + i * 0.7 + 0.1, y, 72.6, RAINBOW[i]!);
  bunting(n, -79, -69, y + 4.4, 67.6);
}

/* ----------------------------------------------- Weihnachten und Unordnung */

/** Tannengrün unter der Decke, in Bögen von Nagel zu Nagel */
function festive(n: Geo): void {
  const swag = (x0: number, x1: number, y: number, seed: number) => {
    const k = Math.round((x1 - x0) / 1.9), at = Array.from({ length: k * 6 + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / (k * 6), y - Math.sin(((i % 6) / 6) * Math.PI) * 0.34, Z0 + 0.22] as const);
    girlande(n, at, 0.2, { seed, kugel: 0.9, licht: 0.55, glow: -2.2 });
    for (let i = 0; i <= k; i++) n.ball(0.07, x0 + ((x1 - x0) * i) / k, y + 0.04, Z0 + 0.28, RED, {}, 7);
  };
  swag(-75.4, -64.6, FLOOR[3] + 4.25, 3);
  swag(-86, -76.6, FLOOR[3] + 4.2, 4);
  swag(-84, -80.2, FLOOR[1] + 4.2, 5);
  swag(-97.4, -87.2, FLOOR[0] + 4.55, 6);
  swag(-83, -64.6, FLOOR[2] + 4.2, 7);
  for (const [r, x, y, seed] of [[0.5, -103.3, FLOOR[0] + 2.75, 8], [0.42, -107.1, FLOOR[1] + 3.95, 9], [0.62, -68.7, FLOOR[2] + 2.7, 10]] as const) {
    kranz(n, r, x, y, Z0 + 0.24, { seed, dicke: r * 0.44 });
    schleife(n, r * 0.9, x, y - r, Z0 + 0.42, 0xd0372f);
  }
  // Zwei Kerzen neben dem Kuchen, für die Nachtschicht
  for (const [i, x] of [-81.1, -80.85].entries()) kerze(n, x, FLOOR[1] + 0.99, 65.75, 0.3 - i * 0.09, { r: 0.05, glow: -3.4 });
}
/** Was beim Arbeiten liegen bleibt; alles vor den Bahnen, wo niemand geht */
function mess(n: Geo): void {
  const [E, G, C, D] = FLOOR, rng = makeRng(77), r = (a: number, b: number) => a + rng() * (b - a);
  let lage = 0;
  // Vier Lagen im Wechsel: So liegen verschiedenfarbige Reste nie gleich hoch.
  const flat = (x: number, y: number, z: number, w: number, d: number, c: number, stuff: Stuff = 'lack') => n.box(w, 0.012, d, x, y + (lage++ % 4) * 0.004 + rng() * 0.001, z, c, { ry: r(0, 3), stuff, snow: 0.05 });
  // Kessel: Kohleneimer und verlorene Stücke auf dem Weg zum Feuer
  n.cyl(0.3, 0.22, 0.42, -104.6, E, 72.9, IRON, {}, 12);
  for (let i = 0; i < 7; i++) n.ball(0.12, -104.6 + Math.sin(i * 2.4) * 0.13, E + 0.42, 72.9 + Math.cos(i * 2.4) * 0.13, 0x2f2c2b, { snow: 0.4 }, 6);
  for (let i = 0; i < 6; i++) n.ball(r(0.05, 0.09), r(-105.4, -103.4), E + 0.05, r(71.8, 73.8), 0x2f2c2b, { snow: 0.4 }, 5);
  // Schleifen: Bandreste und Schere
  for (let i = 0; i < 22; i++) flat(r(-95, -88), E, r(72.5, 74.3), r(0.2, 0.6), 0.07, [WARE.band, 0xf2c14e, 0x56a85a, 0xf4ead2][i % 4]!, 'stoff');
  // Packen: Papierschnitt und Klebeband
  for (let i = 0; i < 14; i++) flat(r(-84.4, -80), E, r(72.4, 74.4), r(0.1, 0.35), r(0.08, 0.25), [WARE.papier, 0xf2b8c8, 0xf4ead2][i % 3]!);
  n.torus(0.13, 0.05, -82.8, E + 0.05, 73.7, 0xe2b45a, { rx: HALF });
  // Prüfung: Bauklötze, die beim Test umfielen
  for (const [i, [x, z, h]] of ([[-75.9, 74.1, 0], [-75.55, 74.2, 0], [-75.7, 74.12, 0.26], [-74.9, 74.3, 0]] as const).entries()) n.box(0.26, 0.26, 0.26, x, E + h, z, RAINBOW[i * 2]!, { ry: i * 0.5, stuff: 'holz' });
  // Getriebe: Ölfleck, Lappen, Schraubenschlüssel, Schrauben
  n.ball(0.42, -105, G + 0.004, 73.3, 0x2a2420, { sy: 0.02, snow: 0.9 }, 14);
  polster(n, 0.42, 0.07, 0.32, -104.5, G, 73.6, 0xc8463c, SOFT);
  n.box(0.6, 0.04, 0.09, -105.5, G, 73.9, 0xb9c2c9, { ry: 0.5 });
  n.torus(0.1, 0.035, -105.78, G + 0.03, 74.06, 0xb9c2c9, { rx: HALF });
  for (let i = 0; i < 7; i++) n.cyl(0.035, 0.035, 0.05, r(-110.8, -109.4), G, r(73, 74.3), BRASS, {}, 6);
  // Schlafsaal: ein Buch, ein Kissen und Federn erzählen vom Abend
  buch(n, -91.9, G + 0.05, 72.6, 0x3f86d0, 0.5, 2);
  polster(n, 0.6, 0.2, 0.44, -89.3, G, 73.5, 0xfff6ea, { ry: 0.4, ...SOFT });
  for (let i = 0; i < 12; i++) n.ball(0.05, r(-90.6, -87.8), G + 0.02, r(72.9, 74.3), 0xffffff, { sx: 1.8, sy: 0.25, ry: r(0, 3) }, 5);
  // Kakao: Krümel, ein angebissener Keks, zwei Marshmallows
  for (let i = 0; i < 12; i++) n.ball(r(0.02, 0.04), r(-82.8, -80.9), G + 0.02, r(72.6, 73.8), 0xb87a40, {}, 4);
  n.cyl(0.13, 0.13, 0.05, -81.4, G, 73.5, 0xc98a4a, {}, 10);
  for (const x of [-79.6, -79.25]) n.cyl(0.07, 0.07, 0.11, x, G, 73.7, 0xfff3ee, SOFT, 9);
  // Murmeln, die nie wieder jemand sucht
  for (let i = 0; i < 11; i++) n.ball(0.09, r(-75.4, -68), G + 0.09, r(73.4, 74.4), RAINBOW[i % 7]!, { snow: 1 }, 8);
  // Holz: Bleistift und Winkel auf den Brettern
  n.beam([-103.9, C + 0.52, 73.4], [-103.3, C + 0.52, 73.55], 0.025, RED);
  // Nähen: Knäuel mit Faden, Stoffreste
  n.ball(0.24, -93.4, C + 0.24, 73.8, 0x4a90d8, SOFT, 12);
  for (let i = 0; i < 9; i++) n.beam([-93.2 + i * 0.17, C + 0.015, 73.8 + Math.sin(i * 0.9) * 0.2], [-93.03 + i * 0.17, C + 0.015, 73.8 + Math.sin((i + 1) * 0.9) * 0.2], 0.014, 0x4a90d8);
  for (let i = 0; i < 9; i++) flat(r(-90, -87.2), C, r(72.5, 74.2), r(0.2, 0.45), r(0.15, 0.35), [0xd8627e, 0xf2c14e, 0x6fb0c8, 0x86b070][i % 4]!, 'stoff');
  // Malen: Pinsel und zwei Blätter zum Trocknen
  for (const [i, x] of [-70.6, -69.4].entries()) {
    flat(x, C, 73.3, 0.8, 0.6, 0xfffaf0);
    n.ball(0.17, x - 0.1, C + 0.03, 73.3, RAINBOW[i * 3 + 1]!, { sy: 0.05 }, 10);
    n.ball(0.1, x + 0.16, C + 0.03, 73.4, RAINBOW[i + 3]!, { sy: 0.05 }, 8);
  }
  // Lager: Holzwolle
  for (let i = 0; i < 16; i++) n.torus(0.1, 0.012, r(-91.6, -88.8), D + 0.03, r(72.6, 74.2), 0xe8cf86, { rx: HALF + r(-0.4, 0.4), ry: r(0, 3) });
  // Lesezimmer der Pläne: verworfene Ideen
  for (let i = 0; i < 8; i++) n.ball(r(0.08, 0.13), r(-83, -80), D + 0.09, r(72.6, 74.2), i % 3 ? CREAM : 0x9ec5ea, { sy: 0.8, rx: i }, 5);
  // Post: Briefe neben den Säcken
  for (let i = 0; i < 12; i++) flat(r(-70.6, -66.8), D, r(72.7, 74.3), 0.36, 0.26, [CREAM, 0xf2b8c0, 0xbfe0c8, 0xf6e0a0][i % 4]!);
}

/* ------------------------------------------------------------------ Außen */

export const PORTAL_X = LIFT[0];
function exterior(o: Geo): void {
  const x0 = -102, x1 = -70.6, cx = (x0 + x1) / 2;
  o.box(x1 - x0, 0.7, 2.9, cx, 0, 56.35, 0x8d8478);
  o.box(PORTAL_X * -1 - 72 + 0.6, 0.16, 1.1, (PORTAL_X - 72) / 2, 0.72, 56.1, 0x33373d, { snow: 0 });
  o.box(1.3, 0.16, 3.6, PORTAL_X, 0.72, 58, 0x33373d, { snow: 0 });
  // Portal
  for (const s of [-1, 1]) o.box(0.7, 3, 2.4, PORTAL_X + s * 1.2, 0, 59.2, 0x8a8178);
  o.box(3.6, 0.8, 2.6, PORTAL_X, 3, 59.2, 0x8a8178);
  o.box(1.7, 2.9, 0.2, PORTAL_X, 0.3, 60.2, 0x15110e, { snow: 0 });
  o.ball(0.34, PORTAL_X, 3.9, 57.95, 0xffd27a, { glow: -2.4, snow: 0 }, 12);
  for (const x of [-102, -69.8]) {
    for (let i = 0; i < 9; i++) o.cyl(0.2, 0.2, 0.46, x, i * 0.46, 55.2, i % 2 ? 0xf4f1ea : 0xc23a35, { snow: 0 }, 10);
    o.ball(0.36, x, 4.4, 55.2, 0xffd28a, { glow: -2.6 }, 12);
  }
  // Wunschtrichter auf dem Berg
  const [fx, fy, fz] = FUNNEL;
  o.cyl(0.95, 0.42, 1, fx, fy - 0.5, fz, 0xc9463c, { snow: 0.2 }, 20);
  o.torus(0.97, 0.09, fx, fy + 0.5, fz, 0xf2c14e, { rx: HALF, snow: 0.3 });
  o.cyl(0.44, 0.5, 2, fx, fy - 2.4, fz, 0xf2c14e, { snow: 0.2 }, 16);
  o.cyl(0.38, 0.38, 0.05, fx, fy - 0.1, fz, 0x1d1512, { snow: 0 }, 16);
  for (const s of [-1, 1]) {
    o.beam([fx + s * 1.2, fy - 1.6, fz], [fx + s * 1.2, fy + 1.4, fz], 0.05, 0x5b3d28);
    o.ball(0.15, fx + s * 1.2, fy + 1.5, fz, 0xffd28a, { glow: -2.4, snow: 0 }, 9);
  }
  // Schornstein mit Ringelstrumpfmuster
  const y = 10.5;
  for (let i = 0; i < 9; i++) o.cyl(0.62 - i * 0.02, 0.64 - i * 0.02, 0.62, STACK[0], y + i * 0.62, 71, i % 2 ? 0xf4f1ea : 0xc23a35, { snow: 0.3 }, 16);
  o.cyl(0.62, 0.5, 0.34, STACK[0], y + 9 * 0.62, 71, 0x59636e, {}, 16);
}
export const CHIMNEY: readonly [number, number, number] = [STACK[0], 10.5 + 9 * 0.62 + 0.4, 71];
