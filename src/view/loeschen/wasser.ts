import * as THREE from 'three';
import { clamp, lerp } from '../../core/math.ts';
import { FALL, flugzeit } from '../../sim/loeschen/bahn.ts';
import { floorAt } from '../../world/layout.ts';
import { GLSL_COMMON, U } from '../material.ts';
import type { Sky } from '../sky.ts';

/** Abstand zweier Stücke eines Strahls in Sekunden */
const TAKT = 0.016;
const STÜCKE = 60, STRAHLEN = 8, TROPFEN = 1200, PFÜTZEN = 48;
/** So lange bleibt ein Holz nass und eine Pfütze liegen. */
const TROCKNET = 40;

/** Als Ziel: Es steigt in einer Fontäne auf und ist oben zu Ende. */
const OBEN = -2;
/** Ein Stück Wasser unterwegs. `trifft`: Dort ist etwas, sonst fliegt es weiter bis zum Boden. */
type Stück = { x: number; y: number; z: number; vx: number; vy: number; vz: number; um: number; an: number; trifft: number; /** Mitten in der Flamme, nicht tiefer am Holz */ heiß: boolean; /** Wohin es beim Abflug wollte */ zx: number; zy: number; zz: number; /** Und wo genau */ ty: number; nr: number };
type Tropfen = { x: number; y: number; z: number; vx: number; vy: number; vz: number; alt: number; bis: number; r: number };
type Nass = { x: number; y: number; z: number; wie: number; weit: number };

/** Womit etwas vom Punkt `a` aus nach `b` kommt: Flugzeit und Anfangstempo, im Bogen */
export function wurf(a: THREE.Vector3, b: { readonly x: number; readonly y: number; readonly z: number }, v: THREE.Vector3): number {
  const t = flugzeit(a, b);
  v.set((b.x - a.x) / t, (b.y - a.y) / t + (FALL * t) / 2, (b.z - a.z) / t);
  return t;
}

/** `uTee`: 0 klares Wasser, 1 Eistee. Er behält alle Lichter und wird sonst goldbraun. */
const LICHT = /* glsl */ `uniform float uTee; vec3 tee(vec3 c){ float h = dot(c, vec3(0.25, 0.45, 0.30)); return mix(c, mix(vec3(0.72, 0.30, 0.05), vec3(1.0, 0.86, 0.62), smoothstep(0.55, 1.25, h))*(0.05 + 1.35*h), uTee); }
  vec3 licht(vec3 w){ return mix(vec3(0.20,0.25,0.36), vec3(0.95,0.98,1.02), uDay) + lightAt(w.xz)*0.55; }`;
const STRAHL_V = /* glsl */ `attribute vec4 aW; varying vec4 vW; varying vec3 vO; void main(){ vW = aW; vO = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.0); }`;
/** `vW`: Anteil des Wegs, quer −1…1, eigene Zahl des Wassers (wandert mit), Deckung */
const STRAHL_F = /* glsl */ `${GLSL_COMMON} varying vec4 vW; varying vec3 vO; ${LICHT}
  void main(){
    float u = vW.x, q = abs(vW.y), lang = vnoise(vec2(vW.y*2.2 + 5.0, vW.z*0.16)), fein = vnoise(vec2(vW.y*4.5, vW.z*0.42 + 3.0));
    // Vorn ist er ein glatter Strang, hinten franst er aus und zerfällt in Klumpen.
    float rand = 1.0 - smoothstep(0.55, 1.0, q + (fein - 0.5)*0.9*u), bricht = smoothstep(0.35, 1.0, u), klumpen = smoothstep(bricht*0.52, bricht*0.52 + 0.25, lang*0.6 + fein*0.4 + 0.02);
    float a = rand*klumpen*vW.w; if (a < 0.01) discard;
    vec3 l = licht(vO), tief = vec3(0.30, 0.58, 0.80)*l, hell = vec3(0.86, 0.95, 1.0)*l;
    float glanz = smoothstep(0.62, 0.80, lang)*(1.0 - q) + smoothstep(0.55, 0.85, q)*0.45;
    vec3 c = mix(tief, hell, clamp(0.25 + 0.75*glanz + 0.35*u, 0.0, 1.0)) + l*0.55*smoothstep(0.70, 0.86, fein)*(1.0 - q);
    gl_FragColor = vec4(tee(c), a*mix(0.74 + 0.16*uTee, 0.90, glanz)); }`;
