import * as THREE from 'three';
import { TAU } from '../core/math.ts';
import { heightAt } from '../world/layout.ts';
import { wuchs } from '../world/table/forest.ts';
import { nurSchatten } from './fein.ts';
import { Geo } from './geo.ts';
import { U, paint } from './material.ts';
import { Ruhegruppe } from './ruhe.ts';
import type { SunShadow } from './shadows.ts';
import type { View } from './view.ts';

export type Tree = { x: number; z: number; s: number; kind: number; ry: number };
/** Baum in drei Feinheiten, 0 nah. Fuß bei y = 0. */
export type TreeShape = (g: Geo, level: 0 | 1 | 2) => void;

/** Höhe eines Baums in Bildpunkten, ab der die nächstfeinere Form gilt */
const FINE = 110, MIDDLE = 40;
/** Spielraum um die Grenze als Anteil des Abstands: Ein Baum genau auf der Grenze bleibt bei seiner Form. */
const SLACK = 0.06;
/** Dauer des Übergangs in Sekunden. Er läuft immer zu Ende, auch wenn die Kamera steht. */
const FADE = 0.35;
/** Höhe eines Baums der Größe 1 */
export const TALL = 4.4;
const CELL = 40;

/** Wie weit die Wipfel im Wind ausschlagen. Gerechnet wird im Eckenshader; Schatten bleiben stehen. */
const sway = { value: 0 };
/** Wer zuletzt geschüttelt wurde: Fuß x, z, Ausschlag und wie viel Schnee ihm fehlt */
const stoß = { value: new THREE.Vector4() };
/** Fuß x, z des Streichholzes, dessen angewachsene Mütze gerade hüpft, und wie hoch */
const hopp = { value: new THREE.Vector3() };
/** Sekunden, bis ein geschüttelter Baum wieder still steht */
const WACKELT = 1.6;
/** So lange steht er danach grün da, und so lange schneit er wieder ein. */
const KAHL = 25, WEISS = 15;
/** `aKurz`: So viel fehlt einem abgebrannten Holz, 0 bis 1. Es und was darauf sitzt schwankt nur so weit wie seine wirkliche Höhe. Wo der Wert fehlt, ist er 0. */
export const KURZ = 'aKurz';
const SWAY = `float hoch = position.y*(1.0-aKurz), bend = uSway*max(hoch-0.4, 0.0); bend *= bend*0.045;
  if (bend > 0.0) {
    // Böen laufen über den Tisch: Nachbarn neigen sich nacheinander.
    vec2 at = instanceMatrix[3].xz; float gust = sin(uTime*1.1 - at.x*0.09 - at.y*0.03), own = fract(at.x*0.37 + at.y*0.73)*6.28;
    vec3 push = vec3(0.45+0.4*gust+0.22*sin(uTime*3.4+own), 0.0, 0.16*sin(uTime*2.6+own))*bend;
    transformed += push*mat3(instanceMatrix)/dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
  }
  // Nur die Mütze hüpft, nicht der rote Kopf darunter.
  if (uHopp.z > 0.0 && position.y > 6.85 && color.b > color.r*0.4 && distance(instanceMatrix[3].xz, uHopp.xy) < 0.3) transformed.y += uHopp.z;
  vKahl = 0.0;
  if (uStoss.w > 0.0 && distance(instanceMatrix[3].xz, uStoss.xy) < 0.3) {
    vKahl = uStoss.w;
    vec3 push = vec3(1.0, 0.0, 0.4)*uStoss.z*max(hoch-0.3, 0.0);
    transformed += push*mat3(instanceMatrix)/dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
  }`;
/** So weit weht es etwas in dieser Höhe über dem Fuß bei x, z zur Seite, wie `SWAY` es rechnet: für das, was nicht im Wald-Shader sitzt */
export function geweht(x: number, z: number, hoch: number): readonly [number, number] {
  const b = sway.value * Math.max(hoch - 0.4, 0), bend = b * b * 0.045, t = U.uTime.value, e = x * 0.37 + z * 0.73, own = (e - Math.floor(e)) * 6.28;
  return [(0.45 + 0.4 * Math.sin(t * 1.1 - x * 0.09 - z * 0.03) + 0.22 * Math.sin(t * 3.4 + own)) * bend, 0.16 * Math.sin(t * 2.6 + own) * bend];
}
/** Lässt einen Anstrich im Wind schwanken wie die Bäume. */
export const windy = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.uniforms.uSway = sway;
    s.uniforms.uStoss = stoß;
    s.uniforms.uHopp = hopp;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKahl;');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKurz; uniform float uTime, uSway; uniform vec4 uStoss; uniform vec3 uHopp; varying float vKahl;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWAY}`);
  };
  m.customProgramCacheKey = () => 'wind' + key;
  return m;
};
/** Nach langem Schneefall liegt auch auf dem Grün Schnee, erst auf dem, was nach oben zeigt. */
const LADEN = `if (diffuseColor.g > diffuseColor.r*1.12) {
  float a = smoothstep(0.5, 1.0, uCover)*smoothstep(0.22, 0.62, wn.y + (vnoise(vWp.xz*1.7)-0.5)*0.5)*0.55;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80,0.86,0.95), a*(1.0-vKahl)); }
  // Abgeschüttelt: Wo Schnee lag, ist wieder Grün.
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.13,0.26,0.17), vKahl*smoothstep(0.12, 0.5, diffuseColor.r));`;
/** Schwankt im Wind wie der Wald, auch für alles, was auf seinen Wipfeln sitzt */
export const matTree = windy(paint({ frag: LADEN }));

