import * as THREE from 'three';
import type { Quality } from '../contract.ts';
import type { XZ } from '../core/path.ts';
import { abgeben } from './kopie.ts';
import type { Lamp, Lights } from './lightmap.ts';
import { HALF_X, HALF_Z } from '../world/layout.ts';
import { U } from './material.ts';
import type { View } from './view.ts';

/**
 * Vier Kanäle für mehr als vier Zeichen: Pflaster gibt es nur in der Stadt, Kupfer nur auf der Platine und als Lesebändchen
 * bei den Büchern. Strich ist auf Straßen die Fahrbahnmarkierung. Neben ihnen ist er auf der Platine Aufdruck oder Bohrung,
 * in der Wolle der zugefrorene Bach und sonst der Fußweg.
 */
export type Ink = 'straße' | 'pflaster' | 'kies' | 'strich' | 'kupfer';
const CHANNEL: Record<Ink, number> = { straße: 0, pflaster: 1, kies: 2, strich: 3, kupfer: 1 };
/** Reichweite des Abstandsfelds beiderseits einer Kante, in Welteinheiten; auch im Shader (`edge`) */
export const SPREAD = 0.6;
/** Kennzeichen für eine Form mit eigener Farbe statt eines Kanals */
const COLORED = 4;
const tint = (ink: Ink | THREE.Color): number[] => (typeof ink === 'string' ? [CHANNEL[ink], 0, 0, 0] : [COLORED, ink.r, ink.g, ink.b]);

/**
 * Bodenbemalung als Zeichenliste. Gespeichert werden Formen, nicht Bildpunkte: So lässt sich jeder
 * Ausschnitt in jeder Schärfe erzeugen.
 */
export class Chart {
  readonly bands: number[] = [];
  readonly areas: number[] = [];
  readonly corners: number[] = [];
  readonly shades: number[] = [];
  colored = false;
  /** Raster der Bodenarten: Farbe mal Deckung, dazu die Deckung */
  ground: { w: number; h: number; data: Uint8Array<ArrayBuffer> } | null = null;

  /** Bodenarten des ganzen Tisches als weiche Grundfarbe unter aller Bemalung. Harte Kanten gehören in `area` oder `band`. */
  land(ground: NonNullable<Chart['ground']>): this {
    this.ground = ground;
    this.colored = true;
    return this;
  }

  /** Band entlang einer Linie; Enden stumpf, Knicke rund */
  band(line: readonly XZ[], width: number, ink: Ink | THREE.Color): this {
    this.colored ||= typeof ink !== 'string';
    const n = line.length - 1;
    for (let i = 0; i < n; i++) {
      const a = line[i]!, b = line[i + 1]!;
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-4) continue;
      this.bands.push(a[0], a[1], b[0], b[1], width / 2, (i === 0 ? 1 : 0) + (i === n - 1 ? 2 : 0), ...tint(ink));
    }
    return this;
  }
  /** Runder Punkt: ein Band ohne Länge und ohne stumpfe Enden */
  dot(x: number, z: number, r: number, ink: Ink | THREE.Color): this {
    this.colored ||= typeof ink !== 'string';
    this.bands.push(x, z, x + 0.01, z, r, 0, ...tint(ink));
    return this;
  }
  /** Geschlossene Fläche mit höchstens 64 Ecken, um `round` nach außen verrundet */
  area(ring: readonly XZ[], ink: Ink | THREE.Color, round = 0): this {
    if (ring.length > 64) throw new Error(`Bemalte Fläche mit ${ring.length} Ecken, höchstens 64 sind möglich`);
    this.colored ||= typeof ink !== 'string';
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    this.areas.push((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, this.corners.length / 2, ring.length, round, ...tint(ink));
    for (const p of ring) this.corners.push(p[0], p[1]);
    return this;
  }
  rect(x0: number, z0: number, w: number, d: number, ink: Ink | THREE.Color, round = 0): this {
    const r = round;
    return this.area([[x0 + r, z0 + r], [x0 + w - r, z0 + r], [x0 + w - r, z0 + d - r], [x0 + r, z0 + d - r]], ink, r);
  }
  ellipse(x: number, z: number, rx: number, rz: number, ink: Ink | THREE.Color): this {
    return this.area(Array.from({ length: 40 }, (_, i): XZ => [x + Math.cos((i / 40) * Math.PI * 2) * rx, z + Math.sin((i / 40) * Math.PI * 2) * rz]), ink);
  }
  /** Weiche Verschattung am Fuß eines Bauwerks */
  shadeBox(b: { x: number; z: number; ry: number; w: number; d: number }): this {
    this.shades.push(b.x, b.z, b.w / 2, b.d / 2, b.ry, -1);
    return this;
  }
  /** Weicher Fleck unter einem Baum, Stärke 0…1 */
  shadeSpot(x: number, z: number, r: number, k: number): this {
    this.shades.push(x, z, r, r, 0, k);
    return this;
  }
}

