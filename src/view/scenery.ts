import * as THREE from 'three';
import { seedOf } from '../core/per-world.ts';
import { makeRng } from '../core/math.ts';
import { scenes } from '../regions/all-views.ts';
import { clamp } from '../core/math.ts';
import type { Bounds, DistrictId, Draw, Eye, Level, Puff, Scene, Site, View } from '../regions/contract.ts';
import { plots } from '../regions/all-plots.ts';
import { naehte } from '../regions/naehte/alle.ts';
import type { World } from '../sim/world.ts';
import { QUARTERS, houses, quarterAt, quarterOf } from '../world/layout.ts';
import { boundsOf, type RegionKey } from '../world/table/regions.ts';
import { built } from '../world/terrain.ts';
import type { Smoke } from './buildings.ts';
import type { Beast } from './folk/beasts.ts';
import type { Figure, Folk } from './folk/folk.ts';
import { Geo } from './geo.ts';
import { Interiors } from './interior.ts';
import { Lettering } from './lettering.ts';
import type { Lights } from './lightmap.ts';
import { U, matMoving } from './material.ts';
import { Movers, visible } from './movers.ts';
import { Signs } from './signs.ts';
import { SLOTS, type Win } from './windows.ts';

/** Bei 810 Zeilen ist ein Ding der Größe 1 bis hierher noch drei Bildpunkte groß. */
const THREE_PIXELS = 470;
/** Ab hier genügt jedes vierte Bild. */
const FAR = 260;
/** Nach so vielen Sekunden ist jede weiche Bewegung am Ziel. */
export const SETTLED = 30;
/** Der Dunst hat die Farbe des Himmels. So viel heller ist ein Fenster, durch das man ihn sieht. */
const OUTDOORS = 4.8, SKY = new THREE.Color();
const middle = (l: readonly Bounds[]): THREE.Vector3 => {
  const x0 = Math.min(...l.map((b) => b.x0)), x1 = Math.max(...l.map((b) => b.x1)), z0 = Math.min(...l.map((b) => b.z0)), z1 = Math.max(...l.map((b) => b.z1));
  return new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2);
};
/** `weit`: Eine ganze Region ist so nah wie ihre nächste Stelle. */
type Mounted = { view: View; at: THREE.Vector3; weit: Bounds | null; owed: number };
/** Nahdetails eines Orts für `Tiles.later`, `seen` nur bei eigener Regel */
type Place = { readonly x: number; readonly z: number; readonly build: () => Geo; readonly seen: ((at: THREE.Vector3) => boolean) | undefined };

/** Baut alle Regionen und Areale auf und hält sie in Bewegung. Aus ihren festen Körpern macht `Tiles` die Netze. */
export class Scenery {
  readonly group = new THREE.Group();
  readonly figures: (Figure | Folk)[] = [];
  readonly beasts: Beast[] = [];
  /** Festes aller Areale */
  readonly fixed: Geo[] = [];
  /** Nahdetails, die nach dem ersten Bild dazukommen */
  readonly places: Place[] = [];
  private mounted: Mounted[] = [];
  private movers = new Movers();
  readonly interiors = new Interiors();
  private lettering = new Lettering((parts) => this.interiors.fill(parts));
  private rules = new Map<Level, number>();
  /** Ruhige Bewegung */
  calm = false;
  /** Nummer des Päckchens, in dem die Kamera gerade sitzt */
  rider: number | null = null;
  private frame = 0;
  private eye: Eye | null = null;
  /** Die Welt des laufenden Bildes; `site.world` fragt hier. */
  private world: World;