const TROPF_V = /* glsl */ `attribute vec4 aO, aV; varying vec2 vQ; varying vec3 vO; varying float vA;
  void main(){ vec4 m = viewMatrix*vec4(aO.xyz, 1.0); vec3 v = mat3(viewMatrix)*aV.xyz; float tempo = length(v.xy); vec2 d = tempo > 0.01 ? v.xy/tempo : vec2(0.0, 1.0);
    // In Flugrichtung gestreckt, je schneller, desto mehr.
    vec2 q = position.xy*aO.w*vec2(1.0, 1.0 + min(tempo*0.42, 4.5)); m.xy += vec2(d.y, -d.x)*q.x + d*q.y; vQ = position.xy; vO = aO.xyz; vA = aV.w; gl_Position = projectionMatrix*m; }`;
const TROPF_F = /* glsl */ `${GLSL_COMMON} varying vec2 vQ; varying vec3 vO; varying float vA; ${LICHT}
  void main(){ float d = length(vQ); float a = 1.0 - smoothstep(0.75, 1.0, d); if (a < 0.01) discard; vec3 l = licht(vO);
    vec3 c = mix(vec3(0.62, 0.84, 0.97), vec3(0.26, 0.52, 0.74), smoothstep(0.35, 0.95, d))*l + l*1.1*(1.0 - smoothstep(0.12, 0.34, distance(vQ, vec2(-0.28, 0.34)))); gl_FragColor = vec4(tee(c), a*0.82*vA); }`;
const PFÜTZ_V = /* glsl */ `${GLSL_COMMON} attribute vec4 aP; varying vec2 vQ; varying vec3 vO;
  void main(){ vQ = position.xz; vec2 p = aP.xz + position.xz*aP.w; vO = vec3(p.x, groundAt(p) + 0.045, p.y); gl_Position = projectionMatrix*viewMatrix*vec4(vO, 1.0); }`;
const PFÜTZ_F = /* glsl */ `${GLSL_COMMON} varying vec2 vQ; varying vec3 vO; ${LICHT}
  void main(){ float d = length(vQ) + (vnoise(vO.xz*1.6) - 0.5)*0.42; float a = 1.0 - smoothstep(0.80, 0.86, d); if (a < 0.01) discard; vec3 l = licht(vO);
    float eis = smoothstep(0.60, 0.74, d), ring = 0.5 + 0.5*sin(d*26.0 - uTime*7.0), glanz = smoothstep(0.66, 0.78, vnoise(vO.xz*2.3 + 4.0));
    vec3 c = mix(vec3(0.16, 0.27, 0.38) + 0.05*ring*(1.0 - eis), vec3(0.82, 0.93, 1.0), max(eis*0.85, glanz*0.55))*l; gl_FragColor = vec4(tee(c), a*mix(0.62, 0.92, eis)); }`;

/**
 * Wasser, gleich woraus es kommt: ein Strahl aus einer Düse oder ein Schwall aus einem Eimer. Es besteht aus Stücken, die einzeln im Bogen fliegen.
 * Darum wächst ein Strahl von der Düse aus, reißt dort ab, und was unterwegs ist, fliegt zu Ende. Mit vollem Druck trifft Wasser erst nach gut einer Viertelsekunde. Wo es trifft, spritzt, dampft und tropft es, und unten entsteht eine Pfütze.
 */
