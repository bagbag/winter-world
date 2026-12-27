/**
 * Häuserbaukasten. `drawHouse` zeichnet ein Haus in drei Feinheiten, `Houses` hängt viele davon in die Szene.
 * Eingabe ist ein `House` oder ein mit `shellOf` aufgelöster `HousePlan`.
 */
import * as THREE from 'three';
import type { House } from '../../world/layout.ts';
import { Geo } from '../geo.ts';
import type { LightMap } from '../lightmap.ts';
import { matStatic, sign } from '../material.ts';
import { KIND, type Win } from '../windows.ts';
import { Doors, addDoor } from './doors.ts';
import { balcony, claims, crossGable, erker, loggia, porch, shop, turret } from './extras.ts';
import { type Frame, articulate, beamHeads, doorway, drawWall, floorBase, floorTop, lantern, openings, shade, timberFloor } from './facade.ts';
import { type Look, type Side, dice, lookOf, seedOf } from './look.ts';
import { type Leaf, Pen, STEIN, type Shell, type Sinks, type Site, type Smoke, ring } from './pen.ts';
import { doorstep, yard } from './props.ts';
import { role } from './roles.ts';
import { chimney, drawRoof, gableContour, lightChain, parapet } from './roof.ts';
import { type P2, archShape, plateShape } from './shapes.ts';

export type { Look, Shell, Sinks, Site, Smoke };
export { Doors, lookOf };

type Plan = Pick<House, 'x' | 'z' | 'ry' | 'w' | 'd' | 'floors' | 'style' | 'hue' | 'roof' | 'gable' | 'role'> & { readonly key: string; readonly name?: string };
/** Löst einen `HousePlan` auf. Kennung, Höhe und Stromviertel vergibt der Kern. */
export const shellOf = (p: Plan, id: number, y: number, quarter: number): Shell => ({ ...p, id, y, quarter, name: p.name ?? '', seed: seedOf(p.key) });

const LEVEL = { chalet: 1.65 } as const;