  constructor(world: World, light: Lights, wins: Win[], smokes: Smoke[], puff: Puff) {
    this.world = world;
    const signs = new Signs(), now = (): World => this.world;
    const mount = (id: string, scene: Scene, q: number, at: THREE.Vector3, weit: Bounds | null = null): void => {
      // In der Stadt versorgt das Viertel, in dem etwas steht, wie bei Häusern und Laternen; draußen gilt das Grundstück.
      const supply = (x: number, z: number): number => (id.startsWith('stadt') ? quarterAt(x, z) : q);
      const wire = (d: Geo): Geo => {
        for (const p of d.parts) if (p.glow && p.q === q) p.q = supply(p.at.elements[12]!, p.at.elements[14]!);
        return d;
      };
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
        g, rng, q, puff,
        get world() {
          return now();
        },
        near: (x, z, draw, sight = {}) => void this.places.push({
          x, z,
          build: () => {
            const d = new Geo();
            d.q = q;
            draw(d);
            this.interiors.fill(d.parts);
            return wire(d);
          },
          // Die Größe regelt `Tiles` je Bauteil, hier zählt nur die eigene Regel des Orts.
          seen: sight.until === undefined && !sight.seen ? undefined : (at) => !!this.eye && visible(this.eye, at.x, at.y, at.z, 1, Infinity, sight),
        }),
        interior: (plan) => {
          const code = this.interiors.add('box' in plan ? [plan] : plan, q), wrapped = new Map<Draw, Draw>();
          // Gleiches bleibt gleich, damit `part` die Form weiter teilen kann.
          return (draw) => {
            const old = wrapped.get(draw), made: Draw = old ?? ((g) => {
              const { q: outer, snow } = g;
              g.q = code;
              g.snow = 0;
              draw(g);
              g.q = outer;
              g.snow = snow;
            });
            if (!old) wrapped.set(draw, made);
            return made;
          };
        },
        part: (draw, sight) => this.movers.add(draw, q, sight),
        house: (key) => {
          const [region] = id.split('/'), h = houses.find((q) => q.key === (region === 'stadt' ? key : `${region}/${key}`));
          if (!h) throw new Error(`${id}: Haus „${key}“ gibt es nicht`);
          return h;
        },
        lamp: (l) => light.add(l.x, l.z, l.r, l.color, l.q ?? supply(l.x, l.z), l.power, l.on),
        window: (w, lit) => void wins.push({ m: w.m, w: w.w, h: w.h, kind: w.kind, house: slot(lit), q: supply(w.m.elements[12]!, w.m.elements[14]!), seed: glass() }),
        chimney: (x, y, z) => void smokes.push({ x, y, z }),
        sign: (s) => signs.add(s),
        schrift: (x, z, draw, o) => this.lettering.add(site, this.group, q, x, z, draw, o),
      };
      const view = scene.build(site);
      wire(g);
      if (!g.empty) this.fixed.push(g);
      this.interiors.fill(g.parts);
      if (!view) return;
      if (view.group) this.group.add(view.group);
      if (view.detail) this.group.add(view.detail.group);
      this.figures.push(...(view.figures ?? []));
      this.beasts.push(...(view.beasts ?? []));
      this.mounted.push({ view, at, weit, owed: 0 });
    };
    for (const [folder, region] of Object.entries(scenes)) {
      mount(folder, region, folder === 'stadt' ? QUARTERS.indexOf('Marktviertel') : quarterOf(folder as RegionKey), new THREE.Vector3(), boundsOf(folder as RegionKey));
      for (const [id, scene] of Object.entries(region.districts) as [DistrictId, Scene][]) {
        const p = plots.find((k) => k.id === id);
        if (!p) throw new Error(`Areal „${id}“ hat kein Grundstück`);
        mount(id, scene, QUARTERS.indexOf(p.power), middle(p.ground));
      }
    }
    for (const n of naehte) if (n.zwischen.every((k) => built.has(k))) mount(n.id, n.scene, quarterOf(n.zwischen[0]), new THREE.Vector3(n.mitte[0], 0, n.mitte[1]));
    this.group.add(signs.finish());
    const parts = this.movers.finish(matMoving);
    if (parts) this.group.add(parts);
  }

  /** Schaltet die Fenster, die einer eigenen Regel folgen. */
  windows(w: World, set: (slot: number, lit: number) => void): void {
    for (const [rule, slot] of this.rules) set(slot, rule(w));
  }

  /** `fresh`: Alles steht sofort, wie es zur Welt passt, auch Fernes. */
  update(w: World, dt: number, camera: THREE.Camera, fresh = false): void {
    const cam = camera.position, e = { x: cam.x, y: cam.y, z: cam.z, distance: 0, calm: this.calm, rider: this.rider, camera };
    this.frame++;
    this.eye = e;
    this.world = w;
    this.mounted.forEach((m, i) => {
      const { view, weit } = m;
      if (weit) m.at.set(clamp(cam.x, weit.x0, weit.x1), 0, clamp(cam.z, weit.z0, weit.z1));
      m.owed += fresh ? SETTLED : dt;
      e.distance = cam.distanceTo(m.at);
      if (view.detail) view.detail.group.visible = visible(e, m.at.x, m.at.y, m.at.z, 1, Infinity, view.detail);
      if (e.distance > FAR && (this.frame + i) % 4 && !fresh) return;
      view.update?.(w, m.owed, e);
      m.owed = 0;
    });
    this.movers.update(e, THREE_PIXELS);
    this.lettering.update(e, THREE_PIXELS);
    this.interiors.update(w, dt, cam, { night: U.uNight.value, sky: SKY.copy(U.uHazeCol.value).multiplyScalar(OUTDOORS) });
  }
}
