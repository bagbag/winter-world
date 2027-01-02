import * as THREE from 'three';
import { HALF_X, HALF_Z } from '../world/layout.ts';
import { U } from './material.ts';
import { Seiten, type View } from './view.ts';

/** Der kleinste Kasten liegt drei Stufen unter 28: fein genug für Nase und Hand, groß genug für alles, was in Nahaufnahmen Schatten wirft. */
const GROW = 1.25, LEAST = 28 / GROW ** 3, MOST = 480;
/** Abstand vom eigenen Schatten in Kartentiefe. Unter 28 schrumpft er schneller als der Schattenpunkt, sonst verschluckt er kleine Schatten. */
const BIAS = -0.0002;
/** Tiefer liegt nichts, worauf Schatten fällt: Der tiefste Grund am Tischrand liegt bei -8,85. Flacher als `FLACH` steht kein Licht. */
const TIEF = -10, FLACH = 0.05;
/** So viele Schattenpunkte weit wirkt ein Schatten über seinen Rand: Weichzeichner und Versatz längs der Normale */
const RAND = 8;
/** So weit dreht sich die Sonne, bis die Fernkarte und jede Auswahl neu entstehen: 0,15 Grad. Der Schatten eines Hauses wandert dabei um weniger als einen Punkt der Fernkarte. */
const SPIEL = 0.0026;
/** Abstand des Lichts vom Schattenkasten; groß genug für Berg und Ballon */
const BACK = 300;

/**
 * Ein Schattenlicht, das dem Blick folgt, und eine grobe Fernkarte des ganzen Tisches, die nur selten neu entsteht.
 * Der nahe Kasten wächst in festen Stufen und rastet auf ganze Schattenpunkte ein, sonst kriechen Schattenränder.
 */
export class SunShadow {
  /** Was gerade Schatten in den nahen Kasten werfen kann */
  readonly frustum = new THREE.Frustum();
  /** Halbe Kante des nahen Kastens */
  half = 0;
  /** Kante eines Schattenpunkts im nahen Kasten */
  texel = 0;
  /** Wie groß ein Schattenpunkt wäre, wüchse der Kasten stetig mit dem Abstand statt in Stufen. Danach wählt `fein.ts`, wer Schatten wirft: Mit `texel` verschwänden beim Zoomen viele mit einem Schlag. */
  punkt = 0;
  /** Weichheit in Bildpunkten, gleichbleibend über alle Größenstufen */
  soft = 2.2;
  /** Vom Tisch zur Sonne, Länge 1 */
  readonly dir = new THREE.Vector3();
  private light: THREE.DirectionalLight;
  private right = new THREE.Vector3();
  private up = new THREE.Vector3();
  private mid = new THREE.Vector3();
  private m = new THREE.Matrix4();
  private reversed = false;
  readonly far: FarShadow;
  private readonly seiten = new Seiten();
  private view: View | null = null;
  /** Steigt, sobald eine Auswahl für Bild oder Schatten nicht mehr genügt: Der Blick ist ein anderer, oder die Sonne hat sich um mehr als `SPIEL` gedreht. */
  stand = 0;
  private readonly gewählt = { seiten: new Seiten(), px: 0, texel: 0, dir: new THREE.Vector3() };

  constructor(light: THREE.DirectionalLight, far: FarShadow) {
    this.light = light;
    this.far = far;
    light.shadow.bias = BIAS;
    light.shadow.camera.near = 1;
    light.shadow.camera.far = BACK * 2 + 200;
  }