export function drawHouse(h: Shell, site: Site, out: Sinks, over: Partial<Look> = {}): void {
  const p = new Pen(out, h), l: Look = { ...lookOf(h, site), ...over }, FH = h.role === 'chalet' ? LEVEL.chalet : 2, club = h.role === 'club';
  // Die Hütten am Berg stehen enger, als ihre Grundflächen erlauben; schmaler gezeichnet berühren sie sich nicht.
  const w = h.role === 'chalet' ? h.w * 0.84 : h.w;
  const F: Frame = { w, d: h.d, FH, floors: h.floors, top: h.floors * FH + 0.45, front: (f) => h.d / 2 + l.jetty * Math.max(0, f) };
  const r = (t: string) => dice(h, t);
  const c = Math.cos(h.ry), s = Math.sin(h.ry);
  const low = Math.min(0, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => site.ground(h.x + (a! * w * c + b! * h.d * s) / 2, h.z + (-a! * w * s + b! * h.d * c) / 2) - h.y));

  p.at(h.x, h.y, h.z, h.ry, () => {
    const d = h.d, top = F.top, last = F.floors - 1;
    // Fundament und Sockel; vor der Tür unterbrochen
    p.form.box(w + 0.14, 0.32 - low, d + 0.14, 0, -0.22 + low, 0, shade(l.base, 0.9), STEIN);
    for (const [x, z, ww, dd] of [[0, -d / 2, w + 0.12, 0.14], [-w / 2, 0, 0.14, d + 0.12], [w / 2, 0, 0.14, d + 0.12]] as const) p.form.box(ww, 0.26, dd, x, 0.1, z, l.base, STEIN);
    for (const k of [-1, 1]) p.form.box(w / 2 - 0.5, 0.26, 0.14, (k * (w / 2 + 0.56)) / 2, 0.1, d / 2, l.base, STEIN);

    // Wände
    const sides: Side[] = ['vorn', 'hinten', 'links', 'rechts'], ry: Record<Side, number> = { vorn: 0, hinten: Math.PI, links: -Math.PI / 2, rechts: Math.PI / 2 };
    const walls: { side: Side; ry: number; S: number; z: number; list: ReturnType<typeof openings>[] }[] = [];
    for (const side of sides) {
      const rr = r('wand' + side), across = side === 'vorn' || side === 'hinten', list: ReturnType<typeof openings>[] = [];
      for (let f = 0; f < F.floors; f++) {
        const depth = F.front(f) + d / 2, S = across ? w : depth, z = side === 'vorn' ? F.front(f) : side === 'hinten' ? d / 2 : w / 2;
        const y0 = floorBase(F, f), y1 = floorTop(F, f);
        // Der Turm belegt auch das vordere Ende der Seitenwand
        const skip: P2[] = side === 'vorn' ? claims(l, F, f) : l.bay === 'turm' && f > 0 && side === (l.hand > 0 ? 'rechts' : 'links') ? [l.hand > 0 ? [-9, -S / 2 + 1.05] : [S / 2 - 1.05, 9]] : [];
        const holes = openings(F, l, side, f, S, rr, h.role === 'bäckerei' ? KIND.backstube : -1, skip);
        if (side === 'vorn' && f > 0 && l.bay === 'balkon' && f === 1) holes.push({ x: 0, y: y0 + 0.17, w: 0.84, h: FH > 1.9 ? 1.54 : 1.3, as: 'fenster', kind: KIND.zufall, wing: [0, 0] });
        if (side === 'vorn' && f === last && l.bay === 'loggia') holes.push({ x: 0, y: y0 + 0.12, w: 2.1, h: 1.5, as: 'loggia', kind: 0, wing: [0, 0] });
        list.push(holes);
        const color = f === 0 && l.ground !== null ? l.ground : l.wall;
        p.at(0, 0, across ? 0 : (F.front(f) - d / 2) / 2, ry[side], () =>
          p.at(0, 0, z, 0, () => {
            drawWall(p, l, [[-S / 2, y0], [S / 2, y0], [S / 2, y1], [-S / 2, y1]], holes, color, rr);
            if (h.style === 'fachwerk' && !(f === 0 && l.ground !== null) && (side === 'vorn' || l.gap[side] > 0.35)) timberFloor(p, l, S, y0, y1, holes, side === 'vorn');
          }),
        );
      }
      walls.push({ side, ry: ry[side], S: across ? w : d, z: side === 'vorn' ? d / 2 : side === 'hinten' ? d / 2 : w / 2, list });
    }
    articulate(p, l, F, walls, r('gliederung'));
    for (let f = 1; f < F.floors; f++) if (l.jetty) {
      p.form.box(w, 0.06, l.jetty + 0.1, 0, floorBase(F, f), F.front(f) - l.jetty / 2 - 0.05, l.timber, { snow: 0 });
      beamHeads(p, l, w, floorBase(F, f), F.front(f - 1) + 0.09);
    }
    // Kern: hält Licht und Blicke draußen
    if (club) {
      const cc = 0xe9dcc0, t = 0.13, i = 0.17;
      for (const k of [-1, 1]) {
        p.form.box(t, top - 0.1, d - i * 2, k * (w / 2 - i), 0.1, 0, cc, { snow: 0 });
        p.form.box(w - i * 2, FH, t, 0, FH + 0.1, k * (d / 2 - i), cc, { snow: 0 });
        p.form.box(w + 0.2, 0.14, 0.42, 0, top, k * (d / 2 - 0.1), 0x8a5c38, STEIN);
        p.form.box(0.42, 0.14, d + 0.2, k * (w / 2 - 0.1), top, 0, 0x8a5c38, STEIN);
      }
      p.form.box(w - 0.3, 0.2, d - 0.3, 0, FH + 0.1, 0, 0xa9794c, { snow: 0 });
      p.form.box(w - 0.4, FH, d - 0.8, 0, 0.1, -0.2, 0x2c2622, { snow: 0 });
    } else p.form.box(w - 0.4, top - 0.15, d - 0.8, 0, 0.1, -0.2, 0x2c2622, { snow: 0 });

    doorway(p, l, d / 2, r('tür'));
    addDoor(p, l, F);
    if (!l.porch && h.role !== 'gasthof' && h.role !== 'club') lantern(p, 0.7, 1.4, d / 2);
    const front = walls[0]!.list[0]!;
    if (l.shop) shop(p, l, F, front.filter((q) => q.as === 'auslage'), r('laden'));

    let ridge = top, RH = 0;
    if (!club) {
      const roof = drawRoof(p, l, F, r('dach'));
      ridge = roof.ridge;
      RH = roof.RH;
      const depth = F.front(last) + d / 2, S = h.gable ? w : depth, tan = RH / (S / 2);
      if (l.roof !== 'walm') {
        const mid = (F.front(last) - d / 2) / 2, rr = r('giebel'), full = gableContour(l, S, top, RH), attic = RH > 2.2;
        for (const e of [0, 1]) {
          const a = h.gable ? (e ? Math.PI : 0) : e ? -Math.PI / 2 : Math.PI / 2, z = h.gable ? (e ? d / 2 : F.front(last)) : w / 2, side: Side = h.gable ? (e ? 'hinten' : 'vorn') : e ? 'links' : 'rechts';
          p.at(0, 0, h.gable ? 0 : mid, a, () =>
            p.at(0, 0, z, 0, () => {
              const see = side === 'vorn' || l.gap[side] > 0.35, two = side === 'vorn' && S > 6 && rr() < 0.6;
              const fancy = l.gable !== 'glatt';
              const list = see && attic && !fancy && !(side === 'vorn' && (h.role === 'post' || h.role === 'gasthof')) ? (two ? [-0.62, 0.62] : [0]).map((x) => ({ x, y: top + 0.42, w: 0.7, h: 0.9, as: 'fenster' as const, kind: KIND.zufall, wing: [0, 0] as const })) : [];
              drawWall(p, { ...l, shutters: false }, full, list, l.wall, rr);
              if (h.style === 'fachwerk' && see) gableTimber(p, l, S, top, RH, list.map((q) => q.x));
              else if (side === 'vorn' && RH > 3 && h.role === 'wohn') p.at(0, 0, 0, 0, () => {
                p.form.cyl(0.24, 0.24, 0.05, 0, top + RH * 0.64, 0.03, l.trimC, { rx: Math.PI / 2, snow: 0.3 }, 10);
                p.trim.cyl(0.17, 0.17, 0.05, 0, top + RH * 0.64, 0.045, 0x2c2f38, { rx: Math.PI / 2, snow: 0 }, 10);
              });
              if (!fancy) return;
              parapet(p, l, S, top, RH);
              // Das Giebelschild deckt die Wand ab; sein Fenster sitzt deshalb davor
              if (see && attic && h.role !== 'gasthof') {
                p.win(0, top + 0.95, 0.05, 0.66, 0.9, KIND.zufall, rr());
                ring(p.trim, 0.66, 0.9, 0.1, 0.09, 0, top + 0.5, 0.02, l.trimC);
                p.trim.add(archShape(0.9, 0.12, 0.1, 0.1), 0, top + 1.5, 0.02, 1, 1, 1, l.trimC, { snow: 0.3 });
              }
            }),
          );
        }
      }
      if (l.cross) crossGable(p, l, F, tan, r('zwerch'));
      chimney(p, l, F, ridge, RH, r('kamin'));
      if (l.lights) {
        const z = F.front(last) + Math.max(0.06, roof.over) + 0.07, o = roof.over;
        if (h.gable && l.gable === 'glatt') {
          const line = l.roof === 'mansard' ? [[-w / 2, top], [-w * 0.37, top + RH * 0.62], [0, ridge], [w * 0.37, top + RH * 0.62], [w / 2, top]] : l.roof === 'krüppel' ? [[-w / 2, top], [-w * 0.2, top + RH * 0.6], [w * 0.2, top + RH * 0.6], [w / 2, top]] : [[-w / 2, top], [0, ridge], [w / 2, top]];
          lightChain(p, line.map(([x, y]) => [x!, y! - 0.16]), z - (l.roof === 'krüppel' ? 0.0 : 0), l.lights === 'bunt');
        } else {
          const y = h.gable ? top - 0.5 : top - 0.12 - o * (l.roof === 'mansard' ? 0.5 : tan);
          lightChain(p, [[-w / 2, y], [w / 2, y]], h.gable ? F.front(last) + 0.12 : z, l.lights === 'bunt');
        }
      }
    }
    if (l.bay === 'erker') erker(p, l, F, r('erker'));
    if (l.bay === 'turm') turret(p, l, F, r('turm'));
    if (l.bay === 'balkon') balcony(p, l, F, r('balkon'));
    if (l.bay === 'loggia') loggia(p, l, F, r('loggia'));
    if (l.porch) porch(p, l, F, r('vorbau'));
    role(p, l, F, front, ridge, RH, r('aufgabe'));
    doorstep(p, l, F, r('stufe'));
    yard(p, l, F, site, r('hof'));
  });
}
/** Gefüge im Giebeldreieck: Kehlbalken, Stiele, Streben */
function gableTimber(p: Pen, l: Look, S: number, y: number, RH: number, wins: readonly number[]): void {
  const t = p.trim, c = l.timber, cut = l.roof === 'krüppel' ? 0.6 : 1, half = (v: number) => (S / 2) * (1 - v);
  const bar = (a: P2, b: P2, w: number, d: number) => t.add(plateShape(), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, Math.hypot(b[0] - a[0], b[1] - a[1]), w, d, c, { rz: Math.atan2(b[1] - a[1], b[0] - a[0]), snow: 0.3 });
  const h1 = Math.min(0.54, 1.5 / RH);
  for (const v of [0.02, h1, 0.78]) if (v < cut) bar([-half(v) + 0.08, y + v * RH], [half(v) - 0.08, y + v * RH], 0.14, 0.06);
  const xs = wins.length ? [...new Set(wins.flatMap((x) => [x - 0.43, x + 0.43]))] : [-0.5, 0.5];
  for (const x of xs) bar([x, y], [x, y + h1 * RH], 0.13, 0.05);
  const e = Math.max(...xs), far = half(0) - 0.35;
  for (const s of [-1, 1]) {
    if (far - e > 0.7) bar([s * far * 0.98, y + 0.08], [s * (e + 0.05), y + h1 * RH * 0.92], 0.12, 0.045);
    if (cut === 1) bar([s * half(h1) * 0.62, y + h1 * RH], [0, y + 0.78 * RH], 0.12, 0.045);
  }
  if (cut === 1) bar([0, y + h1 * RH], [0, y + 0.95 * RH], 0.13, 0.05);
}