const PLACE = /* glsl */ `uniform vec4 uCrop; vec4 place(vec2 p){ return vec4((p-uCrop.xy)/uCrop.zw, 0.0, 1.0); }`;
const INK_OUT = /* glsl */ `
  varying vec4 vInk; uniform float uColored;
  vec4 ink(float d, float px){
    if (uColored > 0.5) { if (vInk.x < 3.5) discard; float c = clamp(0.5 - d/max(px,0.06), 0.0, 1.0); return vec4(vInk.yzw*c, c); }
    if (vInk.x > 3.5) discard;
    float v = clamp(0.5 - d/${(SPREAD * 2).toFixed(2)}, 0.0, 1.0);
    return v*vec4(equal(vec4(floor(vInk.x+0.5)), vec4(0.0,1.0,2.0,3.0)));
  }`;

/**
 * Breiten in Punkten: Bemalung, Farbe und Straßenschnee des ganzen Tisches, Nahausschnitt, Licht.
 * Punkte der Bemalung (`table`) je Einheit: „hoch“ 5,4, „mittel“ 4, „niedrig“ 2,7. Der weiteste Nahausschnitt (`EDGES`) hat 5,3 auf „hoch“ und 2,7 sonst, an seinem Rand wird
 * also nichts gröber. Die engeren (192 und 96) sind doppelt und viermal so fein. „mittel“ ist dichter als nötig,
 * weil sonst ferne Haltelinien und die Ziffern auf der Platine leiden. Das sieht man nur außerhalb des Nahausschnitts.
 * Alles andere hat andere Gründe:
 * Die Farbe (`tint`) verblasst bei halber Breite an schmalen Bändern wie dem rosa Filz. Der Schnee hat keinen Nahausschnitt, und eine Reifenspur ist nur 0,42 breit.
 */
export type MapSizes = { table: number; tint: number; snow: number; near: number; light: number; lightNear: number };
export const MAP_SIZES: Record<Quality, MapSizes> = {
  hoch: { table: 4096, tint: 2048, snow: 4096, near: 2048, light: 1024, lightNear: 1024 },
  mittel: { table: 3072, tint: 2048, snow: 4096, near: 1024, light: 1024, lightNear: 512 },
  niedrig: { table: 2048, tint: 1024, snow: 2048, near: 1024, light: 512, lightNear: 512 },
};
/** Fußschatten laufen über 1,4 und mehr Einheiten weich aus, das sind selbst von ganz nah zwei Punkte. */
const SHADE = 1024;
/** Kantenlängen des Nahausschnitts. Fest gestuft, damit sein Punktraster beim Wandern stehen bleibt. */
const EDGES = [96, 192, 384] as const;
const STAMPS = 160;

export type Track = { x: number; z: number; ry: number; w: number; l: number; k: number };

/** Ändert sich eine Lampe um weniger, sieht man es nicht, und ihr Schein wird nicht neu gemalt. Am Tag flackern drei Lampen so leise. */
const FLACKERT = 0.01;

/**
 * Alle Draufsichten der Anlage: Bemalung, eigene Farbe der Regionen, Fußschatten, Lampenlicht und Straßenschnee.
 * Bemalung und Licht liegen zweimal vor, einmal für den ganzen Tisch und einmal scharf um den Blickpunkt. Feuer hoch oben hat eine eigene Ebene in
 * der Lichtkarte des Tisches: Es beleuchtet Wipfel stärker als den Boden, und aus der Höhe fällt sein Licht so weich, dass es keinen Nahausschnitt braucht.
 */
