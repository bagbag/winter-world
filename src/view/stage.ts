import * as THREE from 'three';
import { Papierflieger } from './papierflieger.ts';
import { clamp, damp, smooth } from '../core/math.ts';
import { MARKET, floorAt, houses, quarterAt, stalls } from '../world/layout.ts';
import { Pfoten } from './pfoten.ts';
import { Holztausch } from './holztausch.ts';
import { Streichhölzer } from './streichhoelzer.ts';
import { blocks } from '../world/places.ts';
import { built } from '../world/terrain.ts';
import { PLACES } from '../sim/gaben.ts';
import type { World } from '../sim/world.ts';
import { PAVILION } from '../regions/stadt/see/masse.ts';
import { CabinView } from './cabin/view.ts';
import { brush, buildBuildings, type Smoke } from './buildings.ts';
import type { Engine, Quality } from './engine.ts';
import { bild } from './fein.ts';
import { FolkView, type Folk } from './folk/folk.ts';
import { hausantwort } from './houses/antwort.ts';
import { Forest, townTrees, type Tree } from './forest.ts';
import { Geo, type Festes } from './geo.ts';
import { buildGround, groundChart, type Ground } from './ground.ts';
import { Houses } from './houses/index.ts';
import { townSite } from './houses/site.ts';
import { TOWN } from './houses/town.ts';
import { Mood } from './light.ts';
import type { Lamp } from './lightmap.ts';
import { GroundMaps, MAP_SIZES } from './maps.ts';
import { U, matTiles } from './material.ts';
import { plantTrees } from './nature.ts';
import { CONSISTS, Rolling } from './rolling/fleet.ts';
import { TrackView } from './rolling/trackwork.ts';
import { LATERNEN, zäune } from './mittendrin/zaun.ts';
import { istBaum } from '../sim/schuettelbaum.ts';
import { Room } from './room.ts';
import { Szenen } from './szenen.ts';
import { SETTLED, Scenery } from './scenery.ts';
import { FarShadow, SunShadow } from './shadows.ts';
import { Feuerwerk } from './feuerwerk/index.ts';
import { Sky } from './sky.ts';
import { guckloch } from './camera/peep.ts';
import { drinnen } from './parlor.ts';
import { edgeCut, edgeRects } from './table/edges.ts';
import { liefere, type Boden } from './table/boden.ts';
import { tunnelCut, tunnelRects } from './table/roehren.ts';
import { landBodies, landLights, istHolz, landShapes, landTrees, paintLand } from './table/landscape.ts';
import { buildSea } from './table/sea.ts';
import { Tiles } from './tiles.ts';
import { View } from './view.ts';
import { Windows, type Win } from './windows.ts';

const PRINTS = 700;
/** Wie stark das Feuerwerk das Himmelslicht färbt */
const HIMMELSLICHT = 2.2, SCHEIN = new THREE.Color();
/** Aussehen der Ringzüge nach ihrer Kennung in regions/network.ts */
export const RING_LOOKS = { 'fahrzeug:express': CONSISTS['tellerrand-express'].map((c) => c[2]), 'fahrzeug:samstag': CONSISTS['langer-samstag'].map((c) => c[2]), 'fahrzeug:freitag': CONSISTS['kurzer-freitag'].map((c) => c[2]) };

/** Alle festen Körper, aus denen `Tiles` Netze macht. `tools/masken.mjs` rechnet für dieselben. */
export const festes = (g: Geo, homes: Houses, scenery: Scenery, tracks: TrackView): Festes[] => [g, ...homes.fixed, ...scenery.fixed, tracks.fixed, zäune(), landBodies()];

/** Was `Stage.build` in eigenen Schritten vorbereitet. `wald`: Bäume des Umlands, die Schnee tragen */
type Bauteile = {
  readonly room: Room; readonly maps: GroundMaps; readonly wins: Win[]; readonly smokes: Smoke[]; readonly trees: ReturnType<typeof plantTrees>; readonly chart: ReturnType<typeof groundChart>;
  readonly core: ReturnType<typeof buildBuildings>; readonly homes: Houses; readonly porch: Lamp[]; readonly scenery: Scenery;
  readonly tracks: TrackView; readonly ground: Ground; readonly wald: readonly Tree[]; readonly forest: Forest; readonly tiles: Tiles; readonly rolling: Rolling; readonly figures: FolkView;
};

/** Schein aus der Tür, vor der gerade ein Geschenk angekommen ist, bei vollem Tageslicht */
const TÜRSCHEIN = 1.5;

