import * as THREE from 'three';
import { damp, makeRng } from '../core/math.ts';
import { pose } from '../core/path.ts';
import { KATZENPLATZ, Katze, bank, besuch } from '../regions/klemmenau/katzenwarte/index.ts';
import { HALF_X, HALF_Z } from '../world/layout.ts';
import type { World } from '../sim/world.ts';
import type { Quality } from './engine.ts';
import { Geo } from './geo.ts';
import type { Mood } from './light.ts';
import { U, sign } from './material.ts';
import { buildParlor, lightParlor, roomMaterial } from './parlor.ts';

const FRAME = 8;
const TOP = -5.6;
const BACK_STARS = -(HALF_Z + 180);
const EX = HALF_X + FRAME, EZ = HALF_Z + FRAME;

export class Room {
  readonly group = new THREE.Group();
  /** Die Katze am Tischrand. Ihre Feinheit folgt der Qualitätsstufe (`stufe`). */
  readonly cat: Katze;
  private stars: THREE.Points;
  private levers: THREE.Object3D[] = [];
  private bulbs: THREE.Mesh[] = [];
  readonly panel = new THREE.Vector3(EX - 3.4, TOP + 1.8, 33);

  constructor(quality: Quality) {
    const rng = makeRng(3);
    const g = new Geo();
    g.snow = 0;
    // Rahmen
    const oak = 0x8a5a34, dark = 0x5e3b22;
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
      g.box(FRAME + 0.6, 0.5, FRAME + 0.6, x * (HALF_X + FRAME / 2), TOP - 0.1, z * (HALF_Z + FRAME / 2), 0x9c6a3e);
    }
    // Fundstücke auf dem Rahmen: Pinsel, Farbdöschen, Büroklammer, Kekskrümel
    const F = TOP + 0.02, fz = HALF_Z + 4;
    g.cyl(1.5, 1.5, 2, 52, F, fz, 0xd9d5cc, {}, 22);
    g.cyl(1.35, 1.35, 0.1, 52, F + 1.92, fz, 0xb5342f, {}, 22);
    g.cyl(1.5, 1.5, 0.5, 56.4, F, fz + 0.8, 0xc9c4ba, {}, 22);
    g.cyl(1.5, 1.5, 2, 48.2, F, fz + 0.9, 0xd9d5cc, {}, 22);
    g.cyl(1.35, 1.35, 0.1, 48.2, F + 1.92, fz + 0.9, 0x2f6b4a, {}, 22);
    g.beam([60, F + 0.4, fz + 1], [79, F + 0.4, fz - 1.2], 0.34, 0x2c4f7a);
    g.beam([79, F + 0.4, fz - 1.2], [82, F + 0.4, fz - 1.55], 0.38, 0xc9ced4);
    g.beam([82, F + 0.4, fz - 1.55], [85, F + 0.4, fz - 1.9], 0.3, 0xb5342f);
    for (let i = 0; i < 30; i++) g.ball(0.1 + rng() * 0.28, -40 + rng() * 13, F + 0.08, fz - 1.6 + rng() * 3.6, 0xb98a4e, { sy: 0.6 }, 5);
    g.cyl(3.4, 3.4, 0.7, -46, F, fz - 0.1, 0xb98a4e, {}, 18);
    for (let i = 0; i < 5; i++) g.ball(0.32, -46 + Math.cos(i * 1.3) * 2, F + 0.72, fz + Math.sin(i * 1.3) * 2, 0x4a2a1c, {}, 7);
    g.box(2.6, 1.6, 3, -46 + 2.7, F, fz - 2.4, oak, { ry: 0.6 });
    // Staubflusen
    for (let i = 0; i < 26; i++) g.ball(0.22 + rng() * 0.3, -EX + rng() * EX * 2, F + 0.1, -HALF_Z - 1.6 - rng() * 5, 0x8f8a86, { sy: 0.4, sx: 1.7, ry: rng() * 3 }, 5);
    this.group.add(buildParlor());
    const m = new THREE.Mesh(g.build(), roomMaterial());
    this.group.add(m);

