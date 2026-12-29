import * as THREE from 'three';
import { lerp, smooth } from '../core/math.ts';
import { C, DRY } from '../regions/streichholzwald/kit.ts';
import { dauer, hof, zeug, type Trupp } from '../sim/holztausch.ts';
import { DICKE, KURZ, LANG, ROLLE, STÜTZE, WEG, punkt, stange, verstaut, type Zeug } from '../sim/holzwippe.ts';
import { floorAt } from '../world/layout.ts';
import { hölzer } from '../world/wald.ts';
import { Geo } from './geo.ts';

/*
 * Die Wippe der Trupps: ein rot-weißes Klappbrett mit gelber Stange, eine leere Garnrolle, zwei Schneehaufen und der Vogel, der am Ende den Ausschlag
 * gibt. Wo alles ist, steht in `sim/holzwippe.ts` und `sim/holztausch.ts`.
 */
const BREIT = 0.74, HALB = (KURZ + LANG) / 2, GELB = 0xf0c23a, SCHAR = 0.05;
type Teil = 'hinten' | 'vorn' | 'stange' | 'rolle' | 'haufen' | 'vogel' | 'flügel';
export class Holzwippe {
  private readonly n: Record<Teil, THREE.InstancedMesh>;
  private readonly o = new THREE.Object3D();