/** Wer vor einer Haustür stehen könnte */
function* vorTüren(w: World): Generator<{ x: number; z: number }> {
  for (const p of w.people.list) if (p.visible) yield p;
  const { tür } = w.workshop.wunsch;
  if (tür) yield tür;
}

/** Setzt den Zustand der Welt in Bilder um. */
export class Stage {
  readonly maps: GroundMaps;
  readonly tiles: Tiles;
  readonly ground: Ground;
  readonly forest: Forest;
  private readonly smokes: readonly Smoke[];
  /** Alle Bäume, von denen man Schnee schütteln kann */
  readonly schüttelbar: readonly Tree[];
  readonly shadow: SunShadow;
  readonly view = new View();
  readonly mood = new Mood();
  /** Stärke des Tiefendunstes */
  haze = 0.26;
  /** Stärke der Umgebungsverdeckung am Tag. Nachts aus: Sie würde das Lampenlicht an Buden und Wänden dämpfen. */
  corners = 0.8;
  readonly scenery: Scenery;
  readonly rolling: Rolling;
  /** Innenraum des Wagens, in dem man mitfährt */
  readonly cabin: CabinView;
  readonly tracks: TrackView;
  /** Wer nur in diesem Bild da ist, etwa am Zaun neben dem Betrachter */
  readonly guests: Folk[] = [];
  readonly figures: FolkView;
  readonly sky: Sky;
  readonly feuerwerk = new Feuerwerk();
  readonly room: Room;
  private readonly szenen = new Szenen();
  private flieger = new Papierflieger();
  private eng: Engine;
  /** Stufe, in der Katze und Bodenkarten gerade stehen */
  private fine: Quality;
  private homes: Houses;
  /** Licht vor der Haustür, nach Hausnummer */
  private porch: Lamp[];
  private windows: Windows;
  private lit = new Float32Array(houses.length);
  private tree = new Float32Array(houses.length);
  private prints: THREE.InstancedMesh;
  private readonly pfoten = new Pfoten();
  private readonly streichhölzer: Streichhölzer;
  private readonly holztausch: Holztausch;
  private nextPrint = 0;
  private shown = false;
  /** Die Welt des letzten Bildes */
  private last: World | null = null;
  /** 0 Nacht … 1 Tag, für Klang und Oberfläche */
  dark = 0;

