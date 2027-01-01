import { Gastmaus } from './gastmaus.ts';
import * as THREE from 'three';
import { makeRng } from '../core/math.ts';
import { pose } from '../core/path.ts';
import { AUFTRITTE, type Auftritt, KATZENPLATZ, Katze, bank, RADSCHALTER, besuch, katzeImFilm, radschalter, verstecken } from '../regions/klemmenau/katzenwarte/index.ts';
import { pult } from '../regions/klemmenau/umspannwerk/index.ts';
import { setPose, type Part } from '../regions/model.ts';
import { ANTWORT, ANTWORT_JE, FARBEN, KEKS, RAHMEN, VORN } from '../world/fundstuecke.ts';
import { HALF_X, HALF_Z } from '../world/layout.ts';
import { Events } from '../sim/events.ts';
import { griff } from '../sim/griffe.ts';
import { besuchsart } from '../sim/stories/katze.ts';
import type { World } from '../sim/world.ts';
import type { Quality } from './engine.ts';
import { Geo } from './geo.ts';
import type { Mood } from './light.ts';
import { U, matStatic } from './material.ts';
import { Movers } from './movers.ts';
import { Nachtlicht } from './nachtlicht.ts';
import { PARLOR_SIDE, buildParlor, lightParlor, roomMaterial } from './parlor.ts';
import { Signs } from './signs.ts';
import { Taschentuch } from './taschentuch.ts';
import { hatch, plainSides, plasterBack } from './table/carcass.ts';
import { Prints, printed } from './table/prints.ts';
import { graded } from './zellen.ts';

const FRAME = 8;
const TOP = RAHMEN;
const BACK_STARS = -(HALF_Z + 180);
const EX = HALF_X + FRAME, EZ = HALF_Z + FRAME;
/** `Movers` meldet darin, wo etwas steht. Hier fragt niemand danach. */
const RAUM = new THREE.Box3();

