import * as THREE from 'three';
import { TAU, clamp, damp, lerp, smooth } from '../core/math.ts';
import { pose } from '../core/path.ts';
import { MARKET, SNOWMAN, floorAt, heightAt, houses, liftPath, quarterAt, stalls } from '../world/layout.ts';
import type { World } from '../sim/world.ts';
import { buildBuildings, fire, houseLights, type Built } from './buildings.ts';
import { Club } from './club.ts';
import type { Engine } from './engine.ts';
import { Figures, type Figure } from './figures.ts';
import { Geo } from './geo.ts';
import { buildGround, contactShade, deep, whale } from './ground.ts';
import { LightMap } from './lightmap.ts';
import { MarketView } from './market.ts';
import { U, matMoving } from './material.ts';
import { buildMountain, buildTrees, plantTrees, type Mountain } from './nature.ts';
import { Room } from './room.ts';
import { Sky } from './sky.ts';
import { Vehicles } from './vehicles.ts';
import { SLOT } from './windows.ts';
import { Workshop } from './workshop.ts';

const PRINTS = 700;

/** Setzt den Zustand der Welt in Bilder um. */
export class Stage {
  readonly light = new LightMap();
  readonly built: Built;
  readonly mountain: Mountain;
  readonly vehicles: Vehicles;
  readonly figures: Figures;
  readonly sky: Sky;
  readonly room = new Room();
  readonly workshop: Workshop;
  readonly club: Club;
  readonly market: MarketView;
  private eng: Engine;
  private lit = new Float32Array(64);
  private tree = new Float32Array(64);
  private snowman: THREE.Group;
  private prints: THREE.InstancedMesh;
  private nextPrint = 0;
  private o = pose();
  private extra: Figure[];
  /** 0 Nacht … 1 Tag, für Klang und Oberfläche */
  dark = 0;