  /** `sun` zeigt vom Tisch zur Sonne; Länge gleichgültig */
  update(gl: THREE.WebGLRenderer, v: View, sun: THREE.Vector3): void {
    this.view = v;
    const l = this.light, c = l.shadow.camera, map = l.shadow.mapSize.x;
    const want = Math.min(MOST, Math.max(LEAST, v.dist * 1.15));
    this.punkt = (want * 2) / map;
    const level = Math.log(want / LEAST) / Math.log(GROW);
    const now = Math.log(this.half / LEAST) / Math.log(GROW);
    // Trägheit: erst wechseln, wenn die nächste Stufe deutlich erreicht ist
    if (v.cut || !this.half || level > now + 0.15 || level < now - 1.15) this.half = LEAST * GROW ** Math.ceil(level - 0.001);
    const half = this.half, texel = (this.texel = (half * 2) / map);

    this.dir.copy(sun).normalize();
    this.right.set(0, 1, 0).cross(this.dir).normalize();
    this.up.crossVectors(this.dir, this.right);
    // Bei flachem Blick liegt fast alles Sichtbare hinter dem Blickpunkt: Kasten dorthin schieben
    const dx = v.look.x - v.pos.x, dz = v.look.z - v.pos.z, flat = Math.hypot(dx, dz) / v.dist;
    const ahead = half * 0.45 * flat * flat;
    this.mid.set(v.look.x + (dx / (Math.hypot(dx, dz) || 1)) * ahead, v.look.y, v.look.z + (dz / (Math.hypot(dx, dz) || 1)) * ahead);
    // Das Raster wandert nur um ganze Punkte und dreht sich um die Bildmitte. Um den Tischmittelpunkt gedreht
    // glitte es bei laufender Sonne an fernen Stellen über den Boden, und die Schattenränder flimmerten.
    const at = l.target.position;
    if (v.cut) at.set(0, 0, 0);
    const go = (axis: THREE.Vector3, step: number) => at.addScaledVector(axis, Math.round((this.mid.dot(axis) - at.dot(axis)) / step) * step);
    go(this.right, texel);
    go(this.up, texel);
    // Auf der Lichtachse in groben Schritten, damit auch die Tiefenwerte beim Wandern gleich bleiben
    go(this.dir, 16);
    l.position.copy(l.target.position).addScaledVector(this.dir, BACK);
    l.updateMatrixWorld();
    l.target.updateMatrixWorld();
    // Beim ersten Zeichnen stellt three die Kamera auf umgekehrte Tiefe um, danach muss die Abbildung neu gerechnet werden.
    if (c.right !== half || c.reversedDepth !== this.reversed) {
      this.reversed = c.reversedDepth;
      c.left = c.bottom = -half;
      c.right = c.top = half;
      c.updateProjectionMatrix();
    }
    l.shadow.normalBias = texel * 1.6;
    l.shadow.bias = BIAS * Math.min(1, half / 28) ** 2.5;
    // Gleiche Weichheit auf dem Bildschirm, egal welche Stufe gerade gilt
    l.shadow.radius = Math.min(4, Math.max(1.5, (this.soft * v.dist * 0.00069) / texel));
    c.position.copy(l.position);
    c.lookAt(l.target.position);
    c.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem, c.reversedDepth);
    this.seiten.set(this.frustum);
    const g = this.gewählt;
    if (v.cut || g.px !== v.px || g.texel !== texel || g.dir.dot(this.dir) < Math.cos(SPIEL) || !g.seiten.gleicht(v.seiten)) {
      this.stand++;
      g.seiten.e.set(v.seiten.e);
      Object.assign(g, { px: v.px, texel });
      g.dir.copy(this.dir);
    }
    this.far.update(gl, this.dir, v.cut);
  }
  /** Fällt der Schatten dieser Kugel irgendwo ins Bild? Der Lichtkasten allein ist viel weiter als der Blick. */
  trifft(x: number, y: number, z: number, r: number): boolean {
    return this.seiten.trifft(x, y, z, r) && this.streift(x, y, z, 0, 0, 0, r);
  }
  /** Liegt die Kugel ganz im Kasten des Lichts? */
  umfasst(x: number, y: number, z: number, r: number): boolean {
    return this.seiten.umfasst(x, y, z, r);
  }
  /** Sichtkegel, mit dem three die Schattenkarte zeichnet */
  istLicht(f: unknown): boolean {
    return f === this.light.shadow.getFrustum();
  }
  trifftKasten(b: THREE.Box3): boolean {
    const { min: u, max: o } = b;
    return this.seiten.kasten(b) && this.streift((u.x + o.x) / 2, (u.y + o.y) / 2, (u.z + o.z) / 2, (o.x - u.x) / 2, (o.y - u.y) / 2, (o.z - u.z) / 2, 0);
  }
  /** Körper längs des Lichts bis unter den Tisch gezogen, das reicht auch noch, wenn sich die Sonne um `SPIEL` weiterdreht: Liegen Anfang und Ende außerhalb derselben Bildkante, sieht man nichts von ihm. */
  private streift(x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number): boolean {
    const { dir: d } = this, { e } = this.view!.seiten, way = Math.max(0, y + hy + r - TIEF) / Math.max(FLACH, d.y), edge = r + this.texel * RAND;
    for (let i = 0; i < 6; i++) {
      const a = e[i * 4]!, b = e[i * 4 + 1]!, c = e[i * 4 + 2]!, at = a * x + b * y + c * z + e[i * 4 + 3]!;
      if (Math.max(at, at - way * (a * d.x + b * d.y + c * d.z)) < -(edge + Math.abs(a) * hx + Math.abs(b) * hy + Math.abs(c) * hz)) return false;
    }
    return true;
  }
}

