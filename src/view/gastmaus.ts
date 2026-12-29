import * as THREE from 'three';
import { smooth } from '../core/math.ts';
import { ohr, rumpf, wach } from '../regions/harzmeer/kante/nest.ts';
import { MAUSWEG, HÖCHSTENS, gaben, runde, type Runde } from '../regions/harzmeer/kante/keks.ts';
import { mausAmKeks, mausAmPult } from '../sim/maus.ts';
import { RADSCHALTER, mausAmRad } from '../regions/klemmenau/katzenwarte/tapp.ts';
import type { World } from '../sim/world.ts';
import { KEKS, RAHMEN } from '../world/fundstuecke.ts';
import { heightAt } from '../world/layout.ts';
import { Geo } from './geo.ts';

/** Am Tischrand über dem Schaltpult, neben dem Gabentisch: Weiter unten auf dem Rahmen sähe sie von der Anlage aus niemand. */
const PLATZ = { x: 376.6, z: 42, ry: -Math.PI / 2 + 0.35 } as const;
/** Hinter dieser Linie geht es hinunter auf den Rahmen. */
const KANTE = 380, TIEF = 6;
const boden = (x: number, z: number): number => heightAt(Math.min(x, KANTE - 0.1), z) - TIEF * smooth(KANTE - 0.6, KANTE + 2.2, x);

const HAUT = 0xdca79a;
/** Wo ein Krümel abbricht, wo die drei liegen, wo deine Gaben sich stapeln, alles vom Keks aus. Auf ihrem Kopf: vom Fuß der Maus aus. */
const BRUCH = [2.3, 0.75, 1.7] as const, LIEGT = [[4.7, 0.42, 2.2], [3.6, 0.42, 2.7], [5.7, 0.42, 2.5]] as const, GABE = [7.6, 0.42, 2.2] as const, KOPF = [-1.55, 2.5, 0.7] as const;
const JE = 0.72, BRÖSEL = 4;
type Ort = readonly [x: number, y: number, z: number];
/** Erst dein Turm, dann was abbrach, dann die Gabe auf ihrem Kopf, dann die Brösel */
const FACH = { krümel: HÖCHSTENS, gabe: HÖCHSTENS * 2, brösel: HÖCHSTENS * 2 + 1, alle: HÖCHSTENS * 2 + 1 + BRÖSEL } as const;

/** Die Kantenmaus, wenn sie nicht im Nest liegt. Das Taschentuch hat sie dabei. */
export class Gastmaus {
  readonly mesh: THREE.Mesh;
  /** Krümel, die gerade unterwegs sind oder bei dir liegen. Solange es keine gibt, wird nichts gezeichnet. */
  readonly krümel: THREE.InstancedMesh;