/** Feines Korn für den Übergang: Beide Formen zusammen decken jeden Bildpunkt genau einmal. */
const matBand = ((): THREE.Material => {
  const m = windy(paint({ frag: LADEN }));
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade; flat varying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nflat varying float vFade;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float t = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (vFade > 0.0 ? t > vFade : t <= 1.0+vFade) discard; }`);
  };
  m.customProgramCacheKey = () => 'übergang' + key;
  return m;
})();

class Bin {
  readonly mesh: THREE.InstancedMesh;
  readonly caster: THREE.InstancedMesh | null;
  private fade: THREE.InstancedBufferAttribute | null = null;
  private readonly kurz: THREE.InstancedBufferAttribute | null = null;
  n = 0;
  c = 0;
  /** Welcher Baum auf welchem Platz steht. Bleibt es dabei, ist weder zu kopieren noch hochzuladen. */
  private readonly wer: { readonly seen: Int32Array; readonly cast: Int32Array };
  /** Was sich in diesem Bild geändert hat */
  private neu = { seen: false, cast: false };
  constructor(shape: THREE.BufferGeometry, room: number, band: boolean) {
    this.wer = { seen: new Int32Array(room).fill(-1), cast: new Int32Array(room).fill(-1) };
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
    if (band) g.setAttribute('aFade', (this.fade = new THREE.InstancedBufferAttribute(new Float32Array(room), 1)));
    this.mesh = new THREE.InstancedMesh(g, band ? matBand : matTree, room);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.caster = null;
    if (band) return;
    const s = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(shape.attributes)) s.setAttribute(k, a);
    s.setAttribute(KURZ, (this.kurz = new THREE.InstancedBufferAttribute(new Float32Array(room), 1)));
    const q = (this.caster = new THREE.InstancedMesh(s, matTree, room));
    q.castShadow = true;
    q.frustumCulled = false;
    nurSchatten(q);
  }
  see(m: Float32Array, i: number, fade = 0): void {
    this.lege('seen', this.mesh, m, i, this.n);
    this.fade?.setX(this.n, fade);
    this.n++;
  }
  cast(m: Float32Array, i: number, kurz = 0): void {
    if (this.kurz!.array[this.c] !== kurz) this.kurz!.setX(this.c, kurz), (this.kurz!.needsUpdate = true);
    this.lege('cast', this.caster!, m, i, this.c++);
  }
  /** Ein einzelner Baum (`fremd` in `Forest`) kommt mit eigener Lage, und die wechselt von Bild zu Bild. */
  private lege(art: 'seen' | 'cast', netz: THREE.InstancedMesh, m: Float32Array, i: number, platz: number): void {
    const wer = this.wer[art], fremd = m.length === 16;
    if (!fremd && wer[platz] === i) return;
    wer[platz] = fremd ? -1 : i;
    this.neu[art] = true;
    const to = netz.instanceMatrix.array as Float32Array;
    for (let k = 0, a = platz * 16, b = i * 16; k < 16; k++) to[a++] = m[b++]!;
  }
  begin(): void {
    this.n = this.c = 0;
    this.neu.seen = this.neu.cast = false;
  }
  end(): void {
    const send = (a: THREE.InstancedBufferAttribute, n: number) => {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    };
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.neu.seen) send(this.mesh.instanceMatrix, this.n);
    if (this.n && this.fade) send(this.fade, this.n);
    if (this.caster) this.caster.visible = (this.caster.count = this.c) > 0;
    if (this.caster && this.neu.cast) send(this.caster.instanceMatrix, this.c);
  }
}

/** Alle Bäume des Tisches in höchstens 15 Zeichenaufrufen, dazu 3 für Schatten. */
export class Forest {
  readonly group = new Ruhegruppe();
  readonly far: THREE.InstancedMesh[] = [];
  private solid: Bin[][] = [];
  private band: Bin[][] = [];
  private m: Float32Array;
  private list: Tree[];
  /** Je Baum: gezeigte Form, Form davor und Fortschritt des Wechsels, 1 fertig */
  private level: Uint8Array;
  private before: Uint8Array;
  private turned: Float32Array;
  private geschüttelt = KAHL + WEISS;
  private frame = 0;
  /** Bäume, die gerade jemand anders zeichnet, mit der Lage ihres Schattens, und der Platz jedes Baums im Schatten für die Ferne */
  private readonly fremd = new Map<number, { readonly m: Float32Array; readonly kurz: number }>();
  private readonly fern: Uint32Array;
  /** `seen` ist das letzte Bild, in dem die Zelle zu sehen war */
  private cells: { from: number; to: number; ball: THREE.Sphere; seen: number }[] = [];

  constructor(trees: readonly Tree[], shapes: readonly TreeShape[]) {
    const key = (t: Tree) => Math.floor(t.x / CELL) * 1000 + Math.floor(t.z / CELL);
    this.list = [...trees].sort((a, b) => key(a) - key(b));
    this.m = new Float32Array(this.list.length * 16);
    this.level = new Uint8Array(this.list.length);
    this.before = new Uint8Array(this.list.length);
    this.turned = new Float32Array(this.list.length).fill(1);
    this.fern = new Uint32Array(this.list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    this.list.forEach((t, i) => {
      const h = heightAt(t.x, t.z) - 0.05;
      m.compose(p.set(t.x, h, t.z), q.setFromAxisAngle(up, t.ry), s.set(t.s, t.s * wuchs(t.x, t.z), t.s)).toArray(this.m, i * 16);
      const last = this.cells[this.cells.length - 1];
      if (last && key(this.list[last.from]!) === key(t)) last.to = i + 1;
      else this.cells.push({ from: i, to: i + 1, ball: new THREE.Sphere(), seen: -1 });
    });
    const box = new THREE.Box3();
    for (const c of this.cells) {
      box.makeEmpty();
      for (let i = c.from; i < c.to; i++) box.expandByPoint(p.set(this.m[i * 16 + 12]!, this.m[i * 16 + 13]! + 3, this.m[i * 16 + 14]!));
      box.expandByScalar(4).getBoundingSphere(c.ball);
    }
    shapes.forEach((shape, k) => {
      const room = Math.max(1, this.list.filter((t) => t.kind === k).length);
      const geo = ([0, 1, 2] as const).map((l) => {
        const g = new Geo();
        shape(g, l);
        return g.build();
      });
      this.solid.push(geo.map((g) => new Bin(g, room, false)));
      this.band.push(geo.map((g) => new Bin(g, room, true)));
      for (const b of [...this.solid[k]!, ...this.band[k]!]) {
        this.group.add(b.mesh);
        if (b.caster) this.group.add(b.caster);
      }
      const far = new THREE.InstancedMesh(geo[2]!, new THREE.MeshDepthMaterial(), room);
      let n = 0;
      this.list.forEach((t, i) => {
        if (t.kind === k) (this.fern[i] = n), far.setMatrixAt(n++, m.fromArray(this.m, i * 16));
      });
      far.count = n;
      this.far.push(far);
    });
  }

  /** Wind 0 bis 1. Bei ruhiger Bewegung bleibt nur ein Hauch. */
  wind(force: number, calm: boolean): void {
    sway.value = Math.max(0, (force - 0.1) / 0.9) * (calm ? 0.12 : 1);
  }
  /** Jemand hat den Baum mit diesem Fuß geschüttelt. */
  rüttelt(x: number, z: number): void {
    stoß.value.set(x, z, 0, 0);
    this.geschüttelt = 0;
  }
  /** Die angewachsene Mütze auf dem Streichholz mit diesem Fuß hüpft gerade so hoch. */
  hüpft(x: number, z: number, hoch: number): void {
    hopp.value.set(x, z, hoch);
  }
  /** Nummer, Lage und Größe des Baums mit diesem Fuß */
  sitz(x: number, z: number): { readonly nr: number; readonly lage: THREE.Matrix4 } {
    const nr = this.list.findIndex((t) => t.x === x && t.z === z);
    return { nr, lage: new THREE.Matrix4().fromArray(this.m, nr * 16) };
  }
  /** Diesen Baum zeichnet jetzt jemand anders; hier bleibt nur sein Schatten in dieser Lage, `kurz` wie bei `KURZ`. null: Er steht wieder wie immer. */
  ersetzt(nr: number, schatten: THREE.Matrix4 | null, kurz = 0): void {
    const alt = this.fremd.get(nr);
    if (!alt && !schatten) return;
    const jetzt = schatten ? (schatten.toArray(alt?.m ?? new Float32Array(16)) as Float32Array) : null;
    if (jetzt) this.fremd.set(nr, { m: jetzt, kurz });
    else this.fremd.delete(nr);
    const far = this.far[this.list[nr]!.kind]!;
    (far.instanceMatrix.array as Float32Array).set(jetzt ?? this.m.subarray(nr * 16, nr * 16 + 16), this.fern[nr]! * 16);
    far.instanceMatrix.needsUpdate = true;
  }
  /** Andere Welt: Dort hat niemand geschüttelt. */
  still(): void {
    this.geschüttelt = KAHL + WEISS;
    stoß.value.set(0, 0, 0, 0);
  }
  schwingt(dt: number, calm: boolean): void {
    const t = (this.geschüttelt = Math.min(KAHL + WEISS, this.geschüttelt + dt));
    stoß.value.z = t < WACKELT ? (calm ? 0.02 : 0.14) * Math.sin(t * 19) * (1 - t / WACKELT) ** 2 : 0;
    stoß.value.w = Math.min(1, t / 0.6, (KAHL + WEISS - t) / WEISS);
  }
  select(v: View, sonne: SunShadow, dt: number): void {
    for (const k of this.solid) for (const b of k) b.begin();
    for (const k of this.band) for (const b of k) b.begin();
    // Bei angehaltener Welt ist dt 0. Ein begonnener Wechsel läuft trotzdem weiter.
    const step = (dt || 1 / 60) / FADE, now = ++this.frame;
    // Abstand, in dem ein Baum der Größe 1 die Grenzhöhe erreicht
    const d0 = TALL / (FINE * v.px), d1 = TALL / (MIDDLE * v.px), { x, y, z } = v.pos, { level, before, turned } = this;
    for (const c of this.cells) {
      const { center: q, radius: r } = c.ball, seen = v.sieht(q.x, q.y, q.z, r), casts = sonne.trifft(q.x, q.y, q.z, r);
      if (!seen && !casts) continue;
      // Was neu ins Bild kommt, hat gleich die richtige Form.
      const fresh = v.cut || c.seen !== now - 1;
      if (seen) c.seen = now;
      for (let i = c.from; i < c.to; i++) {
        const t = this.list[i]!, o = i * 16, solid = this.solid[t.kind]!;
        // Immer dieselbe Form im Schatten: Ein Wechsel dort spränge, während das Bild noch weich überblendet.
        const fremd = this.fremd.size ? this.fremd.get(i) : undefined;
        if (casts) fremd ? solid[2]!.cast(fremd.m, 0, fremd.kurz) : solid[2]!.cast(this.m, i);
        if (!seen || fremd) continue;
        const d = Math.hypot(this.m[o + 12]! - x, this.m[o + 13]! + 2 - y, this.m[o + 14]! - z) / t.s;
        const was = level[i]!, slack = fresh ? 0 : SLACK;
        if (fresh) turned[i] = 1;
        else if (turned[i]! < 1) turned[i] = Math.min(1, turned[i]! + step);
        if (turned[i] === 1) {
          const goal = d < d0 * (was > 0 ? 1 - slack : 1 + slack) ? 0 : d < d1 * (was > 1 ? 1 - slack : 1 + slack) ? 1 : 2;
          if (goal !== was) {
            before[i] = was;
            level[i] = goal;
            if (!fresh) turned[i] = 0;
          }
        }
        const k = turned[i]!, shown = level[i]!;
        if (k === 1) solid[shown]!.see(this.m, i);
        else {
          const band = this.band[t.kind]!;
          // Beide Anteile ergänzen sich genau: `shown` füllt, was `before` freigibt.
          if (k > 0) band[shown]!.see(this.m, i, k);
          band[before[i]!]!.see(this.m, i, k - 1);
        }
      }
    }
    for (const k of this.solid) for (const b of k) b.end();
    for (const k of this.band) for (const b of k) b.end();
  }
}

/** Einfacher Kranz für die Ferne: grüner Kegel mit Schneesaum. Farbmittel und Umriss wie der feine Kranz. */
function skirt(sides: number, color: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], green = new THREE.Color(color), rim = green.clone().lerp(new THREE.Color(0xe4ebf5), 0.42), top = green.clone().multiplyScalar(0.8);
  const at = (i: number, r: number, y: number) => [Math.cos((i / sides) * TAU) * r, y, Math.sin((i / sides) * TAU) * r];
  const tri = (p: number[][], c: THREE.Color[]) => p.forEach((q, k) => (pos.push(...q), col.push(c[k]!.r, c[k]!.g, c[k]!.b)));
  for (let i = 0; i < sides; i++) {
    const a = at(i, 0.58, 0.41), b = at(i + 1, 0.58, 0.41), c = at(i, 1, 0), d = at(i + 1, 1, 0);
    tri([[0, 1, 0], b, a], [top, green, green]);
    tri([a, b, d], [green, green, rim]);
    tri([a, d, c], [green, rim, rim]);
  }
  // Unten zu: Den Schatten werfen die abgewandten Flächen, und der Mond steht so steil, dass am offenen Kegel fast keine abgewandt ist.
  for (let i = 1; i < sides - 1; i++) tri([at(0, 1, 0), at(i, 1, 0), at(i + 1, 1, 0)], [green, green, green]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Tannen und Laubbaum der Stadt. `brush` liefert die feinen Kränze. */
export function townTrees(brush: (n: number, k: number, color: number) => THREE.BufferGeometry): TreeShape[] {
  const fir = (k: 0 | 1): TreeShape => (g, level) => {
    const tiers = k ? 5 : 4;
    g.snow = 0.3;
    if (level < 2) g.cyl(0.13, 0.2, 0.9, 0, -0.25, 0, 0x4f3625, {}, level ? 4 : 6);
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, r = (k ? 0.95 : 1.35) * (1 - t * 0.78), y = 0.42 + i * (k ? 0.86 : 0.8);
      const green = [0x1d4029, 0x22492f, 0x28523a, 0x2d5a41, 0x346349][i]!;
      const shape = level === 0 ? brush(16, 0.26, green) : level === 1 ? brush(10, 0.26, green) : skirt(5, green);
      g.add(shape, 0, y, 0, r, 1.5 - t * 0.35, r, 0xffffff, { ry: i * 1.1 + k, snow: 0 });
    }
  };
  const bare: TreeShape = (g, level) => {
    g.snow = 0.7;
    g.cyl(0.09, 0.16, 1.5, 0, -0.1, 0, 0x4b3b31, {}, level ? 4 : 7);
    const twig = (a: number[], b: number[], r: number, c: number) => (level ? void blade(g, a, b, r, c) : void g.beam(a, b, r, c));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, y = 1 + i * 0.13, l = 1.15 - i * 0.06, e = [Math.cos(a) * l, y + 0.95, Math.sin(a) * l];
      if (level < 2 || i % 2 === 0) twig([0, y, 0], e, level === 2 ? 0.075 : 0.05, 0x4b3b31);
      if (level < 2) for (const s of [-0.6, 0.5]) twig([e[0]! * 0.6, y + 0.57, e[2]! * 0.6], [Math.cos(a + s) * l * 1.05, y + 1.35, Math.sin(a + s) * l * 1.05], 0.028, 0x5a493d);
    }
    const n = level === 2 ? 5 : 10;
    for (let i = 0; i < n; i++) {
      const j = level === 2 ? i * 2 : i, x = Math.cos(j * 2.4) * (0.55 + (j % 3) * 0.24), z = Math.sin(j * 2.4) * (0.55 + (j % 3) * 0.24), y = 1.95 + (j % 4) * 0.18;
      if (level) g.add(lump(), x, y, z, level === 2 ? 0.22 : 0.17, level === 2 ? 0.13 : 0.1, level === 2 ? 0.22 : 0.17, 0xe4ebf5);
      else g.ball(0.17, x, y, z, 0xe4ebf5, { sy: 0.6 }, 6);
    }
  };
  return [fir(0), fir(1), bare];
}
let octa: THREE.BufferGeometry | null = null;
const lump = (): THREE.BufferGeometry => (octa ??= new THREE.OctahedronGeometry(1));
/** Zweig als dreikantiger Span statt sechskantigem Balken */
let prism: THREE.BufferGeometry | null = null;
function blade(g: Geo, a: readonly number[], b: readonly number[], r: number, color: number): void {
  prism ??= new THREE.CylinderGeometry(1, 1, 1, 3, 1, true).rotateX(Math.PI / 2).toNonIndexed();
  const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, dz = b[2]! - a[2]!, l = Math.hypot(dx, dy, dz);
  g.add(prism, (a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2, (a[2]! + b[2]!) / 2, r * 1.15, r * 1.15, l, color, { ry: Math.atan2(dx, dz), rx: -Math.asin(dy / l) });
}
