import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/math.ts';
import { C, DRY, WARE } from '../regions/streichholzwald/kit.ts';
import { schlitten } from '../regions/streichholzwald/kleinteile.ts';
import { streichholz } from '../regions/streichholzwald/trees.ts';
import { OBEN, brandholz } from '../regions/streichholzwald/flamme.ts';
import { FUSS, GELENK, GLIED, KRAN, LEINE, MITTE, hinten, richtung } from '../sim/holzplatz.ts';
import { SEIL } from '../sim/holzwippe.ts';
import { ARM, FUHRE, GROSS, SCHNITT, dauer, feder, hof, kranOrt, ladung, spitze, LAGER, rutscht, trupps, type Stück, type Trupp } from '../sim/holztausch.ts';
import { HAUFEN, altesHolz } from '../sim/altholz.ts';
import { lage } from '../sim/streichholz.ts';
import type { Person } from '../sim/people.ts';
import type { World } from '../sim/world.ts';
import { floorAt } from '../world/layout.ts';
import { hölzer } from '../world/wald.ts';
import type { FolkView } from './folk/folk.ts';
import { geweht, type Forest } from './forest.ts';
import { Geo } from './geo.ts';
import { Holzwippe } from './holzwippe.ts';
import { Brandhölzer } from './loeschen/brandholz.ts';
import { paint } from './material.ts';
import type { Sky } from './sky.ts';

/*
 * Alles, was beim Austauschen von Streichhölzern unterwegs ist: drei Gespanne, Zollstock-Kräne, Säge, Seile und das Holz selbst, vom Stapel bis es
 * im Loch steht. Gerechnet wird in `sim/holztausch.ts`. Hier bekommt jedes Ding nur seine Gestalt, je Art ein Aufruf.
 */
const GELB = 0xf0c23a, TRUPPS = 3, DICK = 0.055;
/** Halbe Dicke eines Holzes der Größe 1, und die halbe Dicke seines verkohlten Kopfs */
const HALB = 0.235, KOHLE = 0.4;
/** Schenkel der Wäscheklammer, `s` ist die Seite des Mauls. Ursprung ist die Feder: Dort kreuzen sie sich. Unten das Maul, oben der Griff. */
const schenkel = (s: 1 | -1) => (g: Geo): void => {
  const blau = 0x2f6fd0, z = s * 0.1, stab = (x0: number, y0: number, x1: number, y1: number, b: number): void => {
    const l = Math.hypot(x1 - x0, y1 - y0);
    g.box(b, l, 0.2, (x0 + x1) / 2, (y0 + y1 - l) / 2, z, blau, { snow: 0, rz: Math.atan2(x0 - x1, y1 - y0) });
  };
  // Von der Backe schräg nach außen, dann über Kreuz zum Griff auf der anderen Seite
  g.box(0.13, 0.46, 0.42, s * (HALB + 0.065), -ARM - 0.2, 0, blau, DRY);
  for (let k = 0; k < 4; k++) g.box(0.03, 0.04, 0.38, s * (HALB + 0.012), -ARM - 0.14 + k * 0.11, 0, C.dunkel, DRY);
  stab(s * (HALB + 0.065), -ARM + 0.08, s * 0.44, -0.52, 0.15);
  stab(s * 0.44, -0.56, 0, 0.02, 0.16);
  stab(0, -0.04, -s * 0.4, 0.86, 0.17);
};
/** So nah muss man am Werk sein, um es zu sehen: nur den Hof, oder auch die Trupps draußen im Wald */
const SICHT = { hof: 150, wald: 330 } as const;
type Netz = THREE.InstancedMesh;
export class Holztausch {
  readonly group = new THREE.Group();
  readonly lamps = Array.from({ length: TRUPPS }, () => ({ x: 0, z: 0, r: 8, color: new THREE.Color(0xffb35c), q: -1, power: 0 }));
  private readonly n: Record<'wagen' | 'balken' | 'runge' | 'kran' | 'glied' | 'links' | 'rechts' | 'feder' | 'kurbel' | 'seil' | 'neu' | 'wurzel' | 'säge' | 'waage' | 'laterne' | 'loch', Netz>;
  private readonly alt: Brandhölzer;
  private readonly wippe: Holzwippe;
  private readonly o = new THREE.Object3D();
  private readonly m = new THREE.Matrix4();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly dreh: readonly number[];
  private readonly dicke = new Float32Array(TRUPPS).fill(HALB);
  private figuren!: FolkView;