export class Wasser {
  readonly group = new THREE.Group();
  private readonly strahlen = new Map<object, { stücke: Stück[]; zuletzt: number; ort: THREE.Vector3; ziel: THREE.Vector3; /** Wo die Düse jetzt ist, null: Er ist abgerissen. */ düse: THREE.Vector3 | null; nr: number; seit: number; schwall: boolean }>();
  private tropfen: Tropfen[] = [];
  /** Je Holz, wie nass es ist, und seine Pfütze */
  private readonly nässe = new Map<number, Nass>();
  /** Wo in diesem Bild etwas getroffen wurde und woher es kam, je Holz */
  readonly treffer = new Map<number, { vx: number; vz: number }>();
  /** Größter Abstand zwischen Strahlende und Ziel, seit zuletzt jemand auf 0 setzte. Für Messungen */
  fehl = 0;
  private readonly band: THREE.Mesh;
  private readonly bandOrt = new THREE.BufferAttribute(new Float32Array(STRAHLEN * STÜCKE * 2 * 3), 3);
  private readonly bandWert = new THREE.BufferAttribute(new Float32Array(STRAHLEN * STÜCKE * 2 * 4), 4);
  private readonly bandNr = new THREE.BufferAttribute(new Uint16Array(STRAHLEN * STÜCKE * 6), 1);
  private readonly perlen: THREE.Mesh;
  private readonly perleO = new THREE.InstancedBufferAttribute(new Float32Array(TROPFEN * 4), 4);
  private readonly perleV = new THREE.InstancedBufferAttribute(new Float32Array(TROPFEN * 4), 4);
  private readonly lachen: THREE.Mesh;
  private readonly lacheP = new THREE.InstancedBufferAttribute(new Float32Array(PFÜTZEN * 4), 4);
  private dampf = 0;
  private wurfnr = 0;
  private readonly v = new THREE.Vector3();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Vector3();