export class GroundMaps implements Lights {
  readonly lamps: Lamp[] = [];
  /** Zahl der bisherigen Neuzeichnungen des Nahausschnitts */
  redraws = 0;
  /** Nahausschnitt benutzen; aus gilt überall die Tischkarte */
  near = true;
  private table: THREE.WebGLRenderTarget;
  private close: THREE.WebGLRenderTarget;
  private tintTable: THREE.WebGLRenderTarget;
  private tintClose: THREE.WebGLRenderTarget;
  private shade: THREE.WebGLRenderTarget;
  /** Zwei Ebenen: Lampen am Boden, Feuer hoch oben. Eine Textur, denn dem Gelände bleiben sonst keine frei. */
  private light: THREE.WebGLArrayRenderTarget;
  private lightClose: THREE.WebGLRenderTarget;
  /** Was in beiden Lichtkarten steht: Zahl der Lampen und Nahausschnitt. `n` −1: nichts Gültiges */
  private readonly schein = { n: -1, kante: 0, x: 0, z: 0, at: new Float32Array(), col: new Float32Array() };
  private snowMap: THREE.WebGLRenderTarget;
  private ink = new THREE.Scene();
  private shades = new THREE.Scene();
  private glow = new THREE.Scene();
  private blaze = new THREE.Scene();
  private flat = new THREE.Scene();
  private land = new THREE.Scene();
  private stampScene = new THREE.Scene();
  private copy = new THREE.Scene();
  private alterSchnee = { value: null as THREE.Texture | null };
  private crop = { value: new THREE.Vector4(0, 0, HALF_X, HALF_Z) };
  private colored = { value: 0 };
  private cam = new THREE.OrthographicCamera();
  private hasTint = false;
  private inkMats: THREE.ShaderMaterial[] = [];
  private lampAt = new THREE.InstancedBufferAttribute(new Float32Array(0), 3);
  private lampCol = this.lampAt;
  private lampGeo = quad();
  private fireAt = this.lampAt;
  private fireK = this.lampAt;
  private fireGeo = quad();
  private level: THREE.ShaderMaterial;
  private stampAt = new THREE.InstancedBufferAttribute(new Float32Array(STAMPS * 4), 4);
  private stampK = new THREE.InstancedBufferAttribute(new Float32Array(STAMPS * 2), 2);
  private stampGeo = quad();
  private edge = 0;
  /** Die Tischkarte ist gemalt, der Nahausschnitt auch */
  private painted = false;
  private closeUp = false;
  private started = false;
  private drift = 0;
  private c = new THREE.Color();
  private readonly max: number;