  constructor(material: THREE.Material) {
    const g = new Geo();
    g.snow = 0;
    g.at(0, 0, -0.25, 0, () => rumpf(g));
    // Im Nest hängt der Schwanz über den Rahmen, hier liegt er hinter ihr im Schnee.
    const P = Array.from({ length: 9 }, (_, i) => [2.2 + i * 0.34, 0.42 - Math.min(i, 3) * 0.08, -0.25 + Math.sin(i * 0.75) * 0.32] as const);
    P.slice(1).forEach((q, i) => {
      const dick = 0.15 * (1 - i / P.length) + 0.035;
      g.beam(P[i]!, q, dick, HAUT).ball(dick * 1.02, ...q, HAUT, {}, 7);
    });
    for (const x of [-0.7, 1.4]) for (const z of [-0.85, 0.75]) g.ball(0.3, x, 0.12, z, HAUT, { sx: 1.35, sy: 0.5 }, 9);
    g.at(-1.55, 1.36, 0.35, 0, () => wach(g));
    g.at(-1.75, 1.87, 0.2, -0.62, () => ohr(g));
    g.at(-0.98, 1.92, 0.62, -0.62, () => ohr(g));
    this.mesh = new THREE.Mesh(g.build(), material);
    this.mesh.castShadow = true;
    this.mesh.visible = false;
    const k = new Geo();
    k.snow = 0;
    k.ball(0.42, 0, 0, 0, 0xb98a4e, { sy: 0.8 }, 7).ball(0.27, 0.27, 0.08, 0.1, 0xc99a5c, { sy: 0.9 }, 6).ball(0.13, -0.12, 0.26, 0.2, 0x4a2a1c, {}, 6);
    this.krümel = new THREE.InstancedMesh(k.build(), material, FACH.alle);
    this.krümel.castShadow = true;
    this.krümel.frustumCulled = false;
    this.krümel.visible = false;
  }
  update(w: World, ruhig: boolean): void {
    const m = this.mesh, keks = mausAmKeks(w), rad = mausAmRad(w), { lage, seit } = mausAmPult(w), t = w.time - seit, holt = keks.lage === 'fort' && rad.lage === 'fort' && lage === 'fort' ? runde(w) : null;
    if (holt) this.holt(holt, ruhig);
    this.streut(holt, gaben(w), ruhig);
    if (holt) return;
    if (keks.lage !== 'fort') return this.amKeks(keks, ruhig);
    if (rad.lage !== 'fort') return this.amRad(rad, ruhig);
    m.visible = lage !== 'fort';
    if (!m.visible) return;
    const hüpfer = (schnell: number, hoch: number): number => (ruhig ? 0 : Math.abs(Math.sin(t * schnell)) * hoch);
    if (lage === 'da') {
      // Sie klettert über die Kante herauf und schaut. Danach nur noch Atem und ein kurzes Schnuppern.
      const raus = smooth(0, 1.3, t), x = PLATZ.x + (1 - raus) * 7;
      m.position.set(x, boden(x, PLATZ.z) + hüpfer(9, 0.2) * (1 - smooth(1, 1.4, t)), PLATZ.z);
      m.rotation.set(0, PLATZ.ry + Math.sin(t * 1.3) * 0.1 * raus, 0);
      m.scale.set(1, 1 + 0.02 * Math.sin(t * 4), 1);
    } else {
      // Kehrt, und schräg über die Kante davon
      const k = smooth(0, 0.3, t) * t, x = PLATZ.x + k * 5.6, z = PLATZ.z + k * 9;
      m.position.set(x, boden(x, z) + hüpfer(16, 0.4), z);
      m.rotation.set(0, PLATZ.ry + Math.PI * 0.8 * smooth(0, 0.25, t), 0);
      m.scale.set(1, 1, 1);
    }
  }
  /** Am Schalter des Klebebandrads: über die Kante herauf, mit dem ganzen Gewicht gegen den Hebel, davon. */
  private amRad({ lage, t, drückt }: ReturnType<typeof mausAmRad>, ruhig: boolean): void {
    const m = this.mesh, drauf = lage === 'geht' ? 1 - smooth(0.2, 1.3, t) : smooth(0, 1.3, t), [x, , z] = RADSCHALTER;
    m.visible = true;
    m.position.set(x + 5.2 - 1.5 * drückt, 0.1 - 7 * (1 - drauf) ** 2 + (ruhig ? 0 : 0.7 * Math.sin(Math.PI * drückt)), z - 5.6 + 1.2 * drückt + 8 * (1 - drauf));
    m.rotation.set(0, -0.2 - 0.6 * drückt - 1.2 * (1 - drauf), 0.2 * drückt);
    m.scale.set(1, 1 + 0.02 * Math.sin(t * 4), 1);
  }
  /** Zwischen Keks und Farbdose. Sie kommt über die vordere Kante und verschwindet dort auch wieder. */
  private amKeks({ lage, t }: ReturnType<typeof mausAmKeks>, ruhig: boolean): void {
    const m = this.mesh, drauf = lage === 'geht' ? 1 - smooth(0.2, 1.3, t) : smooth(0, 1.3, t), knabbert = lage === 'knabbert' && !ruhig ? smooth(1.6, 2, t) : 0;
    m.visible = true;
    m.position.set(KEKS.x + 5.4, RAHMEN + 0.05 - 6 * (1 - drauf) ** 2, KEKS.z + 5.5 * (1 - drauf));
    m.rotation.set(0, -1.2 * (1 - drauf), knabbert * (0.04 + 0.03 * Math.sin(t * 17)) * +(Math.sin(t * 1.9) > -0.35));
    m.scale.set(1, 1 + (lage === 'starr' ? 0 : 0.02 * Math.sin(t * 4)), 1);
  }
  /** Zweimal über die vordere Kante herauf: Krümel holen, dann einen bringen. Dazwischen schaut sie dich an. */
  private holt({ t }: Runde, ruhig: boolean): void {
    const m = this.mesh, { kommt, greift, geht, bringt, legt, räumt, fort, dauer } = MAUSWEG;
    const drauf = Math.max(smooth(kommt, kommt + 1.2, t) * (1 - smooth(geht, geht + 1.2, t)), smooth(bringt, bringt + 1.2, t) * (1 - smooth(fort, dauer - 0.1, t)));
    // Verbeugt sich zum Greifen und zum Hinlegen, und freut sich danach mit einem Hüpfer.
    const buckt = Math.max(...[greift, legt, räumt].map((a) => smooth(a, a + 0.25, t) * (1 - smooth(a + 0.35, a + 0.6, t))));
    const freut = ruhig ? 0 : [greift + 0.62, legt + 0.75, legt + 1.1].reduce((s, a) => s + (t > a && t < a + 0.32 ? Math.sin(((t - a) / 0.32) * Math.PI) * 0.55 : 0), 0);
    const schaut = smooth(kommt + 1.3, kommt + 1.6, t) * (1 - smooth(greift - 0.3, greift, t)) + smooth(legt + 0.6, legt + 0.85, t) * (1 - smooth(räumt - 0.25, räumt, t)), neigt = ruhig ? 0.06 : 0.12 * Math.sin((t - kommt - 1.3) * 3.2);
    m.visible = drauf > 0.001;
    m.position.set(KEKS.x + 5.9, RAHMEN + 0.05 - 6 * (1 - drauf) ** 2 + freut, KEKS.z + 5.5 * (1 - drauf));
    m.rotation.set(0.16 * buckt, -1.2 * (1 - drauf) + 0.55 * schaut, schaut * neigt);
    m.scale.set(1, 1 + 0.02 * Math.sin(t * 4) - 0.1 * buckt, 1);
  }
  private readonly platz = new THREE.Vector3();
  private readonly lage = new THREE.Matrix4();
  private readonly dreh = new THREE.Quaternion();
  private readonly größe = new THREE.Vector3();
  private leg(i: number, x: number, y: number, z: number, s: number, dreh = i * 2.1): void {
    this.krümel.setMatrixAt(i, this.lage.compose(this.platz.set(x, y, z), this.dreh.setFromAxisAngle(HOCH, dreh), this.größe.setScalar(s)));
  }
  /** `hoch`: der wievielte auf ihrem Kopf */
  private aufKopf(hoch: number): Ort {
    const m = this.mesh, { x, y, z } = this.kopf.set(KOPF[0], KOPF[1] + hoch * JE * 0.85, KOPF[2]).multiply(m.scale).applyEuler(m.rotation).add(m.position);
    return [x, y, z];
  }
  private readonly kopf = new THREE.Vector3();
  /** Von `von` im Bogen nach `ziel`, `u` von 0 bis 1 */
  private wirf(i: number, [x, y, z]: Ort, ziel: Ort, u: number, hoch: number, s = 1, dreh?: number): void {
    this.leg(i, x + (ziel[0] - x) * u, y + (ziel[1] - y) * u + 4 * u * (1 - u) * hoch, z + (ziel[2] - z) * u, s, dreh);
  }
  private streut(r: Runde | null, turm: number, ruhig: boolean): void {
    const k = this.krümel, { greift, geht, bringt, legt, räumt } = MAUSWEG, y0 = RAHMEN + 0.02;
    k.visible = r !== null || turm > 0;
    if (!k.visible) return;
    for (let i = 0; i < k.count; i++) this.leg(i, 0, -90, 0, 0.001);
    k.instanceMatrix.needsUpdate = true;
    // Deine Gaben. Die jüngste kommt erst mit ihr, eine vierte behält sie auf dem Kopf.
    const behält = r !== null && r.nr > HÖCHSTENS, fertig = r && !behält ? turm - 1 : turm, aufTurm = (n: number): Ort => [KEKS.x + GABE[0] + (n % 2) * 0.12, y0 + GABE[1] - 0.05 + n * JE, KEKS.z + GABE[2]];
    for (let n = 0; n < fertig; n++) this.leg(n, ...aufTurm(n), 1.15);
    if (!r) return;
    const { t } = r, da = this.mesh.visible, liegtDa = behält ? 0 : smooth(legt + 0.2, legt + 0.6, t);
    if ((t > bringt && da) || liegtDa > 0) this.wirf(FACH.gabe, this.aufKopf(0), aufTurm(turm - 1), liegtDa, 0.7, 1.15);
    // Was vor dem Zugreifen liegt, geht gleich mit, der Rest auf dem Rückweg.
    const vorher = r.brüche.filter((q) => q < greift - 0.5).length;
    r.brüche.forEach((zeit, n) => {
      const f = t - zeit, l = LIEGT[n]!, liegt: Ort = [KEKS.x + l[0], y0 + l[1], KEKS.z + l[2]], erste = n < vorher, an = smooth(0.15 + n * 0.08, 0.5 + n * 0.08, t - (erste ? greift : räumt)), i = FACH.krümel + n;
      if (an > 0) {
        if (da && !(erste && t > geht + 1.25)) this.wirf(i, liegt, this.aufKopf(erste ? n : n - vorher + +behält), an, 0.6);
        return;
      }
      if (ruhig) return this.leg(i, ...liegt, smooth(0, 0.4, f));
      const u = Math.min(1, f / 0.55), hüpft = f > 0.55 && f < 0.8 ? Math.sin(((f - 0.55) / 0.25) * Math.PI) * 0.35 : 0;
      this.wirf(i, [KEKS.x + BRUCH[0], y0 + BRUCH[1], KEKS.z + BRUCH[2]], [liegt[0], liegt[1] + hüpft, liegt[2]], u, 1.5, 0.5 + 0.5 * u, u * 5 + n);
    });
    // Beim Knacks spritzen Brösel.
    const u = (t - r.brüche.at(-1)!) / 0.6;
    if (u < 1 && !ruhig) for (let n = 0; n < BRÖSEL; n++) {
      const a = 0.2 + n * 0.55;
      this.leg(FACH.brösel + n, KEKS.x + BRUCH[0] + Math.cos(a) * u * 2.4, y0 + BRUCH[1] + 4 * u * (1 - u) * (1.4 + n * 0.3) - 0.6 * u, KEKS.z + BRUCH[2] + Math.sin(a) * u * 2, 0.3);
    }
  }
}
const HOCH = new THREE.Vector3(0, 1, 0);