  private readonly was: 'wasser' | 'tee';
  constructor(was: 'wasser' | 'tee' = 'wasser') {
    this.was = was;
    const mat = (vertexShader: string, fragmentShader: string): THREE.ShaderMaterial => new THREE.ShaderMaterial({ uniforms: { ...U, uTee: { value: was === 'tee' ? 1 : 0 } }, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const zeig = (g: THREE.BufferGeometry, m: THREE.Material, ordnung: number): THREE.Mesh => { const n = new THREE.Mesh(g, m); n.frustumCulled = n.visible = false; n.renderOrder = ordnung; this.group.add(n); return n; };
    const b = new THREE.BufferGeometry().setAttribute('position', this.bandOrt).setAttribute('aW', this.bandWert).setIndex(this.bandNr);
    this.band = zeig(b, mat(STRAHL_V, STRAHL_F), 4.2);
    const t = new THREE.InstancedBufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)).setAttribute('aO', this.perleO).setAttribute('aV', this.perleV).setIndex([0, 1, 2, 0, 2, 3]);
    this.perlen = zeig(t, mat(TROPF_V, TROPF_F), 4.3);
    const kreis = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), l = new THREE.InstancedBufferGeometry().setAttribute('position', kreis.getAttribute('position')!).setAttribute('aP', this.lacheP).setIndex(kreis.index!);
    this.lachen = zeig(l, mat(PFÜTZ_V, PFÜTZ_F), 1);
  }
  /** Wie nass dieses Holz ist, 0…1 */
  nass(i: number): number {
    return Math.min(1, this.nässe.get(i)?.wie ?? 0);
  }
  /** Ein Strahl fließt gerade aus `düse` nach `ziel`. Jeden Schritt neu rufen; ohne Ruf reißt er ab. `holz`: Dieses trifft er, sonst -1. `schwall`: Es kommt alles auf einmal, wie aus einem Eimer, und trifft sofort. `tief`: So weit unter dem Kopf des Holzes trifft es. Die Rückgabe ist die Richtung, in die die Düse zeigen muss. */
  strahl(wer: object, t: number, düse: THREE.Vector3, ziel: THREE.Vector3, holz: number, richtung: THREE.Vector3, schwall = false, tief = 0): THREE.Vector3 {
    let s = this.strahlen.get(wer);
    if (!s || t - s.zuletzt > 0.2) this.strahlen.set(wer, (s = { stücke: s?.stücke ?? [], zuletzt: t, ort: düse.clone(), ziel: ziel.clone(), düse: null, nr: (s?.nr ?? 0) + 40, seit: t, schwall }));
    for (let um = s.zuletzt + TAKT; um <= t; um += TAKT) {
      const k = (um - s.zuletzt) / Math.max(1e-6, t - s.zuletzt), a = this.p.lerpVectors(s.ort, düse, k), flug = wurf(a, this.q.lerpVectors(s.ziel, ziel, k), this.v), wackelt = 0.05;
      // Beim Aufdrehen kommt es erst müde und dann mit Druck. Der Tee im Halm steht schon oben an und trifft gleich.
      const druck = this.was === 'tee' || schwall ? 1 : 0.75 + 0.25 * clamp((um - s.seit) / 0.3), nr = s.nr++;
      s.stücke.push({ x: a.x, y: a.y, z: a.z, vx: this.v.x * druck + Math.sin(nr * 0.31) * wackelt, vy: this.v.y * druck, vz: this.v.z * druck + Math.cos(nr * 0.27) * wackelt, um, an: um + flug, trifft: druck > 0.97 ? holz : -1, heiß: tief < 0.4, zx: this.q.x, zy: this.q.y + tief, ty: this.q.y, zz: this.q.z, nr });
      if (schwall) for (let k = 0; k < 5; k++) { const q = nr * 5 + k; this.los(a.x, a.y, a.z, this.v.x * (1 + 0.1 * zufall(q, 0)) + zufall(q, 3) * 0.7, this.v.y * (1 + 0.1 * zufall(q, 1)), this.v.z * (1 + 0.1 * zufall(q, 2)) + zufall(q, 4) * 0.7, holz < 0 ? 2 : flug * 0.98, 0.02 + 0.05 * zufall(q, 5) ** 2); }
      else if (nr % 2 === 0) this.los(a.x, a.y, a.z, this.v.x + zufall(nr, 0) * 1.5, this.v.y + zufall(nr, 1) * 1.6, this.v.z + zufall(nr, 2) * 1.5, holz < 0 ? 2 : flug * 0.98, 0.011 + 0.022 * zufall(nr, 3) ** 2);
    }
    if (t - s.zuletzt >= TAKT) s.zuletzt = t - ((t - s.zuletzt) % TAKT), s.ort.copy(düse), s.ziel.copy(ziel);
    s.düse = düse.clone();
    wurf(düse, ziel, this.v);
    return richtung.copy(this.v).normalize();
  }
  /** Eine Fontäne, die von `fuß` aus `hoch` steigt und oben ringsum auseinanderfällt. Jeden Schritt neu rufen. */
  fontäne(wer: object, t: number, fuß: THREE.Vector3, hoch: number, calm: boolean): void {
    let s = this.strahlen.get(wer);
    if (!s || t - s.zuletzt > 0.2) this.strahlen.set(wer, (s = { stücke: [], zuletzt: t, ort: fuß.clone(), ziel: fuß.clone(), düse: null, nr: 0, seit: t, schwall: false }));
    const v = Math.sqrt(2 * FALL * Math.max(0.05, hoch));
    for (let um = s.zuletzt + TAKT; um <= t; um += TAKT) {
      const nr = s.nr++, a = nr * 2.4;
      s.stücke.push({ x: fuß.x, y: fuß.y, z: fuß.z, vx: 0, vy: v, vz: 0, um, an: um + v / FALL, trifft: OBEN, heiß: false, zx: fuß.x, zy: fuß.y, ty: fuß.y, zz: fuß.z, nr });
      for (let k = 0; k < (calm ? 1 : 2); k++) { const q = nr * 2 + k, r = 1.1 + 0.9 * Math.abs(zufall(q, 1)); this.los(fuß.x, fuß.y, fuß.z, Math.sin(a + k) * r, v * (0.86 + 0.16 * zufall(q, 2)), Math.cos(a + k) * r, 2.4, 0.03 + 0.05 * zufall(q, 3) ** 2); }
      if (t - s.zuletzt >= TAKT) s.zuletzt = um;
    }
    s.ort.copy(fuß);
    s.ziel.copy(fuß);
  }
  private los(x: number, y: number, z: number, vx: number, vy: number, vz: number, bis: number, r: number): void {
    if (this.tropfen.length >= TROPFEN) this.tropfen.shift();
    this.tropfen.push({ x, y, z, vx, vy, vz, alt: 0, bis, r });
  }
  /** Hier kommt es an: Es prallt ab, dampft und läuft hinunter. `heiß`: Dort brennt etwas. */
  platscht(x: number, y: number, z: number, vx: number, vz: number, holz: number, sky: Sky, menge = 1, heiß = true): void {
    const v = Math.hypot(vx, vz) || 1, n = this.wurfnr++;
    for (let k = 0; k < 4 * menge; k++) {
      const q = n * 7 + k, rück = -2.4 + zufall(q, 4) * 2.4, quer = zufall(q, 5) * 4.6, fein = Math.abs(zufall(q, 7)) ** 3;
      this.los(x - (vx / v) * 0.35, y, z - (vz / v) * 0.35, (vx / v) * rück - (vz / v) * quer, 1 + 3.6 * Math.abs(zufall(q, 6)), (vz / v) * rück + (vx / v) * quer, 0.3 + 0.35 * Math.abs(zufall(q, 8)) + fein, 0.009 + 0.032 * fein);
    }
    if (holz >= 0) {
      if (heiß) this.treffer.set(holz, { vx: vx / v, vz: vz / v });
      const alt = this.nässe.get(holz), e: Nass = alt ?? { x: x + (vx / v) * 0.1, y: floorAt(x, z), z: z + (vz / v) * 0.1, wie: 0, weit: 0 };
      e.wie = Math.min(1.2, e.wie + 0.03 * menge);
      e.weit = Math.min(1.75, e.weit + 0.022 * menge * (1 - e.weit / 2));
      this.nässe.set(holz, e);
    }
    this.dampf += menge;
    if (!heiß || this.dampf < (sky.calm ? 12 : 5)) return;
    this.dampf = 0;
    const w = n * 2.4;
    sky.puff(x + Math.sin(w) * 0.2, y + 0.25, z + Math.cos(w) * 0.2, 0.42 + (n % 3) * 0.14, 1.3, 1.1, 2.1, Math.sin(w) * 0.9 - (vx / v) * 0.6, Math.cos(w) * 0.9 - (vz / v) * 0.6, 0.35);
  }
  /** Nach allen Rufen von `strahl`. `wo`: die Mitte des Kopfs dieses Holzes jetzt, zum Messen und damit spätes Wasser noch dorthin kommt */
  update(t: number, dt: number, auge: THREE.Vector3, sky: Sky, wo: (holz: number) => THREE.Vector3): void {
    const { bandOrt: o, bandWert: a, bandNr: nr, v, p, q } = this;
    this.treffer.clear();
    let n = 0, m = 0, reihe = 0;
    for (const [wer, s] of this.strahlen) {
      const köpfe = new Map<number, THREE.Vector3>(), kopf = (i: number): THREE.Vector3 => { let k = köpfe.get(i); if (!k) köpfe.set(i, (k = wo(i))); return k; };
      const ort = (e: Stück, um: number, out: THREE.Vector3): THREE.Vector3 => {
        const d = um - e.um;
        out.set(e.x + e.vx * d, e.y + e.vy * d - (FALL * d * d) / 2, e.z + e.vz * d);
        if (e.trifft < 0) return out;
        // Schwankt das Holz im Wind, geht das Wasser zum Ende hin mit.
        const k = kopf(e.trifft), u = clamp(d / (e.an - e.um)) ** 2;
        return out.set(out.x + (k.x - e.zx) * u, out.y + (k.y - e.zy) * u, out.z + (k.z - e.zz) * u);
      };
      s.stücke = s.stücke.filter((e) => {
        if (e.trifft === OBEN) return t < e.an;
        if (e.trifft >= 0) {
          if (t < e.an) return true;
          const hier = ort(e, e.an, p);
          this.fehl = Math.max(this.fehl, e.heiß ? hier.distanceTo(kopf(e.trifft)) : 0);
          this.platscht(hier.x, hier.y, hier.z, e.vx, e.vz, e.trifft, sky, s.schwall ? 2 : 1, e.heiß);
          return false;
        }
        ort(e, t, p);
        if (t - e.um < 2 && p.y > floorAt(p.x, p.z)) return true;
        if (e.nr % 2) this.platscht(p.x, p.y + 0.05, p.z, e.vx, e.vz, -1, sky, 0.5, false);
        return false;
      });
      if (!s.stücke.length && t - s.zuletzt > 0.3) this.strahlen.delete(wer);
      if (reihe++ >= STRAHLEN) continue;
      const l = s.stücke.slice(1 - STÜCKE), jung = l.at(-1);
      // Bis zum nächsten Stück reicht er trotzdem bis an die Düse.
      if (s.düse && jung) l.push({ ...jung, x: s.düse.x, y: s.düse.y, z: s.düse.z, zx: s.ziel.x, zy: s.ziel.y + (jung.zy - jung.ty), zz: s.ziel.z, an: t + jung.an - jung.um, um: t, nr: jung.nr + 1 });
      s.düse = null;
      l.forEach((e, i) => {
        ort(e, t, p);
        const d = t - e.um, u = clamp(d / (e.an - e.um)), dick = Math.max(lerp(0.1, 0.3, u * u), p.distanceTo(auge) * 0.0026) + 0.02 * Math.sin(e.nr * 0.5), bauch = s.schwall ? 0.3 + 1.5 * Math.sin((Math.PI * (i + 0.5)) / l.length) : 1;
        v.set(e.vx, e.vy - FALL * d, e.vz).cross(q.copy(auge).sub(p)).normalize().multiplyScalar(dick * bauch);
        // Die Spitze läuft beim Aufdrehen schmal zu, das Ende beim Abdrehen auch.
        const deckt = Math.min(1, (i + 1) / 4, (l.length - i) / (l.at(-1)!.um === t ? 1 : 4));
        for (const k of [-1, 1]) o.setXYZ(n, p.x + v.x * k, p.y + v.y * k, p.z + v.z * k), a.setXYZW(n++, u, k, e.nr, deckt);
        if (i && e.nr === l[i - 1]!.nr + 1) for (const k of [-4, -3, -2, -3, -1, -2]) nr.setX(m++, n + k);
      });
    }
    this.band.geometry.setDrawRange(0, m);
    this.band.visible = m > 0;
    if (m) o.needsUpdate = a.needsUpdate = nr.needsUpdate = true;
    // Was am Holz herunterläuft, tropft unten ab.
    for (const [i, e] of this.nässe) {
      const lief = e.wie;
      e.wie -= dt / (lief > 0.5 ? 6 : TROCKNET);
      if (e.wie <= 0) { this.nässe.delete(i); continue; }
      if (lief > 0.35 && Math.floor(t * 7) !== Math.floor((t - dt) * 7)) { const w = zufall(Math.floor(t * 7) + i, 8) * 3.14; this.los(e.x + Math.sin(w) * 0.32, e.y + 1.1 + zufall(i + Math.floor(t * 7), 9) * 0.7, e.z + Math.cos(w) * 0.32, Math.sin(w) * 0.2, 0, Math.cos(w) * 0.2, 2, 0.05); }
    }
    let k = 0;
    this.tropfen = this.tropfen.filter((e) => {
      e.alt += dt;
      e.vy -= FALL * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.z += e.vz * dt;
      if (e.alt > e.bis || e.y < floorAt(e.x, e.z)) return false;
      this.perleO.setXYZW(k, e.x, e.y, e.z, e.r);
      this.perleV.setXYZW(k++, e.vx, e.vy, e.vz, Math.min(1, e.alt * 14, (e.bis - e.alt) * 7));
      return true;
    });
    this.zeig(this.perlen, k, this.perleO, this.perleV);
    let z = 0;
    for (const e of [...this.nässe.values()].slice(-PFÜTZEN)) this.lacheP.setXYZW(z++, e.x, e.y, e.z, Math.max(0.01, e.weit * Math.min(1, e.wie * 5)));
    this.zeig(this.lachen, z, this.lacheP);
  }
  private zeig(m: THREE.Mesh, n: number, ...attr: THREE.InstancedBufferAttribute[]): void {
    (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
    m.visible = n > 0;
    if (n) for (const a of attr) a.clearUpdateRanges(), a.addUpdateRange(0, n * a.itemSize), (a.needsUpdate = true);
  }
}
/** Immer dieselbe Zahl zwischen −1 und 1 für dieses Stück */
const zufall = (n: number, k: number): number => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
