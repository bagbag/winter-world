import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../core/math.ts';
import { pose } from '../core/path.ts';
import { MARKET, floorAt, houses, quarterAt, stalls } from '../world/layout.ts';
import type { World } from '../sim/world.ts';
import { gruss } from '../regions/stadt/bahnhof/gruss.ts';
import { BENCH, HUT, PAVILION } from '../regions/stadt/see/masse.ts';
import { buildBuildings, type Built, type Smoke } from './buildings.ts';
import type { Engine } from './engine.ts';
import { FolkView } from './folk/folk.ts';
import { Geo } from './geo.ts';
import { buildGround, contactShade } from './ground.ts';
import { Houses } from './houses/index.ts';
import { townSite } from './houses/site.ts';
import { TOWN } from './houses/town.ts';
import { LightMap, type Lamp } from './lightmap.ts';
import { U, matStatic } from './material.ts';
import { buildTrees, plantTrees } from './nature.ts';
import { Room } from './room.ts';
import { Scenery } from './scenery.ts';
import { Sky } from './sky.ts';
import { Vehicles } from './vehicles.ts';
import { Windows, type Win } from './windows.ts';

const PRINTS = 700;

/** Setzt den Zustand der Welt in Bilder um. */
export class Stage {
  readonly light = new LightMap();
  readonly scenery: Scenery;
  readonly vehicles: Vehicles;
  readonly figures: FolkView;
  readonly sky: Sky;
  readonly room = new Room();
  private eng: Engine;
  private core: Built;
  private homes: Houses;
  /** Licht vor der Haustür, nach Hausnummer */
  private porch: Lamp[];
  private windows: Windows;
  private lit = new Float32Array(houses.length);
  private tree = new Float32Array(houses.length);
  private prints: THREE.InstancedMesh;
  private nextPrint = 0;
  private o = pose();
  private shown = false;
  /** 0 Nacht … 1 Tag, für Klang und Oberfläche */
  dark = 0;

