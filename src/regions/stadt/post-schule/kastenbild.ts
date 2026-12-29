import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core/math.ts';
import { griff } from '../../../sim/griffe.ts';
import type { World } from '../../../sim/world.ts';
import { starGeo } from '../../../view/buildings.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import type { Geo } from '../../../view/geo.ts';
import { Props } from '../../../view/props.ts';
import type { Eye, Puff } from '../../contract.ts';
import type { V3 } from '../../model.ts';
import { BRIEF, FAHRT, HICKS, KASTENPOST, LUGT, RAUS, imRohr, klappe as offen, kunst, type Kunst } from './kastenpost.ts';
import { C, KAHL, METALL, streu, times, zettel } from './kit.ts';
import { DACH, HAUFEN, KASTEN, KLAPPE, klappe, rohr } from './post.ts';

const TEILE: Record<string, (g: Geo) => void> = {
  klappe,
  // Ein praller Umschlag mit rotem Siegel, groß genug, dass man ihn vom Platz aus fahren sieht
  brief: (g) => {
    g.box(0.34, 0.23, 0.05, 0, -0.115, 0, C.weiss, KAHL);
    for (const s of [-1, 1]) for (const k of [-1, 1]) g.beam([k * 0.165, 0.11, s * 0.028], [0, -0.01, s * 0.03], 0.008, 0xc9b48a, KAHL);
    for (const s of [-1, 1]) g.ball(0.042, 0, -0.01, s * 0.028, C.rot, { ...KAHL, sz: 0.4 }, 10);
  },
  ...Object.fromEntries([0, 1, 2, 3].map((i) => [`zettel${i}`, (g: Geo) => zettel(g, 0, 0, 0, [0, 2, 4, 3][i]!, {}, true)])),
  auge: (g) => { g.ball(0.115, 0, 0, 0, 0xffffff, { ...KAHL, glow: -0.35 }, 12); g.ball(0.06, 0, 0, 0.076, C.dunkel, KAHL, 10); g.ball(0.019, 0.024, 0.03, 0.13, 0xffffff, { ...KAHL, glow: -0.8 }, 6); },
  hand: (g) => { g.beam([0, -0.16, -0.12], [0, 0, 0], 0.045, C.gruen, KAHL); g.torus(0.05, 0.022, 0, -0.03, -0.02, C.weiss, { ...KAHL, rx: 1 }); g.ball(0.075, 0, 0.05, 0.01, C.rot, { ...KAHL, sz: 0.7 }, 10); g.ball(0.035, 0.07, 0.03, 0.01, C.rot, KAHL, 8); },
  ring: (g) => void g.torus(0.22, 0.03, 0, 0, 0, C.messing, { ...METALL, snow: 0 }),
  funkel: (g) => void g.add(starGeo(), 0, 0, 0, 0.09, 0.09, 0.09, 0xffe39a, { glow: -2.4, snow: 0 }),
  schnee: (g) => void g.ball(1, 0, 0, 0, C.schnee, { stuff: 'schnee' }, 12),
};

/** Größe des Wichtels draußen und im Rohr, dazu seine Höhe bei Größe 1 */
const GROSS = 0.88, SCHMAL = 0.6, HÖHE = 1.3;
/** Wo er im Dachschnee landet, im Rahmen der Post */
const LOCH: V3 = [-0.45, DACH, -0.12];
const SCHRITTE = 160, KIPPT: number[] = [];
{
  // Neigung der Fahrtrichtung in der Bildebene, durchgezählt: Im Looping macht er einen ganzen Überschlag.
  let alt = 0;
  for (let i = 0; i <= SCHRITTE; i++) {
    const t = rohr.getTangentAt(i / SCHRITTE), a = Math.atan2(t.x, t.y);
    KIPPT.push((alt += Math.atan2(Math.sin(a - alt), Math.cos(a - alt))));
  }
}
const kippt = (u: number): number => { const i = clamp(u) * SCHRITTE, k = Math.min(SCHRITTE - 1, Math.floor(i)); return lerp(KIPPT[k]!, KIPPT[k + 1]!, i - k); };
const kurz = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Kopfüber, nächste Lage nach dem Rohr in derselben Drehrichtung */
const KOPFÜBER = Math.PI * (2 * Math.ceil((-kippt(RAUS) / Math.PI - 1) / 2) + 1);

