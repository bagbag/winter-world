import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core/math.ts';
import type { Quality } from '../../../view/engine.ts';
import { Geo } from '../../../view/geo.ts';
import type { V3 } from '../../model.ts';
import { augenlicht, fell } from './fell.ts';
import { ACHSE, BANK, BODEN, tritt, type Katzenstand, type Ziel } from './haltungen.ts';
import { ARM, AUGE, BEIN, GELENK, KNOCHEN, LEIB, OFFEN, OHR, SCHWANZ, netz, nummer, type Knochen } from './katzenleib.ts';

const v = (a: readonly number[]): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), E = new THREE.Euler();
const NASENWÄRTS = new THREE.Vector2();
/** Drehung mit −y entlang `ab`, Vorderseite möglichst nach `vorn` */
function richte(q: THREE.Quaternion, ab: THREE.Vector3, vorn: THREE.Vector3): void {
  Y.copy(ab).normalize().negate();
  Z.copy(vorn).addScaledVector(Y, -vorn.dot(Y)).normalize();
  X.crossVectors(Y, Z);
  q.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}
/** Höchstens so viele Dreiecke zeichnet die Katze, Schatten der Pfoten eingerechnet. */
export const GRENZE: Readonly<Record<Quality, number>> = { hoch: 400_000, mittel: 200_000, niedrig: 80_000 };
type Netze = { readonly arme: THREE.BufferGeometry; readonly rest: THREE.BufferGeometry; readonly haar: THREE.InstancedBufferGeometry };
function netze(klein: boolean): Netze {
  const { geo, arme } = netz(klein ? 0.5 : 0, false), schale = netz(klein ? 1.7 : 1, true).geo;
  const teil = (g: THREE.BufferGeometry, von: THREE.BufferGeometry) => {
    for (const k in von.attributes) g.setAttribute(k, von.attributes[k]!);
    return g.setIndex(von.index);
  };
  const a = teil(new THREE.BufferGeometry(), geo), rest = teil(new THREE.BufferGeometry(), geo), haar = new THREE.InstancedBufferGeometry();
  a.setDrawRange(0, arme);
  rest.setDrawRange(arme, geo.index!.count - arme);
  teil(haar, schale);
  return { arme: a, rest, haar };
}
/** Abstände der Fellstufen zur Kamera */
const STUFEN = [[34, 20], [60, 14], [110, 9], [190, 6], [1e9, 4]] as const;

/**
 * Die Katze. `update` rechnet alles aus dem Stand, es gibt keinen Zustand zwischen zwei Bildern.
 * Der Aufrufer setzt `group` auf die Oberkante des Rahmens an der Außenkante, +z zeigt zur Anlage.
 */
export class Katze {
  readonly group = new THREE.Group();
  /** Sitzt am Kopf, leer: Hier hängt, was ihr an der Nase klebt. */
  readonly nase = new THREE.Group();
  private wurzel = new THREE.Group();
  private bones: THREE.Bone[] = [];
  private haarGeo!: THREE.InstancedBufferGeometry;
  private fell = fell();
  private haut: readonly [arme: THREE.SkinnedMesh, rest: THREE.SkinnedMesh];
  private haar: THREE.SkinnedMesh;
  /** Trägt unsichtbar das Haar der anderen Stufe, damit auch dessen Shader beim Laden übersetzt wird und nicht erst beim Wechsel. */
  private vorrat: THREE.SkinnedMesh;
  private netze = new Map<boolean, Netze>();
  /** Dreiecke ohne Fell */
  private fest = 0;
  private höchstens = 0;
  private augen: { ball: THREE.Mesh; höhle: THREE.Group; seite: number; mat: THREE.ShaderMaterial }[] = [];
  private tupfen: THREE.Mesh[] = [];
  private kniff: THREE.Mesh;