  constructor(forest: Forest) {
    const mat = paint(), netz = (zahl: number, form: (g: Geo) => void, schatten = true): Netz => {
      const g = new Geo();
      form(g);
      const m = new THREE.InstancedMesh(g.build(), mat, zahl);
      m.frustumCulled = false;
      m.castShadow = schatten;
      m.receiveShadow = true;
      m.count = 0;
      this.group.add(m);
      return m;
    };
    this.wippe = new Holzwippe(this.group, mat, TRUPPS);
    this.dreh = hölzer().map((h) => { const e = forest.sitz(h.x, h.z).lage.elements; return Math.atan2(e[8]!, e[0]!); });
    const rest = new Geo();
    brandholz(rest);
    this.alt = new Brandhölzer(rest.build(), TRUPPS * (FUHRE + 2) + 2 * HAUFEN + 2);
    this.group.add(this.alt.mesh);
    this.n = {
      wagen: netz(TRUPPS, (g) => {
        schlitten(g, false);
      }),
      balken: netz(TRUPPS, (g) => {
        for (const z of [0.62, -0.8]) g.box(2.4, 0.16, 0.16, 0.22, 0.49, z, C.brettDunkel, DRY);
        // Rungen halten die Fuhre; rechts liegt später das Alte.
        for (const z of [0.62, -0.8]) for (const x of [0.5, 1.38]) g.box(0.08, 0.95, 0.08, x, 0.5, z, C.brett, DRY);
      }),
      // Links klappen sie nach außen: Dort kommen die neuen Hölzer herauf und herunter.
      runge: netz(TRUPPS, (g) => { for (const z of [0.62, -0.8]) g.box(0.08, 0.86, 0.08, 0, -0.03, z, C.brett, DRY); }),
      kran: netz(TRUPPS, (g) => {
        schlitten(g, false);
        g.box(0.9, 0.12, 0.9, 0, 0.5, 0, C.brettDunkel, DRY);
        g.cyl(0.3, 0.36, 0.22, 0, 0.62, 0, C.eisen, DRY, 12);
        for (const s of [-1, 1]) g.box(0.07, 0.56, 0.3, s * 0.2, 0.8, 0, C.kopf, DRY);
        g.cyl(0.05, 0.05, 0.56, -0.28, GELENK, 0, C.messing, { rz: -Math.PI / 2, snow: 0 }, 8);
        // Gegengewicht: eine Dose Nägel
        g.cyl(0.24, 0.24, 0.42, 0, 0.56, -0.78, C.stahl, { snow: 0.4 }, 12);
        g.cyl(0.25, 0.25, 0.14, 0, 0.7, -0.78, C.kopf, DRY, 12);
        g.box(0.86, 0.12, 0.12, 0, 0.72, 0.28, C.eisen, DRY);
      }),
      glied: netz(TRUPPS * 18, (g) => {
        g.box(0.2, GLIED + 0.12, DICK, 0, -0.06, 0, GELB, DRY);
        for (let i = 1; i < 16; i++) for (const s of [-1, 1]) g.box(i % 4 ? 0.06 : 0.12, 0.018, 0.008, 0.1 - (i % 4 ? 0.03 : 0.06), i * 0.1, s * (DICK / 2 + 0.003), C.dunkel, DRY);
        for (const y of [0, GLIED]) g.cyl(0.055, 0.055, DICK + 0.05, 0, y, -DICK / 2 - 0.025, C.messing, { rx: Math.PI / 2, snow: 0 }, 9);
      }),
      links: netz(TRUPPS, schenkel(-1)),
      rechts: netz(TRUPPS, schenkel(1)),
      feder: netz(TRUPPS, (g) => {
        // Drei Windungen, und zwei Drähte drücken die Schenkel zusammen.
        for (const z of [-0.28, 0, 0.28]) g.torus(0.17, 0.045, 0, 0, z, C.stahl, { snow: 0 });
        g.cyl(0.09, 0.09, 0.66, 0, -0.33, 0, C.stahl, { rx: Math.PI / 2, snow: 0 }, 10);
        for (const [z, e] of [[-0.3, 1], [0.3, -1]] as const) g.box(0.05, 0.5, 0.05, e * 0.24, -0.49, z, C.stahl, { snow: 0, rz: e * 0.75 });
      }),
      kurbel: netz(TRUPPS * 2, (g) => {
        g.cyl(0.2, 0.2, 0.04, 0, -0.02, 0, C.messing, { rz: Math.PI / 2, snow: 0 }, 14);
        g.box(0.05, 0.3, 0.05, 0.03, -0.1, 0, C.eisen, DRY);
        g.cyl(0.035, 0.035, 0.2, 0.14, 0.16, 0, C.kopf, { rz: Math.PI / 2, snow: 0 }, 8);
      }),
      seil: netz(TRUPPS * 18, (g) => void g.box(0.035, 0.035, 1, 0, -0.0175, 0.5, WARE.band, DRY), false),
      neu: netz(TRUPPS * FUHRE + 8, (g) => streichholz(g, 0)),
      wurzel: netz(TRUPPS * (FUHRE + 2) + 2 * HAUFEN + 2, (g) => {
        // Unten wie ein Backenzahn
        const h = SCHNITT - FUSS;
        g.box(0.46, h * 0.62, 0.46, 0, FUSS + h * 0.38, 0, C.spanDunkel, DRY);
        g.box(0.4, 0.02, 0.4, 0, SCHNITT, 0, C.span, DRY);
        for (const s of [-1, 1]) g.cyl(0.1, 0.03, h * 0.46, s * 0.12, FUSS - 0.04, 0, C.papier, { snow: 0, rz: s * 0.12 }, 7);
      }),
      säge: netz(TRUPPS, (g) => {
        g.box(0.015, 0.16, 1.5, 0, -0.06, 0, C.stahl, DRY);
        for (let i = 0; i < 25; i++) g.box(0.014, 0.06, 0.04, 0, -0.1, -0.72 + i * 0.06, C.stahl, { snow: 0, rx: Math.PI / 4 });
        for (const s of [-1, 1]) g.box(0.06, 0.32, 0.06, 0, -0.12, s * 0.78, C.kopf, DRY);
      }),
      waage: netz(TRUPPS, (g) => {
        g.box(0.09, 0.72, 0.07, 0, -0.36, 0, GELB, DRY);
        g.box(0.095, 0.16, 0.05, 0, -0.08, 0.012, 0xbfe86a, { snow: 0, glow: -0.3 });
        g.box(0.1, 0.05, 0.055, 0, 0.0, 0.012, C.papier, DRY);
      }),
      laterne: netz(TRUPPS, (g) => {
        g.box(0.2, 0.05, 0.2, 0, -0.18, 0, C.eisen, DRY);
        g.box(0.14, 0.2, 0.14, 0, -0.13, 0, C.warm, { snow: 0, glow: 2.2 });
        for (const x of [-0.08, 0.08]) for (const z of [-0.08, 0.08]) g.box(0.025, 0.22, 0.025, x, -0.14, z, C.eisen, DRY);
        g.cone(0.16, 0.12, 0, 0.07, 0, C.kopf, { snow: 0.5 }, 4);
      }),
      loch: netz(TRUPPS, (g) => {
        g.cyl(0.36, 0.36, 0.05, 0, 0.02, 0, C.dunkel, DRY, 12);
        for (let i = 0; i < 9; i++) g.ball(0.12 + (i % 3) * 0.03, Math.sin(i * 0.7) * 0.44, 0.02, Math.cos(i * 0.7) * 0.44, C.schnee, DRY, 6);
      }, false),
    };
  }
  private setz(n: Netz, x: number, y: number, z: number, ry: number, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1): void {
    if (n.count >= n.instanceMatrix.count) return;
    const { o } = this;
    o.rotation.set(rx, ry, rz, 'YXZ');
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    n.setMatrixAt(n.count++, o.matrix);
  }
  /** Straffe Schnur von a nach b */
  private seil(ax: number, ay: number, az: number, bx: number, by: number, bz: number, dick = 1): void {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz);
    this.setz(this.n.seil, ax, ay, az, Math.atan2(dx, dz), -Math.asin(clamp(dy / (l || 1), -1, 1)), 0, dick, dick, l);
  }
  /** Beide Hände einer Figur. Ist sie zu weit weg, reicht ungefähr. */
  private hand(p: Person, out: THREE.Vector3, links = false): THREE.Vector3 {
    if (this.figuren.hände(p, links, this.m)) return out.setFromMatrixPosition(this.m);
    return out.set(p.x + Math.sin(p.heading) * 0.25, p.y + 0.6 * p.size, p.z + Math.cos(p.heading) * 0.25);
  }
  /** Legt ein Holz so, dass der Punkt `an` darauf bei x, y, z ist */
  private holz(s: Stück, neigt: number, dreh: number): THREE.Matrix4 {
    const h = hölzer()[s.i]!, { o, a } = this;
    // `rx` kippt den Kopf aus der Senkrechten nach +z, also in Richtung `ry`.
    o.rotation.set(Math.PI / 2 - s.steil + neigt, s.ry, 0, 'YXZ');
    o.scale.set(h.s, h.hoch, h.s);
    if (dreh) o.rotateY(dreh);
    a.set(0, s.an * h.hoch, 0).applyQuaternion(o.quaternion);
    o.position.set(s.x - a.x, s.y - a.y, s.z - a.z);
    o.updateMatrix();
    return o.matrix;
  }
  /** Stummel und Wurzel, auf dem Schlitten, an der Klammer und auf dem Haufen */
  private altes(s: Stück): void {
    if (s.art === 'alt') {
      if (this.alt.voll) return;
      // Vom Schnitt an aufwärts: Der Fuß der Form sitzt dort, wo gesägt wurde.
      const m = this.holz(s, 0, 0), kurz = Math.max(0.04, (OBEN * s.rest - SCHNITT) / (OBEN - FUSS));
      this.alt.leg(this.m.makeTranslation(0, SCHNITT - FUSS * kurz, 0).premultiply(m), kurz, 1, 0, 0);
    } else if (this.n.wurzel.count < this.n.wurzel.instanceMatrix.count) this.n.wurzel.setMatrixAt(this.n.wurzel.count++, this.holz(s, 0, 0));
  }
  private stück(s: Stück, t: Trupp, ruhig: boolean, zeit: number): void {
    if (s.art !== 'neu') return this.altes(s);
    const h = hölzer()[s.i]!, frei = s.fach < 0, viertel = Math.PI / 2;
    // Hängt es frei an der Klammer, pendelt es ein wenig. Beim Stampfen drehen sie es so, wie es stehen wird, und es wiegt sich schon mit den anderen.
    const hängt = frei && t.phase === 'schwenkt', steht = frei && t.phase === 'stampft', u = steht ? t.t / dauer(t) : 0, ein = smooth(0.4, 0.9, u);
    const pendelt = hängt && !ruhig ? 0.022 * Math.sin(zeit * 2.1) * smooth(0, 1, t.t) : 0, soll = (this.dreh[s.i]! - s.ry) % viertel, dreh = (soll > viertel / 2 ? soll - viertel : soll < -viertel / 2 ? soll + viertel : soll) * ein;
    const m = this.holz(s, pendelt, dreh);
    if (steht && !t.zu) {
      const [wx, wz] = geweht(h.x, h.z, 7), k = smooth(0.3, 0.87, u) / (7 * h.hoch);
      // Schräg gestellt wie im Wind: oben mehr als unten
      m.elements[4]! += wx * k * h.hoch;
      m.elements[6]! += wz * k * h.hoch;
    }
    if (this.n.neu.count < this.n.neu.instanceMatrix.count) this.n.neu.setMatrixAt(this.n.neu.count++, m);
  }
  private schlitten(n: Netz, x: number, z: number, ry: number): void {
    const vx = Math.sin(ry), vz = Math.cos(ry), hang = Math.atan2(floorAt(x + vx, z + vz) - floorAt(x - vx, z - vz), 2);
    this.setz(n, x, floorAt(x, z), z, ry, -hang);
  }
  /** Die linken Rungen, 1: nach außen geklappt */
  private runge(x: number, z: number, ry: number, auf: number): void {
    const vx = Math.sin(ry), vz = Math.cos(ry), hang = Math.atan2(floorAt(x + vx, z + vz) - floorAt(x - vx, z - vz), 2);
    this.setz(this.n.runge, x - Math.cos(ry) * 0.92, floorAt(x, z) + 0.58, z + Math.sin(ry) * 0.92, ry, -hang, auf * 2.4);
  }
  /** Der Zollstock: gefaltet liegt er flach auf dem Schlitten. Zuerst richtet er sich auf, dann klappt ein Glied nach dem anderen um. */
  private zollstock(x: number, y: number, z: number, ry: number, ziel: THREE.Vector3, glieder: number, klapp: number, nacht: number, lampe: (typeof this.lamps)[number] | null, calm: boolean): void {
    const dx = ziel.x - x, dz = ziel.z - z, d = Math.hypot(dx, dz), auf = smooth(0, 0.18, klapp), steil = lerp(0.06, Math.atan2(ziel.y - y, d), auf), dreh = Math.atan2(dx, dz) - ry, az = ry + Math.atan2(Math.sin(dreh), Math.cos(dreh)) * auf;
    let u = 0, v = 0, w = steil;
    const vx = Math.sin(az), vz = Math.cos(az);
    for (let k = 0; k < glieder; k++) {
      if (k) w += (k % 2 ? -1 : 1) * Math.PI * (1 - smooth(0.18 + ((k - 1) / (glieder - 1)) * 0.82, 0.18 + (k / (glieder - 1)) * 0.82, klapp));
      // Die Glieder liegen Seite an Seite, nach dem achten geht es wieder zurück: So hängt jedes am vorigen.
      const q = (3.5 - Math.abs((k % 14) - 7)) * DICK * 1.05;
      this.setz(this.n.glied, x + vx * u + vz * q, y + v, z + vz * u - vx * q, az - Math.PI / 2, 0, w - Math.PI / 2);
      u += Math.cos(w) * GLIED;
      v += Math.sin(w) * GLIED;
    }
    if (!lampe) return;
    const lx = x + vx * u, ly = y + v, lz = z + vz * u, hin = smooth(0.9, 1, klapp), bx = lx + vz * 0.22, bz = lz - vx * 0.22;
    this.setz(this.n.laterne, bx, ly - 0.06, bz, az, 0, calm ? 0 : 0.06 * Math.sin(ly * 3 + u));
    Object.assign(lampe, { x: lerp(lx, ziel.x, hin), z: lerp(lz, ziel.z, hin), power: smooth(0.45, 0.95, nacht) * 0.7, r: 5 + 4 * klapp });
  }
  private trupp(w: World, t: Trupp, sky: Sky, nacht: number): void {
    const { n, a, b } = this, { calm } = sky, [px, pz] = hinten(t.spur, LEINE), pr = richtung(t.spur, LEINE), k = kranOrt(t), h = hölzer()[t.hölzer[0] ?? -1], oben = k.y + GELENK;
    this.schlitten(n.wagen, px, pz, pr);
    this.schlitten(n.balken, px, pz, ladung(t));
    const auf = t.phase === 'lädt' ? smooth(0, 0.6, t.t) : t.phase === 'hebtNeu' ? smooth(0, 0.08, t.t / dauer(t)) : t.phase === 'springt' ? 1 - smooth(0, 1, t.t / dauer(t)) : 0;
    this.runge(px, pz, ladung(t), auf);
    this.wippe.zeigt(t, w.time, calm);
    this.schlitten(n.kran, k.x, k.z, k.ry);
    for (const s of t.stücke) this.stück(s, t, calm, w.time);
    const spitz = t.platz ? spitze(t) : { x: k.x + Math.sin(k.ry), y: oben, z: k.z + Math.cos(k.ry) };
    this.zollstock(k.x, oben, k.z, k.ry, b.set(spitz.x, spitz.y, spitz.z), t.platz?.glieder ?? 6, t.klapp, nacht, t.wippe ? null : this.lamps[t.nr]!, calm);
    if (t.wippe) {
      // Der Kran bleibt gefaltet, da hängt die Laterne an der Runge vorn am Schlitten, neben dem Loch.
      const ry = ladung(t), c = Math.cos(ry), s = Math.sin(ry), lx = px + c * 0.5 + s * 0.74, lz = pz - s * 0.5 + c * 0.74;
      this.setz(n.laterne, lx, floorAt(px, pz) + 1.3, lz, ry);
      Object.assign(this.lamps[t.nr]!, { x: lx, z: lz, power: smooth(0.45, 0.95, nacht) * 0.7, r: 8 });
    }
    /* Klammer am Seil */
    const [e1, e2, e3] = [t.leute[0], t.leute[1], t.leute[2]];
    if (t.klapp > 0.97) {
      const last = t.zu ? t.stücke.find((s) => s.fach < 0 && Math.hypot(s.x - t.klammer.x, s.y - t.klammer.y, s.z - t.klammer.z) < 0.05) : undefined;
      const { x, y, z } = feder(t);
      this.klammer(t, x, y, z, this.maul(w, t));
      this.seil(x, y + 0.1, z, spitz.x, spitz.y, spitz.z);
      /* Zwei führen das Holz an Seilen. */
      if (last && last.art !== 'wurzel') for (const p of [e1, e3 ? e2 : undefined]) if (p && p.pose === 'schlauch') {
        const g = hölzer()[last.i]!, unten = (last.steil < 0 ? 5.6 : 1.1) - last.an, c = Math.cos(last.steil) * unten * g.hoch;
        this.hand(p, a);
        this.seil(a.x, a.y, a.z, last.x + Math.sin(last.ry) * c, last.y + Math.sin(last.steil) * unten * g.hoch, last.z + Math.cos(last.ry) * c, 0.8);
      }
    }
    /* Zwei halten das Holz auf der Wippe an Seilen und ziehen es gerade. */
    if (t.wippe && (t.phase === 'springt' || t.phase === 'hängt' || t.phase === 'wippt' || t.phase === 'gerade')) {
      const s = t.stücke.find((q) => q.art === 'neu' && q.i === t.wippe!.i)!, g = hölzer()[s.i]!, c = Math.cos(s.steil) * SEIL * g.hoch;
      for (const p of [e2, t.leute[3]]) if (p?.pose === 'schlauch') this.hand(p, a), this.seil(a.x, a.y, a.z, s.x + Math.sin(s.ry) * c, s.y + Math.sin(s.steil) * SEIL * g.hoch, s.z + Math.cos(s.ry) * c, 0.8);
    }
    /* Kurbel auf beiden Seiten */
    for (const s of [-1, 1]) this.setz(n.kurbel, k.x + Math.cos(k.ry) * s * 0.44, k.y + 0.78, k.z - Math.sin(k.ry) * s * 0.44, k.ry + (s < 0 ? Math.PI : 0), (t.kurbelt ? w.time * 4.4 : 0) * s);
    /* Leinen */
    const zieht = t.phase === 'fährt' || t.phase === 'heim' || t.phase === 'stellt';
    const leine = (p: Person | undefined, x: number, z: number, ry: number): void => {
      const vx = x + Math.sin(ry) * 1.24, vz = z + Math.cos(ry) * 1.24, vy = floorAt(vx, vz);
      if (zieht && p) this.hand(p, a, false), a.set(p.x - Math.cos(p.heading) * 0.2 - Math.sin(p.heading) * 0.17, p.y + 0.5 * p.size, p.z + Math.sin(p.heading) * 0.2 - Math.cos(p.heading) * 0.17), this.seil(vx, vy + 0.44, vz, a.x, a.y, a.z);
      else {
        // Niemand zieht: Sie liegt in Schlangen im Schnee.
        let ax = vx, ay = vy + 0.42, az = vz;
        for (const [v, q] of [[0.3, 0.12], [0.62, 0.42], [0.5, 0.8], [0.9, 0.92], [1.2, 0.6], [1.12, 0.25]] as const) {
          const bx = vx + Math.sin(ry) * v + Math.cos(ry) * q, bz = vz + Math.cos(ry) * v - Math.sin(ry) * q, by = floorAt(bx, bz) + 0.035;
          this.seil(ax, ay, az, bx, by, bz);
          [ax, ay, az] = [bx, by, bz];
        }
      }
    };
    leine(e1, px, pz, pr);
    // Der Kran hängt am Holzschlitten. Zum Arbeiten wird er losgemacht.
    if (zieht) {
      const hx = px - Math.sin(pr) * 1.05, hz = pz - Math.cos(pr) * 1.05, vx = k.x + Math.sin(k.ry) * 1.24, vz = k.z + Math.cos(k.ry) * 1.24;
      // Zwei Seile, eines links und eines rechts an der Garnrolle vorbei
      for (const s of [-0.5, 0.5]) this.seil(vx + Math.cos(k.ry) * s * 0.8, floorAt(vx, vz) + 0.44, vz - Math.sin(k.ry) * s * 0.8, hx + Math.cos(pr) * s, floorAt(hx, hz) + 0.42, hz - Math.sin(pr) * s);
    } else leine(undefined, k.x, k.z, k.ry);
    if (!h) return;
    /* Säge, Loch, Wasserwaage */
    const sägen = t.leute.filter((p) => p.pose === 'sägt' || p.pose === 'sägtmit');
    if (t.phase === 'sägt' && sägen.length) {
      this.hand(sägen[0]!, a);
      if (sägen[1]) this.hand(sägen[1], b);
      else b.set(2 * h.x - a.x, a.y, 2 * h.z - a.z);
      // Sie steckt im Holz und läuft auf der Linie zwischen den beiden hin und her.
      const ry = Math.atan2(b.x - a.x, b.z - a.z), hin = ((a.x + b.x) / 2 - h.x) * Math.sin(ry) + ((a.z + b.z) / 2 - h.z) * Math.cos(ry);
      const lang = Math.hypot(b.x - a.x, b.z - a.z) / 1.56;
      this.setz(n.säge, h.x + Math.sin(ry) * hin, h.y + SCHNITT * h.hoch + 0.02, h.z + Math.cos(ry) * hin, ry, 0, Math.PI / 2, 1, 1, lang);
      if (!calm && Math.floor(w.time * 8) !== Math.floor((w.time - 0.05) * 8)) sky.puff(h.x + Math.cos(ry) * 0.3, h.y + 0.4, h.z - Math.sin(ry) * 0.3, 0.16, 0.5, 0.2, 0.7, Math.cos(ry) * 0.5, -Math.sin(ry) * 0.5, 0.5);
    }
    const wurzel = t.stücke.find((s) => s.art === 'wurzel' && s.i === t.hölzer[0]), neu = t.stücke.some((s) => s.art === 'neu' && s.i === t.hölzer[0]);
    if (wurzel && neu && (wurzel.fach >= 0 || wurzel.y > h.y + 0.6)) this.setz(n.loch, h.x, floorAt(h.x, h.z) + 0.03, h.z, 0, Math.atan(floorAt(h.x, h.z - 0.4) - floorAt(h.x, h.z + 0.4)) / 0.8, Math.atan(floorAt(h.x + 0.4, h.z) - floorAt(h.x - 0.4, h.z)) / 0.8, h.s, 1, h.s);
    if (t.phase === 'prüft') {
      const p = t.leute[3] ?? e1!, ry = Math.atan2(p.x - h.x, p.z - h.z);
      if (p.pose === 'arbeit') this.setz(n.waage, h.x + Math.sin(ry) * 0.31 * h.s, p.y + 0.78, h.z + Math.cos(ry) * 0.31 * h.s, ry);
    }
  }
  /** So weit ist das Maul offen, halbe Weite in Metern: Zu ist es, wenn es am Holz anliegt. Kurz vor dem Zupacken geht es auf. */
  private maul(w: World, t: Trupp): number {
    const i = t.hölzer[0]!, h = hölzer()[i]!, neu = t.phase === 'packt' || t.phase === 'falsch', { rest } = lage(w, i), alt = t.phase === 'packtAlt' || t.phase === 'sägt' || t.phase === 'legtAlt';
    const dick = (alt && rest < 0.8 ? KOHLE : HALB) * h.s, lang = dauer(t), u = t.t / lang;
    if (neu || alt) this.dicke[t.nr] = dick;
    else if (t.phase === 'zieht' || t.phase === 'richtet') this.dicke[t.nr] = HALB * h.s;
    const eng = this.dicke[t.nr]!, auf = eng + 0.24;
    if (t.phase === 'falsch') return u < 0.24 ? lerp(auf, eng, smooth(0.2, 0.24, u)) : lerp(eng, auf, smooth(0.96, 1, u));
    if (t.phase === 'zieht') return u < 0.3 ? lerp(auf, eng, smooth(0.25, 0.3, u)) : lerp(eng, auf, smooth(0.88, 0.92, u));
    if (t.phase === 'packt' || t.phase === 'packtAlt') return lerp(auf, eng, smooth(0.9, 1, u));
    if (t.phase === 'stampft') return lerp(eng, auf, smooth(0.28, 0.36, u));
    if (t.phase === 'legtAlt') return lerp(eng, auf, smooth(0.97, 1, u));
    return t.zu ? eng : t.phase === 'faltet' || t.phase === 'klappt' || t.phase === 'prüft' ? HALB : auf;
  }
  /** Die Klammer hängt an ihrer Feder. Ihr Maul zeigt zum Holz, und mit dem Holz kippt sie. */
  private klammer(t: Trupp, x: number, y: number, z: number, weit: number): void {
    const { o, m } = this, winkel = Math.atan2(weit - HALB, ARM);
    o.rotation.set(t.kipp, t.seite, 0, 'YXZ');
    o.scale.setScalar(1);
    o.position.set(x, y, z);
    o.updateMatrix();
    for (const [n, s] of [[this.n.links, -1], [this.n.rechts, 1], [this.n.feder, 0]] as const) n.setMatrixAt(n.count++, m.makeRotationZ(s * winkel).premultiply(o.matrix));
  }
  update(w: World, sky: Sky, figuren: FolkView, nacht: number, auge: THREE.Vector3): void {
    this.figuren = figuren;
    const { n } = this, da = trupps(w), weit = da.length ? SICHT.wald : SICHT.hof;
    for (const l of this.lamps) l.power = 0;
    // Von weit weg sieht man nichts davon.
    this.group.visible = Math.hypot(auge.x + 240, auge.y, auge.z - 10) < weit;
    if (!this.group.visible) return;
    for (const q of Object.values(n)) q.count = 0;
    this.alt.beginnt();
    this.wippe.beginnt();
    for (const t of da) this.trupp(w, t, sky, nacht);
    for (const s of altesHolz(w)) this.altes(s);
    // Wer frei hat, steht gefaltet hinter dem Werk.
    for (let k = 0; k < TRUPPS; k++) if (!da.some((t) => t.nr === k)) {
      const spur = hof(k), [x, z] = hinten(spur, LEINE), [kx, kz] = hinten(spur, KRAN), ry = richtung(spur, KRAN), y = floorAt(kx, kz) + GELENK;
      this.schlitten(n.wagen, x, z, ry);
      this.schlitten(n.balken, x, z, ry);
      this.runge(x, z, ry, 0);
      this.wippe.ruht(k);
      this.schlitten(n.kran, kx, kz, ry);
      this.zollstock(kx, y, kz, ry, this.b.set(kx + 1, y, kz), 6, 0, 0, this.lamps[k]!, true);
      for (const s of [-1, 1]) this.setz(n.kurbel, kx + Math.cos(ry) * s * 0.44, y - GELENK + 0.78, kz - Math.sin(ry) * s * 0.44, ry + (s < 0 ? Math.PI : 0));
    }
    // Das nächste Holz rutscht aus dem Schlitz der großen Schachtel. Drinnen sieht man es nicht.
    const u = smooth(0, 1, rutscht(w));
    if (u > 0) this.setz(n.neu, LAGER[0] + MITTE * GROSS, floorAt(...LAGER) + lerp(1, 0.62, u), LAGER[1] - 1.75 * (1 - u), -Math.PI / 2, Math.PI / 2, 0, GROSS, GROSS, GROSS);
    for (const q of Object.values(n)) (q.visible = q.count > 0), (q.instanceMatrix.needsUpdate = q.visible);
    this.alt.fertig();
    this.wippe.fertig();
  }
}