/* ----------------------------------------------------------------- Szene */

const CELL = 40;
/** Ab hier entfallen die Teile, in Einheiten bis zur Kamera. Balken und Rahmen (`trim`) sähe man auch bei 290 noch fehlen. */
const REACH = { trim: 330, fine: 190, near: 62, sign: 245 };
const TIERS = ['trim', 'fine', 'near'] as const;
const size = new THREE.Vector3();
/** Gliederung. Dünnes und Winziges legt sie in `fine` ab, das früher entfällt; Leuchtendes trägt nachts weiter und bleibt. */
class Trim extends Geo {
  readonly fine = new Geo();
  override at(...[x, y, z, ry, fn, scale]: Parameters<Geo['at']>): void {
    super.at(x, y, z, ry, () => this.fine.at(x, y, z, ry, fn, scale), scale);
  }
  override add(...a: Parameters<Geo['add']>): this {
    const [g, , , , sx, sy, sz, , o] = a;
    if (!g.boundingBox) g.computeBoundingBox();
    g.boundingBox!.getSize(size).multiply({ x: sx * (o?.sx ?? 1), y: sy * (o?.sy ?? 1), z: sz * (o?.sz ?? 1) });
    const [, wide, long] = size.toArray().map(Math.abs).sort((p, q) => p - q) as [number, number, number];
    if ((o?.glow ?? this.glow) !== 0 || (wide >= 0.11 && long >= 0.4)) return super.add(...a);
    this.fine.q = this.q;
    this.fine.add(...a);
    return this;
  }
}
type Cell = { x: number; y: number; z: number; r: number; trim: THREE.Mesh; fine: THREE.Mesh; near: THREE.Mesh };