  constructor(gl: THREE.WebGLRenderer, sizes: MapSizes) {
    this.max = gl.capabilities.maxTextureSize;
    const wide = (w: number): [number, number] => this.wide(w);
    const plain = { depthBuffer: false };
    const mip = { ...plain, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 };
    const edge = Math.min(this.max, sizes.near), glow = { ...plain, format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } as const;
    this.table = new THREE.WebGLRenderTarget(...wide(sizes.table), mip);
    this.close = new THREE.WebGLRenderTarget(edge, edge, mip);
    this.tintTable = new THREE.WebGLRenderTarget(...wide(sizes.tint), mip);
    this.tintClose = new THREE.WebGLRenderTarget(edge / 2, edge / 2, mip);
    this.shade = new THREE.WebGLRenderTarget(...wide(SHADE), { ...mip, format: THREE.RedFormat });
    this.light = new THREE.WebGLArrayRenderTarget(...wide(sizes.light), 2, { ...glow, magFilter: THREE.LinearFilter });
    this.lightClose = new THREE.WebGLRenderTarget(sizes.lightNear, sizes.lightNear, glow);
    // Der Schnee taut in Schritten von einem Tausendstel; acht Bit würden daran hängen bleiben.
    this.snowMap = this.schnee(sizes.snow);

    this.glow.add(sheet(this.lampGeo, new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uCrop: this.crop },
      vertexShader: `attribute vec3 aAt, aCol; varying vec3 vC; varying vec2 vP; ${PLACE} void main(){ vC=aCol; vP=position.xy; gl_Position=place(aAt.xy+position.xy*aAt.z); }`,
      fragmentShader: 'varying vec3 vC; varying vec2 vP; void main(){ float d=dot(vP,vP); float a=max(0.0,1.0-d); gl_FragColor=vec4(vC*(a*a*0.55 + 0.6*a*exp(-d*9.0)),1.0); }',
    })));
    // Weiter Schein, weiter Schein mal Höhe des Feuers, enger Schein
    this.blaze.add(sheet(this.fireGeo, new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uCrop: this.crop },
      vertexShader: `attribute vec4 aAt; attribute float aK; varying vec2 vC, vP; ${PLACE} void main(){ vC=vec2(aK,aAt.w); vP=position.xy; gl_Position=place(aAt.xy+position.xy*aAt.z); }`,
      fragmentShader: 'varying vec2 vC, vP; void main(){ float d=dot(vP,vP), a=max(0.0,1.0-d), w=vC.x*a*a; gl_FragColor=vec4(w, w*vC.y, w*exp(-d*7.0), 1.0); }',
    })));
    this.level = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, uniforms: { v: { value: 0 } }, blending: THREE.CustomBlending,
      vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.0,1.0); }', fragmentShader: 'uniform float v; void main(){ gl_FragColor=vec4(v,v,v,1.0); }',
    });
    this.flat.add(sheet(new THREE.PlaneGeometry(2, 2), this.level));
    this.copy.add(sheet(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: { uAlt: this.alterSchnee },
      vertexShader: 'varying vec2 vU; void main(){ vU=position.xy*0.5+0.5; gl_Position=vec4(position.xy,0.0,1.0); }', // Beim Vergrößern der Nachbarpunkt unverändert: Gemischt würden die Spuren mit jedem Wechsel der Stufe blasser.
      fragmentShader: 'uniform sampler2D uAlt; varying vec2 vU; void main(){ ivec2 a=textureSize(uAlt,0); gl_FragColor=float(a.x)*dFdx(vU.x)<0.75 ? texelFetch(uAlt,ivec2(vU*vec2(a)),0) : texture2D(uAlt,vU); }',
    })));
    this.stampGeo.setAttribute('aBox', this.stampAt);
    this.stampGeo.setAttribute('aRot', this.stampK);
    this.stampScene.add(sheet(this.stampGeo, new THREE.ShaderMaterial({
      ...MULTIPLY, uniforms: { uCrop: this.crop },
      vertexShader: `attribute vec4 aBox; attribute vec2 aRot; varying float vK; varying vec2 vP; ${PLACE} void main(){ vK=aRot.y; vP=position.xy; vec2 q=position.xy*aBox.zw; float c=cos(aRot.x), s=sin(aRot.x); gl_Position=place(aBox.xy+vec2(q.x*c+q.y*s,-q.x*s+q.y*c)); }`,
      fragmentShader: 'varying float vK; varying vec2 vP; void main(){ float e=(1.0-smoothstep(0.75,1.0,abs(vP.x)))*(1.0-smoothstep(0.75,1.0,abs(vP.y))); gl_FragColor=vec4(vec3(1.0-e*vK),1.0); }',
    })));

    U.uInk.value = this.table.texture;
    U.uInkNear.value = this.close.texture;
    U.uTint.value = this.tintTable.texture;
    U.uTintNear.value = this.tintClose.texture;
    U.uShade.value = this.shade.texture;
    U.uLight.value = this.light.texture;
    U.uLightNear.value = this.lightClose.texture;
    U.uRoadSnow.value = this.snowMap.texture;
  }

  private wide(w: number): [number, number] {
    while (w > this.max) w /= 2;
    return [w, Math.round((w * HALF_Z) / HALF_X)];
  }
  private schnee(w: number): THREE.WebGLRenderTarget {
    return new THREE.WebGLRenderTarget(...this.wide(w), { depthBuffer: false, format: THREE.RedFormat, type: THREE.HalfFloatType });
  }
  /** Andere Größen, gemalt wird im nächsten Bild. Nur der Straßenschnee wird gleich umkopiert: In ihm stecken die Spuren, und die lassen sich nicht neu malen. */
  resize(gl: THREE.WebGLRenderer, sizes: MapSizes): void {
    const edge = Math.min(this.max, sizes.near);
    this.table.setSize(...this.wide(sizes.table));
    this.close.setSize(edge, edge);
    if (this.hasTint) {
      this.tintTable.setSize(...this.wide(sizes.tint));
      this.tintClose.setSize(edge / 2, edge / 2);
    }
    this.light.setSize(...this.wide(sizes.light), 2);
    this.lightClose.setSize(sizes.lightNear, sizes.lightNear);
    this.painted = this.closeUp = false;
    this.schein.n = -1;
    const alt = this.snowMap, neu = this.schnee(sizes.snow);
    if (neu.width === alt.width) return;
    this.alterSchnee.value = alt.texture;
    this.draw(gl, this.copy, neu, null);
    this.snowMap = neu;
    U.uRoadSnow.value = neu.texture;
    alt.dispose();
  }
  /** Bemalung übernehmen. Gemalt wird mit dem ersten Bild, vorher sind die Shader noch nicht übersetzt. */
  chart(chart: Chart): void {
    this.hasTint = chart.colored;
    if (!chart.colored) {
      this.tintTable.setSize(1, 1);
      this.tintClose.setSize(1, 1);
    }
    const inkMat = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform> = {}) => {
      const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, uniforms: { uCrop: this.crop, uColored: this.colored, ...uniforms }, vertexShader, fragmentShader });
      this.inkMats.push(m);
      return m;
    };
    if (chart.ground) {
      const { w, h, data } = chart.ground, tex = abgeben(new THREE.DataTexture(data, w, h));
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      this.land.add(sheet(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, uniforms: { uCrop: this.crop, uLand: { value: tex } },
        vertexShader: `varying vec2 vU; ${PLACE} void main(){ vec2 p=position.xy*vec2(${HALF_X.toFixed(1)},${HALF_Z.toFixed(1)}); vU=position.xy*0.5+0.5; gl_Position=place(p); }`,
        fragmentShader: 'uniform sampler2D uLand; varying vec2 vU; void main(){ gl_FragColor=texture2D(uLand,vU); }',
      })));
    }
    if (chart.areas.length) {
      const rows = Math.ceil(chart.corners.length / 2 / 1024), data = new Float32Array(rows * 1024 * 2);
      data.set(chart.corners);
      const tex = abgeben(new THREE.DataTexture(data, 1024, rows, THREE.RGFormat, THREE.FloatType));
      tex.needsUpdate = true;
      const g = quad();
      split(g, chart.areas, { aBox: 4, aRing: 3, aInk: 4 });
      this.ink.add(sheet(g, inkMat(
        `attribute vec4 aBox, aInk; attribute vec3 aRing; varying vec2 vP; varying vec4 vInk; flat varying vec3 vRing; ${PLACE}
        void main(){ vRing=aRing; vInk=aInk; vP=aBox.xy+position.xy*(aBox.zw+aRing.z+${SPREAD}); gl_Position=place(vP); }`,
        `uniform sampler2D uCorners; varying vec2 vP; flat varying vec3 vRing; ${INK_OUT}
        vec2 corner(int i){ i+=int(vRing.x+0.5); return texelFetch(uCorners, ivec2(i%1024, i/1024), 0).xy; }
        void main(){ int n=int(vRing.y+0.5); vec2 v0=corner(0), prev=corner(n-1); float d=dot(vP-v0,vP-v0), s=1.0;
          for(int i=0;i<64;i++){ if(i>=n) break; vec2 a=corner(i), e=prev-a, w=vP-a; vec2 b=w-e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.0,1.0); d=min(d,dot(b,b));
            bvec3 c=bvec3(vP.y>=a.y, vP.y<prev.y, e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s; prev=a; }
          gl_FragColor=ink(s*sqrt(d)-vRing.z, fwidth(vP.x)); }`,
        { uCorners: { value: tex } },
      )));
    }
    if (chart.bands.length) {
      const g = quad();
      split(g, chart.bands, { aLine: 4, aWide: 2, aInk: 4 });
      this.ink.add(sheet(g, inkMat(
        `attribute vec4 aLine, aInk; attribute vec2 aWide; varying vec2 vQ; varying vec4 vInk; flat varying vec3 vL; ${PLACE}
        void main(){ vec2 e=aLine.zw-aLine.xy; float l=length(e); e/=l; vL=vec3(l,aWide); vInk=aInk; float m=aWide.x+${SPREAD};
          vQ=vec2(mix(-m,l+m,position.x*0.5+0.5), position.y*m); gl_Position=place(aLine.xy+e*vQ.x+vec2(-e.y,e.x)*vQ.y); }`,
        `varying vec2 vQ; flat varying vec3 vL; ${INK_OUT}
        // Als Abstand zerfiele ein Strich, der schmaler ist als ein Punkt der Karte, in Stücke. Darum ist er mindestens so breit. Eigene Farbe ist Deckung und wird nur blasser.
        void main(){ float t=vQ.x-clamp(vQ.x,0.0,vL.x), d=length(vec2(t,vQ.y))-(uColored>0.5 ? vL.y : max(vL.y, 0.5*length(dFdx(vQ))));
          if(mod(vL.z,2.0)>0.5) d=max(d,-vQ.x); if(vL.z>1.5) d=max(d,vQ.x-vL.x);
          gl_FragColor=ink(d, fwidth(vQ.y)+fwidth(vQ.x)); }`,
      )));
    }
    if (chart.shades.length) {
      const g = quad();
      split(g, chart.shades, { aBox: 4, aRot: 2 });
      this.shades.add(sheet(g, new THREE.ShaderMaterial({
        ...MULTIPLY, uniforms: { uCrop: this.crop },
        vertexShader: `attribute vec4 aBox; attribute vec2 aRot; varying vec2 vQ; flat varying vec3 vB; ${PLACE}
        void main(){ vB=vec3(aBox.zw,aRot.y); vQ=position.xy*(aBox.zw+(aRot.y<0.0?1.6:0.0)); float c=cos(aRot.x), s=sin(aRot.x); gl_Position=place(aBox.xy+vec2(vQ.x*c+vQ.y*s, -vQ.x*s+vQ.y*c)); }`,
        fragmentShader: `varying vec2 vQ; flat varying vec3 vB; void main(){ float a;
          if(vB.z<0.0){ vec2 q=abs(vQ)-vB.xy; float d=length(max(q,0.0))+min(max(q.x,q.y),0.0); a=0.86*(1.0-smoothstep(-1.5,1.5,d)); }
          else a=vB.z*max(0.0,1.0-length(vQ)/vB.x);
          gl_FragColor=vec4(vec3(1.0-a),1.0); }`,
      })));
    }
  }
  /** Alles, was hier gemalt wird, für `Engine.warm` */
  get scenes(): readonly (readonly [THREE.Scene, THREE.Camera])[] {
    return [this.ink, this.shades, this.glow, this.blaze, this.flat, this.land, this.stampScene, this.copy].map((s) => [s, this.cam]);
  }

  add(x: number, z: number, r: number, color: number, q: number, power = 1, on?: () => number): Lamp {
    const l: Lamp = { x, z, r, color: new THREE.Color(color), q, power, on };
    this.lamps.push(l);
    return l;
  }
  /** Speicher aller Karten in MB, mit Verkleinerungsstufen */
  get megabytes(): number {
    const s = (t: THREE.WebGLRenderTarget, b: number, m = 4 / 3) => (t.width * t.height * b * m) / 1e6;
    return s(this.table, 4) + s(this.close, 4) + s(this.tintTable, 4) + s(this.tintClose, 4) + s(this.shade, 1) + s(this.light, 8, 1) + s(this.lightClose, 4, 1) + s(this.snowMap, 2, 1);
  }

  private whole(): void {
    this.crop.value.set(0, 0, HALF_X, HALF_Z);
  }
  private paint(gl: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget, tint: THREE.WebGLRenderTarget): void {
    // Abstandsfelder vereinigen sich über das Maximum, je Kanal unabhängig.
    for (const m of this.inkMats) {
      m.blending = THREE.CustomBlending;
      m.blendEquation = THREE.MaxEquation;
      m.blendSrc = m.blendDst = THREE.OneFactor;
    }
    this.colored.value = 0;
    this.draw(gl, this.ink, to, 0);
    if (!this.hasTint) return;
    for (const m of this.inkMats) {
      m.blendEquation = THREE.AddEquation;
      m.blendDst = THREE.OneMinusSrcAlphaFactor;
    }
    this.colored.value = 1;
    this.draw(gl, this.land, tint, 0);
    this.draw(gl, this.ink, tint, null);
  }
  private draw(gl: THREE.WebGLRenderer, s: THREE.Scene, rt: THREE.WebGLRenderTarget, clear: number | null, layer = 0): void {
    const prev = gl.getRenderTarget(), auto = gl.autoClear, cc = gl.getClearColor(this.c).getHex(THREE.LinearSRGBColorSpace), ca = gl.getClearAlpha();
    // Hilfsbilder dürfen die Schattenkarte des Hauptbilds nicht auslösen.
    const shadow = gl.shadowMap.needsUpdate;
    gl.shadowMap.needsUpdate = false;
    gl.autoClear = false;
    gl.setRenderTarget(rt, layer);
    if (clear !== null) {
      gl.setClearColor(clear, clear ? 1 : 0);
      gl.clear(true, false, false);
    }
    gl.render(s, this.cam);
    gl.setRenderTarget(prev);
    gl.autoClear = auto;
    gl.setClearColor(this.c.setHex(cc, THREE.LinearSRGBColorSpace), ca);
    gl.shadowMap.needsUpdate = shadow;
  }

  /** Nahausschnitt dem Blick nachführen. Gezeichnet wird nur, wenn der Blick den Innenbereich verlässt. */
  follow(gl: THREE.WebGLRenderer, v: View, dt: number): void {
    if (!this.painted) {
      this.painted = true;
      this.whole();
      this.paint(gl, this.table, this.tintTable);
      this.draw(gl, this.shades, this.shade, 0xffffff);
    }
    const w = U.uWin.value;
    if (!this.near) {
      w.set(0, 1e6, 1, 1);
      this.edge = 0;
      return;
    }
    // Die Kante muss dort liegen, wo ein Punkt der Tischkarte nur noch wenige Bildpunkte groß ist.
    const need = v.dist * 3.2;
    let edge = this.edge || EDGES[2];
    if (v.cut || need > edge * 1.1 || need < (edge / 2) * 0.9) edge = EDGES.find((e) => need <= e) ?? EDGES[2];
    // Einrasten auf 16 Punkte: Auch die Verkleinerungsstufen decken sich nach dem Wandern Punkt für Punkt.
    // Größenwechsel: ausblenden, wechseln, einblenden. Sonst schaltet die dünnste Bemalung in einem Bild um.
    const swap = edge !== this.edge && !v.cut && this.edge > 0;
    if (swap && w.z > 0) edge = this.edge;
    w.z = v.cut ? 1 : Math.min(1, Math.max(0, w.z + (swap ? -dt : dt) * 5));
    if (this.closeUp && edge === this.edge && Math.max(Math.abs(v.look.x - w.x), Math.abs(v.look.z - w.y)) < edge * 0.09) return;
    const snap = (edge / this.close.width) * 16;
    this.edge = edge;
    this.closeUp = true;
    w.set(Math.round(v.look.x / snap) * snap, Math.round(v.look.z / snap) * snap, w.z, 2 / edge);
    this.crop.value.set(w.x, w.y, edge / 2, edge / 2);
    this.paint(gl, this.close, this.tintClose);
    this.redraws++;
  }

  /** Lampen in beide Lichtkarten malen */
  shine(gl: THREE.WebGLRenderer, night: number, power: readonly number[], moving: readonly Lamp[]): void {
    const most = this.lamps.length + moving.length;
    if (this.lampAt.count < most) [this.lampAt, this.lampCol] = room(this.lampGeo, most, ['aAt', 3], ['aCol', 3]);
    const at = this.lampAt.array as Float32Array, col = this.lampCol.array as Float32Array;
    const w = U.uWin.value, kante = this.near ? this.edge : 0, { schein } = this;
    let n = 0, neu = false;
    // Verglichen wird mit dem zuletzt Gemalten, nicht mit dem vorigen Bild: Langsames Flackern käme sonst nie an.
    const setz = (l: Float32Array, gemalt: Float32Array, i: number, v: number, spielraum = 0): void => {
      l[i] = v;
      if (!(Math.abs(l[i]! - gemalt[i]!) <= spielraum)) neu = true;
    };
    for (const list of [this.lamps, moving])
      for (const l of list) {
        if (l.hoch !== undefined) continue;
        const k = l.power * (l.on ? l.on() : night) * (l.q >= 0 ? power[l.q]! : 1);
        if (k < 0.004) continue;
        setz(at, schein.at, n * 3, l.x);
        setz(at, schein.at, n * 3 + 1, l.z);
        setz(at, schein.at, n * 3 + 2, l.r);
        setz(col, schein.col, n * 3, l.color.r * k, FLACKERT);
        setz(col, schein.col, n * 3 + 1, l.color.g * k, FLACKERT);
        setz(col, schein.col, n * 3 + 2, l.color.b * k, FLACKERT);
        n++;
      }
    this.whole();
    this.burn(gl, moving.filter((l) => l.hoch !== undefined), night);
    // Am Tag brennen wenige Lampen, und keine davon fährt: Dann steht der Schein schon da.
    if (!neu && n === schein.n && kante === schein.kante && w.x === schein.x && w.y === schein.z) return;
    Object.assign(schein, { n, kante, x: w.x, z: w.y, at: at.slice(), col: col.slice() });
    // Ohne den Vorratsplatz dahinter. Ein Bereich der Länge 0 lüde alles.
    if (n) for (const a of [this.lampAt, this.lampCol]) a.addUpdateRange(0, n * 3), (a.needsUpdate = true);
    this.lampGeo.instanceCount = n;
    this.draw(gl, this.glow, this.light, 0);
    if (!this.near) return;
    this.crop.value.set(w.x, w.y, this.edge / 2, this.edge / 2);
    this.draw(gl, this.glow, this.lightClose, 0);
  }

  /** Feuer hoch oben in ihre Ebene malen. Brennt nichts, wird weder gemalt noch gelesen. */
  private burn(gl: THREE.WebGLRenderer, fires: readonly Lamp[], night: number): void {
    U.uBrennt.value = fires.length ? 1 : 0;
    if (!fires.length) return;
    if (this.fireAt.count < fires.length) [this.fireAt, this.fireK] = room(this.fireGeo, fires.length, ['aAt', 4], ['aK', 1]);
    fires.forEach((l, i) => {
      this.fireAt.setXYZW(i, l.x, l.z, l.r, l.hoch!);
      this.fireK.setX(i, l.power * (l.on ? l.on() : night));
    });
    this.fireGeo.instanceCount = fires.length;
    this.fireAt.needsUpdate = this.fireK.needsUpdate = true;
    this.draw(gl, this.blaze, this.light, 0, 1);
  }

  /** Schneedecke der Straßen fortschreiben und Spuren hineinfahren. Bleibt über Fahrt und Blickwechsel erhalten. */
  snow(gl: THREE.WebGLRenderer, level: number, fall: number, dt: number, tracks: readonly Track[]): void {
    const pass = (v: number, src: THREE.BlendingSrcFactor | THREE.BlendingDstFactor, dst: THREE.BlendingDstFactor) => {
      this.level.uniforms.v!.value = v;
      this.level.blendSrc = src as THREE.BlendingSrcFactor;
      this.level.blendDst = dst;
      this.draw(gl, this.flat, this.snowMap, null);
    };
    if (!this.started) {
      this.started = true;
      pass(level, THREE.OneFactor, THREE.ZeroFactor);
    }
    // Einzelschritte eines Bildes wären kleiner als die Genauigkeit der Karte und gingen verloren.
    // Jeder Schritt schreibt die ganze Karte. Tauen nimmt in zwei Sekunden nur vier Tausendstel weg, solche Schritte sieht man nicht.
    if ((this.drift += dt) > (fall > 0.01 ? 0.5 : 2)) {
      if (fall > 0.01) pass(fall * 0.03 * this.drift, THREE.OneMinusDstColorFactor, THREE.OneFactor);
      else pass(1 - 0.002 * this.drift, THREE.ZeroFactor, THREE.SrcColorFactor);
      this.drift = 0;
    }
    if (!tracks.length) return;
    this.whole();
    // Nur das Rechteck um alle Spuren: Telefone holen und speichern sonst für ein paar Reifen die ganze Karte.
    const { snowMap: karte } = this, { width: W, height: H } = karte, kante = (v: number, halb: number, n: number): number => Math.min(n, Math.max(0, (v / halb + 1) * 0.5 * n));
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const t of tracks) {
      const r = Math.hypot(t.w, t.l) / 2;
      x0 = Math.min(x0, t.x - r), x1 = Math.max(x1, t.x + r), z0 = Math.min(z0, t.z - r), z1 = Math.max(z1, t.z + r);
    }
    const links = Math.floor(kante(x0, HALF_X, W)), unten = Math.floor(kante(z0, HALF_Z, H));
    karte.scissor.set(links, unten, Math.ceil(kante(x1, HALF_X, W)) - links, Math.ceil(kante(z1, HALF_Z, H)) - unten);
    karte.scissorTest = true;
    for (let from = 0; from < tracks.length; from += STAMPS) {
      const n = Math.min(STAMPS, tracks.length - from);
      for (let i = 0; i < n; i++) {
        const t = tracks[from + i]!;
        this.stampAt.setXYZW(i, t.x, t.z, t.w / 2, t.l / 2);
        this.stampK.setXY(i, t.ry, t.k);
      }
      this.stampGeo.instanceCount = n;
      this.stampAt.needsUpdate = this.stampK.needsUpdate = true;
      this.draw(gl, this.stampScene, this.snowMap, null);
    }
    karte.scissorTest = false;
  }
}

