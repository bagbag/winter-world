import * as THREE from 'three';
import type { XZ } from '../../core/path.ts';
import { clamp, damp, lerp, smooth } from '../../core/math.ts';
import { glasKlar } from '../../regions/glutwinkel/glasblaeserei/glas.ts';
import { FALL } from '../../sim/loeschen/bahn.ts';
import { PLOPPT, knick, type Teebild } from '../../sim/loeschen/eistee.ts';
import type { Person } from '../../sim/people.ts';
import { floorAt } from '../../world/layout.ts';
import { hölzer, landWald } from '../../world/wald.ts';
import { FACE } from '../folk/skeleton.ts';
import { Geo } from '../geo.ts';
import { paint } from '../material.ts';
import { Wasser } from './wasser.ts';
import type { Sky } from '../sky.ts';

/** Der Krug: so hoch, so weit am Bauch, und zwischen diesen Höhen steht der Tee */
const HOCH = 0.8, WEIT = 0.31, BODEN = 0.05, RAND = 0.68;
/** Der lange Strohhalm: so dick, so lang sind seine Streifen, und so weit schaut er zusammengeschoben aus dem Krug */
const DICK = 0.075, STREIFEN = 0.2, KURZ = 1.25;
const ROT = new THREE.Color(0xd8332c), WEISS = new THREE.Color(0xfff6e8), TEE = new THREE.Color(0xc8701c), DUNKEL = new THREE.Color(0x9c2a16), BLAU = new THREE.Color(0x3f8fc4);
/** Dort sitzt der Henkel, und so hängt daran die Laterne. */
const HENKEL = Math.PI - 0.35, LATERNE = { weit: 0.62, k: 0.62 } as const;
const NULL = new THREE.Vector3();
/** So lange liegt der Eiswürfel im Schnee. */
const SCHMILZT = 24;

/** Wie sich die Flamme als Gast benimmt: wohin sie sich beugt, wie sehr sie trinkt, 0…1, und seit wann sie Schluckauf hat */
export type Gast = { readonly x: number; readonly z: number; readonly trinkt: number; readonly hicks: number | null };
/** Eine Laterne, die am Gepäck hängt: ihre Mitte, wohin sie schaut und wie groß sie ist */
export type Leuchte = { readonly ort: THREE.Vector3; readonly dreh: number; readonly k: number };
/** Was die Ansicht über Figuren und Flamme weiß */
export type Sicht = {
  readonly hände: (e: Person, out: THREE.Matrix4) => boolean; readonly kopf: (e: Person, out: THREE.Matrix4) => boolean;
  /** Kopfmitte eines Holzes, wie es im Wind steht; Größe der Flamme; Höhe ihres Munds über der Kopfmitte */ readonly wo: (holz: number) => THREE.Vector3; readonly s: (holz: number) => number; readonly mund: (holz: number) => number;
};

/** Wohin der Eiswürfel vom Kopf `k` fällt, damit er an keinem Baum, keinem Holz und nicht am Krug vorbeikommt: am liebsten nach `lieber`, sonst so nah daran wie möglich, notfalls kürzer. */
function freierFall(k: THREE.Vector3, lieber: number, krug: number): readonly [number, number] {
  const weit = 2.2, im = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const nah = [...hölzer().map((h) => ({ x: h.x, z: h.z, r: 0.7 })), ...landWald().filter((b) => b.kind !== 'streichholz' && b.kind !== 'muetzenholz').map((b) => ({ x: b.x, z: b.z, r: 0.2 + 1.3 * b.s }))].filter((b) => { const d = Math.hypot(b.x - k.x, b.z - k.z); return d > 0.4 && d < 5; });
  for (const v of [1.1, 0.8, 0.55]) {
    const frei = (a: number): boolean => { const dx = Math.sin(a) * v * weit, dz = Math.cos(a) * v * weit; return (im(a, krug) > 0.9 || v < 0.6) && nah.every((b) => { const u = clamp(((b.x - k.x) * dx + (b.z - k.z) * dz) / (dx * dx + dz * dz)); return Math.hypot(k.x + dx * u - b.x, k.z + dz * u - b.z) > b.r; }); };
    const a = Array.from({ length: 24 }, (_, n) => lieber + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * (Math.PI / 12)).find(frei);
    if (a !== undefined) return [Math.sin(a) * v, Math.cos(a) * v];
  }
  return [Math.sin(lieber) * 0.45, Math.cos(lieber) * 0.45];
}
/** Kühls Krug mit Eis, Zitrone und zwei Strohhalmen. Fünf Aufrufe, und nur solange einer draußen ist. Der Tee daraus fliegt wie Wasser. */
export class Eistees {
  readonly group = new THREE.Group();
  readonly tee = new Wasser('tee');
  /** Je Holz, an dem gerade getrunken wird */
  readonly gäste = new Map<number, Gast>();
  readonly leuchten: Leuchte[] = [];
  private readonly krug: THREE.InstancedMesh;
  private readonly glas: THREE.InstancedMesh;
  private readonly inhalt: THREE.InstancedMesh;
  private readonly eis: THREE.InstancedMesh;
  private readonly halm: THREE.InstancedMesh;
  private readonly blase: THREE.InstancedMesh;
  /** Je Holz, ob die Spitze am Mund ist, 0, oder auf den Fuß zielt, 1 */
  private readonly zielt = new Map<number, number>();
  private readonly o = new THREE.Object3D();
  private readonly m = new THREE.Matrix4();
  private readonly farbe = new THREE.Color();