const compare = (gl: THREE.WebGLRenderer): THREE.TextureComparisonFunction => (gl.capabilities.reversedDepthBuffer ? THREE.GreaterEqualCompare : THREE.LessEqualCompare);
/** Bild für eine Schattenkarte, erst mit `nurTiefe` ohne Farbbild */
function depthTarget(w: number, h: number): THREE.WebGLRenderTarget {
  const rt = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
  rt.depthTexture!.minFilter = rt.depthTexture!.magFilter = THREE.LinearFilter;
  return rt;
}
/** Gelesen wird nur die Tiefe, doch three legt immer ein Farbbild dazu an. Telefone müssten es mit jeder Karte in den Speicher schreiben. */
function nurTiefe(gl: THREE.WebGLRenderer, rt: THREE.WebGLRenderTarget): void {
  gl.initRenderTarget(rt);
  const c = gl.getContext(), vorher = gl.getRenderTarget();
  gl.setRenderTarget(rt);
  c.framebufferTexture2D(c.FRAMEBUFFER, c.COLOR_ATTACHMENT0, c.TEXTURE_2D, null, 0);
  gl.setRenderTarget(vorher);
}
/** Neue Karte für die Sonne. Ohne sie legt three beim Zeichnen selbst eine an, viermal so groß. */
export function sunMap(gl: THREE.WebGLRenderer, light: THREE.DirectionalLight, size: number): void {
  const s = light.shadow;
  s.map?.depthTexture?.dispose();
  s.map?.dispose();
  s.mapSize.set(size, size);
  const map = (s.map = depthTarget(size, size));
  map.depthTexture!.compareFunction = compare(gl);
  // Gleich anlegen: Zeichnet vor dem nächsten Bild schon jemand damit (`Engine.lade`), setzte three sonst ein gewöhnliches Bild ein, und WebGL verwürfe den Aufruf.
  nurTiefe(gl, map);
}

/**
 * Schatten des ganzen Tisches aus festen, großen Dingen: Häuser, Bäume, Berge. Neu gezeichnet wird erst,
 * wenn die Sonne merklich gewandert ist. Das kostet im Mittel fast nichts und schließt die Lücke hinter dem nahen Kasten.
 */
export class FarShadow {
  readonly scene = new THREE.Scene();
  draws = 0;
  readonly cam = new THREE.OrthographicCamera();
  private rt!: THREE.WebGLRenderTarget;
  private size = -1;
  private last = new THREE.Vector3();
  private before: (() => void)[] = [];