const MULTIPLY = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor } as const;
function quad(): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2);
  g.setAttribute('position', p.getAttribute('position'));
  g.setIndex(p.index);
  return g;
}
/** Platz für mindestens so viele Instanzen, auf Vorrat. Ohne `dispose` malt three.js nie mehr, als beim ersten Bild hineinpassten. */
function room(g: THREE.InstancedBufferGeometry, n: number, a: readonly [string, number], b: readonly [string, number]): [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute] {
  g.dispose();
  const neu = ([name, size]: readonly [string, number]): THREE.InstancedBufferAttribute => {
    const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 2 * size), size);
    g.setAttribute(name, at);
    return at;
  };
  return [neu(a), neu(b)];
}
function sheet(g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh {
  const s = new THREE.Mesh(g, m);
  m.side = THREE.DoubleSide;
  s.frustumCulled = false;
  return s;
}
/** Verschränkte Zahlenliste in einzelne Eingaben je Form zerlegen */
function split(g: THREE.InstancedBufferGeometry, list: readonly number[], fields: Record<string, number>): void {
  const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(list), Object.values(fields).reduce((a, b) => a + b, 0));
  let o = 0;
  for (const [k, n] of Object.entries(fields)) {
    g.setAttribute(k, new THREE.InterleavedBufferAttribute(buffer, n, o));
    o += n;
  }
  g.instanceCount = buffer.count;
}