/** Was der Wunschkasten auf einen Tipp hin treibt */
export class Kastenbild {
  readonly group = new THREE.Group();
  /** Der Briefwichtel, sonst nicht zu sehen */
  readonly wichtel: Folk;
  private readonly teile: Props;
  private readonly o: V3;
  private welt: World | null = null;
  private letzter = -1;
  private zug: { ab: number; art: Kunst } | null = null;
  private vorn = 0;
  private gestiebt = 0;
  private ruht = false;
  private readonly kasten = new THREE.Matrix4();
  private readonly m = new THREE.Matrix4();
  private readonly r = new THREE.Matrix4();

  constructor(at: V3, q: number) {
    this.o = at;
    this.teile = new Props(TEILE, 48, 0, q);
    this.group.add(this.teile.mesh);
    this.kasten.makeRotationY(KASTEN.ry).setPosition(at[0] + KASTEN.x, at[1], at[2] + KASTEN.z);
    this.wichtel = { x: 0, y: 0, z: 0, heading: 0, phase: 0.6, size: GROSS, coat: 0.36, hat: 0, pose: 'steh', hold: '', carry: false, alpha: 0, elf: true, mood: 'froh' };
    this.ruhe();
  }
  /** Im Rahmen des Kastens, Schauseite nach +z */
  private am(name: string, x: number, y: number, z: number, s = 1, rx = 0, ry = 0, rz = 0): void {
    if (s <= 0.01) return;
    this.teile.put(name, this.m.multiplyMatrices(this.kasten, this.r.makeRotationFromEuler(E.set(rx, ry, rz, 'YXZ')).scale(V.setScalar(s)).setPosition(x, y, z)));
  }
  /** Im Rahmen der Post */
  private an(name: string, x: number, y: number, z: number, sx: number, sy = sx, rx = 0, ry = 0, rz = 0): void {
    if (sx <= 0.01) return;
    this.teile.put(name, this.m.makeRotationFromEuler(E.set(rx, ry, rz, 'YXZ')).scale(V.set(sx, sy, sx)).setPosition(this.o[0] + x, this.o[1] + y, this.o[2] + z));
  }
  private deckel(k: number): void {
    this.am('klappe', 0, KLAPPE.y, KLAPPE.z, 1, KLAPPE.ruhe - 1.65 * k);
  }
  private ruhe(): void {
    this.teile.begin();
    this.deckel(0);
    this.teile.end();
  }
  update(w: World, eye: Pick<Eye, 'x' | 'z' | 'calm'>, puff: Puff): void {
    const t = w.time;
    if (this.welt !== w) (this.welt = w), (this.letzter = -1), (this.zug = null);
    for (const q of griff(w, KASTENPOST).tipps) if (q.zeit > this.letzter && t - q.zeit < 1) {
      this.letzter = q.zeit;
      const art = kunst(q.nr), seit = this.zug ? q.zeit - this.zug.ab : Infinity;
      // Die Fahrt läuft allein. Sonst löst ein neuer Tipp den alten ab, nur nicht so schnell, dass es flackert.
      if (this.zug?.art === 'fahrt' && seit < FAHRT.ende || art !== 'fahrt' && seit < 0.5) continue;
      this.zug = { ab: q.zeit, art };
      this.gestiebt = 0;
      this.vorn = Math.atan2(eye.x - this.o[0], eye.z - this.o[2]);
    }
    const { zug, wichtel } = this;
    wichtel.alpha = 0;
    if (!zug || t - zug.ab > FAHRT.ende + 0.3) {
      this.zug = null;
      if (!this.ruht) this.ruhe();
      this.ruht = true;
      return;
    }
    this.ruht = false;
    const s = t - zug.ab;
    this.teile.begin();
    this.deckel(offen(zug.art, s) * (eye.calm ? 0.7 : 1));
    if (zug.art === 'brief') this.brief(s, eye.calm);
    else if (zug.art === 'hicks') this.hicks(s, eye);
    else this.fahrt(s, eye.calm, puff);
    this.teile.end();
  }
  private spur(u: (alt: number) => number, s: number, ab: number, an: number): void {
    for (let i = 1; i <= 9; i++) {
      const alt = s - i * 0.045;
      if (alt < ab || alt > an) continue;
      rohr.getPointAt(u(alt), P);
      this.an('funkel', P.x + Math.sin(i * 7.1) * 0.13, P.y + Math.cos(i * 5.3) * 0.13, P.z + Math.sin(i * 3.7) * 0.13, 1.3 * (1 - i / 10), undefined, 0, i);
    }
  }
  private brief(s: number, ruhig: boolean): void {
    if (s < BRIEF.drin) {
      const da = smooth(0, 0.18, s), rein = smooth(0.25, BRIEF.drin, s);
      return this.am('brief', 0, lerp(1.62, 1.42, rein), KASTEN.d / 2 + lerp(0.62, -0.1, rein), 1.35 * da * (1 - 0.35 * rein), -0.25 * (1 - rein));
    }
    if (s >= BRIEF.los && s < BRIEF.an) {
      const u = (q: number): number => imRohr(q, BRIEF.los, BRIEF.an), v = u(s), sichtbar = ruhig ? 1.1 * smooth(0, 0.06, v) * (1 - smooth(0.94, 1, v)) : 1.25;
      rohr.getPointAt(v, P);
      this.an('brief', P.x, P.y, P.z, sichtbar, undefined, 0, 0, -kippt(v) + Math.PI / 2);
      this.an('ring', P.x, P.y, P.z, 1, undefined, 0, Math.PI / 2, 0);
      if (!ruhig) this.spur(u, s, BRIEF.los, BRIEF.an);
      return;
    }
    // Er plumpst auf den Haufen, und ein paar Zettel hüpfen.
    const k = (s - BRIEF.an) / (BRIEF.ende - BRIEF.an);
    if (k > 0 && k < 1 && !ruhig) for (let i = 0; i < 6; i++) {
      const [x, y, z] = HAUFEN.mitte, a = i * 1.05;
      this.an(`zettel${i % 4}`, x + Math.cos(a) * 0.55 * k, y + 1 + 1.6 * k * (1 - k), z + 0.35 + Math.sin(a) * 0.25 * k, 1.2 * (1 - smooth(0.75, 1, k)), undefined, k * 5 + i, a, k * 3);
    }
  }
  private hicks(s: number, eye: Pick<Eye, 'x' | 'z' | 'calm'>): void {
    // Jeder Hicks spuckt drei Zettel in den Schnee, dort bleiben sie kurz liegen.
    HICKS.forEach((h, j) => {
      for (let i = 0; i < 3; i++) {
        const n = j * 3 + i, q = s - h - i * 0.03, k = clamp(q / 0.75), weit = 0.75 + streu(n + 4) * 0.8, quer = (streu(n + 21) - 0.5) * 1.7;
        if (q < 0) continue;
        const da = eye.calm ? smooth(0.5, 0.75, q) : smooth(0, 0.06, q);
        this.am(`zettel${n % 4}`, quer * k, lerp(1.42, 0.05, k) + 2.6 * k * (1 - k), KASTEN.d / 2 + 0.05 + weit * k, 1.35 * da * (1 - smooth(4.6 + n * 0.05, 5 + n * 0.05, s)), (1 - k) * (6 + n), n * 1.3 * k, (1 - k) * 4);
      }
    });
    const da = smooth(LUGT.ab, LUGT.ab + 0.25, s) * (1 - smooth(LUGT.bis - 0.35, LUGT.bis - 0.1, s));
    if (!da) return;
    // Zwei Augen im Schlitz sehen erst nach links und rechts, dann zu dem, der tippt. Ein Fäustling winkt.
    const q = s - LUGT.ab, zu = (at: number): number => 1 - Math.exp(-(((q - at) / 0.06) ** 2)), lid = Math.max(0.12, zu(0.95) * zu(1.2) * zu(2.4));
    const hin = clamp(kurz(Math.atan2(eye.x - this.o[0] - KASTEN.x, eye.z - this.o[2] - KASTEN.z) - KASTEN.ry), -0.8, 0.8), sucht = lerp(0.65 * Math.sin(q * 5), hin, smooth(0.6, 0.9, q));
    for (const k of [-1, 1]) {
      this.r.makeRotationFromEuler(E.set(-0.12, sucht, 0, 'YXZ')).scale(V.set(da, da * lid, da)).setPosition(k * 0.125 - 0.1, 1.44, KASTEN.d / 2 + 0.17 * da);
      this.teile.put('auge', this.m.multiplyMatrices(this.kasten, this.r));
    }
    this.am('hand', 0.3, 1.52, KASTEN.d / 2 + 0.2 * da, 1.35 * da * smooth(0.8, 1, q), 0.1, 0, (eye.calm ? 0.25 : 0.55) * Math.sin(q * (eye.calm ? 4 : 11)));
  }
  /** Stellt den Wichtel hin: `mitte` ist die Mitte seines Körpers, `nick` kippt ihn um sie. */
  private stell(x: number, y: number, z: number, heading: number, nick: number, size: number, alpha = 1): void {
    const f = this.wichtel, h = (HÖHE * size * alpha) / 2, raus = Math.sin(nick) * h;
    Object.assign(f, { x: this.o[0] + x + Math.sin(heading) * raus, y: this.o[1] + y - Math.cos(nick) * h, z: this.o[2] + z + Math.cos(heading) * raus, heading, nick, size, alpha });
  }
  private fahrt(s: number, ruhig: boolean, puff: Puff): void {
    const f = this.wichtel, F = FAHRT, [lx, ly, lz] = LOCH, H = HÖHE * GROSS, [ox, oy, oz] = this.o;
    const stiebt = (nr: number, n: number): void => {
      if (this.gestiebt >= nr) return;
      this.gestiebt = nr;
      times(ruhig ? 4 : n, (i) => puff(ox + lx + Math.cos(i * 0.9) * 0.3, oy + ly + 0.1, oz + lz + Math.sin(i * 0.9) * 0.3, 0.16, 0.8, 0.9, -1.2, Math.cos(i * 0.9) * 0.8, Math.sin(i * 0.9) * 0.8, 0.8));
    };
    f.pose = 'steh', f.gruss = 0;
    const steckend = ly + H * 0.24, stehend = ly + H / 2 - 0.04, π = Math.PI;
    if (s < F.steckt) {
      if (ruhig) {
        // Ruhig fährt er nicht, er erscheint gleich im Schnee.
        const da = smooth(F.los, F.los + 0.7, s);
        f.pose = 'geh';
        if (da > 0.02) this.stell(lx, steckend, lz, this.vorn, π, GROSS, da), this.an('schnee', lx, ly - 0.02, lz, 0.32 * da, 0.13 * da);
        return;
      }
      if (s < F.los) return;
      if (s < F.plopp) {
        const u = (q: number): number => imRohr(q, F.los, F.plopp) * RAUS, v = u(s);
        rohr.getPointAt(v, P);
        this.stell(P.x, P.y, P.z, π / 2, -kippt(v), SCHMAL, smooth(0, 0.05, v));
        // Wo er steckt, wird das Rohr dicker.
        for (const k of [-0.035, 0, 0.035]) if (v + k > 0 && v + k < 1) {
          rohr.getPointAt(v + k, P), rohr.getTangentAt(v + k, T);
          this.an('ring', P.x, P.y, P.z, k ? 0.95 : 1.15, undefined, -Math.asin(clamp(T.y, -1, 1)), Math.atan2(T.x, T.z));
        }
        this.spur(u, s, F.los, F.plopp);
        return;
      }
      // Plopp, Salto, und mit dem Kopf voran in den Schnee
      const k = (s - F.plopp) / (F.steckt - F.plopp);
      rohr.getPointAt(RAUS, P);
      f.pose = 'jubel';
      this.stell(lerp(P.x, lx, k), lerp(P.y, steckend, k) + 5 * k * (1 - k), lerp(P.z, lz, k), π / 2 + kurz(this.vorn - π / 2) * smooth(0, 1, k), lerp(-kippt(RAUS), KOPFÜBER, k), lerp(SCHMAL, GROSS, smooth(0, 0.35, k)));
      return;
    }
    stiebt(1, 14);
    const haube = (y: number, k: number): void => this.an('schnee', lx, y, lz, 0.17 * k, 0.12 * k);
    if (s < F.frei) {
      // Er strampelt. Rennende Beine, kopfüber, sind strampelnde Beine.
      f.pose = ruhig ? 'geh' : 'renn';
      const q = s - F.steckt;
      this.stell(lx, steckend + (ruhig ? 0 : 0.03 * Math.sin(q * 9) * smooth(1.4, 2.4, q)), lz, this.vorn + (ruhig ? 0 : 0.22 * Math.sin(q * 4)), KOPFÜBER, GROSS);
      this.an('schnee', lx, ly - 0.02, lz, 0.32, 0.13);
      return;
    }
    const weg = ruhig ? 1 - smooth(F.springt, F.springt + 0.6, s) : 1;
    if (s < F.steht) {
      if (!ruhig) stiebt(2, 10);
      const k = smooth(0, 1, (s - F.frei) / (F.steht - F.frei)), um = ruhig ? 1 : k, blende = ruhig ? Math.abs(1 - 2 * k) : 1;
      this.stell(lx, lerp(steckend, stehend, um) + (ruhig ? 0 : 1.6 * k * (1 - k)), lz, this.vorn, ruhig && k < 0.5 ? KOPFÜBER : KOPFÜBER + π * um, GROSS, blende);
      this.an('schnee', lx, ly - 0.02, lz, 0.32 * (1 - 0.4 * k), 0.13 * (1 - 0.7 * k));
      return;
    }
    if (s < F.springt || ruhig) {
      // Er steht mit einer Haube aus Schnee da und winkt.
      if (weg <= 0.02) return;
      f.gruss = s < F.springt ? Math.min(1, F.springt - s + 0.2) : 0;
      this.stell(lx, ly - 0.04 + (H * weg) / 2, lz, this.vorn, 0, GROSS, weg);
      return haube(ly + H * 0.93 * weg, weg);
    }
    if (s < F.daheim) {
      const k = (s - F.springt) / (F.daheim - F.springt), vor = KASTEN.d / 2 + 0.1, zx = KASTEN.x + Math.sin(KASTEN.ry) * vor, zz = KASTEN.z + Math.cos(KASTEN.ry) * vor;
      f.pose = 'jubel';
      // Kopfsprung in den Schlitz, dabei macht er sich dünn.
      this.stell(lerp(lx, zx, k), lerp(stehend, 1.42, k) + 3.4 * k * (1 - k), lerp(lz, zz, k), this.vorn + kurz(-π / 2 - this.vorn) * smooth(0, 0.3, k), -2.2 * smooth(0.2, 0.9, k), lerp(GROSS, 0.2, smooth(0.45, 1, k)), 1 - smooth(0.88, 1, k));
    }
  }
}
const E = new THREE.Euler(), V = new THREE.Vector3(), P = new THREE.Vector3(), T = new THREE.Vector3();