  constructor(eng: Engine, w: World) {
    this.eng = eng;
    const s = eng.scene;
    this.built = buildBuildings(this.light);
    const trees = plantTrees();
    const shade = contactShade(
      [...trees.map((t) => ({ x: t.x, z: t.z, r: 1.7 * t.s, k: 0.5 })), { x: -12, z: 5, r: 5, k: 0.6 }, { ...MARKET.carousel, r: 3, k: 0.6 }, { ...MARKET.pyramid, r: 2, k: 0.6 }, ...MARKET.tables.map(([x, z]) => ({ x, z, r: 0.7, k: 0.45 }))],
      [...houses, ...stalls.map((q) => ({ x: q.x, z: q.z, ry: 0, w: 2.8, d: 1.9 })), ...[MARKET.podium, MARKET.crib].map((q) => ({ ...q, ry: 0 })), { x: -22, z: -23.2, ry: 0, w: 7, d: 11 }, { x: -22, z: -15.8, ry: 0, w: 4, d: 4 }, { x: -12, z: 41.6, ry: 0, w: 17, d: 3.8 }, { x: 8.5, z: 56.4, ry: 0, w: 9, d: 4.2 }, { x: 58, z: 1.6, ry: 0, w: 6, d: 2.6 }],
    );
    s.add(buildGround(shade), this.built.group, buildTrees(trees));
    this.mountain = buildMountain(this.light);
    this.vehicles = new Vehicles(w);
    this.figures = new Figures(w);
    this.workshop = new Workshop(this.light);
    this.club = new Club(w, this.light);
    this.market = new MarketView(this.light);
    this.sky = new Sky(this.built.smokes);
    s.add(this.mountain.group, this.vehicles.group, this.figures.group, this.workshop.group, this.club.group, this.market.group, this.sky.group, this.room.group);
    this.extra = [...this.club.members];

    this.snowman = new THREE.Group();
    const g = new Geo();
    g.snow = 0.6;
    g.ball(0.62, 0, 0.5, 0, 0xeaf0f8, {}, 18);
    g.ball(0.45, 0, 1.3, 0, 0xeaf0f8, {}, 16);
    g.ball(0.32, 0, 1.93, 0, 0xeaf0f8, {}, 14);
    g.cone(0.06, 0.4, 0, 1.72, 0.45, 0xe07a2a, { rx: Math.PI / 2, snow: 0 }, 7);
    for (const k of [-1, 1]) {
      g.ball(0.04, k * 0.11, 2.02, 0.29, 0x1b1512, { snow: 0 }, 6);
      g.beam([k * 0.4, 1.4, 0], [k * 0.95, 1.75, 0.1], 0.03, 0x4a3426, { snow: 0 });
      g.beam([k * 0.8, 1.64, 0.07], [k * 0.86, 1.88, 0.12], 0.02, 0x4a3426, { snow: 0 });
    }
    for (let i = 0; i < 3; i++) g.ball(0.05, 0, 1.12 + i * 0.17, 0.44 - Math.abs(i - 1) * 0.03, 0x1b1512, { snow: 0 }, 6);
    g.torus(0.3, 0.08, 0, 1.66, 0, 0xb5342f, { rx: Math.PI / 2, snow: 0 });
    g.box(0.13, 0.5, 0.06, 0.2, 1.15, 0.4, 0xb5342f, { snow: 0 });
    g.cyl(0.33, 0.33, 0.05, 0, 2.17, 0, 0x26262b, {}, 14);
    g.cyl(0.21, 0.23, 0.36, 0, 2.2, 0, 0x26262b, {}, 14);
    this.snowman.add(g.mesh(matMoving));
    s.add(this.snowman);

    const pg = new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2);
    this.prints = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ color: 0x6b7f9e, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true }), PRINTS);
    this.prints.frustumCulled = false;
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < PRINTS; i++) this.prints.setMatrixAt(i, z);
    s.add(this.prints);

    this.built.windows.mesh.frustumCulled = false;
  }

  private board = '';
  /** Anzeigetafel am Bahnsteig */
  boardText(w: World): void {
    const t = w.rail.trains.filter((q) => q.kind !== 'güter').map((q) => ({ q, eta: w.rail.eta(q) })).sort((a, b) => a.eta - b.eta)[0]!;
    const when = t.eta === 0 ? 'abfahrbereit' : t.eta < 60 ? 'in Kürze' : 'pünktlich, später';
    const s = `${t.q.name}: ${when}\nHerr Eilig: ${w.people.misses} × knapp`;
    if (s !== this.board) this.built.board.write((this.board = s));
  }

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
      this.built.windows.set(q.id, this.lit[q.id]!, this.tree[q.id]!);
      const l = houseLights[q.id]!;
      l.on = undefined;
      l.power = 0.6 * this.lit[q.id]!;
    }
    this.built.windows.set(SLOT.kirche, h > 15.5 || h < 1 ? 1 : 0, 0);
    this.built.windows.set(SLOT.bahnhof, h > 15.5 || h < 8 ? 1 : 0, 0);
    this.built.windows.set(SLOT.sonst, night > 0.4 ? 1 : 0, 0);
    this.built.windows.set(SLOT.kapelle, h > 16 || h < 7 ? 1 : 0, 0);
    this.built.windows.flush();
    for (const f of fire) f.power = 0.75 + 0.12 * Math.sin(w.time * 5.1) + 0.08 * Math.sin(w.time * 8.3);

    // Schranken und Signale
    for (const b of this.built.bars) b.pivot.rotation.z = (1 - smooth(0, 1, w.rail.crossings[b.i]!.bar)) * 1.42;
    for (const s of this.built.signals) s.mesh.visible = w.rail.crossings[s.i]!.closed && Math.sin(w.time * 5) > -0.3;

    // Sternwarte folgt dem Großen Auge
    const v = w.viewer, D = this.built.dome;
    let da = v.azimuth(D.position.x, D.position.z) - D.rotation.y;
    da = ((((da + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    D.rotation.y += clamp(da, -1, 1) * Math.min(1, dt * 0.9);
    this.built.tube.rotation.x = damp(this.built.tube.rotation.x, Math.PI / 2 - v.elevation(D.position.x, D.position.y, D.position.z), 1, dt);

    for (const hands of this.built.clockHands) {
      hands[0]!.rotation.z = (-h / 12) * TAU;
      hands[1]!.rotation.z = -(h % 1) * TAU;
    }

    // Berg
    const M = this.mountain, p = new THREE.Vector3();
    M.gondolas.forEach((g, i) => {
      g.rotation.y = M.cable.at(w.cable + (i * M.cable.len) / M.gondolas.length, p);
      g.position.copy(p);
      g.rotation.z = Math.sin(w.time * 0.9 + i) * 0.02 * w.power.level[4]!;
    });
    const mm = new THREE.Matrix4(), n = M.holders.count, L = liftPath.len;
    for (let i = 0; i < n; i++) {
      const d = (w.cable + (i * L * 2) / n) % (L * 2), down = d > L;
      liftPath.at(down ? L * 2 - d : d, this.o);
      const off = down ? 1.1 : 0;
      mm.makeRotationY(Math.atan2(this.o.dx, this.o.dz)).setPosition(this.o.x + off, heightAt(this.o.x, this.o.z) + 2.72, this.o.z);
      M.holders.setMatrixAt(i, mm);
    }
    M.holders.instanceMatrix.needsUpdate = true;
    M.deer.forEach((d, i) => {
      const alert = Math.hypot(w.people.fox.x - d.position.x, w.people.fox.z - d.position.z) < 22 && w.people.fox.visible;
      const graze = !alert && Math.sin(w.time * 0.16 + i * 2) > 0.1;
      const head = d.children[1]!;
      head.rotation.x = damp(head.rotation.x, graze ? 1.5 : 0, 1.8, dt);
      head.rotation.y = damp(head.rotation.y, graze ? 0 : Math.sin(w.time * 0.3 + i) * 0.7, 2, dt);
    });

    // Etwas Großes unter dem Eis
    deep.value = w.events.deep;
    const a = w.time * 0.085, wx = 78 + Math.cos(a) * 10.5, wz = 34 + Math.sin(a) * 5.6;
    whale.value.set(wx, wz, Math.atan2(Math.cos(a) * 5.6, -Math.sin(a) * 10.5), 0);

    const sm = w.people.snowman, sc = 0.35 + sm * 2.3;
    this.snowman.position.set(SNOWMAN[0], heightAt(...SNOWMAN) - 0.08 * sc, SNOWMAN[1]);
    this.snowman.scale.setScalar(sc);
    this.snowman.rotation.y = -0.15;

    this.vehicles.update(w, dt);
    this.workshop.update(w, dt, this.eng.camera);
    this.club.update(w, dt);
    this.market.update(w, dt, (...a) => this.sky.puff(...a));
    this.figures.update(w, this.extra, quarterAt);
    this.room.update(w, dt);
    w.rail.carPose(w.rail.trains[0]!, 0, this.o);
    this.sky.update(w, dt, { ...this.o, v: w.rail.trains[0]!.v });
    for (const s of w.people.tracks) this.print(s.x, s.z, s.heading, s.kind === 'fuchs');
    w.people.tracks.length = 0;

    this.light.snow(this.eng.gl, w.traffic.roadSnow(), w.weather.snowfall, dt, this.vehicles.tracks);
    this.light.render(this.eng.gl, night, w.power.level, [...this.vehicles.lamps, ...this.figures.lamps, ...this.sky.lamps]);
  }
}