  constructor() {
    const lack = paint(), netz = (n: number, mat: THREE.Material, form: (g: Geo) => void, bunt = false): THREE.InstancedMesh => {
      const g = new Geo();
      form(g);
      const m = new THREE.InstancedMesh(g.build(), bunt ? paint() : mat, n);
      m.frustumCulled = m.visible = false;
      m.castShadow = mat === lack;
      m.count = 0;
      if (bunt) for (let i = 0; i < n; i++) m.setColorAt(i, WEISS);
      this.group.add(m);
      return m;
    };
    const rund = (g: Geo, p: readonly (readonly [number, number])[], farbe: number, glow = 0): void => void g.add(new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 20).toNonIndexed(), 0, 0, 0, 1, 1, 1, farbe, { snow: 0, glow });
    // Fest: Fuß, Wulst am Rand, Henkel, und zwei Zitronenscheiben stecken auf dem Rand.
    this.krug = netz(4, lack, (g) => {
      rund(g, [[0, 0], [WEIT * 0.86, 0], [WEIT * 0.9, 0.02], [WEIT * 0.82, 0.05], [0, 0.05]], 0xbfe0ee);
      g.torus(WEIT * 0.84, 0.026, 0, HOCH, 0, 0xd9f0f8, { snow: 0, rx: Math.PI / 2 });
      g.at(0, 0, 0, HENKEL, () => {
        for (const [a, b] of [[[0.25, 0.66, 0], [0.43, 0.63, 0]], [[0.43, 0.63, 0], [0.48, 0.45, 0]], [[0.48, 0.45, 0], [0.42, 0.26, 0]], [[0.42, 0.26, 0], [0.28, 0.2, 0]]] as const) g.beam(a, b, 0.034, 0xbfe0ee, { snow: 0 });
        for (const [x, y] of [[0.43, 0.63], [0.48, 0.45], [0.42, 0.26]] as const) g.ball(0.036, x, y, 0, 0xbfe0ee, { snow: 0 }, 6);
        // Der Haken für ihre Laterne. Steht der Krug, steht auch sie.
        g.beam([0.48, 0.45, 0], [LATERNE.weit, 0.44, 0], 0.014, 0x4a3524, { snow: 0 });
        g.beam([LATERNE.weit, 0.44, 0], [LATERNE.weit, 0.38, 0], 0.012, 0x4a3524, { snow: 0 });
      });
      // Zwei Scheiben über Eck: Eine sieht man immer von vorn.
      for (const [wo, dreh] of [[-0.3, 0.8], [-2.2, 4.27]] as const) g.at(0, 0, 0, wo, () => g.at(WEIT * 0.84, HOCH + 0.05, 0, dreh, () => {
        g.cyl(0.14, 0.14, 0.04, 0, 0, 0, 0xf2c21c, { snow: 0, rx: Math.PI / 2 }, 20);
        g.cyl(0.121, 0.121, 0.048, 0, 0, 0, 0xfffbe2, { snow: 0, rx: Math.PI / 2 }, 20);
        for (let n = 0; n < 8; n++) { const a = (n / 8) * Math.PI * 2; g.box(0.064, 0.042, 0.056, Math.cos(a) * 0.068, Math.sin(a) * 0.068, 0, 0xffdf3e, { snow: 0, rz: a }); }
      }));
    });
    this.glas = netz(4, glasKlar(), (g) => rund(g, [[WEIT * 0.84, 0.03], [WEIT * 0.96, 0.12], [WEIT, 0.26], [WEIT * 0.97, 0.42], [WEIT * 0.86, 0.6], [WEIT * 0.8, 0.7], [WEIT * 0.84, HOCH]], 0xe6f6fc));
    // Eine Einheit hoch: Er wird auf den Stand im Krug gestaucht.
    // Durchscheinend: in der Mitte bernsteinbraun, am Rand heller, und Eis und Halm sieht man darin.
    const tee = paint({ snow: false, roughness: 0.25, frag: 'float saum = pow(clamp(1.0 + dot(normalize(vWp - cameraPosition), wn), 0.0, 1.0), 2.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.50, 0.12), saum); diffuseColor.a = mix(0.84, 0.62, saum) + 0.1*step(0.8, wn.y);' });
    tee.transparent = true;
    tee.depthWrite = false;
    this.inhalt = netz(4, tee, (g) => rund(g, [[0, 0], [WEIT * 0.8, 0], [WEIT * 0.92, 0.2], [WEIT * 0.93, 0.5], [WEIT * 0.84, 0.86], [WEIT * 0.76, 0.985], [WEIT * 0.7, 1], [0, 1]], 0x7c3208, -0.2));
    this.inhalt.renderOrder = 1;
    this.glas.renderOrder = 2;
    this.eis = netz(28, lack, (g) => { g.box(1, 1, 1, 0, 0, 0, 0xd4eefa, { snow: 0, glow: -0.25 }); g.box(0.6, 0.6, 1.04, 0.05, -0.04, 0, 0xf4fcff, { snow: 0, glow: -0.3 }); g.box(1.04, 0.6, 0.6, 0, 0.05, 0.05, 0xf4fcff, { snow: 0, glow: -0.3 }); });
    this.halm = netz(260, lack, (g) => g.cyl(1, 1, 1, 0, -0.5, 0, 0xffffff, { snow: 0, glow: -0.4, rx: Math.PI / 2 }, 10), true);
    this.blase = netz(40, lack, (g) => g.ball(1, 0, 0, 0, 0xffeec4, { snow: 0, glow: -0.3 }, 6));
    this.group.add(this.tee.group);
  }
  private leg(n: THREE.InstancedMesh, m: THREE.Matrix4, farbe?: THREE.Color): void {
    if (n.count >= n.instanceMatrix.count) return;
    if (farbe) n.setColorAt(n.count, farbe);
    n.setMatrixAt(n.count++, m);
  }
  /** `t` läuft auch dann weiter, wenn `dt` 0 ist. */
  update(bilder: readonly Teebild[], t: number, dt: number, auge: THREE.Vector3, sky: Sky, sicht: Sicht): void {
    const netze = [this.krug, this.glas, this.inhalt, this.eis, this.halm, this.blase];
    for (const n of netze) n.count = 0;
    this.gäste.clear();
    this.leuchten.length = 0;
    for (const q of bilder) this.zeichne(q, t, dt, auge, sky, sicht);
    this.tee.update(t, dt, auge, sky, sicht.wo);
    for (const n of netze) {
      n.visible = n.count > 0;
      if (!n.visible) continue;
      n.instanceMatrix.needsUpdate = true;
      if (n.instanceColor) n.instanceColor.needsUpdate = true;
    }
  }
  private zeichne(q: Teebild, t: number, dt: number, auge: THREE.Vector3, sky: Sky, sicht: Sicht): void {
    const { o, m } = this, e = q.wirtin, ruhig = sky.calm ? 0.3 : 1, k = sicht.wo(q.holz), s = sicht.s(q.holz);
    // Im Arm, auf dem Boden oder gerade dazwischen
    const arm = new THREE.Vector3(e.x + Math.sin(e.heading) * 0.45 * e.size, e.y + 0.24 * e.size, e.z + Math.cos(e.heading) * 0.45 * e.size), boden = q.ort ? new THREE.Vector3(q.ort[0], floorAt(...q.ort), q.ort[1]) : arm;
    if (q.steht < 1 && sicht.hände(e, m)) arm.y = m.elements[13]! - 0.36;
    const wo = arm.lerp(boden, q.steht), dreh = q.ort ? Math.atan2(k.x - q.ort[0], k.z - q.ort[1]) : e.heading, zittert = q.pustet ? 0.012 * ruhig : 0;
    o.position.set(wo.x + Math.sin(t * 41) * zittert, wo.y, wo.z + Math.cos(t * 37) * zittert);
    o.rotation.set(0, dreh, 0);
    o.scale.setScalar(1);
    o.updateMatrix();
    const krug = o.matrix.clone();
    this.leg(this.krug, krug);
    this.leg(this.glas, krug);
    this.leuchten.push({ ort: new THREE.Vector3(LATERNE.weit * Math.cos(HENKEL), 0.3 * LATERNE.k, -LATERNE.weit * Math.sin(HENKEL)).applyMatrix4(krug), dreh, k: LATERNE.k });
    const stand = BODEN + (RAND - BODEN) * q.voll;
    this.leg(this.inhalt, m.makeTranslation(0, BODEN, 0).multiply(new THREE.Matrix4().makeScale(1, stand - BODEN, 1)).premultiply(krug));
    // Eiswürfel schwimmen oben. Pustet sie, hüpfen sie. Der letzte steckt am Ende im Halm.
    const fort = q.würfel !== null || (q.flog !== null && q.flog < 30), lauf = q.ort ? 0 : Math.min(1, e.speed / 3);
    for (let n = fort ? 1 : 0; n < 5; n++) {
      const a = n * 1.257 + 0.5, hüpft = (q.pustet ? 0.1 * Math.abs(Math.sin(t * 9 + n * 1.9)) : 0.012 * Math.sin(t * 2.1 + n) + 0.03 * lauf * Math.sin(t * 14 + n * 2)) * ruhig;
      o.position.set(Math.sin(a) * 0.135, Math.max(BODEN + 0.06, stand + 0.02 + hüpft), Math.cos(a) * 0.135);
      o.rotation.set(0.3 * Math.sin(t * 1.3 + n) + hüpft * 5, a * 2, 0.35 + 0.2 * Math.sin(t * 1.7 + n * 2));
      o.scale.setScalar(0.115);
      o.updateMatrix();
      this.leg(this.eis, m.multiplyMatrices(krug, o.matrix));
    }
    if (q.pustet) for (let n = 0; n < 16; n++) {
      const u = (t * 1.5 + n * 0.618) % 1, a = n * 2.4, r = 0.19 * Math.sqrt(((n * 7) % 16) / 16);
      o.position.set(Math.sin(a) * r, lerp(BODEN + 0.1, Math.max(stand, 0.5) + 0.2, u), Math.cos(a) * r);
      o.rotation.set(0, 0, 0);
      o.scale.setScalar((0.018 + 0.016 * (n % 3)) * smooth(0, 0.25, u) * (1 - smooth(0.88, 1, u)));
      o.updateMatrix();
      this.leg(this.blase, m.multiplyMatrices(krug, o.matrix));
    }
    this.halme(q, t, dt, auge, sicht, krug, k, s, ruhig);
    if (q.flog !== null) this.würfel(q.flog, q.ort, auge, k, s);
  }
  private spitze = new Map<number, THREE.Vector3>();
  private halme(q: Teebild, t: number, dt: number, auge: THREE.Vector3, sicht: Sicht, krug: THREE.Matrix4, k: THREE.Vector3, s: number, ruhig: number): void {
    // Vorn im Krug steht der lange, hinten bei Kühl der kurze. Beim Tragen lehnt der kurze zur Seite, weg von ihrem Gesicht.
    const unten = new THREE.Vector3(0, BODEN + 0.04, 0.05).applyMatrix4(krug), rand = new THREE.Vector3(0, HOCH, 0.17).applyMatrix4(krug);
    if (q.ort) this.langer(q, t, dt, auge, sicht, unten, rand, k, s, ruhig);
    else this.röhre([unten, rand, rand.clone().addScaledVector(rand.clone().sub(unten).normalize(), KURZ - HOCH)], 0, null);
    const u2 = new THREE.Vector3(0.04, BODEN + 0.05, -0.02).applyMatrix4(krug), seit = 1 - q.steht, r2 = new THREE.Vector3(lerp(0.03, -0.21, seit), HOCH, lerp(-0.2, 0.05, seit)).applyMatrix4(krug), ende = new THREE.Vector3(lerp(0.03, -0.31, seit), HOCH + 0.2, lerp(-0.29, 0.08, seit)).applyMatrix4(krug);
    if (q.pustet && sicht.kopf(q.wirtin, this.m)) ende.set(0, FACE.mouthY, FACE.mouthZ + 0.015).applyMatrix4(this.m);
    this.röhre([u2, r2, ende], 0, null, 0.032, BLAU);
  }
  private langer(q: Teebild, t: number, dt: number, auge: THREE.Vector3, sicht: Sicht, unten: THREE.Vector3, rand: THREE.Vector3, k: THREE.Vector3, s: number, ruhig: number): void {
    const ort = q.ort as XZ, b = knick(k, ort, s), ecke = new THREE.Vector3(b.x, b.y, b.z), weg = new THREE.Vector3(ort[0] - k.x, 0, ort[1] - k.z).normalize();
    // Der Mund sitzt dort, wo der Shader der Flamme ihn malt: auf ihrer Tafel, die zur Kamera schaut.
    const zu = auge.clone().sub(k).normalize(), oben = new THREE.Vector3(0, 1, 0).addScaledVector(zu, -zu.y).normalize(), hoch = new THREE.Vector3(0, 1, 0).addScaledVector(oben, 0.55).normalize();
    const mund = k.clone().addScaledVector(hoch, sicht.mund(q.holz) * s).addScaledVector(zu, 0.72 * s).addScaledVector(weg, 0.08 * s), fuß = k.clone().addScaledVector(weg, 0.78 * s).addScaledVector(zu, 0.2 * s);
    fuß.y += 0.62 * s;
    const z = damp(this.zielt.get(q.holz) ?? 0.6, q.trinkt ? 0 : 1, 7, dt);
    this.zielt.set(q.holz, z);
    const spitze = mund.lerp(fuß, z);
    if (q.strahlt) spitze.add(new THREE.Vector3(Math.sin(t * 13) * 0.05, Math.cos(t * 17) * 0.05, Math.cos(t * 11) * 0.05).multiplyScalar(ruhig));
    // Gerade hinauf, runder Knick, dann hinüber zu ihr
    const vor = ecke.clone().sub(rand).normalize(), p1 = ecke.clone().addScaledVector(vor, -0.42), nach = spitze.clone().sub(ecke), p2 = ecke.clone().addScaledVector(nach.clone().normalize(), Math.min(0.42, nach.length() * 0.45)), pts = [unten, rand];
    const bebt = (q.pustet ? 0.07 : 0.012) * ruhig, quer = new THREE.Vector3(weg.z, 0, -weg.x), n = 14;
    for (let i = 1; i <= n; i++) { const u = i / n; pts.push(rand.clone().lerp(p1, u).addScaledVector(quer, Math.sin(u * Math.PI) * bebt * Math.sin(t * (q.pustet ? 24 : 2) + u * 7))); }
    for (let i = 1; i <= 6; i++) { const u = i / 6, v = 1 - u; pts.push(new THREE.Vector3().addScaledVector(p1, v * v).addScaledVector(ecke, 2 * u * v).addScaledVector(p2, u * u)); }
    pts.push(spitze);
    let lang = 0;
    for (let i = 1; i < pts.length; i++) lang += pts[i]!.distanceTo(pts[i - 1]!);
    const da = lerp(KURZ, lang, q.halm);
    this.röhre(pts, q.tee * lang, q.würfel === null ? null : q.würfel * lang, DICK, ROT, da);
    if (q.strahlt) this.tee.strahl(q.wirtin, t, spitze.clone(), k, q.holz, new THREE.Vector3());
    this.gäste.set(q.holz, { x: weg.x, z: weg.z, trinkt: q.trinkt ? 1 - z : 0, hicks: q.hicks });
    this.spitze.set(q.holz, spitze.clone());
  }
  /** Ein gestreifter Strohhalm entlang dieser Punkte bis zur Länge `da`. Bis `tee` ist er gefüllt, bei `dick` steckt ein Eiswürfel. */
  private röhre(pts: readonly THREE.Vector3[], tee: number, dick: number | null, r = DICK, streif = ROT, da = Infinity): void {
    const { o, farbe } = this;
    let bis = 0, nr = 0;
    for (let i = 1; i < pts.length && bis < da; i++) {
      const a = pts[i - 1]!, b = pts[i]!, l = a.distanceTo(b);
      // Jedes Stück endet am nächsten Streifen.
      for (let u = 0; u < l - 1e-4 && bis < da; nr++) {
        const stück = Math.min(l - u, da - bis, STREIFEN * (Math.floor(bis / STREIFEN + 1e-4) + 1) - bis, r > 0.05 ? 0.1 : 1), mitte = bis + stück / 2, rot = Math.floor(bis / STREIFEN + 1e-4) % 2 === 0;
        const beule = dick === null ? 0 : Math.exp(-(((mitte - dick) / 0.13) ** 2));
        o.position.lerpVectors(a, b, (u + stück / 2) / l);
        o.lookAt(o.position.x + b.x - a.x, o.position.y + b.y - a.y, o.position.z + b.z - a.z);
        o.scale.set(r * (1 + beule * 0.95), r * (1 + beule * 0.95), stück * 1.04);
        o.updateMatrix();
        this.leg(this.halm, o.matrix, farbe.copy(mitte < tee ? (rot ? DUNKEL : TEE) : rot ? streif : WEISS));
        u += stück;
        bis += stück;
      }
    }
  }
  /** Der letzte Eiswürfel: aus dem Halm auf ihren Fuß, dann springt er ab, fällt in den Schnee und schmilzt. */
  private würfel(t: number, ort: XZ | null, auge: THREE.Vector3, k: THREE.Vector3, s: number): void {
    const { o } = this, von = this.spitze.values().next().value, weg = ort ? new THREE.Vector3(ort[0] - k.x, 0, ort[1] - k.z).normalize() : null;
    if (t > SCHMILZT) return;
    // Vorn auf ihrem Fuß, dem Halm und dem Zuschauer zugewandt
    if (!this.fällt || t < PLOPPT) this.auf.copy(k).addScaledVector(auge.clone().sub(k).setY(0).normalize(), 0.45).addScaledVector(weg ?? NULL, 0.4);
    if (t < PLOPPT && von) {
      const u = t / PLOPPT;
      o.position.lerpVectors(von, this.auf, u);
      o.position.y += 4 * u * (1 - u) * 0.5;
    } else {
      // Zur Seite, von der man zuschaut, weg vom Krug und vom Chef
      const d = t - PLOPPT;
      if (!this.fällt || this.fällt.um > d) {
        const q = weg ?? new THREE.Vector3(1, 0, 0), quer = new THREE.Vector3(q.z, 0, -q.x);
        if (quer.dot(auge.clone().sub(k)) < 0) quer.negate();
        const [vx, vz] = freierFall(k, Math.atan2(quer.x - q.x * 0.3, quer.z - q.z * 0.3), Math.atan2(q.x, q.z));
        this.fällt = { x: this.auf.x, y: this.auf.y, z: this.auf.z, vx, vz, um: d };
      }
      const f = this.fällt, g = floorAt(f.x + f.vx * 1.4, f.z + f.vz * 1.4) + 0.05, v0 = 2.4, T = (v0 + Math.sqrt(v0 * v0 + 2 * FALL * (f.y - g))) / FALL, nach = d - T;
      f.um = d;
      const w = Math.min(d, T + 0.45);
      o.position.set(f.x + f.vx * w, nach < 0 ? f.y + v0 * d - (FALL * d * d) / 2 : g + (nach < 0.45 ? 4 * (nach / 0.45) * (1 - nach / 0.45) * 0.28 : 0), f.z + f.vz * w);
    }
    const dreh = Math.min(t, PLOPPT + 1.9);
    o.rotation.set(dreh * 7, dreh * 5, 0.2);
    o.scale.setScalar(0.19 * (1 - clamp((t - SCHMILZT + 6) / 6)));
    o.updateMatrix();
    this.leg(this.eis, o.matrix);
  }
  private readonly auf = new THREE.Vector3();
  private fällt: { x: number; y: number; z: number; vx: number; vz: number; um: number } | null = null;
}