  constructor(size: number) {
    this.scene.matrixWorldAutoUpdate = false;
    this.resize(size);
  }
  /** Breite der Karte; 0 schaltet sie ab und behält nur eine winzige, denn ganz ohne geht es nicht (siehe `update`). Gezeichnet wird auch in diese einmal: So gehen die Ecken der Fernwerfer beim Laden zur Grafikkarte und nicht erst im Spiel. */
  resize(size: number): void {
    if (size === this.size) return;
    this.size = size;
    this.rt?.depthTexture?.dispose();
    this.rt?.dispose();
    this.rt = depthTarget(size || 4, (size || 4) * 0.75);
    U.uFarShadow.value = this.rt.depthTexture;
    this.draws = 0;
    this.last.set(0, 0, 0);
  }
  /** Schattenwerfer anmelden. Das Netz bekommt sein eigenes Tiefenmaterial. */
  add(...m: THREE.Mesh[]): void {
    for (const q of m) {
      q.frustumCulled = false;
      this.scene.add(q);
    }
    this.last.set(0, 0, 0);
    this.scene.updateMatrixWorld(true);
  }
  /** Wird vor jedem Zeichnen gerufen, etwa um Auswahl und Umfang zu setzen */
  onDraw(fn: () => void): void {
    this.before.push(fn);
  }
  update(gl: THREE.WebGLRenderer, dir: THREE.Vector3, force: boolean): void {
    U.uFarInfo.value.y = this.size ? 1 : 0;
    // Einmal muss sie auch abgeschaltet entstehen: Eine nie gezeichnete Karte ist keine Vergleichstextur, und WebGL verwirft damit jeden Zeichenaufruf.
    if (!this.size && this.draws) return;
    if (!force && this.last.dot(dir) > Math.cos(SPIEL)) return;
    if (this.last.dot(dir) > 0.9999999) return;
    this.last.copy(dir);
    const erste = !this.draws++;
    const c = this.cam;
    c.position.copy(dir).multiplyScalar(700);
    c.up.set(0, 1, 0);
    c.lookAt(0, 0, 0);
    c.updateMatrixWorld();
    // Kasten um den Tisch, vom Licht aus gesehen
    let x = 0, y = 0;
    for (const sx of [-HALF_X, HALF_X]) for (const sz of [-HALF_Z, HALF_Z]) for (const h of [-2, 45]) {
      const p = new THREE.Vector3(sx, h, sz).applyMatrix4(c.matrixWorldInverse);
      x = Math.max(x, Math.abs(p.x));
      y = Math.max(y, Math.abs(p.y));
    }
    c.left = -x;
    c.right = x;
    c.top = y;
    c.bottom = -y;
    c.near = 100;
    // Abgeschaltet liegt alles jenseits: Die Ecken gehen hinüber, aber kein Dreieck wird in die winzige Karte gerastert.
    c.far = this.size ? 1300 : 101;
    c.updateProjectionMatrix();
    U.uFarInfo.value.x = (2 * x) / this.rt.width;
    if (erste) {
      this.rt.depthTexture!.compareFunction = compare(gl);
      nurTiefe(gl, this.rt);
    }
    for (const f of this.before) f();
    const prev = gl.getRenderTarget(), need = gl.shadowMap.needsUpdate, auto = gl.autoClear;
    gl.shadowMap.needsUpdate = false;
    gl.autoClear = true;
    gl.setRenderTarget(this.rt);
    gl.render(this.scene, c);
    // Erst jetzt: Beim ersten Zeichnen stellt three die Kamera auf umgekehrte Tiefe um, und die reicht von 0 bis 1 statt von -1 bis 1.
    // Darin steckt auch das Stück zum Licht hin, damit nichts auf seinem eigenen Schatten liegt.
    const [k, o] = c.reversedDepth ? [1, 0.0006] : [0.5, 0.5 - 0.0006];
    U.uFarMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, k, o, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    gl.setRenderTarget(prev);
    gl.autoClear = auto;
    gl.shadowMap.needsUpdate = need;
  }
}
