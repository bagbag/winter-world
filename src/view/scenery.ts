import * as THREE from 'three';
import { seedOf } from '../core/per-world.ts';
import { makeRng } from '../core/math.ts';
import { scenes } from '../regions/all-views.ts';
import type { Bounds, DistrictId, Level, Puff, Scene, Sight, Site, View } from '../regions/contract.ts';
import { plots } from '../regions/all-plots.ts';
import type { World } from '../sim/world.ts';
import { QUARTERS, houses, quarterOf } from '../world/layout.ts';
import type { RegionKey } from '../world/table/regions.ts';
import type { Smoke } from './buildings.ts';
import type { Beast } from './folk/beasts.ts';
import type { Figure, Folk } from './folk/folk.ts';
import { Geo } from './geo.ts';
import type { LightMap } from './lightmap.ts';
import { matMoving, matStatic } from './material.ts';
import { Movers, visible } from './movers.ts';
import { Signs } from './signs.ts';
import { SLOTS, type Win } from './windows.ts';

/** Bei 810 Zeilen ist ein Ding der Größe 1 bis hierher noch drei Bildpunkte groß. */
const THREE_PIXELS = 470;
/** Übliche Größe von Nahdetails */
const DETAIL = 0.35;
/** Ab hier genügt jedes vierte Bild. */
const FAR = 260;
const middle = (l: readonly Bounds[]): THREE.Vector3 => {
  const x0 = Math.min(...l.map((b) => b.x0)), x1 = Math.max(...l.map((b) => b.x1)), z0 = Math.min(...l.map((b) => b.z0)), z1 = Math.max(...l.map((b) => b.z1));
  return new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2);
};
type Mounted = { view: View; at: THREE.Vector3; owed: number };
type Job = { x: number; z: number; q: number; draw: (g: Geo) => void; sight: Sight };

/** Baut alle Regionen und Areale auf und hält sie in Bewegung. Einzige Stelle, an der aus ihren Körpern Netze werden. */
export class Scenery {
  readonly group = new THREE.Group();
  readonly figures: (Figure | Folk)[] = [];
  readonly beasts: Beast[] = [];
  private mounted: Mounted[] = [];
  private jobs: Job[] = [];
  private fades: { o: THREE.Object3D; at: THREE.Vector3; size: number; sight: Sight }[] = [];
  private movers = new Movers();
  private rules = new Map<Level, number>();
  private frame = 0;

  constructor(world: World, light: LightMap, wins: Win[], smokes: Smoke[], puff: Puff) {
    const signs = new Signs();
    const mount = (id: string, scene: Scene, q: number, at: THREE.Vector3): void => {
      const g = new Geo(), rng = makeRng(seedOf(id)), glass = makeRng(seedOf(`${id}/fenster`));
      g.q = q;
      const slot = (lit: string | Level): number => {
        if (typeof lit === 'string') return site.house(lit).id;
        const n = this.rules.get(lit) ?? houses.length + this.rules.size;
        if (n >= SLOTS) throw new Error(`Mehr als ${SLOTS} Schaltplätze für Fenster`);
        this.rules.set(lit, n);
        return n;
      };
      const site: Site = {
        g, rng, q, world, puff,
        near: (x, z, draw, sight = {}) => void this.jobs.push({ x, z, q, draw, sight }),
        part: (draw, sight) => this.movers.add(draw, q, sight),
        house: (key) => {
          const [region] = id.split('/'), h = houses.find((q) => q.key === (region === 'stadt' ? key : `${region}/${key}`));
          if (!h) throw new Error(`${id}: Haus „${key}“ gibt es nicht`);
          return h;
        },
        lamp: (l) => light.add(l.x, l.z, l.r, l.color, l.q ?? q, l.power, l.on),
        window: (w, lit) => void wins.push({ m: w.m, w: w.w, h: w.h, kind: w.kind, house: slot(lit), q, seed: glass() }),
        chimney: (x, y, z) => void smokes.push({ x, y, z }),
        sign: (s) => signs.add(s),
      };
      const view = scene.build(site);
      if (!g.empty) this.group.add(g.mesh(matStatic));
      if (!view) return;
      if (view.group) this.group.add(view.group);
      if (view.detail) this.group.add(view.detail.group);
      this.figures.push(...(view.figures ?? []));
      this.beasts.push(...(view.beasts ?? []));
      this.mounted.push({ view, at, owed: 0 });
    };
    for (const [folder, region] of Object.entries(scenes)) {
      mount(folder, region, folder === 'stadt' ? QUARTERS.indexOf('Marktviertel') : quarterOf(folder as RegionKey), new THREE.Vector3());
      for (const [id, scene] of Object.entries(region.districts) as [DistrictId, Scene][]) {
        const p = plots.find((k) => k.id === id);
        if (!p) throw new Error(`Areal „${id}“ hat kein Grundstück`);
        mount(id, scene, QUARTERS.indexOf(p.power), middle(p.ground));
      }
    }
    this.group.add(signs.finish());
    const parts = this.movers.finish(matMoving);
    if (parts) this.group.add(parts);
  }

  /** Schaltet die Fenster, die einer eigenen Regel folgen. */
  windows(w: World, set: (slot: number, lit: number) => void): void {
    for (const [rule, slot] of this.rules) set(slot, rule(w));
  }

  update(w: World, dt: number, camera: THREE.Camera): void {
    const cam = camera.position, e = { x: cam.x, y: cam.y, z: cam.z, distance: 0, camera };
    this.frame++;
    this.mounted.forEach((m, i) => {
      const { view } = m;
      m.owed += dt;
      e.distance = cam.distanceTo(m.at);
      if (view.detail) view.detail.group.visible = visible(e, m.at.x, m.at.y, m.at.z, 1, Infinity, view.detail);
      if (e.distance > FAR && (this.frame + i) % 4) return;
      view.update?.(w, m.owed, e);
      m.owed = 0;
    });
    for (const f of this.fades) f.o.visible = visible(e, f.at.x, f.at.y, f.at.z, f.size, THREE_PIXELS, f.sight);
    this.movers.update(e, THREE_PIXELS);
  }

  /** Zahl der Nahdetails, die noch fehlen */
  get pending(): number {
    return this.jobs.length;
  }
  /** Baut Nahdetails, nächste zuerst, bis `ms` verbraucht sind. Mindestens eines je Aufruf. Infinity baut alle. */
  detail(x: number, z: number, ms: number): void {
    const end = performance.now() + ms, far = (j: Job) => (j.x - x) ** 2 + (j.z - z) ** 2;
    while (this.jobs.length) {
      const i = this.jobs.reduce((b, j, k) => (far(j) < far(this.jobs[b]!) ? k : b), 0), [job] = this.jobs.splice(i, 1);
      const g = new Geo();
      g.q = job!.q;
      job!.draw(g);
      if (!g.empty) {
        const m = g.mesh(matStatic, false);
        m.geometry.computeBoundingSphere();
        const s = m.geometry.boundingSphere!;
        this.group.add(m);
        this.fades.push({ o: m, at: s.center, size: DETAIL + s.radius / THREE_PIXELS, sight: job!.sight });
      }
      if (performance.now() >= end) return;
    }
  }
}