    const plate = sign('DER TISCH AM RAND DER WELT\nMaßstab 1:87 · Bitte nicht füttern', 32, 3.8, { bg: '#b8893f', fg: '#3a2510', border: '#6e4d1c', px: 40, font: '"Old Standard TT", serif' });
    plate.position.set(0, TOP - 4.4, EZ - 0.36);
    this.group.add(plate);

    // Schaltpult auf dem rechten Rahmen
    const pg = new Geo();
    pg.snow = 0;
    pg.box(6.4, 2, 17, 0, 0, 0, 0x4c5a55, { rz: -0.16 });
    pg.box(6, 0.12, 16.4, 0.16, 2, 0, 0xcfc4a8, { rz: -0.16 });
    for (let i = 0; i < 6; i++) pg.box(0.7, 0.06, 1.4, -1.6, 2.38, -6.4 + i * 2.3, 0x2a2a2e, { rz: -0.16 });
    pg.torus(1.2, 0.18, 1.5, 2.0, 5.2, 0x2a2a2e, { rx: Math.PI / 2 });
    for (let i = 0; i < 5; i++) pg.box(1.4, 0.05, 0.12, 0.4, 2.13, -6.4 + i * 2.3, 0x9b3b2f, { rz: -0.16 });
    const pm = new THREE.Mesh(pg.build(), roomMaterial(1.5));
    pm.position.set(this.panel.x, TOP, this.panel.z);
    this.group.add(pm);
    for (let i = 0; i < 6; i++) {
      const lg = new Geo();
      lg.snow = 0;
      lg.cyl(0.13, 0.16, 1.5, 0, 0, 0, 0xc9ced4);
      lg.ball(0.36, 0, 1.6, 0, i === 5 ? 0x31608a : 0xb5342f, {}, 10);
      const l = new THREE.Mesh(lg.build(), roomMaterial(1.5));
      l.position.set(this.panel.x - 1.6, TOP + 2.35, this.panel.z - 6.4 + i * 2.3);
      this.group.add(l);
      this.levers.push(l);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb040 }));
      b.position.set(this.panel.x + 1, TOP + 2.2, this.panel.z - 6.4 + i * 2.3);
      this.group.add(b);
      this.bulbs.push(b);
    }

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
        vertexShader: 'attribute float aS; varying float vS; void main(){ vS=aS; vec4 m=modelViewMatrix*vec4(position,1.0); gl_PointSize=aS*520.0/-m.z; gl_Position=projectionMatrix*m; }',
        fragmentShader: 'uniform float uNight; varying float vS; void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p); float a=(1.0-smoothstep(0.0,0.5,d)); gl_FragColor=vec4(vec3(0.35,1.0,0.62)*a*a*uNight*(vS>3.0?0.9:0.35),1.0); }',
      }),
    );
    this.group.add(this.stars);

    this.cat = new Katze(quality);
    const seat = new Geo();
    bank(seat);
    const bench = new THREE.Mesh(seat.build(), roomMaterial());
    for (const o of [this.cat.group, bench]) {
      o.position.set(...KATZENPLATZ.at);
      o.rotation.y = KATZENPLATZ.ry;
      this.group.add(o);
    }
    this.cat.group.visible = false;
  }

  /** Zimmer an Tageszeit und Wetter anpassen */
  light(m: Mood, snowfall: number, hour: number): void {
    lightParlor(m, snowfall, hour);
  }
  private o = pose();
  update(w: World, dt: number, camera: THREE.Vector3): void {
    w.power.failed.forEach((f, i) => {
      const l = this.levers[i];
      if (!l) return;
      l.rotation.z = damp(l.rotation.z, f ? -0.75 : 0.55, 7, dt);
      (this.bulbs[i]!.material as THREE.MeshBasicMaterial).color.setHex(f ? 0x2a120c : 0xffb040);
    });
    const t = w.events.t.katze!;
    // Blick folgt erst einem Zug, dann dem Pult, dem Baum und dem Zuschauer; die Reihenfolge steht im Ablauf des Besuchs.
    w.rail.point(w.rail.trains[t < 7 ? 0 : 2]!, 3, this.o);
    this.cat.update(besuch(t, 'abwehr'), w.time, { zug: [this.o.x, 1, this.o.z], pult: this.panel.toArray(), baum: [-12, 6, 5], zuschauer: [w.viewer.x, w.viewer.y, w.viewer.z] }, camera);
  }
}
