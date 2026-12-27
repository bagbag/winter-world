import * as THREE from 'three';
import { TAU, damp, makeRng, noise2, smooth } from '../core/math.ts';
import { pose } from '../core/path.ts';
import { HALF_X, HALF_Z } from '../world/layout.ts';
import type { World } from '../sim/world.ts';
import { starGeo } from './buildings.ts';
import { Geo } from './geo.ts';
import { capsule, ellipsoid, smin, surface } from './isosurface.ts';
import { U, sign } from './material.ts';

const FRAME = 8;
const TOP = -5.6;
const EX = HALF_X + FRAME, EZ = HALF_Z + FRAME;

/** Der Ausstellungsraum: gedämpft, warmes Restlicht von der Anlage. */
function roomMaterial(k = 1, side: THREE.Side = THREE.FrontSide): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side,
    uniforms: { ...U, uK: { value: k } },
    vertexShader: 'attribute vec3 color; attribute vec3 aMat; varying vec3 vC, vN, vW, vA; void main(){ vC=color; vA=aMat; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uDay,uNight,uK,uTime,uTwinkle,uAurora; varying vec3 vC,vN,vW,vA;
    void main(){ vec3 q=vec3(clamp(vW.x,-110.0,110.0),4.0,clamp(vW.z,-68.0,68.0)); vec3 L=q-vW; float d=length(L); L/=d;
      float nl=max(dot(vN,L),0.0)*0.75+0.25; float f=1.0/(1.0+d*d*0.0011);
      vec3 spill=mix(vec3(0.24,0.17,0.13), vec3(0.95,0.86,0.74), uDay)*f*nl;
      vec3 top=vec3(1.0,0.86,0.70)*max(vN.y,0.0)*smoothstep(170.0,60.0,length(vW.xz))*(0.02+0.30*uDay);
      vec3 c=vC*(spill+top+vec3(0.012,0.014,0.022))*uK;
      c+=vC*vec3(0.02,0.12,0.08)*uAurora*f;
      float tw=0.75+0.25*sin(uTime*0.7*uTwinkle+vW.x*3.1+vW.y*1.7);
      c+=vC*vA.y*tw;
      gl_FragColor=vec4(c,1.0); }`,
  });
}

export class Room {
  readonly group = new THREE.Group();
  private cat = new THREE.Group();
  private head = new THREE.Group();
  private body: THREE.Mesh;
  private paws: THREE.Group[] = [];
  private tail: THREE.Object3D[] = [];
  private lids: THREE.Object3D[] = [];
  private pupils: THREE.Object3D[] = [];
  private ears: THREE.Object3D[] = [];
  private look = new THREE.Vector2();
  private stars: THREE.Points;
  private levers: THREE.Object3D[] = [];
  private bulbs: THREE.Mesh[] = [];
  readonly panel = new THREE.Vector3(EX - 3.4, TOP + 1.8, 33);

  constructor() {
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
    // Raum
    const Y = -56, R = 300, B = -215;
    g.box(R * 2, 1, 620, 0, Y - 1, 40, 0x4a3425);
    for (let x = -R; x < R; x += 17) g.box(0.4, 0.06, 620, x, Y, 40, 0x2c1e15);
    g.box(R * 2, 250, 2, 0, Y, B, 0x39424d);
    g.box(R * 2, 62, 3, 0, Y, B + 1, 0x4c3626);
    g.box(R * 2, 3, 5, 0, Y + 62, B + 1.5, 0x6b4a30);
    for (let x = -R + 20; x < R; x += 40) g.box(32, 46, 1, x, Y + 8, B + 2.6, 0x59402d);
    for (const s of [-1, 1]) g.box(2, 250, 620, s * R, Y, 40, 0x2f3740);
    // Fenster mit Winternacht
    g.box(84, 78, 3, -104, 26, B + 2, 0x8a7a66);
    for (const x of [-124, -84]) for (const y of [30, 66]) g.box(37, 33, 1, x, y, B + 3.4, 0x2a4a7a, { glow: 0.55 });
    for (let i = 0; i < 26; i++) g.ball(0.5 + rng() * 0.5, -142 + rng() * 76, 32 + rng() * 64, B + 4.2, 0xdfe8f6, { glow: 0.35 }, 6);
    g.box(92, 3, 9, -104, 23, B + 5, 0x8a7a66);
    // Weihnachtsbaum in der Zimmerecke
    const tx = 168, tz = -160;
    g.cyl(5, 6, 14, tx, Y, tz, 0x6b2b28, {}, 14);
    for (let i = 0; i < 6; i++) g.cone(44 - i * 6.6, 40, tx, Y + 12 + i * 19, tz, i % 2 ? 0x17382a : 0x1b4030, {}, 16);
    for (let i = 0; i < 150; i++) {
      const t = rng(), a = rng() * TAU, r = (44 - t * 38) * 0.86;
      g.ball(1.1 + rng() * 0.6, tx + Math.cos(a) * r, Y + 15 + t * 118, tz + Math.sin(a) * r, [0xffb765, 0xff6a4a, 0xffd98a, 0x7fc4ff][i % 4]!, { glow: 1.5 }, 6);
    }
    g.add(starGeo(), tx, Y + 158, tz, 8, 8, 8, 0xffd98a, { glow: 1.6 });
    // Regal mit Bausatzkartons, Bilder
    g.box(100, 3, 16, 44, 34, B + 9, 0x6b4a30);
    for (let i = 0; i < 12; i++) g.box(6 + rng() * 3, 10 + rng() * 11, 11, 0 + i * 8, 37, B + 9, [0x8c2f2b, 0x35506b, 0xb98a3a, 0x2f5d4a, 0x6d5a7c][i % 5]!);
    g.box(46, 34, 2, 44, 74, B + 2, 0x7a5a34);
    g.box(41, 29, 1, 44, 76.5, B + 3, 0x93a9b8);
    g.box(41, 10, 1, 44, 76.5, B + 3.3, 0xd6dde4);
    g.cone(9, 17, 36, 84, B + 3.4, 0x5b6b72, { sz: 0.05 }, 4);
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
      dots.push(a * 2.1, 168 + b * 1.5, B + 20 - b * 0.2);
      sizes.push(3.4);
    }
    for (let i = 0; i < 90; i++) {
      dots.push((rng() - 0.5) * 520, 110 + rng() * 80, B + 16);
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

    this.body = this.buildCat();
    this.group.add(this.cat);
    this.cat.visible = false;
  }

  private buildCat(): THREE.Mesh {
    const fur = new THREE.Color(0xb8692f), stripe = new THREE.Color(0x6f3517), cream = new THREE.Color(0xf0dcc0), pink = new THREE.Color(0xd98a80), c = new THREE.Color();
    const furMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    furMat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uDay: U.uDay, uNight: U.uNight });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWn; varying vec3 vL;').replace('#include <project_vertex>', '#include <project_vertex>\nvWn=inverseTransformDirection(transformedNormal,viewMatrix); vL=position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uDay,uNight; varying vec3 vWn; varying vec3 vL;\nfloat hh(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}')
        .replace('#include <color_fragment>', '#include <color_fragment>\n float st=hh(floor(vec3(vL.x*7.0+vL.y*1.5,vL.y*2.2,vL.z*7.0))); diffuseColor.rgb*=0.86+0.26*st;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n vec3 wn=normalize(vWn); float rim=pow(1.0-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.0,1.0),2.2); totalEmissiveRadiance += diffuseColor.rgb*(max(-wn.x*0.7-wn.y*0.45+0.25,0.0)*vec3(1.0,0.66,0.36)*(0.20+0.18*uNight) + rim*vec3(0.32,0.38,0.55)*0.45 + 0.03);');
    };
    const tabby = (x: number, y: number, z: number): THREE.Color => {
      const s = Math.sin(y * 1.15 + Math.abs(x) * 0.8 + noise2(x * 0.4 + 9, z * 0.4 + y * 0.2) * 5);
      return c.copy(fur).lerp(stripe, smooth(0.25, 0.75, s) * 0.8);
    };
    // Kopf, blickt nach +z
    const headF = (x: number, y: number, z: number) => {
      const ax = Math.abs(x);
      let d = ellipsoid(x, y, z, 6.3, 5.5, 5.5);
      d = smin(d, ellipsoid(ax - 3.2, y + 1.7, z - 2.2, 3, 2.6, 3), 2);
      d = smin(d, ellipsoid(ax - 1.15, y + 1.95, z - 5, 1.75, 1.35, 1.5), 1);
      d = smin(d, ellipsoid(x, y + 3.2, z - 4.3, 1.5, 1.1, 1.3), 1.1);
      d = smin(d, ellipsoid(x, y - 0.6, z - 4.6, 1.2, 2.2, 1.4), 1.6);
      // Augenhöhlen
      d = Math.max(d, -(Math.hypot(ax - 2.45, y - 0.55, z - 6.1) - 1.55));
      return smin(d, ellipsoid(x, y + 5.5, z + 3, 4.6, 5, 4), 2.5);
    };
    const hg = surface(headF, [-8.5, -10, -8.5], [8.5, 7, 8], 0.34, (x, y, z, n) => {
      const ax = Math.abs(x);
      const m = Math.max(smooth(2.8, 1.5, Math.hypot(ax * 0.75, (y + 2.5) * 0.9)) * smooth(2, 4, z), smooth(-3, -5.5, y) * smooth(-1, 2, z));
      const forehead = y > 1.5 && z > 0 ? smooth(0.2, 0.8, Math.sin(ax * 2.6 + 1.2)) * smooth(1.5, 3, y) * 0.8 : 0;
      tabby(x, y, z);
      if (z > 1) c.lerp(fur, 0.55).lerp(stripe, forehead);
      return void n, c.lerp(cream, m);
    });
    this.head.add(new THREE.Mesh(hg, furMat));
    for (const s of [-1, 1]) {
      const e = new THREE.Group();
      const eg = surface(
        (x, y, z) => {
          const t = Math.min(1, Math.max(0, y / 5.2)), r = 2.45 * (1 - t) + 0.12;
          const cone = Math.max((Math.hypot(x, z * 1.5) - r) * 0.8, -y - 0.6, y - 5.3);
          return Math.max(cone, -(Math.max((Math.hypot(x, (z - 0.9) * 1.3) - r * 0.72) * 0.8, y - 4.4)));
        },
        [-3.2, -1.2, -2.6], [3.2, 5.8, 2.6], 0.26,
        (x, y, z) => (z > 0.1 && Math.hypot(x, z) < 2.1 * (1 - y / 5.6) ? c.copy(pink).lerp(fur, 0.25) : c.copy(fur).lerp(stripe, smooth(2.5, 5, y) * 0.6)),
      );
      e.add(new THREE.Mesh(eg, furMat));
      e.position.set(s * 3.5, 3.6, -0.3);
      e.rotation.set(-0.08, s * 0.3, -s * 0.36);
      this.head.add(e);
      this.ears.push(e);

      const eye = new THREE.Group();
      eye.position.set(s * 2.4, 0.55, 4.05);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(1.42, 28, 20),
        new THREE.ShaderMaterial({
          uniforms: { uDay: U.uDay },
          vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.0); vV=-m.xyz; gl_Position=projectionMatrix*m; }',
          fragmentShader: `uniform float uDay; varying vec3 vP,vN,vV; void main(){ vec3 p=normalize(vP); float r=length(p.xy);
            vec3 c=mix(vec3(0.86,0.62,0.10),vec3(0.38,0.58,0.16),smoothstep(0.25,0.75,r)); c*=0.75+0.35*sin(atan(p.y,p.x)*34.0)*0.4; c=mix(c,vec3(0.02),smoothstep(0.76,0.84,r));
            float w=mix(0.36,0.14,uDay); float sl=length(vec2(p.x/w,p.y/0.68)); c=mix(vec3(0.004),c,smoothstep(0.9,1.02,sl)); if(p.z<0.0)c=vec3(0.02);
            vec3 n=normalize(vN),v=normalize(vV); float hi=pow(max(dot(reflect(-v,n),normalize(vec3(-0.35,0.75,0.5))),0.0),60.0);
            gl_FragColor=vec4(c*(0.42+0.6*uDay)+hi*1.6+0.05*pow(1.0-clamp(dot(n,v),0.0,1.0),3.0),1.0); }`,
        }),
      );
      eye.add(ball);
      this.pupils.push(ball);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(1.53, 24, 12, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa65c28, roughness: 1, side: THREE.DoubleSide }));
      eye.add(lid);
      this.lids.push(lid);
      this.head.add(eye);
    }
    const ng = new Geo();
    ng.ball(0.62, 0, -1.02, 6.45, 0xc97468, { sx: 1.25, sy: 0.75, sz: 0.7 }, 12);
    for (const s of [-1, 1]) {
      ng.beam([0, -1.4, 6.4], [0, -2.1, 6.42], 0.07, 0x5a2f22);
      ng.beam([0, -2.1, 6.42], [s * 1.1, -2.6, 6.1], 0.07, 0x5a2f22);
      for (let i = 0; i < 4; i++) ng.beam([s * 1.7, -1.6 - i * 0.28, 5.9], [s * 8.2, -0.7 - i * 0.95, 5.2 - i * 0.2], 0.028, 0xf4efe6);
    }
    this.head.add(new THREE.Mesh(ng.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })));
    this.head.rotation.order = 'YXZ';
    this.cat.add(this.head);

    const bg = surface(
      (x, y, z) => smin(smin(ellipsoid(x, y + 8, z + 5, 7, 10, 7), ellipsoid(x, y + 24, z + 9, 10.5, 15, 11), 5), capsule(Math.abs(x), y, z, [4.6, -9, -2], [4.2, -17, 2], 3.4, 2.4), 2.5),
      [-13, -40, -22], [13, 4, 6], 0.7,
      (x, y, z) => tabby(x, y, z).lerp(cream, smooth(-2.5, 1.5, z) * smooth(4, 1.5, Math.abs(x)) * smooth(-24, -12, y)),
    );
    const body = new THREE.Mesh(bg, furMat);
    this.cat.add(body);
    for (const s of [-1, 1]) {
      const p = new THREE.Group();
      const pg = surface(
        (x, y, z) => {
          let d = capsule(x, y, z, [0, -1.8, -11], [0, 0.4, -1], 2.4, 1.8);
          d = smin(d, ellipsoid(x, y, z - 0.9, 2.15, 1.45, 2.3), 1);
          for (const t of [-1.25, -0.42, 0.42, 1.25]) d = smin(d, ellipsoid(x - t, y + 0.35, z - 2.5 + Math.abs(t) * 0.35, 0.62, 0.85, 0.95), 0.45);
          return d;
        },
        [-3.4, -5.4, -14], [3.4, 3.2, 4.6], 0.3,
        (x, y, z) => tabby(x * 1.4, z * 1.3, y).lerp(cream, smooth(-2.2, 0.2, z)),
      );
      const pm = new THREE.Mesh(pg, furMat);
      pm.castShadow = true;
      p.add(pm);
      this.cat.add(p);
      this.paws.push(p);
      void s;
    }
    for (let i = 0; i < 44; i++) {
      const t = new THREE.Mesh(new THREE.SphereGeometry(1.75 - i * 0.012, 14, 10), new THREE.MeshStandardMaterial({ color: i % 11 < 6 ? 0xb8692f : 0x8a4a22, roughness: 1 }));
      this.cat.add(t);
      this.tail.push(t);
    }
    // Lokales +z zeigt zur Anlage (−x)
    this.cat.rotation.y = -Math.PI / 2;
    return body;
  }

  private o = pose();
  update(w: World, dt: number): void {
    w.power.failed.forEach((f, i) => {
      const l = this.levers[i];
      if (!l) return;
      l.rotation.z = damp(l.rotation.z, f ? -0.75 : 0.55, 7, dt);
      (this.bulbs[i]!.material as THREE.MeshBasicMaterial).color.setHex(f ? 0x2a120c : 0xffb040);
    });
    const t = w.events.t.katze!;
    this.cat.visible = t >= 0;
    if (t < 0) return;
    const up = smooth(0.3, 6.5, t) * (1 - smooth(27, 33.5, t));
    const peek = smooth(0.3, 3, t) * (1 - smooth(30, 33.5, t));
    this.cat.position.set(EX + 11.5, TOP - 18 + peek * 8 + up * 27, 19);
    // Blick folgt erst dem Zug, dann dem Pult, dann dem Zuschauer
    let tx: number, ty: number, tz: number;
    if (t < 11) {
      const train = w.rail.trains[t < 7 ? 0 : 2]!;
      w.rail.point(train, 3, this.o);
      [tx, ty, tz] = [this.o.x, 1, this.o.z];
    } else if (t < 17) [tx, ty, tz] = [this.panel.x, TOP, this.panel.z];
    else if (t < 20) [tx, ty, tz] = [-12, 6, 5];
    else [tx, ty, tz] = [w.viewer.x, w.viewer.y, w.viewer.z];
    const c = this.cat.position;
    const dx = tx - c.x, dy = ty - (c.y + 4), dz = tz - c.z;
    // Welt → Katze: Vorwärts ist −x, rechts ist −z
    const yaw = Math.max(-1.25, Math.min(1.25, Math.atan2(dz, -dx)));
    const pitch = Math.max(-0.5, Math.min(0.75, -Math.atan2(dy, Math.hypot(dx, dz))));
    this.look.x = damp(this.look.x, yaw, 2.4, dt);
    this.look.y = damp(this.look.y, pitch, 2.4, dt);
    this.head.rotation.set(this.look.y, this.look.x, Math.sin(t * 0.6) * 0.05 + (t > 20 && t < 26 ? 0.2 * smooth(20, 21.5, t) : 0));
    this.head.position.set(0, 3.2 + Math.sin(t * 1.5) * 0.12, 1.5);
    this.body.scale.set(1, 1 + Math.sin(t * 1.5) * 0.006, 1);
    // Pfoten auf dem Rahmen; die eine tastet zum Pult und tippt
    const L = this.paws[0]!, R = this.paws[1]!;
    const edge = TOP + 1.35 - c.y;
    const rise = smooth(1.2, 3.4, t) * (1 - smooth(27.5, 29.5, t));
    L.position.set(-5.4, -14 + rise * (edge + 14), 9.6);
    L.rotation.set(0.1, 0, 0);
    const reach = smooth(11.5, 14, t) * (1 - smooth(16.6, 19, t));
    const tap = reach * (Math.sin(smooth(14, 15, t) * Math.PI) * 2.2);
    R.position.set(5.2 + reach * 7, -14 + rise * (edge + 14) + reach * 3.4 + tap, 9.6 + reach * 2.2);
    R.rotation.set(0.1, reach * 0.5, 0);
    const blink = Math.max(smooth(0.12, 0, Math.abs(((t + 1) % 4.6) - 0.2)), t > 21.5 && t < 24.5 ? smooth(21.5, 22.4, t) * (1 - smooth(23.4, 24.4, t)) : 0);
    this.lids.forEach((l) => (l.rotation.x = -0.72 + blink * 1.75));
    this.pupils.forEach((p) => p.rotation.set(this.look.y * 0.12, this.look.x * 0.12, 0));
    const scare = smooth(15, 15.3, t) * (1 - smooth(17.5, 19.5, t));
    this.ears.forEach((e, i) => (e.rotation.x = -0.08 - scare * 0.5 + (Math.sin(t * 2.1 + i * 2) > 0.97 ? 0.18 : 0)));
    this.tail.forEach((s, i) => {
      const u = i / 43;
      s.position.set(7 + Math.sin(u * 2.4 + t * 0.9) * 3.4 * u + u * 6, -24 + u * 30, -16 - Math.cos(u * 2 + t * 0.7) * 3 * u);
    });
  }
}