/** Runder Keks mit einer Bissstelle vorn rechts: drei Zähne nebeneinander. Liegt auf y = 0. */
function gebissen(r: number, dick: number): THREE.BufferGeometry {
  const biss = [0.2, 0.62, 1.04].map((a) => ({ a, weit: r * 0.98, r: r * 0.3 })), rand = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    return new THREE.Vector2(Math.cos(a), -Math.sin(a)).multiplyScalar(biss.reduce((k, b) => {
      const quer = b.weit * Math.sin(a - b.a), längs = b.weit * Math.cos(a - b.a);
      return Math.abs(quer) < b.r && längs > 0 ? Math.min(k, längs - Math.sqrt(b.r * b.r - quer * quer)) : k;
    }, r));
  });
  return new THREE.ExtrudeGeometry(new THREE.Shape(rand), { depth: dick, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

export class Room {
  readonly group = new THREE.Group();
  /** Die Katze am Tischrand. Ihre Feinheit folgt der Qualitätsstufe (`stufe`). */
  readonly cat: Katze;
  /** Weniger Bewegung: Die Katze erschrickt nur ein wenig. */
  calm = false;
  private stars: THREE.Points;
  private bench: THREE.Mesh;
  private tuch: Taschentuch;
  /** Klappe in der Rückseite des Gipsgebirges */
  private door = new THREE.Group();
  /** Hebel und Lämpchen: Bewegliches am Schaltpult und am Schalter des Klebebandrads, in einem Zeichenaufruf */
  private readonly griffe = new Movers();
  private moving: (readonly [Part, THREE.Object3D])[] = [];
  readonly panel = new THREE.Vector3(EX - 3.4, TOP + 1.8, 33);

  constructor(quality: Quality) {
    const rng = makeRng(3);
    const g = new Geo();
    g.snow = 0;
    // Rahmen
    const oak = 0x8a5a34, dark = 0x5e3b22;
    g.stuff = 'holz';
    for (const s of [-1, 1]) {
      g.box(EX * 2, 2.2, FRAME - 0.4, 0, TOP - 2.2, s * (HALF_Z + FRAME / 2 + 0.1), oak);
      g.box(FRAME - 0.4, 2.2, HALF_Z * 2, s * (HALF_X + FRAME / 2 + 0.1), TOP - 2.2, 0, oak);
      g.box(EX * 2 + 1.4, 0.9, 1, 0, TOP - 0.55, s * (EZ - 0.2), dark);
      g.box(1, 0.9, EZ * 2, s * (EX - 0.2), TOP - 0.55, 0, dark);
      g.box(EX * 2 + 0.8, 5, 1.4, 0, TOP - 7, s * (EZ - 1.2), dark);
      g.box(1.4, 5, EZ * 2, s * (EX - 1.2), TOP - 7, 0, dark);
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      g.box(9, 44, 9, x * (EX - 8), -56, z * (EZ - 8), dark);
      g.box(FRAME + 0.9, 0.5, FRAME + 0.9, x * (HALF_X + FRAME / 2 + 0.05), TOP - 0.1, z * (HALF_Z + FRAME / 2), 0x9c6a3e);
    }
    g.stuff = 'lack';
    // Fundstücke auf dem Rahmen: Pinsel, Farbdöschen, Büroklammer, Kekskrümel
    const F = TOP + 0.02, fz = VORN, dose = FARBEN.x, keks = KEKS.x;
    g.cyl(1.5, 1.5, 2, dose, F, fz, 0xd9d5cc, {}, 22);
    g.cyl(1.35, 1.35, 0.1, dose, F + 1.92, fz, 0xb5342f, {}, 22);
    g.cyl(1.5, 1.5, 0.5, dose + 4.4, F, fz + 0.8, 0xc9c4ba, {}, 22);
    g.cyl(1.5, 1.5, 2, dose - 3.8, F, fz + 0.9, 0xd9d5cc, {}, 22);
    g.cyl(1.35, 1.35, 0.1, dose - 3.8, F + 1.92, fz + 0.9, 0x2f6b4a, {}, 22);
    g.beam([60, F + 0.4, fz + 1], [79, F + 0.4, fz - 1.2], 0.34, 0x2c4f7a);
    g.beam([79, F + 0.4, fz - 1.2], [82, F + 0.4, fz - 1.55], 0.38, 0xc9ced4);
    g.beam([82, F + 0.4, fz - 1.55], [85, F + 0.4, fz - 1.9], 0.3, 0xb5342f);
    for (let i = 0; i < 30; i++) g.ball(0.1 + rng() * 0.28, keks - 19 + rng() * 13, F + 0.08, fz - 1.6 + rng() * 3.6, 0xb98a4e, { sy: 0.6 }, 5);
    g.add(gebissen(3.4, 0.7), keks, F, fz - 0.1, 1, 1, 1, 0xb98a4e);
    for (let i = 0; i < 5; i++) g.ball(0.32, keks + Math.cos(i * 1.3) * 2, F + 0.72, fz + Math.sin(i * 1.3) * 2, 0x4a2a1c, {}, 7);
    for (const [x, z, r] of [[3.3, 1.9, 0.3], [4, 2.7, 0.2], [2.9, 3, 0.16], [4.4, 1.6, 0.14]] as const) g.ball(r, keks + x, F + 0.08, fz + z, 0xb98a4e, { sy: 0.6 }, 5);
    // Staubflusen
    for (let i = 0; i < 26; i++) g.ball(0.22 + rng() * 0.3, -EX + rng() * EX * 2, F + 0.1, -HALF_Z - 4 - rng() * 3.4, 0x8f8a86, { sy: 0.4, sx: 1.7, ry: rng() * 3 }, 5);
    const prints = new Prints(), frame = new Geo(), skin = new Geo(), sheet = roomMaterial(1, 0.25, printed());
    frame.snow = 0;
    plasterBack(frame, skin, prints);
    plainSides(frame, skin);
    this.group.add(buildParlor(prints), graded(frame, roomMaterial(), false), graded(skin, matStatic), new THREE.Mesh(prints.geometry(), sheet));
    const door = hatch();
    this.door.position.set(...door.at);
    this.door.add(new THREE.Mesh(door.geo.build(), roomMaterial()), new THREE.Mesh(door.prints.geometry(), sheet));
    this.group.add(this.door, this.maus.mesh, this.maus.krümel);
    const m = new THREE.Mesh(g.build(), roomMaterial());
    this.group.add(m);

    const signs = new Signs();
    signs.add({ text: 'DER TISCH AM RAND DER WELT\nMaßstab 1:87 · Bitte nicht füttern', w: 32, h: 3.8, o: { bg: '#b8893f', fg: '#3a2510', border: '#6e4d1c', px: 40, font: '"Old Standard TT", serif' }, at: [0, TOP - 4.4, EZ - 0.36], ry: 0 });

    // Schaltpult auf dem rechten Rahmen. Festes und Bewegliches je in einem Netz: Aus der Ferne sind es nur ein paar Bildpunkte.
    const fest = new Geo(), desk = new THREE.Group(), lack = roomMaterial(1.5, 1);
    fest.snow = 0;
    fest.at(this.panel.x, TOP, this.panel.z, pult.ry, () => {
      pult.model.base(fest);
      pult.model.detail(fest);
    });
    desk.position.set(this.panel.x, TOP, this.panel.z);
    desk.rotation.y = pult.ry;
    desk.updateMatrixWorld();
    for (const part of pult.model.parts) {
      const o = this.griffe.add(part.draw, 0);
      setPose(o, part);
      desk.add(o);
      this.moving.push([part, o]);
    }
    for (const s of pult.model.signs) signs.add({ ...s, at: desk.localToWorld(new THREE.Vector3(...s.at)).toArray(), ry: s.ry + pult.ry });
    this.group.add(signs.finish());

    // Der Schalter des Klebebandrads: ein großer Kipphebel. Rot umgelegt heißt aus.
    const [sx, sy, sz] = RADSCHALTER, hoch = sy - TOP;
    fest.at(sx, TOP, sz, 0, () => {
      fest.box(4.6, hoch - 0.9, 4.2, 0, 0, 0, 0x9c6a3e).box(5.2, 0.9, 4.8, 0, hoch - 0.9, 0, 0xf3ead6).box(1.1, 0.3, 3.2, 0, hoch, 0, 0x2b2622);
      for (const [z, c] of [[-1.5, 0x3f9a62], [1.5, 0xc8302a]] as const) for (const x of [-1.7, 1.7]) fest.ball(0.4, x, hoch, z, c, { glow: 0.5 }, 9);
    });
    this.radhebel = this.griffe.add((g) => void g.cyl(0.26, 0.34, 2.1, 0, 0, 0, 0xb9c2c8, { snow: 0 }, 10).ball(0.78, 0, 2.4, 0, 0xc8302a, { snow: 0 }, 14), 0);
    this.radhebel.position.set(sx, sy, sz);
    // Kein Schatten: Das Material des Zimmers liest keine Schattenkarte.
    const griffe = this.griffe.finish(lack, this.group, true)!, kasten = graded(fest, lack, false, true);
    griffe.castShadow = griffe.receiveShadow = kasten.castShadow = false;
    this.stelle(new THREE.Camera());
    this.group.add(kasten, griffe);

    // Leuchtsterne an der Zimmerdecke bilden ein vertrautes Tier
    const dots: number[] = [], sizes: number[] = [];
    for (const [a, b] of [[-34, 0], [-37, 13], [-33, 30], [-22, 15], [0, 17], [22, 15], [33, 30], [37, 13], [34, 0], [26, -15], [9, -23], [-9, -23], [-26, -15], [-13, 2], [13, 2], [0, -8], [-4, -12], [4, -12], [-44, -8], [-46, -13], [44, -8], [46, -13]] as const) {
      dots.push(a * 2.1, 168 + b * 1.5, BACK_STARS + 20 - b * 0.2);
      sizes.push(3.4);
    }
    for (let i = 0; i < 90; i++) {
      dots.push((rng() - 0.5) * 520, 110 + rng() * 80, BACK_STARS + 16);
      sizes.push(1 + rng() * 1.3);
    }
    const sgeo = new THREE.BufferGeometry();
    sgeo.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
    sgeo.setAttribute('aS', new THREE.Float32BufferAttribute(sizes, 1));
    this.stars = new THREE.Points(
      sgeo,
      new THREE.ShaderMaterial({
        uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'attribute float aS; varying float vS; void main(){ vS=cameraPosition.z<position.z?0.0:aS; vec4 m=modelViewMatrix*vec4(position,1.0); gl_PointSize=vS*520.0/-m.z; gl_Position=projectionMatrix*m; }',
        fragmentShader: 'uniform float uNight; varying float vS; void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p); float a=(1.0-smoothstep(0.0,0.5,d)); gl_FragColor=vec4(vec3(0.35,1.0,0.62)*a*a*uNight*(vS>3.0?0.9:0.35),1.0); }',
      }),
    );
    this.group.add(this.stars);

    this.cat = new Katze(quality);
    const seat = new Geo();
    bank(seat);
    this.bench = new THREE.Mesh(seat.build(), roomMaterial(1, 1));
    for (const o of [this.cat.group, this.bench]) {
      o.position.set(...KATZENPLATZ.at);
      o.rotation.y = KATZENPLATZ.ry;
      this.group.add(o);
    }
    this.cat.group.visible = false;
    this.tuch = new Taschentuch(this.cat);
    this.group.add(this.nachtlicht.group);
    this.group.add(this.tuch.group);
  }

  /** Zimmer an Tageszeit und Wetter anpassen */
  light(m: Mood, snowfall: number, hour: number): void {
    lightParlor(m, snowfall, hour);
  }
  // Genau 3 vor der Wand liegt schon die Lochwand mit dem Werkzeug, beides flackerte ineinander.
  private readonly nachtlicht = new Nachtlicht(PARLOR_SIDE - 3.3, 78, -112);
  private o = pose();
  private readonly radhebel: THREE.Object3D;
  private readonly maus = new Gastmaus(roomMaterial());
  /** Schreibt die Lage der Hebel und Lämpchen ab. Keines verschwindet mit der Entfernung: Auch über dem ganzen Tisch sieht man sie noch als rote und gelbe Tupfer. */
  private stelle(camera: THREE.Camera): void {
    const { x, y, z } = camera.position;
    this.griffe.update(0, { x, y, z, distance: 0, calm: this.calm, camera }, Infinity, false, RAUM);
  }
  update(w: World, dt: number, eye: THREE.Camera): void {
    const camera = eye.position;
    const stand = pult.pose(w);
    for (const [part, o] of this.moving) setPose(o, part, stand[part.name]);
    // Wer klopft, dem wird geantwortet: Die Klappe ruckt im Takt aus `ANTWORT` nach außen.
    const { seit, schwung } = griff(w, 'ding:bergklappe'), klopf = seit % ANTWORT_JE;
    this.door.rotation.y = schwung && !this.calm ? -0.035 * ANTWORT.reduce((s, a) => s + (klopf > a ? Math.exp(-(klopf - a) * 16) : 0), 0) : 0;
    this.radhebel.rotation.x = -0.6 + 1.2 * radschalter(w);
    this.stelle(eye);
    const t = w.events.t.katze!;
    // Blick folgt erst einem Zug, dann dem Pult, dem Baum und dem Zuschauer; die Reihenfolge steht im Ablauf des Besuchs.
    w.rail.point(w.rail.trains[t < 7 ? 0 : 2]!, 3, this.o);
    const ballon = Events.balloon(w.hour);
    this.maus.update(w, this.calm);
    // Im Film führt die Regie die Katze. Ihre Bank kommt mit.
    const film = katzeImFilm(w, this.calm), sitz = film ?? KATZENPLATZ;
    this.bench.position.set(...sitz.at);
    this.bench.rotation.y = sitz.ry;
    if (film) {
      this.nachtlicht.set(0);
      const weg = Math.hypot(camera.x - film.at[0], camera.y - film.at[1] - 19, camera.z - film.at[2]);
      this.cat.nah = weg < 15;
      // Ist die Kamera nachts bei ihr, soll man ihr Gesicht sehen.
      this.cat.stelle(film.at, film.ry, film.licht, weg > 50 || (w.hour > 7 && w.hour < 17));
      this.cat.update(film.stand, w.time, {}, camera);
      this.tuch.update(w, this.calm);
      return;
    }
    this.cat.nah = false;
    // Spielt jemand Verstecken mit ihr, ist sie dort und nirgends sonst.
    const spiel = verstecken(w);
    this.nachtlicht.set(spiel ? 1 - w.daylight : 0);
    if (spiel) {
      const { at, ry, licht, dunkel } = spiel.platz;
      this.cat.stelle(at, ry, licht, false, dunkel);
      this.cat.update(spiel.stand, w.time, { zuschauer: [w.viewer.x, w.viewer.y, w.viewer.z] }, camera);
      this.tuch.update(w, this.calm);
      return;
    }
    this.tuch.update(w, this.calm);
    const { auftritt } = w.events, kurz: Auftritt | null = auftritt && AUFTRITTE[auftritt.was], platz: ReturnType<Auftritt['platz']> = auftritt && kurz ? kurz.platz(auftritt.t) : { ...KATZENPLATZ, licht: [-1, 0] };
    this.cat.stelle(platz.at, platz.ry, platz.licht, !!kurz, platz.dunkel);
    const da = auftritt && kurz ? kurz.stand(auftritt.t) : besuch(t, besuchsart(w));
    this.cat.update(da && this.calm ? { ...da, schreck: da.schreck * 0.3 } : da, w.time, { zug: [this.o.x, 1, this.o.z], pult: this.panel.toArray(), maus: this.maus.mesh.position.toArray(), baum: [-12, 6, 5], ballon: [ballon.x, ballon.y, ballon.z], zuschauer: [w.viewer.x, w.viewer.y, w.viewer.z] }, camera);
  }
}