  constructor(eng: Engine, w: World) {
    this.eng = eng;
    const s = eng.scene;
    const g = new Geo(), wins: Win[] = [], smokes: Smoke[] = [];
    const trees = plantTrees();
    this.core = buildBuildings(g);
    this.homes = new Houses(houses, townSite(trees), TOWN);
    this.porch = Houses.lights(this.light, houses);
    wins.push(...this.homes.wins);
    smokes.push(...this.homes.smokes);
    this.scenery = new Scenery(w, this.light, wins, smokes, (...a) => this.sky.puff(...a));
    this.windows = new Windows(wins);
    this.windows.mesh.frustumCulled = false;
    const shade = contactShade(
      [...trees.map((t) => ({ x: t.x, z: t.z, r: 1.7 * t.s, k: 0.5 })), { x: -12, z: 5, r: 5, k: 0.6 }, { ...MARKET.carousel, r: 3, k: 0.6 }, { ...MARKET.pyramid, r: 2, k: 0.6 }, ...MARKET.tables.map(([x, z]) => ({ x, z, r: 0.7, k: 0.45 })), { x: PAVILION.x, z: PAVILION.z, r: 3.6, k: 0.7 }],
      [...houses, ...stalls.map((q) => ({ x: q.x, z: q.z, ry: 0, w: 2.8, d: 1.9 })), ...[MARKET.podium, MARKET.crib].map((q) => ({ ...q, ry: 0 })), { x: -22, z: -23.2, ry: 0, w: 7, d: 11 }, { x: -22, z: -15.8, ry: 0, w: 4, d: 4 }, { x: -12, z: 41.6, ry: 0, w: 17, d: 3.8 }, { x: -0.9, z: 41.85, ry: 0, w: 2.2, d: 2.2 }, { x: -24.2, z: 41.75, ry: 0, w: 4.6, d: 2.6 }, { x: 8.5, z: 56.4, ry: 0, w: 9, d: 4.2 }, { x: 58, z: 1.6, ry: 0, w: 6, d: 2.6 }, { ...HUT, w: 5, d: 3 }, { ...BENCH, w: 2, d: 0.6 }],
    );
    s.add(buildGround(shade), g.mesh(matStatic), this.core.group, this.homes.group, this.scenery.group, this.windows.mesh, buildTrees(trees));
    this.vehicles = new Vehicles(w);
    this.figures = new FolkView();
    this.sky = new Sky(smokes);
    s.add(this.vehicles.group, this.figures.group, this.sky.group, this.room.group);

    const pg = new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2);
    this.prints = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ color: 0x6b7f9e, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true }), PRINTS);
    this.prints.frustumCulled = false;
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < PRINTS; i++) this.prints.setMatrixAt(i, z);
    s.add(this.prints);
  }

  /** Bis main.ts umgestellt ist: Das Banner folgt `gruss.text`, die Tafel stellt sich selbst. */
  readonly built = { banner: { write: (s: string): void => void (gruss.text = s) } };
  boardText(_: World): void {}

  private print(x: number, z: number, h: number, fox: boolean): void {
    const m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
    const side = this.nextPrint % 2 ? 0.1 : -0.1, r = fox ? 0.055 : 0.085;
    const px = x + Math.cos(h) * side * (fox ? 0.5 : 1), pz = z - Math.sin(h) * side * (fox ? 0.5 : 1);
    m.compose(new THREE.Vector3(px, floorAt(px, pz) + 0.035, pz), new THREE.Quaternion().setFromAxisAngle(up, h), new THREE.Vector3(r, 1, r * 1.7));
    this.prints.setMatrixAt(this.nextPrint, m);
    this.prints.instanceMatrix.needsUpdate = true;
    this.nextPrint = (this.nextPrint + 1) % PRINTS;
  }

  update(w: World, dt: number): void {
    const h = w.hour, day = w.daylight, cloud = w.weather.cloud;
    const night = 1 - smooth(0.12, 0.62, day * (1 - cloud * 0.35));
    this.dark = night;
    U.uTime.value = w.time;
    U.uNight.value = night;
    U.uDay.value = day * (1 - cloud * 0.35);
    U.uCover.value = w.weather.cover;
    U.uMist.value = w.weather.mist;
    U.uAurora.value = w.events.aurora;
    for (let i = 0; i < 6; i++) U.uPower.value[i] = w.power.level[i]!;

    // Tageslicht als Bogenlampe über dem Tisch, nachts ein kühler Mond
    const sun = this.eng.sun, hemi = this.eng.hemi;
    const t = clamp((h - 6.6) / 11), low = 1 - Math.sin(t * Math.PI);
    const isDay = day > 0.01;
    if (isDay) {
      const a = lerp(-1.15, 1.15, t);
      sun.position.set(Math.sin(a) * 170, 60 + Math.sin(t * Math.PI) * 125, 75 + 30 * Math.cos(a));
      sun.color.setRGB(1, lerp(0.93, 0.62, low * low), lerp(0.82, 0.34, low * low));
      sun.intensity = 3.9 * smooth(0.01, 0.55, day) * (1 - cloud * 0.72);
      hemi.color.setRGB(lerp(0.72, 0.8, cloud), lerp(0.82, 0.84, cloud), 0.98);
      hemi.groundColor.setRGB(0.46, 0.42, 0.42);
      hemi.intensity = lerp(0.3, 1.12 + cloud * 0.6, day);
    } else {
      sun.position.set(-90, 150, -40);
      sun.color.setRGB(0.55, 0.68, 1);
      hemi.color.setRGB(0.36, 0.47, 0.78);
      hemi.groundColor.setRGB(0.2, 0.2, 0.32);
      sun.intensity = 0.62 * smooth(0.01, 0, day) * (1 - cloud * 0.6) * smooth(0, 1.2, Math.min(Math.abs(h - 6.4), Math.abs(h - 17.6) + 0.2));
      hemi.intensity = 0.3;
    }
    U.uMistCol.value.setRGB(lerp(0.05, 0.66, day), lerp(0.065, 0.69, day), lerp(0.11, 0.76, day));
    this.eng.exposure = lerp(1.32, 1, smooth(0, 0.5, day));

    // Häuser
    for (const q of houses) {
      const goal = w.people.lit(q);
      this.lit[q.id] = damp(this.lit[q.id]!, goal, 1.6, dt);
      this.tree[q.id] = damp(this.tree[q.id]!, q.role === 'chalet' || w.parcels.delivered.has(q.id) ? 1 : 0, 1, dt);
      this.windows.set(q.id, this.lit[q.id]!, this.tree[q.id]!);
      const l = this.porch[q.id]!;
      l.on = undefined;
      l.power = 0.6 * this.lit[q.id]!;
    }
    this.scenery.windows(w, (slot, lit) => this.windows.set(slot, lit, 0));
    this.windows.flush();
    this.homes.view(this.eng.camera.position);
    this.homes.doors.update(dt, w.people.list.filter((p) => p.visible));

    // Schranken und Signale
    for (const b of this.core.bars) b.pivot.rotation.z = (1 - smooth(0, 1, w.rail.crossings[b.i]!.bar)) * 1.42;
    for (const s of this.core.signals) s.mesh.visible = w.rail.crossings[s.i]!.closed && Math.sin(w.time * 5) > -0.3;

    this.vehicles.update(w, dt);
    this.scenery.update(w, dt, this.eng.camera);
    // Das erste Bild soll schnell stehen, Nahdetails kommen danach.
    if (this.shown) this.scenery.detail(w.viewer.fx, w.viewer.fz, 4);
    this.shown = true;
    this.figures.update(w, this.scenery.figures, quarterAt, this.eng, this.scenery.beasts);
    this.room.update(w, dt);
    w.rail.carPose(w.rail.trains[0]!, 0, this.o);
    this.sky.update(w, dt, { ...this.o, v: w.rail.trains[0]!.v });
    for (const s of w.people.tracks) this.print(s.x, s.z, s.heading, s.kind === 'fuchs');
    w.people.tracks.length = 0;

    this.light.snow(this.eng.gl, w.traffic.roadSnow(), w.weather.snowfall, dt, this.vehicles.tracks);
    this.light.render(this.eng.gl, night, w.power.level, [...this.vehicles.lamps, ...this.figures.lamps, ...this.sky.lamps]);
  }
}
