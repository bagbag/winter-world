import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../core/math.ts';
import { FÄLLT, LÖFFEL, OBEN, mulde, type Schneebild } from '../../sim/loeschen/schneeladung.ts';
import { floorAt } from '../../world/layout.ts';
import { Geo } from '../geo.ts';
import { paint } from '../material.ts';
import type { Sky } from '../sky.ts';
import type { Leuchte, Sicht } from './eistee.ts';

const SCHNEE = new THREE.Color(0xffffff), SCHATTEN = new THREE.Color(0xdbe8f4), KOHLE = new THREE.Color(0x1d1a1c), HOLZ = new THREE.Color(0xc79a62), ROT = new THREE.Color(0xff4632), AST = new THREE.Color(0x5b4030), SEIL = new THREE.Color(0xb48a55);
/** Ab hier zeichnet niemand mehr den abgestellten Schlitten. */
const FERN = 170;
/** Dicke des Rundholzes, und so hoch ist die Ladefläche des Schlittens */
const RUND = 0.22, LADE = 0.26;
/** So hoch steigt die Ladung im Bogen über die gerade Linie. */
const BOGEN = 5;
const AUF = new THREE.Vector3(0, 1, 0), VOR = new THREE.Vector3(0, 0, 1);

/** Wie es der Flamme im Schnee geht: 0…1 so viel liegt auf ihr, 0…1 ist auch ihr Gesicht zu, wie sehr juckt die Nase, seit wann hat sie geniest */
export type Eingeschneit = { readonly haube: number; readonly zu: number; readonly juckt: number; readonly geniest: number | null };
/** So hoch brennt sie mitten im Schnee: Nur ihre Spitze schaut oben heraus. */
export const IM_SCHNEE = 0.8;
const zufall = (n: number): number => { const q = Math.sin(n * 91.7) * 43758.5; return q - Math.floor(q); };

/**
 * Haspels Schlitten, ihr Löffel auf dem Rundholz und der Schnee: in der Mulde, in der Luft, auf der Flamme und auf Haspel. Fünf Aufrufe, und nur solange
 * sie draußen ist. Der Schnee auf der Flamme liegt vor ihrer Tafel, die zur Kamera schaut, und bleibt mit ihr zusammen.
 */
export class Schneeladungen {
  readonly group = new THREE.Group();
  /** Je Holz, auf dem Schnee liegt */
  readonly verschneit = new Map<number, Eingeschneit>();
  private readonly klumpen: THREE.InstancedMesh;
  private readonly stab: THREE.InstancedMesh;
  private readonly löffel: THREE.InstancedMesh;
  readonly leuchten: Leuchte[] = [];
  private readonly schlitten: THREE.InstancedMesh;
  private readonly rolle: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private readonly m = new THREE.Matrix4();
  /** Je Holz, was im letzten Bild war: Daraus wird, wann es stiebt. */
  private readonly war = new Map<number, { haube: number; hülle: number; schüttelt: number; gelandet: number }>();