  constructor(güte: Quality = 'hoch') {
    this.group.add(this.wurzel);
    // Alle Knochen hängen an der Wurzel, nur was zum Kopf gehört, hängt am Kopf.
    const inv = KNOCHEN.map(() => new THREE.Matrix4()), an = (k: Knochen, x: number, y: number, z: number) => inv[nummer(k)]!.makeTranslation(-x, -y, -z);
    KNOCHEN.forEach((k) => {
      const b = new THREE.Bone();
      b.name = k;
      this.bones.push(b);
    });
    for (let i = 0; i < LEIB.teile; i++) an(`leib${i}` as Knochen, 0, 0, i * LEIB.schritt);
    for (let i = 0; i < SCHWANZ.teile; i++) an(`schwanz${i}` as Knochen, 0, 0, i * SCHWANZ.schritt);
    for (const s of ['L', 'R'] as const) {
      an(`unterarm${s}`, 0, -ARM.oben, 0);
      an(`pfote${s}`, 0, -ARM.oben - ARM.unten, 0);
      an(`wade${s}`, 0, -BEIN.oben, 0);
      an(`fuß${s}`, 0, -BEIN.oben - BEIN.unten, 0);
    }
    an('kiefer', ...GELENK);
    const kopfteil = new Set<Knochen>(['kiefer', 'zunge', 'ohrL', 'ohrR', 'obenL', 'obenR', 'untenL', 'untenR']);
    KNOCHEN.forEach((k, i) => (k === 'zunge' ? this.b('kiefer') : kopfteil.has(k) ? this.b('kopf') : this.wurzel).add(this.bones[i]!));
    this.b('kiefer').position.set(...GELENK);
    this.b('kopf').rotation.order = 'YXZ';
    const skelett = new THREE.Skeleton(this.bones, inv);
    const hänge = (g: THREE.BufferGeometry, m: THREE.Material, schatten: boolean): THREE.SkinnedMesh => {
      const q = new THREE.SkinnedMesh(g, m);
      q.bind(skelett, new THREE.Matrix4());
      q.frustumCulled = false;
      q.castShadow = schatten;
      this.wurzel.add(q);
      return q;
    };
    // Nur die Pfoten werfen Schatten auf die Anlage. Ein Katzenschatten über der halben Stadt wäre zu viel.
    const leer = new THREE.BufferGeometry();
    this.haut = [hänge(leer, this.fell.haut, true), hänge(leer, this.fell.haut, false)];
    this.haar = hänge(leer, this.fell.haar, false);
    this.vorrat = hänge(leer, this.fell.weich, false);
    this.vorrat.visible = false;

    for (const s of [1, -1]) {
      const mat = augenlicht(), ball = new THREE.Mesh(new THREE.SphereGeometry(AUGE.r, 32, 24), mat);
      // Augapfel und Lider teilen sich eine Höhle, die sich beim Schließen in die Gesichtsfläche legt
      const höhle = new THREE.Group();
      höhle.rotation.order = 'YZX';
      this.b('kopf').add(höhle);
      höhle.add(ball, this.b(s > 0 ? 'obenL' : 'obenR'), this.b(s > 0 ? 'untenL' : 'untenR'));
      this.augen.push({ ball, höhle, seite: s, mat });
      const o = this.b(s > 0 ? 'ohrL' : 'ohrR');
      o.position.set(s * OHR.x, OHR.y, OHR.z);
      o.rotation.order = 'YZX';
    }
    this.kniff = this.kniffe();
    this.b('kopf').add(this.schnauze(), this.lächeln, this.kniff, this.nase);

    // Weicher Kontaktschatten unter Pfoten, Kinn und Leib
    const fleck = new THREE.CanvasTexture(kreis());
    for (let i = 0; i < 5; i++) {
      const t = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: fleck, transparent: true, depthWrite: false, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      t.renderOrder = 1;
      this.tupfen.push(t);
      this.wurzel.add(t);
    }
    this.stufe(güte);
  }
  /** Detailstufe wechseln, jederzeit möglich */
  stufe(güte: Quality): void {
    const klein = güte === 'niedrig';
    let q = this.netze.get(klein);
    if (!q) this.netze.set(klein, (q = netze(klein)));
    [this.haut[0].geometry, this.haut[1].geometry, this.haar.geometry, this.vorrat.geometry] = [q.arme, q.rest, q.haar, q.haar];
    this.haarGeo = q.haar;
    [this.haar.material, this.vorrat.material] = klein ? [this.fell.weich, this.fell.haar] : [this.fell.haar, this.fell.weich];
    this.fest = 0;
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o === this.haar || o === this.vorrat) return;
      const g = o.geometry as THREE.BufferGeometry, zahl = Math.min(g.drawRange.count, g.index?.count ?? g.getAttribute('position').count) / 3;
      this.fest += o.castShadow ? 2 * zahl : zahl;
    });
    this.höchstens = Math.floor((GRENZE[güte] - this.fest) / (this.haarGeo.index!.count / 3));
  }
  /** Gezeichnete Dreiecke im letzten Bild */
  get dreiecke(): number {
    return this.fest + (this.haarGeo.instanceCount * this.haarGeo.index!.count) / 3;
  }
  /** Großaufnahme: feinere, dichtere Haare. Umschalten nur an einem Schnitt. */
  set nah(an: boolean) {
    this.fell.fein.value = an ? 2.3 : 1;
  }
  /** Platz am Tisch. `licht` zeigt waagerecht zur Anlage. `fern` von der Stadt ist sie nachts dunkler, dafür leuchten die Augen. `dunkel`: Außer den Augen ist fast nichts zu sehen. */
  stelle(at: V3, ry: number, [x, z]: readonly [number, number], fern: boolean, dunkel = 0): void {
    this.fell.fern.value = +fern;
    this.fell.dunkel.value = dunkel;
    this.gesichtMat.color.setScalar(1 - 0.93 * dunkel);
    for (const { mat } of this.augen) {
      mat.uniforms.uFern!.value = +fern;
      mat.uniforms.uDunkel!.value = dunkel;
    }
    this.group.position.set(...at);
    this.group.rotation.y = ry;
    this.fell.vorn.value.set(x, z);
  }
  private b(k: Knochen): THREE.Bone {
    return this.bones[nummer(k)]!;
  }
  private readonly gesichtMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
  /** Zugekniffene Augen: je zwei dicke, runde Striche, die sich zur Nase hin treffen */
  private kniffe(): THREE.Mesh {
    const g = new Geo(), farbe = 0x4a2415;
    for (const s of [-1, 1]) for (const k of [-1, 1]) {
      const p: V3[] = [0, 0.33, 0.67, 1].map((u) => [s * (1.7 + u * 1.75), 0.05 + k * (0.08 + u * 0.62 + 0.12 * Math.sin(u * Math.PI)), 5.72 - 0.62 * u * u]);
      p.forEach((q, i) => { g.ball(0.25 - i * 0.025, ...q, farbe, {}, 8); if (i) g.beam(p[i - 1]!, q, 0.235 - i * 0.025, farbe); });
    }
    const m = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    m.visible = false;
    return m;
  }
  /** Mundwinkel. Nur bei geschlossenem Maul, sonst hätte sie zwei. */
  private readonly lächeln = this.winkel();
  private winkel(): THREE.Mesh {
    const g = new Geo();
    for (const s of [-1, 1]) {
      const p: V3[] = [[0, -2.2, 6.38], [s * 0.26, -2.46, 6.38], [s * 0.62, -2.55, 6.42], [s * 1.05, -2.42, 6.5], [s * 1.45, -2.12, 6.55], [s * 1.72, -1.72, 6.5]];
      for (let i = 1; i < p.length; i++) g.beam(p[i - 1]!, p[i]!, 0.068 - i * 0.007, 0x54281c);
    }
    return new THREE.Mesh(g.build(), this.gesichtMat);
  }
  private schnauze(): THREE.Mesh {
    const g = new Geo();
    // Nase: Herz aus drei Kugeln
    g.ball(0.5, 0, -0.98, 6.36, 0xd9857a, { sx: 1.5, sy: 0.62, sz: 0.7 }, 14);
    g.ball(0.36, 0, -1.25, 6.4, 0xd9857a, { sx: 0.95, sy: 0.85, sz: 0.75 }, 12);
    g.beam([0, -1.5, 6.5], [0, -2.2, 6.38], 0.068, 0x54281c);
    for (const s of [-1, 1]) {
      g.ball(0.13, s * 0.36, -1.08, 6.63, 0x7c3a34, { sx: 1.3, sy: 0.7, sz: 0.5 }, 8);
      // Schnurrhaare hängen leicht durch
      for (let i = 0; i < 5; i++) {
        const y = -1.35 - i * 0.24, a: V3 = [s * (1.5 + (i % 2) * 0.35), y, 6.05 - (i % 2) * 0.25], b: V3 = [s * 5, y + 0.55 - i * 0.42, 6.1 - i * 0.15], e: V3 = [s * (8.4 - Math.abs(i - 2) * 0.5), y + 0.25 - i * 0.78, 5.1 - i * 0.2];
        g.beam(a, b, 0.032, 0xfbf5ea);
        g.beam(b, e, 0.02, 0xfbf5ea);
      }
      for (let i = 0; i < 2; i++) g.beam([s * (2.3 + i * 0.5), 2.55, 4.7 - i * 0.2], [s * (2.6 + i * 1.1), 5.5 - i * 0.5, 5.5], 0.014, 0xfbf5ea);
      // Eckzähne, rund und klein
      g.cone(0.17, -0.62, s * 0.92, -2.55, 5.05, 0xfff8ea, {}, 8);
    }
    const m = new THREE.Mesh(g.build(), this.gesichtMat);
    m.name = 'schnauze';
    return m;
  }

  /**
   * @param zeit laufende Uhr für Atem und kleine Regungen
   * @param ziele Punkte in Weltkoordinaten, denen sie nachschauen kann
   * @param boden Höhe der Anlage am Rand, bezogen auf y = 0 der Welt
   */
  update(stand: Katzenstand | null, zeit: number, ziele: Partial<Record<Ziel, V3>>, kamera?: THREE.Vector3, boden = 0): void {
    this.group.visible = !!stand;
    if (!stand) return;
    const { haltung: h, ort, blick, schreck } = stand, [wende, frei, gang] = h.sonst;
    const w = this.wurzel;
    w.rotation.set(0, wende, 0);
    w.position.set(ort[0] - Math.sin(wende) * ACHSE, ort[1], ACHSE - Math.cos(wende) * ACHSE);
    this.group.updateMatrixWorld(true);
    const ruhe = h.miene[0], schlaf = smooth(0.95, 1, ruhe) * (1 - h.miene[1]) * smooth(12, 8, h.kopf[1]);
    const atem = Math.sin(zeit * 1.9), hub = lerp(0.1, 0.34, schlaf);

    // Rückgrat: weiche Kurve durch Hüfte, Rücken, Brust und Nacken
    const [wi, wj] = [tritt(stand.weg, 0), tritt(stand.weg, 0.5)];
    const wiege = gang * Math.sin(stand.weg * 0.53) * 0.35;
    const K = this.b('kopf');
    K.position.set(...h.kopf);
    K.position.y += atem * hub * 0.5 + gang * Math.sin(stand.weg * 1.07) * 0.18;
    let gier = 0, nick = 0, last = 0;
    for (const z of Object.keys(blick) as Ziel[]) {
      const p = ziele[z], g = blick[z]!;
      if (!p || !g) continue;
      const q = this.wurzel.worldToLocal(X.set(...p)).sub(K.position);
      gier += g * clamp(Math.atan2(q.x, q.z), -1.15, 1.15);
      nick += g * clamp(-Math.atan2(q.y - 1, Math.hypot(q.x, q.z)), -0.5, 0.75);
      last += g;
    }
    const f = frei * Math.min(1, last), neig = Math.sin(zeit * 0.6) * 0.04 * frei;
    K.rotation.set(lerp(h.dreh[0], nick, f * 0.9), h.dreh[1] * (1 - f) + gier * f * 0.9, h.dreh[2] + neig - gier * f * 0.1);
    K.updateMatrix();
    const nacken = new THREE.Vector3(0, -2.6 - h.miene[1] * 0.8, -3.2 - h.miene[1] * 1.8).applyMatrix4(K.matrix);
    const P = [v(h.hüfte), v(h.rücken), v(h.brust), nacken];
    P[0]!.x += wiege;
    P[2]!.x -= wiege * 0.7;
    P[1]!.y += atem * hub * 0.6;
    // Die Hüfte liegt vor dem ersten, der Nacken hinter dem letzten Knochen: Enden verlängern
    const kurve = new THREE.CatmullRomCurve3(P, false, 'centripetal'), t = new THREE.Vector3();
    const sch: THREE.Vector3[] = [], hü: THREE.Vector3[] = [];
    let dehn = kurve.getLength() / 25;
    dehn = clamp(dehn, 0.7, 1.25);
    for (let i = 0; i < LEIB.teile; i++) {
      const u = i / (LEIB.teile - 1), b = this.b(`leib${i}` as Knochen);
      kurve.getPointAt(u, b.position);
      kurve.getTangentAt(u, t);
      Z.copy(t);
      X.set(1, 0, 0).addScaledVector(Z, -Z.x).normalize();
      Y.crossVectors(Z, X);
      b.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
      const dick = (1 / Math.sqrt(dehn)) * (1 + atem * hub * [0.02, 0.05, 0.07, 0.05, 0.02, 0][i]!);
      // Beim Gähnen macht der Nacken dem Rachen Platz
      const eng = i === 5 ? 1 - 0.3 * h.miene[1] : 1;
      b.scale.set(dick * eng, dick * eng, dehn * eng);
      b.updateMatrix();
      if (i === 4) for (const s of [1, -1]) sch.push(new THREE.Vector3(s * 4.1, -1.2, 0.4).applyMatrix4(b.matrix));
      if (i === 1) for (const s of [1, -1]) hü.push(new THREE.Vector3(s * 4.4, -0.6, -1.6).applyMatrix4(b.matrix));
    }

    // Beine
    const setz = (oben: Knochen, unten: Knochen, fuß: Knochen, von: THREE.Vector3, sohle: V3, kipp: number, dreh: number, maß: typeof ARM | typeof BEIN, knick: V3, tr: readonly [number, number]) => {
      const F = this.b(fuß), O = this.b(oben), W = this.b(unten);
      E.set(kipp + tr[1] * gang * 0.22, dreh, 0, 'YXZ');
      F.quaternion.setFromEuler(E);
      const ziel = v(sohle);
      ziel.z += tr[0] * gang;
      ziel.y += tr[1] * gang;
      F.position.set(0, maß.sohle, -maß.vor).applyQuaternion(F.quaternion).add(ziel);
      const d = F.position.clone().sub(von), l = d.length(), ganz = maß.oben + maß.unten, k = Math.max(1, l / (ganz * 0.995));
      const a = maß.oben * k, c = maß.unten * k, m = (a * a - c * c + l * l) / (2 * l), quer = Math.sqrt(Math.max(0, a * a - m * m));
      d.normalize();
      const B = v(knick);
      B.addScaledVector(d, -B.dot(d)).normalize();
      const ell = von.clone().addScaledVector(d, m).addScaledVector(B, quer), vorn = maß === ARM ? B.clone().negate() : B;
      O.position.copy(von);
      richte(O.quaternion, ell.clone().sub(von), vorn);
      W.position.copy(ell);
      richte(W.quaternion, F.position.clone().sub(ell), vorn);
      O.scale.set(1, k, 1);
      W.scale.set(1, k, 1);
    };
    const hoch = boden + BODEN; // Oberkante der Anlage, vom Rahmen aus
    const auf = (p: V3): V3 => (p[2] > 8.5 && p[1] > 3 && p[1] < 8 ? [p[0], p[1] + hoch - BODEN, p[2]] : p);
    const eigen = stand.tritte, still = [0, 0] as const;
    const pl = eigen?.[0]?.at ?? auf(h.pl), pr = eigen?.[1]?.at ?? auf(h.pr), hängt = stand.ellbogen ?? 0;
    const kipp = (i: number): number => (eigen?.[i]?.hub ?? 0) * 0.42, dreh = (i: number): number => eigen?.[i]?.dreh ?? 0;
    setz('armL', 'unterarmL', 'pfoteL', sch[0]!, pl, h.pd[0] + kipp(0), h.pd[1] + dreh(0), ARM, [0.35 - 0.1 * hängt, -0.25 - 1.6 * hängt, -1], eigen ? still : wi);
    setz('armR', 'unterarmR', 'pfoteR', sch[1]!, pr, h.pd[2] + kipp(1), h.pd[3] + dreh(1), ARM, [-0.35 + 0.1 * hängt, -0.25 - 1.6 * hängt, -1], eigen ? still : wj);
    setz('schenkelL', 'wadeL', 'fußL', hü[0]!, eigen?.[2]?.at ?? h.hl, kipp(2), 0.12 + dreh(2), BEIN, [0.12, 0.25, 1], eigen ? still : tritt(stand.weg, 0.62));
    setz('schenkelR', 'wadeR', 'fußR', hü[1]!, eigen?.[3]?.at ?? h.hr, kipp(3), -0.12 + dreh(3), BEIN, [-0.12, 0.25, 1], eigen ? still : tritt(stand.weg, 0.12));

    // Schwanz: eigene Richtungen, darüber ein langsames Wogen zur Spitze hin
    const s = h.schwanz, spitze = new THREE.Vector3(0, 0.6, -3.4).applyMatrix4(this.b('leib0').matrix);
    const woge = lerp(1, 0.25, schlaf);
    for (let i = 0; i < SCHWANZ.teile; i++) {
      const u = (i / (SCHWANZ.teile - 1)) * 3, j = Math.min(2, Math.floor(u)), r = u - j, q = r * r * (3 - 2 * r);
      const gi = lerp(s[j * 2]!, s[j * 2 + 2]!, q) + Math.sin(zeit * 1.15 - i * 0.55) * 0.075 * i * 0.45 * woge + schreck * Math.sin(zeit * 11 - i) * 0.05;
      const st = lerp(s[j * 2 + 1]!, s[j * 2 + 3]!, q) + Math.sin(zeit * 0.83 - i * 0.4) * 0.03 * i * 0.4 * woge;
      const b = this.b(`schwanz${i}` as Knochen);
      b.position.copy(spitze);
      E.set(-st, gi, 0, 'YXZ');
      b.quaternion.setFromEuler(E);
      const dick = 1 + schreck * 0.55;
      b.scale.set(dick, dick, 1);
      spitze.add(Z.set(0, 0, SCHWANZ.schritt).applyQuaternion(b.quaternion));
      // nie durch Bank oder Rahmen; auf dem schmalen Rahmen hängt er daneben herunter
      if (!stand.schmal && spitze.y < BANK + 1.5) spitze.y = BANK + 1.5;
    }

    this.gesicht(h.miene, zeit, schreck, gier * f, nick * f + h.dreh[0] * (1 - f) * (1 - h.miene[1]), stand.schiel ?? 0, stand.kneif ?? 0);

    const legt = (i: number, x: number, y: number, z: number, breit: number, lang: number, dunkel: number) => {
      const q = this.tupfen[i]!;
      q.position.set(x, y, z);
      q.scale.set(breit, 1, lang);
      (q.material as THREE.MeshBasicMaterial).opacity = dunkel;
      q.visible = dunkel > 0.01;
    };
    const grund = (p: V3): number => (p[2] > 8.2 ? hoch : p[2] > 0 ? 0 : BANK);
    [pl, pr].forEach((p, i) => {
      const q = this.b(i ? 'pfoteR' : 'pfoteL').position, y = eigen?.[i]?.boden ?? (gang > 0.5 ? BANK : grund(p)), über = q.y - ARM.sohle - y;
      legt(i, q.x, y + 0.06, q.z + ARM.vor, 8, 9, 0.62 * smooth(4, 0, Math.abs(über)));
    });
    legt(2, K.position.x, 0.05, 3.4, 15, 11, 0.6 * smooth(11, 6.5, K.position.y) * (1 - gang) * smooth(-4, -1, K.position.z));
    const fläche = stand.schmal ? 0 : 1;
    legt(3, P[0]!.x, BANK + 0.07, P[0]!.z + 1, 27, 27, fläche * 0.66 * smooth(13, -2, P[0]!.y));
    legt(4, P[2]!.x, BANK + 0.05, P[2]!.z - 2, 24, 22, fläche * 0.5 * smooth(14, 0, P[2]!.y));

    const a = kamera ? kamera.distanceTo(this.wurzel.getWorldPosition(X)) : 0;
    this.haarGeo.instanceCount = this.fell.lagen.value = Math.min(this.höchstens, STUFEN.find(([bis]) => a < bis)![1]);
  }

  private gesicht([lid, maul, zunge, ohren]: readonly number[], zeit: number, schreck: number, gier: number, senk: number, schiel: number, kneif: number): void {
    const ki = this.b('kiefer'), zu = this.b('zunge');
    // Gebaut ist das Maul mit OFFEN; beim Gähnen geht es noch weiter auf.
    ki.rotation.x = -OFFEN - 0.1 + maul! * (OFFEN + 0.12);
    const raus = zunge! * smooth(0.02, 0.12, maul!);
    // Die Zunge ruht im offen gebauten Kiefer
    const zy = -0.92 + raus * 0.45, zz = 0.75 + raus * 2.4;
    zu.position.set(0, zy * Math.cos(OFFEN) - zz * Math.sin(OFFEN), zy * Math.sin(OFFEN) + zz * Math.cos(OFFEN));
    zu.rotation.x = OFFEN - raus * 0.3;
    zu.scale.setScalar(0.92);
    const blase = Math.sin(zeit * 0.9) * 0.5 + 0.5;
    // Geschlossen ist das Auge ein flacher, schräger Bogen, der im Fell liegt
    const schluss = smooth(0.35, 1, lid!);
    this.augen.forEach(({ ball, höhle, seite: s, mat }, i) => {
      const seite = i ? 'R' : 'L', zuck = Math.sin(zeit * 0.37 + 2) > 0.93 ? 0.03 : 0;
      höhle.position.set(s * AUGE.x, AUGE.y, lerp(AUGE.z, 4.22, schluss));
      höhle.rotation.set(0, s * lerp(0.2, 0.36, schluss), s * lerp(0.03, 0.15, schluss));
      höhle.scale.set(lerp(1, 1.24, schluss), lerp(1, 1.12, schluss), lerp(1, lerp(0.4, 0.22, kneif), schluss));
      ball.rotation.y = -höhle.rotation.y;
      this.b(`oben${seite}`).rotation.x = lerp(-0.8 - schreck * 0.3, 0.5, lid! ** 2);
      this.b(`unten${seite}`).rotation.x = lerp(0.86 + schreck * 0.28, 0.48, smooth(0, 0.75, lid!));
      mat.uniforms.uLid!.value = lid;
      mat.uniforms.uWeite!.value = clamp(0.7 + 0.12 * blase + schreck * 0.4 - lid! * 0.2);
      // Augen schauen etwas weiter als der Kopf und nach innen auf den Punkt
      (mat.uniforms.uBlick!.value as THREE.Vector2).set(clamp(gier * 0.12, -0.12, 0.12) + (i ? -0.13 : 0.13) + zuck, clamp(-senk * 0.3, -0.14, 0.08) - 0.02).lerp(NASENWÄRTS.set(-s * 0.5, -0.3), schiel);
    });
    this.lächeln.visible = maul! < 0.1;
    this.kniff.visible = kneif > 0.3;
    this.kniff.scale.y = 0.4 + 0.6 * kneif;
    for (const [i, s] of [[0, 1], [1, -1]] as const) {
      const o = this.b(s > 0 ? 'ohrL' : 'ohrR');
      const zuck = Math.max(0, Math.sin(zeit * 1.7 + i * 2.6) - 0.965) * 6 * Math.sin(zeit * 31);
      o.rotation.set(-0.06 - ohren! * 0.42, s * (0.34 + ohren! * 0.75) + zuck, -s * (0.34 + ohren! * 0.34));
    }
  }
}

function kreis(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.45, 'rgba(255,255,255,0.62)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return c;
}