  /** Baut in Schritten, am Telefon meist unter einer halben Sekunde, nur die Areale brauchen länger. Nach jedem hält `pause`, in den vielen kleinen `atem`: Dann darf der Browser malen und Berührungen annehmen. */
  static async build(eng: Engine, w: World, boden: Promise<Boden | null>, pause: () => Promise<void>, atem: () => Promise<void>): Promise<Stage> {
    // Der Boden kommt in irgendeiner Pause an. Bis dahin rechnet das Gelände selbst aus, wonach jemand fragt, mit demselben Ergebnis.
    const gerechnet = boden.then((b) => void (b && liefere(b)));
    const room = new Room(eng.level.parts);
    await pause();
    const maps = new GroundMaps(eng.gl, MAP_SIZES[eng.level.parts]), g = new Geo(), wins: Win[] = [], smokes: Smoke[] = [];
    const trees = plantTrees(), chart = groundChart();
    await pause();
    const core = buildBuildings(g);
    // Häuser mit eigener Hülle zeichnet ihr Areal. Fenster und Lampen zählen trotzdem nach Hausnummer.
    const homes = new Houses(houses.filter((h) => !h.shell), townSite(trees), TOWN), porch = Houses.lights(maps, houses);
    wins.push(...homes.wins);
    smokes.push(...homes.smokes);
    await pause();
    const scenery = new Scenery(w, maps, wins, smokes, (...a) => stage.sky.puff(...a));
    await pause();
    for (const q of [...trees.map((t) => ({ x: t.x, z: t.z, r: 1.7 * t.s, k: 0.5 })), { x: -12, z: 5, r: 5, k: 0.6 }, { ...MARKET.carousel, r: 3, k: 0.6 }, { ...MARKET.pyramid, r: 2, k: 0.6 }, ...MARKET.tables.map(([x, z]) => ({ x, z, r: 0.7, k: 0.45 })), { x: PAVILION.x, z: PAVILION.z, r: 3.6, k: 0.7 }]) chart.shadeSpot(q.x, q.z, q.r, q.k);
    for (const b of [...houses, ...stalls.map((q) => ({ x: q.x, z: q.z, ry: 0, w: 2.8, d: 1.9 })), ...[MARKET.podium, MARKET.crib].map((q) => ({ ...q, ry: 0 })), ...blocks]) chart.shadeBox(b);
    // Ab hier braucht es das Ganze.
    await gerechnet;
    paintLand(chart);
    await pause();
    const tracks = new TrackView(), ground = buildGround(edgeCut(built) + tunnelCut(), [...edgeRects(built), ...tunnelRects]);
    await pause();
    const shapes = townTrees(brush), wald = landTrees(shapes.length), forest = new Forest([...trees.filter((t) => !istBaum(t)), ...wald], [...shapes, ...landShapes]), fixed = festes(g, homes, scenery, tracks);
    await pause();
    // Mit `atem`: `pause` meldet jeden Halt als Schritt des Aufbaus, und hier hinge ihre Zahl vom Gerät ab.
    const tiles = await Tiles.gemach(fixed, matTiles, atem);
    for (const p of homes.places) tiles.later(p.x, p.z, p.build);
    for (const p of scenery.places) tiles.later(p.x, p.z, p.build, p.seen);
    // Die Bauteile stecken jetzt in den Netzen oder warten bei `Tiles`. Hier hielte sie nur noch der Speicher fest.
    for (const l of [homes.fixed, homes.places, scenery.fixed, scenery.places, ...fixed.map((q) => q.parts)]) l.length = 0;
    await pause();
    const rolling = new Rolling(w, { looks: RING_LOOKS, fill: (q, id, car) => (id === 'fahrzeug:samstag' ? (q.ring.freight.wagon[car - 1] ?? 1) : id === 'fahrzeug:freitag' ? (q.ring.freitag?.aboard ?? 0) / PLACES : 1) });
    await pause();
    const figures = new FolkView();
    await pause();
    const stage: Stage = new Stage(eng, w, { room, maps, wins, smokes, trees, chart, core, homes, porch, scenery, tracks, ground, wald: wald.filter((t) => !istHolz(t, shapes.length)), forest, tiles, rolling, figures });
    return stage;
  }
  private constructor(eng: Engine, w: World, { room, maps, wins, smokes, trees, chart, core, homes, porch, scenery, tracks, ground, wald, forest, tiles, rolling, figures }: Bauteile) {
    this.eng = eng;
    this.room = room;
    this.fine = eng.level.parts;
    const s = eng.scene;
    this.maps = maps;
    this.homes = homes;
    this.porch = porch;
    this.scenery = scenery;
    this.windows = new Windows(wins);
    this.windows.mesh.frustumCulled = false;
    landLights(this.maps);
    for (const { x, z } of LATERNEN) this.maps.add(x, z, 8.5, 0xffbe78, -1, 0.95);
    this.maps.chart(chart);
    this.tracks = tracks;
    this.ground = ground;
    this.forest = forest;
    this.schüttelbar = [...trees, ...wald];
    this.tiles = tiles;
    const far = new FarShadow(eng.farShadow);
    this.shadow = new SunShadow(eng.sun, far);
    far.add(this.ground.terrain.farCaster(), ...this.forest.far, ...this.tiles.farCasters(0.9));
    s.add(this.ground.group, buildSea(U.uTint), this.tiles.group, this.forest.group, core, this.homes.group, this.scenery.group, this.windows.mesh);
    this.rolling = rolling;
    this.figures = figures;
    this.smokes = smokes;
    this.sky = new Sky(smokes);
    this.cabin = new CabinView(this.scenery.interiors);
    s.add(this.cabin.group, this.rolling.group, this.tracks.group, this.figures.group, this.flieger.mesh, this.sky.group, this.feuerwerk.group, this.room.group, this.szenen.group);

    const pg = new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2);
    this.prints = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ color: 0x6b7f9e, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true }), PRINTS);
    this.prints.frustumCulled = false;
    this.clear();
    this.streichhölzer = new Streichhölzer(this.forest);
    this.holztausch = new Holztausch(this.forest);
    s.add(this.prints, this.pfoten.group, this.streichhölzer.group, this.holztausch.group);
    eng.warm([...this.maps.scenes, [far.scene, far.cam]]);
  }

  /** Fußspuren wegwischen */
  private clear(): void {
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < PRINTS; i++) this.prints.setMatrixAt(i, z);
    this.prints.instanceMatrix.addUpdateRange(0, PRINTS * 16);
    this.prints.instanceMatrix.needsUpdate = true;
  }
  private print(x: number, z: number, h: number, fox: boolean): void {
    const m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
    const side = this.nextPrint % 2 ? 0.1 : -0.1, r = fox ? 0.055 : 0.085;
    const px = x + Math.cos(h) * side * (fox ? 0.5 : 1), pz = z - Math.sin(h) * side * (fox ? 0.5 : 1);
    m.compose(new THREE.Vector3(px, floorAt(px, pz) + 0.035, pz), new THREE.Quaternion().setFromAxisAngle(up, h), new THREE.Vector3(r, 1, r * 1.7));
    this.prints.setMatrixAt(this.nextPrint, m);
    this.prints.instanceMatrix.addUpdateRange(this.nextPrint * 16, 16);
    this.prints.instanceMatrix.needsUpdate = true;
    this.nextPrint = (this.nextPrint + 1) % PRINTS;
  }
  /** Ein Baum wird geschüttelt: Er wackelt, und der Schnee rutscht rundum herunter. */
  rüttelt({ x, y, z }: { readonly x: number; readonly y: number; readonly z: number }): void {
    this.forest.rüttelt(x, z);
    const { calm } = this.sky;
    for (let i = 0; i < (calm ? 13 : 26); i++) {
      const a = i * 2.4, r = 0.4 + (i % 13) * 0.09;
      this.sky.puff(x + Math.sin(a) * r, y + 4.2 - (i % 13) * 0.27, z + Math.cos(a) * r, 0.3 + (i % 3) * 0.12, 1.25, (1 + (i % 5) * 0.16) * (calm ? 1.6 : 1), calm ? -0.9 : -1.9, Math.sin(a) * 0.5, Math.cos(a) * 0.5);
    }
  }

  /** `look` ist der Punkt, auf den die Kamera schaut; `cut` nach einem Sprung in Ort oder Zeit. Eine andere Welt gilt immer als Sprung. */
  update(w: World, dt: number, look: THREE.Vector3, cut = false): void {
    if (this.last !== w) {
      if (this.last) {
        this.clear();
        this.forest.still();
      }
      this.last = w;
      cut = true;
    }
    const soft = cut ? SETTLED : dt;
    const { rows, level: { parts } } = this.eng, view = this.view.set(this.eng.camera, look, rows, cut);
    const h = w.hour, day = w.daylight, cloud = w.weather.cloud;
    const night = 1 - smooth(0.12, 0.62, day * w.weather.clarity);
    this.dark = night;
    U.uWelle.value += clamp(w.time - U.uTime.value, 0, 0.2) * (this.sky.calm ? 0.35 : 1);
    U.uTime.value = w.time;
    // Gemalte Muster gehen bis zum wirklichen Bildpunkt.
    U.uPx.value = (view.px * rows) / this.eng.height;
    U.uNight.value = night;
    U.uDay.value = day * (1 - cloud * 0.35);
    U.uCover.value = w.weather.cover;
    U.uMist.value = w.weather.mist;
    U.uAurora.value = w.events.aurora;
    w.power.level.forEach((l, i) => (U.uPower.value[i] = l));

    const m = this.mood.set({ hour: h, daylight: day, cloud, snowfall: w.weather.snowfall }), { sun, hemi } = this.eng;
    sun.color.copy(m.sun);
    sun.intensity = m.sunPower;
    hemi.color.copy(m.sky);
    hemi.groundColor.copy(m.ground);
    hemi.intensity = m.skyPower;
    this.feuerwerk.update(w, dt, this.sky.calm, this.eng.camera.aspect < 0.8);
    // Die Raketen färben Schnee und Dächer.
    hemi.color.add(SCHEIN.copy(this.feuerwerk.schein).multiplyScalar(HIMMELSLICHT * night));
    U.uSunDir.value.copy(m.sunDir);
    U.uSunCol.value.copy(m.sun).multiplyScalar(m.sunPower);
    U.uWind.value = w.weather.wind;
    this.forest.wind(w.weather.wind, this.sky.calm);
    this.forest.schwingt(dt, this.sky.calm);
    U.uFein.value = parts === 'niedrig' ? 0 : 1;
    U.uMistCol.value.copy(m.mist);
    U.uHazeCol.value.copy(m.haze);
    U.uHaze.value.set(view.dist * 1.25, 1.1 / Math.max(60, view.dist), this.haze);
    this.eng.exposure = m.exposure;
    this.eng.occlusion = this.corners * (1 - night);
    this.room.light(m, w.weather.snowfall, h);

    // Häuser
    for (const q of houses) {
      const antwort = hausantwort(w, q, dt, this.sky, this.smokes), goal = w.workshop.wunsch.freut(q.id) ? 1 : w.people.lit(q);
      this.lit[q.id] = damp(this.lit[q.id]!, Math.max(goal, antwort?.licht ?? 0), antwort ? 7 : 1.6, soft);
      this.homes.doors.set(q.id, antwort?.tür ?? 0);
      if (antwort) this.guests.push(...antwort.leute);
      this.tree[q.id] = damp(this.tree[q.id]!, q.role === 'chalet' || w.parcels.delivered.has(q.id) ? 1 : 0, 1, soft);
      this.windows.set(q.id, this.lit[q.id]!, this.tree[q.id]!, antwort?.katzen, antwort?.vorhang);
      // Häuser mit eigener Hülle bringen ihr Licht selbst mit.
      const l = this.porch[q.id]!;
      l.on = undefined;
      l.power = q.shell ? 0 : 0.6 * this.lit[q.id]!;
      // Auch am Tag fällt Licht aus der offenen Tür auf das Kind mit seinem Geschenk, sonst stünde es mittags im blauen Schatten.
      const { wunsch } = w.workshop, warm = wunsch.freut(q.id) ? TÜRSCHEIN * wunsch.draußen * day : 0;
      if (warm) {
        const abends = l.power * night;
        l.on = () => abends + warm;
        l.power = 1;
      }
    }
    this.scenery.windows(w, (slot, lit) => this.windows.set(slot, lit, 0));
    this.windows.flush();
    this.homes.doors.update(soft, vorTüren(w));
    this.homes.laden.update(w, soft, this.eng.camera.position, (...a) => this.sky.puff(...a));

    this.tracks.update(w, dt, this.eng.camera);
    this.rolling.ruhig = this.sky.calm;
    this.rolling.update(w, dt, this.eng.camera);
    this.cabin.update(this.rolling.ridden, dt);
    for (const p of this.rolling.puffs) this.sky.puff(...p);
    this.scenery.update(w, dt, this.eng.camera, cut);
    this.streichhölzer.greifen(w);
    this.figures.update(w, [...this.scenery.figures, ...this.rolling.riders, ...this.guests, ...this.feuerwerk.publikum.leute], quarterAt, { camera: this.eng.camera, height: rows }, [...this.scenery.beasts, this.feuerwerk.publikum.bruno]);
    this.flieger.update(w, this.figures);
    if (this.fine !== parts) {
      this.room.cat.stufe((this.fine = parts));
      this.maps.resize(this.eng.gl, MAP_SIZES[parts]);
    }
    this.szenen.update(w, this.room.calm);
    this.room.update(w, dt, this.eng.camera);
    this.sky.update(w, dt);
    this.pfoten.update(w);
    this.streichhölzer.update(w, dt, this.forest, this.sky, this.eng.camera.position, this.figures);
    this.holztausch.update(w, this.sky, this.figures, night, this.eng.camera.position);
    for (const s of w.people.tracks) this.print(s.x, s.z, s.heading, s.kind === 'fuchs');
    w.people.tracks.length = 0;

    this.eng.sicht(guckloch(), drinnen(this.eng.camera.position));
    const gl = this.eng.gl;
    this.shadow.far.resize(this.eng.farShadow);
    this.shadow.update(gl, view, this.mood.sunDir);
    Object.assign(bild, { view, sonne: this.shadow, fein: this.eng.fein });
    // Das erste Bild soll schnell stehen, Nahdetails kommen danach.
    if (this.shown) this.tiles.work(view);
    this.shown = true;
    this.tiles.select(soft);
    this.ground.terrain.select(view, this.shadow);
    this.forest.select(view, this.shadow, dt);
    this.maps.follow(gl, view, dt);
    this.maps.snow(gl, w.traffic.roadSnow(), w.weather.snowfall, dt * w.weather.settling, this.rolling.tracks);
    this.maps.shine(gl, night, w.power.level, [...this.rolling.lamps, ...this.tracks.lamps, ...this.figures.lamps, ...this.sky.lamps, ...this.feuerwerk.lamps, ...this.flieger.lamps, ...this.streichhölzer.lamps, ...this.holztausch.lamps]);
  }
}