  constructor() {
    const lack = paint(), netz = (n: number, form: (g: Geo) => void, bunt = false): THREE.InstancedMesh => {
      const g = new Geo();
      form(g);
      const m = new THREE.InstancedMesh(g.build(), bunt ? paint() : lack, n);
      m.frustumCulled = m.visible = false;
      m.castShadow = true;
      m.count = 0;
      if (bunt) for (let i = 0; i < n; i++) m.setColorAt(i, SCHNEE);
      this.group.add(m);
      return m;
    };
    this.klumpen = netz(220, (g) => { g.ball(1, 0, 0, 0, 0xf6faff, { snow: 0, glow: -0.15 }, 14); }, true);
    this.stab = netz(60, (g) => void g.cyl(1, 1, 1, 0, -0.5, 0, 0xffffff, { snow: 0, rx: Math.PI / 2 }, 8), true);
    // Der Löffel zeigt nach +z und dreht sich um das Rundholz im Ursprung.
    this.löffel = netz(4, (g) => {
      const v = LÖFFEL.vorn, h = LÖFFEL.hinten;
      g.beam([0, 0, -h - 0.12], [0, 0, v - 0.3], 0.062, 0xc99255, { snow: 0 });
      g.ball(0.1, 0, 0, -h - 0.12, 0xb9803f, { snow: 0, sy: 0.7 }, 8);
      // Eine Mulde mit Rand, damit man von oben sieht, dass es ein Löffel ist
      const schale: [number, number][] = [[0, -0.05], [0.26, -0.03], [0.4, 0.05], [0.45, 0.13], [0.41, 0.13], [0.34, 0.06], [0.2, 0.01], [0, 0]];
      g.at(0, 0, v, 0, () => void g.add(new THREE.LatheGeometry(schale.map(([r, y]) => new THREE.Vector2(r, y)), 18).toNonIndexed(), 0, 0, 0, 0.86, 1, 1.1, 0xd9a566, { snow: 0 }));
    });
    this.schlitten = netz(4, (g) => {
      for (const s of [-1, 1]) {
        g.beam([s * 0.27, 0.05, -0.55], [s * 0.27, 0.05, 0.5], 0.035, 0xb23a2e, { snow: 0 });
        g.beam([s * 0.27, 0.05, 0.5], [s * 0.27, 0.2, 0.68], 0.035, 0xb23a2e, { snow: 0 });
        g.beam([s * 0.27, 0.2, 0.68], [s * 0.27, 0.34, 0.62], 0.035, 0xb23a2e, { snow: 0 });
        for (const z of [-0.38, 0.3]) g.beam([s * 0.27, 0.05, z], [s * 0.25, LADE - 0.03, z], 0.03, 0xb23a2e, { snow: 0 });
      }
      g.beam([-0.27, 0.34, 0.62], [0.27, 0.34, 0.62], 0.03, 0xb23a2e, { snow: 0 });
      for (let n = 0; n < 4; n++) g.box(0.15, 0.04, 1.08, (n - 1.5) * 0.165, LADE, -0.04, n % 2 ? 0xc99255 : 0xbb8347, { snow: 0 });
      // Bordwände, damit der Schnee nicht herunterfällt
      for (const s of [-1, 1]) g.box(0.035, 0.17, 1.08, s * 0.335, LADE + 0.09, -0.04, 0xc99255, { snow: 0 });
      g.box(0.68, 0.17, 0.035, 0, LADE + 0.09, -0.58, 0xc99255, { snow: 0 });
    });
    this.rolle = netz(4, (g) => {
      g.cyl(RUND, RUND, 0.8, 0, -0.4, 0, 0x7a5638, { snow: 0, rz: Math.PI / 2 }, 14);
      for (const s of [-1, 1]) g.cyl(RUND * 0.86, RUND * 0.86, 0.02, s * 0.405, -0.01, 0, 0xe2bd86, { snow: 0, rz: Math.PI / 2 }, 14), g.cyl(RUND * 0.4, RUND * 0.4, 0.02, s * 0.412, -0.01, 0, 0xc79a62, { snow: 0, rz: Math.PI / 2 }, 12);
    });
  }
  private leg(n: THREE.InstancedMesh, m: THREE.Matrix4, farbe?: THREE.Color): void {
    if (n.count >= n.instanceMatrix.count) return;
    if (farbe) n.setColorAt(n.count, farbe);
    n.setMatrixAt(n.count++, m);
  }
  private ball(p: THREE.Vector3, r: number, rx = 1, ry = 1, rz = 1, farbe = SCHNEE, dreh = 0): void {
    if (r < 0.004) return;
    const { o } = this;
    o.position.copy(p);
    o.rotation.set(0, dreh, 0);
    o.scale.set(r * rx, r * ry, r * rz);
    o.updateMatrix();
    this.leg(this.klumpen, o.matrix, farbe);
  }
  private latte(a: THREE.Vector3, b: THREE.Vector3, r: number, farbe: THREE.Color): void {
    const { o } = this, l = a.distanceTo(b);
    if (l < 1e-3) return;
    o.position.lerpVectors(a, b, 0.5);
    o.quaternion.setFromUnitVectors(VOR, b.clone().sub(a).divideScalar(l));
    o.scale.set(r, r, l);
    o.updateMatrix();
    this.leg(this.stab, o.matrix, farbe);
  }
  update(bilder: readonly Schneebild[], t: number, auge: THREE.Vector3, sky: Sky, sicht: Sicht): void {
    const netze = [this.klumpen, this.stab, this.löffel, this.schlitten, this.rolle];
    for (const n of netze) n.count = 0;
    this.verschneit.clear();
    this.leuchten.length = 0;
    for (const q of bilder) this.zeichne(q, t, auge, sky, sicht);
    for (const h of this.war.keys()) if (!bilder.some((q) => q.holz === h)) this.war.delete(h);
    for (const n of netze) {
      n.visible = n.count > 0;
      if (!n.visible) continue;
      n.instanceMatrix.needsUpdate = true;
      if (n.instanceColor) n.instanceColor.needsUpdate = true;
    }
  }
  private stiebt(sky: Sky, p: THREE.Vector3, zahl: number, weit: number, groß = 0.45): void {
    for (let n = 0; n < (sky.calm ? Math.ceil(zahl / 4) : zahl); n++) { const a = n * 2.4, v = weit * (0.6 + 0.4 * zufall(n)); sky.puff(p.x + Math.sin(a) * 0.3, p.y + 0.15 * (n % 3), p.z + Math.cos(a) * 0.3, groß * (0.7 + 0.6 * zufall(n + 9)), 1.4, 0.9 + 0.5 * zufall(n + 3), 0.8, Math.sin(a) * v, Math.cos(a) * v, 0.75); }
  }
  /** Der Schlitten mit seiner Ladung, das Rundholz und der Löffel: auf ihm oder aufgebaut */
  private fuhre(q: Schneebild, sch: NonNullable<Schneebild['schlitten']>, sicht: Sicht): void {
    const { o, m } = this, e = q.haspel, da = Math.max(0.001, sch.da);
    o.position.set(sch.x, floorAt(sch.x, sch.z), sch.z);
    o.rotation.set(0, sch.ry, 0);
    o.scale.setScalar(da);
    o.updateMatrix();
    const auf = o.matrix.clone(), dort = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).applyMatrix4(auf);
    if (sch.da > 0.01) {
      this.leg(this.schlitten, auf);
      // Vorn auf den Brettern steht ihre Laterne.
      this.leuchten.push({ ort: dort(-0.18, LADE + 0.02 + 0.3 * 0.7, 0.35), dreh: sch.ry, k: 0.7 * da });
      for (let n = 0; n < 9; n++) { const v = sch.voll, mitten = n % 3 === 1 ? 1 : 0, x = (n % 3 - 1) * 0.15, z = (Math.floor(n / 3) - 1) * 0.28 - 0.05; this.ball(dort(x, LADE + 0.04 + (0.12 + 0.12 * mitten) * v, z), da * (0.12 + 0.03 * zufall(n) + 0.09 * v * mitten), 1, 0.4 + 0.6 * v, 1.2, n % 4 === 1 ? SCHATTEN : SCHNEE, sch.ry); }
      if (sch.seil && sicht.hände(e, m)) { const h = new THREE.Vector3().setFromMatrixPosition(m); for (const x of [-0.25, 0.25]) this.latte(dort(x, 0.34, 0.62), h, 0.016, SEIL); }
    }
    // Das Rundholz rollt vom Schlitten an seinen Platz, und der Löffel wird darübergelegt: Der Stiel ist in ihren Händen, die Mulde schwenkt herum.
    const rollt = smooth(0, 0.45, q.liegt), legt = smooth(0.25, 1, q.liegt), [mx, mz] = q.mitte, boden = floorAt(mx, mz), ausR = dort(0, LADE + 0.3, -0.38), inR = new THREE.Vector3(mx, boden + RUND, mz);
    const r = ausR.clone().lerp(inR, rollt);
    r.y = lerp(ausR.y, inR.y, smooth(0.1, 0.75, rollt));
    o.position.copy(r);
    const dr = Math.atan2(Math.sin(q.dreh - sch.ry), Math.cos(q.dreh - sch.ry));
    o.rotation.set(rollt * 5, sch.ry + dr * rollt, 0, 'YXZ');
    o.scale.setScalar(da);
    o.updateMatrix();
    if (sch.da > 0.01) this.leg(this.rolle, o.matrix);
    // Anfang und Ende des Löffels: auf dem Schlitten längs obenauf, die Mulde nach hinten, damit er sie nicht im Rücken stößt
    const zeigt = new THREE.Vector3(Math.sin(q.dreh), 0, Math.cos(q.dreh)), c = Math.cos(q.kipp), sk = Math.sin(q.kipp), dreh = new THREE.Vector3(mx, boden + LÖFFEL.hoch, mz);
    const vorn2 = dreh.clone().addScaledVector(zeigt, LÖFFEL.vorn * c).addScaledVector(AUF, LÖFFEL.vorn * sk), hinten2 = dreh.clone().addScaledVector(zeigt, -LÖFFEL.hinten * c).addScaledVector(AUF, -LÖFFEL.hinten * sk);
    const vorn1 = dort(0.05, LADE + 0.72, -1.9), hinten1 = dort(0.05, LADE + 0.42, -1.9 + (LÖFFEL.vorn + LÖFFEL.hinten) * 0.99);
    const a = vorn1.lerp(vorn2, legt), b = hinten1.lerp(hinten2, legt);
    a.y += 0.35 * Math.sin(legt * Math.PI);
    b.y += 0.2 * Math.sin(legt * Math.PI);
    const achse = a.clone().sub(b).normalize();
    o.position.copy(b).addScaledVector(achse, LÖFFEL.hinten);
    o.up.copy(AUF);
    o.lookAt(o.position.clone().add(achse));
    o.scale.setScalar(da);
    o.updateMatrix();
    const löffel = o.matrix.clone();
    if (sch.da > 0.01) this.leg(this.löffel, löffel);
    if (q.geladen > 0.01) this.haufen(new THREE.Vector3(0, 0.1, LÖFFEL.vorn).applyMatrix4(löffel), Math.cbrt(q.geladen), q.dreh, null, 0);
    if (q.schippe !== null) { const p = dort(0, LADE + 0.35, -0.3).lerp(a, q.schippe); p.y += 4 * q.schippe * (1 - q.schippe) * 0.45; this.haufen(p, 0.55, q.dreh, null, 0); }
  }
  private zeichne(q: Schneebild, t: number, auge: THREE.Vector3, sky: Sky, sicht: Sicht): void {
    // Steht der Schlitten nur da, ist er von weit weg nicht zu sehen.
    if (q.holz < 0) return void (q.schlitten && Math.hypot(auge.x - q.schlitten.x, auge.y, auge.z - q.schlitten.z) < FERN && this.fuhre(q, q.schlitten, sicht));
    const e = q.haspel, s = sicht.s(q.holz), k = sicht.wo(q.holz), vorher = this.war.get(q.holz) ?? { haube: 0, hülle: 0, schüttelt: -1, gelandet: Infinity };
    // Der Rahmen der Flamme: zur Kamera, und hoch, so wie der Shader sie aufrichtet
    const zu = auge.clone().sub(k).normalize(), oben = AUF.clone().addScaledVector(zu, -zu.y).normalize(), hoch = AUF.clone().addScaledVector(oben, 0.55).normalize(), seit = new THREE.Vector3().crossVectors(hoch, zu).normalize();
    const am = (x: number, y: number, z: number): THREE.Vector3 => k.clone().addScaledVector(seit, x * s).addScaledVector(hoch, y * s).addScaledVector(zu, z * s);
    if (q.schlitten) this.fuhre(q, q.schlitten, sicht);
    // In der Luft
    if (q.flug) {
      const von = mulde(q.mitte, q.dreh, OBEN), ziel = am(0, 0.75, 0.6), an = (u: number): THREE.Vector3 => new THREE.Vector3(lerp(von.x, ziel.x, u), lerp(von.y, ziel.y, u) + 4 * u * (1 - u) * BOGEN, lerp(von.z, ziel.z, u)), u = clamp(q.flug.u);
      this.haufen(an(u), Math.cbrt(q.flug.groß) * 1.1, q.dreh, sky.calm ? null : an, u);
    }
    if (q.haube > 0) this.haube(q, am, sicht.mund(q.holz), t, sky.calm);
    // Was sie herunterniest, fliegt im Bogen auf Haspel.
    if (q.geniest !== null && q.geniest < FÄLLT + 0.15) {
      const an = am(0, 0.6, 0.75);
      for (let n = 0; n < 26; n++) {
        const start = 0.22 * zufall(n + 40), u = clamp((q.geniest - start) / (FÄLLT - 0.22)), w = n * 2.4, weit = 0.14 + 0.2 * zufall(n + 5) * Math.sin(u * Math.PI);
        if (u >= 1) continue;
        const p = new THREE.Vector3(lerp(an.x, e.x, u) + Math.sin(w) * weit, lerp(an.y, e.y + (n % 3) * 0.35, u * u) + 1.4 * u * (1 - u), lerp(an.z, e.z, u) + Math.cos(w) * weit);
        this.ball(p, 0.1 + 0.11 * zufall(n), 1, 0.9, 1, n % 4 === 1 ? SCHATTEN : SCHNEE);
      }
    }
    if (q.hülle > 0) this.hülle(q, sicht);
    // Beim Schütteln fliegt er ringsum davon und bleibt liegen, bis er taut.
    if (q.schüttelt !== null) for (let n = 0; n < 22; n++) {
      const w = n * 2.4, d = q.schüttelt - 0.12 - 0.35 * zufall(n), v = 1.1 + 0.8 * zufall(n + 7);
      if (d < 0) continue;
      const x = e.x + Math.sin(w) * (0.3 + v * Math.min(d, 0.5)), z = e.z + Math.cos(w) * (0.3 + v * Math.min(d, 0.5)), g = floorAt(x, z) + 0.03;
      this.ball(new THREE.Vector3(x, Math.max(g, e.y + 0.4 + 0.6 * zufall(n + 2) + 1.2 * d - 5.5 * d * d), z), (0.07 + 0.08 * zufall(n)) * (1 - smooth(1, 1.6, q.schüttelt)));
    }
    if (q.gelandet < vorher.gelandet) this.stiebt(sky, am(0, 0.5, 0.9), 18, 1.6, 0.6);
    if (q.geniest !== null && q.geniest < 0.3 && vorher.haube > 0.5) this.stiebt(sky, am(0, -0.35, 0.6), 12, 2.6, 0.32);
    if (q.hülle > 0.3 && vorher.hülle <= 0.3) this.stiebt(sky, new THREE.Vector3(e.x, e.y + 0.5, e.z), 14, 1.3);
    if (q.schüttelt !== null && vorher.schüttelt < 0) this.stiebt(sky, new THREE.Vector3(e.x, e.y + 0.8, e.z), 12, 1.6);
    this.war.set(q.holz, { haube: q.haube, hülle: q.hülle, schüttelt: q.schüttelt ?? -1, gelandet: q.gelandet });
    this.verschneit.set(q.holz, { haube: q.haube, zu: q.zu, juckt: q.juckt, geniest: q.geniest });
  }
  /** Eine Ladung Schnee, mit `bahn` zieht sie Klümpchen hinter sich her. */
  private haufen(p: THREE.Vector3, g: number, dreh: number, bahn: ((u: number) => THREE.Vector3) | null, u: number): void {
    this.ball(p, 0.33 * g, 1, 0.85, 1.1, SCHNEE, dreh);
    for (let n = 0; n < 6; n++) { const a = n * 1.05 + u * 4; this.ball(p.clone().add(new THREE.Vector3(Math.sin(a) * 0.23 * g, (0.05 + 0.1 * (n % 2)) * g, Math.cos(a) * 0.23 * g)), (0.17 + 0.05 * zufall(n)) * g, 1, 0.9, 1, n % 3 === 1 ? SCHATTEN : SCHNEE); }
    if (bahn) for (let n = 1; n < 15; n++) { const v = u - 0.015 - 0.085 * zufall(n), w = 0.45 * g; if (v > 0) this.ball(bahn(v).add(new THREE.Vector3(w * (zufall(n + 1) - 0.5), w * (zufall(n + 2) - 0.5), w * (zufall(n + 3) - 0.5))), (0.03 + 0.06 * zufall(n + 31)) * g); }
  }
  /** Der Schneemann um die Flamme: ein Bauch am Kopf des Holzes, eine Kapuze um ihr Gesicht, Zündholznase, Knöpfe und zwei Äste. */
  private haube(q: Schneebild, am: (x: number, y: number, z: number) => THREE.Vector3, mund: number, t: number, calm: boolean): void {
    // Beim Tauen rutscht alles wie eine Decke an ihr herunter, erst danach wird es weniger.
    const taut = 1 - q.haube, rutscht = smooth(0, 0.6, taut), da = 1 - smooth(0.45, 1, taut), p = q.juckt, z = p * (calm ? 0.15 : 1), bebt = z * 0.03 * Math.sin(t * 38), schnapp = p * 0.06 * Math.max(0, Math.sin(t * 5.2));
    this.maß = am(1, 0, 0).distanceTo(am(0, 0, 0));
    // Ihr Gesicht sitzt etwas über dem Mund. Kleine Flamme, kleine Kapuze.
    const g = Math.max(0.62, Math.min(1, (mund - 0.24) / 0.32 + 0.35)), y0 = mund + 0.17 * g + bebt + schnapp, tief = y0 - 0.62 * g;
    const b = (x: number, y: number, vorn: number, r: number, ry = 1, farbe = SCHNEE): void => this.ball(am(x, y, vorn), r * da * this.maß, 1, ry, 1, farbe);
    b(0, y0 - 0.98 * g, 0.5, 0.66 * g, 0.78);
    b(-0.3 * g, y0 - 0.84 * g, 0.55, 0.38 * g, 0.85, SCHATTEN);
    b(0.3 * g, y0 - 0.86 * g, 0.55, 0.38 * g, 0.85);
    // Innen ist die Kapuze hohl: Hinter der Flamme sieht man Schnee.
    b(0, y0 - 0.5 * rutscht * g, -0.05, 0.56 * g * (1 - 0.5 * rutscht), 1, SCHATTEN);
    // Die Kapuze: unten dünn, oben dick, nirgends gleich
    const senkt = (y: number): number => lerp(y, tief + (y - tief) * 0.12, rutscht);
    for (let n = 0; n < 24; n++) { const a = (n / 24) * Math.PI * 2, o = 0.5 + 0.5 * Math.cos(a), r = (0.54 + 0.05 * o + 0.03 * (zufall(n + 20) - 0.5)) * g; b(Math.sin(a) * r * 1.04, senkt(y0 + Math.cos(a) * r), 0.66 + 0.1 * rutscht * o, (0.165 + 0.07 * o + 0.05 * zufall(n)) * g, 1, n % 7 === 2 ? SCHATTEN : SCHNEE); }
    // Obenauf eine schiefe Haube
    for (const [x, y, r, ry] of [[0.02, 0.7, 0.4, 0.7], [-0.24, 0.62, 0.27, 0.85], [0.27, 0.6, 0.26, 0.85], [-0.06, 0.8, 0.2, 0.7]] as const) b(x * g, senkt(y0 + y * g), 0.62, r * g * (1 - 0.6 * rutscht), ry);
    // Noch ganz zu: ein runder Haufen ohne Gesicht. Er rutscht herunter, wenn sie die Augen aufmacht.
    if (q.zu > 0.01) b(0, y0 - 0.5 * (1 - q.zu), 0.68, 0.58 * g * Math.sqrt(q.zu));
    const fest = (1 - q.zu) * (1 - smooth(0, 0.25, taut));
    if (fest < 0.02) return;
    for (const y of [0.72, 0.98]) this.ball(am(0, y0 - y * g, y < 0.8 ? 1.04 : 1.1), 0.062 * g * fest * this.maß, 1, 1, 1, KOHLE);
    // Ein kurzes Zündholz als Nase, unter den Augen, und die Äste winken stolz.
    const hebt = 0.07 * p, nase = am(0, y0 + (hebt - 0.01) * g, 0.7), spitze = am(0.03 * g, y0 + (hebt - 0.045 + p * 0.05 * Math.sin(t * 30)) * g, 1.06), kuppe = nase.clone().lerp(spitze, fest);
    this.latte(nase, kuppe, 0.032 * g * this.maß, HOLZ);
    this.ball(kuppe, 0.055 * g * fest * this.maß, 1, 1, 1, ROT);
    const winkt = calm ? 0 : 0.12 * Math.sin(t * 5);
    for (const x of [-1, 1]) {
      const ab = am(x * 0.5 * g, y0 - 0.78 * g, 0.6), fern = (dx: number, dy: number): THREE.Vector3 => am(x * lerp(0.5, 1.12 + dx, fest) * g, y0 - lerp(0.78, 0.42 - p * 0.2 - dy, fest) * g + winkt * x * fest, 0.62), hand = fern(0, 0);
      this.latte(ab, hand, 0.032 * this.maß, AST);
      for (const [dx, dy] of [[0.17, 0.05], [0.09, 0.18], [-0.04, 0.17]] as const) this.latte(hand, fern(dx, dy), 0.022 * this.maß, AST);
    }
  }
  private maß = 1;
  /** Jetzt ist Haspel der Schneemann: bis zum Hals im Schnee, eine Haube auf dem Kopf und die Nase, die eben noch oben steckte. */
  private hülle({ haspel: e, hülle: h }: Schneebild, sicht: Sicht): void {
    const g = e.size * smooth(0, 0.8, h), v = new THREE.Vector3(Math.sin(e.heading), 0, Math.cos(e.heading)), r = new THREE.Vector3(v.z, 0, -v.x), am = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(e.x, e.y, e.z).addScaledVector(r, x * e.size).addScaledVector(v, z * e.size).addScaledVector(AUF, y * e.size);
    this.ball(am(0, 0.24, 0), 0.47 * g, 1, 0.78, 1);
    this.ball(am(0, 0.6, 0), 0.28 * g, 0.86, 0.95, 1.04);
    for (let n = 0; n < 9; n++) { const a = n * 0.7; this.ball(am(Math.sin(a) * 0.4, 0.08, Math.cos(a) * 0.4), 0.17 * g, 1, 0.75, 1, n % 3 ? SCHNEE : SCHATTEN); }
    for (const y of [0.52, 0.68]) this.ball(am(0, y, y < 0.6 ? 0.3 : 0.27), 0.035 * g, 1, 1, 1, KOHLE);
    if (!sicht.kopf(e, this.m)) return;
    const kopf = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).applyMatrix4(this.m);
    this.ball(kopf(0, 1.2, -0.02), 0.2 * g, 1.05, 0.6, 1.05);
    this.ball(kopf(-0.06, 1.28, 0), 0.12 * g, 1, 0.8, 1);
    this.ball(kopf(0.05, 1.32, -0.02), 0.08 * g, 1, 1, 1, SCHATTEN);
    this.latte(kopf(0, 0.965, 0.13), kopf(0.02, 0.95, 0.31), 0.022 * g, HOLZ);
    this.ball(kopf(0.02, 0.95, 0.32), 0.036 * g, 1, 1, 1, ROT);
  }
}