  constructor(group: THREE.Group, mat: THREE.Material, trupps: number) {
    const netz = (zahl: number, form: (g: Geo) => void): THREE.InstancedMesh => {
      const g = new Geo();
      form(g);
      const m = new THREE.InstancedMesh(g.build(), mat, zahl);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.count = 0;
      group.add(m);
      return m;
    };
    /** Walze quer zur Fahrt, `x` ist ihre Mitte */
    const walze = (g: Geo, r: number, l: number, x: number, farbe: number, seiten: number): void => void g.cyl(r, r, l, x, -l / 2, 0, farbe, { rz: -Math.PI / 2, snow: 0 }, seiten);
    // Vier Felder je Hälfte, abwechselnd rot und weiß, damit man das Brett von weitem erkennt
    const brett = (g: Geo, von: number, rot: number): void => {
      for (let k = 0; k < 4; k++) g.box(BREIT, DICKE, HALB / 4 - 0.004, 0, 0, von + (HALB / 4) * (k + 0.5), (k + rot) % 2 ? C.papier : C.kopf, DRY);
    };
    this.n = {
      hinten: netz(trupps, (g) => { brett(g, -KURZ, 0); for (const s of [-1, 1]) g.box(0.14, 0.02, 0.3, s * 0.24, DICKE, HALB - KURZ - 0.16, C.eisen, DRY); }),
      // Der Ursprung ist das Scharnier an der Oberseite.
      vorn: netz(trupps, (g) => { g.at(0, -DICKE, 0, 0, () => brett(g, 0, 0)); for (const s of [-1, 1]) g.box(0.14, 0.02, 0.3, s * 0.24, 0, 0.16, C.eisen, DRY); }),
      stange: netz(trupps, (g) => walze(g, SCHAR, 1, 0, GELB, 9)),
      rolle: netz(trupps, (g) => {
        walze(g, 0.27, 0.62, 0, C.span, 16);
        // Ein letzter Rest Garn
        for (let k = 0; k < 5; k++) g.torus(0.285, 0.035, -0.16 + k * 0.066, 0, 0, C.kopf, { ry: Math.PI / 2, snow: 0 });
        for (const s of [-1, 1]) {
          walze(g, ROLLE, 0.12, s * 0.36, C.brett, 22);
          // Das Loch in der Mitte und ein Aufdruck, an dem man sieht, dass sie rollt
          walze(g, 0.1, 0.02, s * 0.415, C.dunkel, 10);
          g.box(0.02, 0.1, 0.16, s * 0.415, 0.2, 0, C.kopf, DRY);
        }
      }),
      haufen: netz(trupps * 2, (g) => {
        g.cyl(0.4, 0.95, 1, 0, 0, 0, C.schnee, DRY, 14);
        for (let k = 0; k < 8; k++) g.ball(0.2 + (k % 3) * 0.04, Math.sin(k * 0.8) * 0.82, 0.06, Math.cos(k * 0.8) * 0.82, C.schnee, DRY, 6);
      }),
      vogel: netz(trupps, (g) => {
        g.ball(0.15, 0, 0.16, 0, 0x7a5a3e, DRY, 9);
        g.ball(0.125, 0, 0.15, 0.055, 0xe2622a, DRY, 9);
        g.ball(0.1, 0, 0.3, 0.06, 0x7a5a3e, DRY, 8);
        g.ball(0.075, 0, 0.275, 0.1, 0xe2622a, DRY, 7);
        g.cone(0.025, 0.08, 0, 0.29, 0.155, C.dunkel, { snow: 0, rx: Math.PI / 2 }, 5);
        for (const s of [-1, 1]) g.ball(0.016, s * 0.062, 0.325, 0.135, C.dunkel, DRY, 5), g.box(0.014, 0.07, 0.014, s * 0.05, 0, 0, C.dunkel, DRY);
        g.box(0.09, 0.02, 0.2, 0, 0.17, -0.2, 0x5f4630, { snow: 0, rx: -0.35 });
      }),
      flügel: netz(trupps * 2, (g) => void g.box(0.24, 0.02, 0.14, 0.12, 0, 0, 0x5f4630, DRY)),
    };
  }
  beginnt(): void {
    for (const q of Object.values(this.n)) q.count = 0;
  }
  fertig(): void {
    for (const q of Object.values(this.n)) (q.visible = q.count > 0), (q.instanceMatrix.needsUpdate = q.visible);
  }
  private setz(teil: Teil, x: number, y: number, z: number, ry: number, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1): void {
    const n = this.n[teil], { o } = this;
    o.rotation.set(rx, ry, rz, 'YXZ');
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    n.setMatrixAt(n.count++, o.matrix);
  }
  private teile({ brett: b, rolle: r }: Pick<Zeug, 'brett' | 'rolle'>, rollt: number): void {
    const c = Math.cos(b.neigt), s = Math.sin(b.neigt), l = HALB - KURZ, vx = Math.sin(b.ry), vz = Math.cos(b.ry), q = stange(b);
    this.setz('hinten', b.x, b.y, b.z, b.ry, -b.neigt);
    this.setz('vorn', b.x + vx * (c * l - s * DICKE), b.y + s * l + c * DICKE, b.z + vz * (c * l - s * DICKE), b.ry, -b.neigt - Math.PI * (1 - b.klapp));
    // Unter dem Schlitten ist sie eingeschoben.
    this.setz('stange', q.x, q.y, q.z, b.ry, 0, 0, lerp(BREIT + 0.04, 2, smooth(0.6, 1, b.klapp)));
    this.setz('rolle', r.x, r.y, r.z, r.ry, rollt / ROLLE);
  }
  /** Sie wartet auf dem Hof unter dem Schlitten. */
  ruht(nr: number): void { this.teile(verstaut(hof(nr)), 0); }
  zeigt(t: Trupp, zeit: number, calm: boolean): void {
    const z = zeug(t), v = t.wippe, u = t.t / (dauer(t) || 1);
    const weg = v ? Math.hypot(z.rolle.x - punkt(v, WEG, 0)[0], z.rolle.z - punkt(v, WEG, 0)[1]) : 0;
    this.teile(z, t.rollt - (v && t.phase !== 'häuft' ? weg : 0));
    if (!v) return;
    z.haufen.forEach((h, k) => {
      if (h < 0.02) return;
      const [x, y] = punkt(v, WEG + (k ? STÜTZE : 0), 0), boden = floorAt(x, y);
      this.setz('haufen', x, boden - 0.04, y, v.dir + k, 0, 0, 0.55 + 0.45 * h, (v.haufen[k]! + 0.07) * h, 0.55 + 0.45 * h);
    });
    /* Der Vogel kommt, wenn die beiden lange genug gezappelt haben, und fliegt auf, sobald es kracht. */
    const kommt = t.panne === 'leicht' && t.phase === 'hängt' && u > 0.6, da = t.panne === 'leicht' && (t.phase === 'wippt' || t.phase === 'gerade');
    if (!kommt && !da) return;
    const s = t.stücke.find((q) => q.art === 'neu' && q.i === v.i)!, h = hölzer()[v.i]!, w = s.steil, e = 0.12, r = 0.235 * h.s;
    // Er sitzt oben auf dem Fuß des Holzes.
    const sx = h.x + Math.sin(v.dir) * (Math.cos(w) * e - Math.sin(w) * r), sy = s.y + Math.sin(w) * e + Math.cos(w) * r, sz = h.z + Math.cos(v.dir) * (Math.cos(w) * e - Math.sin(w) * r);
    const flug = kommt ? 1 - smooth(0.6, 0.9, u) : t.phase === 'wippt' ? smooth(0.5, 1, u) * 0.4 : 0.4 + 0.6 * smooth(0, 0.6, u);
    if (flug >= 1) return;
    const rx = v.dir + Math.PI + v.seite * 0.7, x = sx + Math.sin(rx) * 7 * flug, y = sy + 4.5 * flug ** 0.7 * (1 - 0.2 * flug), z2 = sz + Math.cos(rx) * 7 * flug, blick = kommt ? rx + Math.PI : flug > 0 ? rx : v.dir, luft = smooth(0, 0.03, flug), k = smooth(1, 0.85, flug), hopp = luft || calm ? 0 : 0.03 * Math.abs(Math.sin(zeit * 9));
    this.setz('vogel', x, y + hopp, z2, blick, 0.25 * luft, 0, k, k, k);
    for (const q of [-1, 1]) this.setz('flügel', x + Math.cos(blick) * q * 0.11 * k, y + hopp + 0.2 * k, z2 - Math.sin(blick) * q * 0.11 * k, blick + (q < 0 ? Math.PI : 0), 0, lerp(-1.35, (calm ? 0.5 : 0.8) * Math.sin(zeit * (calm ? 14 : 34)), luft), k, k, k);
  }
}