/** Viele Häuser: je Kachel ein Netz für Umriss, Gliederung, feine Gliederung und Kleinkram, dazu Türen und Schilder. */
export class Houses {
  readonly group = new THREE.Group();
  readonly wins: Win[] = [];
  readonly smokes: Smoke[] = [];
  readonly doors: Doors;
  readonly stats = { form: 0, trim: 0, fine: 0, near: 0 };
  private cells: Cell[] = [];
  private signs: THREE.Mesh[] = [];

  constructor(list: readonly Shell[], site: Site, overrides: Readonly<Record<number, Partial<Look>>> = {}) {
    const tiles = new Map<string, Shell[]>(), leaves: Leaf[] = [], boards: Sinks['boards'] = [];
    for (const h of list) {
      const k = `${Math.floor(h.x / CELL)},${Math.floor(h.z / CELL)}`;
      tiles.set(k, [...(tiles.get(k) ?? []), h]);
    }
    for (const l of tiles.values()) {
      const g = { form: new Geo(), trim: new Trim(), near: new Geo() };
      for (const h of l) drawHouse(h, site, { ...g, wins: this.wins, smokes: this.smokes, leaves, boards }, overrides[h.id]);
      const form = g.form.mesh(matStatic), trim = g.trim.mesh(matStatic), fine = g.trim.fine.mesh(matStatic, false), near = g.near.mesh(matStatic, false);
      form.geometry.computeBoundingSphere();
      const b = form.geometry.boundingSphere!;
      this.cells.push({ x: b.center.x, y: b.center.y, z: b.center.z, r: b.radius, trim, fine, near });
      this.group.add(form, trim, fine, near);
      for (const [k, m] of Object.entries({ form, trim, fine, near }) as [keyof typeof this.stats, THREE.Mesh][]) this.stats[k] += m.geometry.getAttribute('position').count / 3;
    }
    for (const b of boards) {
      const m = sign(b.text, b.w, b.h, { px: 110, ...b.o });
      b.m.decompose(m.position, m.quaternion, m.scale);
      this.group.add(m);
      this.signs.push(m);
    }
    this.doors = new Doors(leaves);
    this.group.add(this.doors.mesh);
  }
  /** Lichtflecken vor den Häusern, in der Reihenfolge der Liste */
  static lights(light: LightMap, list: readonly Shell[]): ReturnType<LightMap['add']>[] {
    return list.map((h) => light.add(h.x + Math.sin(h.ry) * (h.d / 2 + 1.5), h.z + Math.cos(h.ry) * (h.d / 2 + 1.5), 4.2, 0xffb765, h.quarter, 0.55, () => 0));
  }
  /** Feinheiten nach Abstand ein- und ausblenden; 10 % Spielraum gegen Flackern an der Grenze. */
  view(cam: THREE.Vector3): void {
    for (const c of this.cells) {
      const d = Math.hypot(cam.x - c.x, cam.y - c.y, cam.z - c.z) - c.r;
      for (const k of TIERS) c[k].visible = d < REACH[k] * (c[k].visible ? 1.1 : 1);
    }
    for (const s of this.signs) s.visible = cam.distanceTo(s.position) < REACH.sign;
  }
}
