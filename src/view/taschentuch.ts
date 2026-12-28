import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smooth } from '../core/math.ts';
import { NEST, TUCH } from '../regions/harzmeer/kante/masse.ts';
import { katzeImFilm, type Katze } from '../regions/klemmenau/katzenwarte/index.ts';
import type { World } from '../sim/world.ts';
import { abzug } from './kopie.ts';
import { SEA } from '../world/table/shapes.ts';

const NU = 36, NV = 27;
/** `a` von −1 bis 1 quer, `b` von 0 oben bis 1 unten. Ursprung ist der Halt der Regie. */
type Form = (a: number, b: number) => readonly [x: number, y: number, z: number];

/** Über der Schnauze, Ursprung wie der Kopf. `halt` 0 liegt nur auf, 1 von zwei Pfoten gefasst; `blas` 1 Trööööt, negativ angesaugt */
const anDerNase = (t: number, halt: number, blas: number, wild: number): Form => (a, b) => {
  const auf = Math.max(0, blas), sog = Math.max(0, -blas), k = Math.abs(a);
  // Auf Höhe der Pfoten gerafft, darunter fächert es auf
  const eng = 1 - halt * 0.2 * Math.exp(-(((b - 0.42) / 0.2) ** 2)), weit = 1 + auf * 1.5 * Math.max(0, b - 0.5), x = a * 3 * eng * weit;
  const unten = Math.max(0, b - 0.45) / 0.55, flattern = wild * auf * unten * (0.7 * Math.sin(t * 38 - b * 9 + a * 2) + 0.3 * Math.sin(t * 27 + a * 7));
  const bausch = auf * (1.1 * Math.exp(-(((b - 0.45) / 0.22) ** 2)) * (1 - k * k) + 1.9 * unten ** 1.3), falten = halt * 0.16 * Math.cos(a * 13) * Math.min(1, b * 2.4);
  return [x, 0.05 - 0.75 * a * a - b * 4.5 + auf * unten * (1.35 + wild * 0.5 * Math.sin(t * 38 - a * 6)), 7.6 - 0.24 * Math.min(9, x * x) * (1 - 0.55 * unten) - sog * 0.35 * (1 - k) * Math.exp(-(((b - 0.35) / 0.2) ** 2)) + falten + bausch + flattern - unten * 0.5 * (1 - auf)];
};
/** Hoch vor dem Mast der Nussschale, Ursprung wie das Boot, Bug nach +z. Darunter bleibt Platz: Man sieht von vorn, wer steuert. Unter die Brücke passt es so nicht. */
const alsSegel = (t: number, wild: number): Form => (a, b) => {
  const rund = (1 - a * a) ** 0.7 * Math.sin(Math.PI * (0.06 + b * 0.88)) ** 0.8, w = 2.3 + 0.4 * Math.sin(b * Math.PI);
  return [a * w, 5.95 - b * 3.45 + 0.35 * (1 - a * a) * (1 - b) - 0.1 * a * a * (1 - b), 1 + (1.9 + 0.08 * Math.sin(t * 5)) * rund + wild * 0.05 * Math.sin(t * 9 + a * 5 + b * 3) * b];
};
/** Leinen vom Segel zum Boot: Ecke (a, b) → Mastspitze, Bordwand */
const LEINEN = [[-1, 0, 0, 3.7, 0.62], [1, 0, 0, 3.7, 0.62], [-1, 1, -1.45, 1, 1.4], [1, 1, 1.45, 1, 1.4]] as const;
/** Im Wind, Ursprung in der Mitte: zwei Wellen laufen hindurch, oben voran */
const imWind = (t: number, wild: number): Form => (a, b) => {
  const s = b - 0.5;
  return [a * 3 * (1 - 0.08 * Math.sin(t * 5 + b * 4)), -s * 3.4 + 0.45 * Math.sin(a * 2.2 + t * 6 * wild), -s * 2.6 + 0.55 * Math.sin(b * 6 - t * 9 * wild) + 0.35 * Math.sin(a * 3 + t * 7 * wild)];
};
const mische = (f: Form, g: Form, u: number): Form => (u <= 0 ? f : u >= 1 ? g : (a, b) => {
  const p = f(a, b), q = g(a, b);
  return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
});

/** Weiß, an jeder Kante ein breiter und ein schmaler blauer Streifen, die sich in den Ecken kreuzen */
function stoff(): THREE.CanvasTexture {
  const c = document.createElement('canvas'), W = (c.width = 768), H = (c.height = 576), g = c.getContext('2d')!;
  g.fillStyle = '#efebe0';
  g.fillRect(0, 0, W, H);
  g.fillStyle = `#${TUCH.blau.toString(16).padStart(6, '0')}`;
  g.globalAlpha = 0.86;
  for (const [ab, breit] of TUCH.streifen) {
    const a = ab * H, b = breit * H;
    for (const y of [a, H - a - b]) g.fillRect(0, y, W, b);
    for (const x of [a, W - a - b]) g.fillRect(x, 0, b, H);
  }
  const t = abzug(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Sechs Arme mit Ästchen, als ein Netz */
function flocke(): THREE.BufferGeometry {
  const teile: THREE.BufferGeometry[] = [], stab = (l: number, r: number, y: number, dreh: number, arm: number) =>
    teile.push(new THREE.CapsuleGeometry(r, l, 2, 5).translate(0, l / 2, 0).rotateZ(dreh).translate(0, y, 0).rotateZ((arm * Math.PI) / 3));
  for (let i = 0; i < 6; i++) {
    stab(0.85, 0.055, 0, 0, i);
    for (const s of [-1, 1]) stab(0.26, 0.042, 0.42, s * 0.95, i), stab(0.16, 0.036, 0.66, s * 0.95, i);
  }
  return mergeGeometries(teile);
}
const hell = (emissive: number, stark: number) => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive, emissiveIntensity: stark, roughness: 0.6 });
/** Sekunden, die der Nieser bis ans andere Ufer braucht, 180 weit */
export const WIND = 8;
const WEHT = 1100, FLECKEN = 320, streu = (i: number, k: number): number => {
  const q = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return q - Math.floor(q);
};
type Netze = { readonly tuch: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>; readonly leinen: THREE.InstancedMesh; readonly flocke: THREE.Mesh; readonly staub: THREE.InstancedMesh; readonly wind: THREE.InstancedMesh };

/**
 * Was zum Schnupfen der Katze gehört und durch die Welt reist: das Taschentuch der Maus, die Flocke auf der Nase, der Schneestaub vom Nieser.
 * Die Regie führt das Tuch als Ding `tuch`. `haltung` am Halt: `segel`, `nase` oder, was das Nest zeichnet (`kante/mausfilm.ts`). `unterwegs`: `zum Segel`, vom Nest her, oder `zur Nase`, vom Boot her.
 */
export class Taschentuch {
  /** Für das Tuch, solange es an nichts hängt */
  readonly group = new THREE.Group();
  private readonly cat: Katze;
  /** Schon vor dem Film da, aber unsichtbar: So ist ihr Shader mit den anderen übersetzt. Alles Übrige hier teilt sich Shader mit der Welt. */
  private readonly flocke = new THREE.Mesh(flocke(), hell(0xbfd8ff, 0.35));
  /** Erst im Film gebaut */
  private netze: Netze | null = null;
  private readonly ziel = new THREE.Quaternion();
  private readonly ort = new THREE.Vector3();
  private readonly auf = new THREE.Vector3();
  constructor(cat: Katze) {
    this.cat = cat;
    const f = this.flocke;
    f.visible = false;
    f.position.set(0.14, -0.74, 7.08);
    f.rotation.set(-0.3, 0.1, 0.2);
    f.scale.setScalar(0.8);
    cat.nase.add(f);
  }
  private baue(): Netze {
    const map = stoff();
    const tuch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, NU, NV), new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.95, emissive: 0xffffff, emissiveMap: map }));
    tuch.castShadow = tuch.receiveShadow = true;
    const f = this.flocke, staub = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), hell(0xdfeaff, 0.45), FLECKEN);
    const leinen = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 5), new THREE.MeshStandardMaterial({ color: 0xd8c49a, roughness: 1 }), LEINEN.length);
    leinen.frustumCulled = false;
    this.group.add(leinen);
    const wind = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), hell(0xdfeaff, 0.45), WEHT);
    this.group.add(wind);
    tuch.frustumCulled = staub.frustumCulled = wind.frustumCulled = false;
    this.cat.nase.add(staub);
    return { tuch, leinen, flocke: f, staub, wind };
  }
  /** Nach der Katze: Was an ihr hängt, braucht ihren Kopf. */
  update(w: World, ruhig: boolean): void {
    const k = katzeImFilm(w, ruhig), l = w.regie.lage('tuch');
    if (!k && !l) {
      if (this.netze) for (const m of Object.values(this.netze)) m.visible = false;
      return;
    }
    const { tuch, leinen, flocke: f, staub, wind } = (this.netze ??= this.baue()), t = w.time, wild = ruhig ? 0.3 : 1;
    f.visible = !!k?.flocke;
    this.stäube(staub, k?.staub ?? null);
    this.wehe(wind, k, ruhig);
    this.wehtHerein(wind, w);
    this.saugt(wind, w);
    tuch.visible = !!l && (!l.da || l.haltung === 'segel' || l.haltung === 'nase');
    leinen.visible = !!l?.da && l.haltung === 'segel';
    if (!l || !tuch.visible) return;
    // Das Segel stünde zwischen Sonne und Swantje.
    tuch.castShadow = l.haltung !== 'segel';
    // Vor ihrem Gesicht ist es dunkler als auf dem Meer. Dort und auf dem Flug dahin soll es trotzdem weiß sein.
    tuch.material.emissiveIntensity = l.haltung === 'nase' ? 0.18 : l.haltung === 'zur Nase' ? 0.04 + 0.16 * smooth(0, 0.2, l.u) : 0.04;
    if (l.da && l.haltung === 'nase') {
      if (!k) throw new Error('Ohne Katze keine Nase für das Tuch');
      if (tuch.parent !== this.cat.nase) this.cat.nase.add(tuch);
      tuch.position.set(0, 0, 0);
      tuch.quaternion.identity();
      return this.forme(tuch, anDerNase(t, k.halt, k.blas, wild));
    }
    if (tuch.parent !== this.group) this.group.add(tuch);
    tuch.position.set(l.x, l.y, l.z);
    tuch.quaternion.setFromAxisAngle(HOCH, l.ry);
    if (l.da) {
      const f = alsSegel(t, wild);
      leinen.position.copy(tuch.position);
      leinen.quaternion.copy(tuch.quaternion);
      LEINEN.forEach(([a, b, x, y, z], i) => {
        this.ort.set(...f(a, b));
        this.auf.set(x, y, z).sub(this.ort);
        const lang = this.auf.length();
        leinen.setMatrixAt(i, this.m.compose(this.ort.addScaledVector(this.auf, 0.5), this.ziel.setFromUnitVectors(HOCH, this.auf.normalize()), this.auf.set(1, lang, 1)));
      });
      leinen.instanceMatrix.needsUpdate = true;
      return this.forme(tuch, f);
    }
    // Löst sich aus der Form, die es hatte, und legt sich am Ende in die nächste.
    const los = smooth(0, 0.18, l.u), an = smooth(0.8, 1, l.u), zurNase = l.haltung === 'zur Nase', segel = alsSegel(t, wild), frei = imWind(t, wild);
    if (zurNase && an > 0) {
      const { nase } = this.cat;
      nase.updateWorldMatrix(true, false);
      nase.matrixWorld.decompose(this.ort, this.ziel, this.auf);
      tuch.position.lerp(this.ort, an);
      tuch.quaternion.slerp(this.ziel, an);
    }
    this.forme(tuch, mische(zurNase ? mische(segel, frei, los) : frei, zurNase ? anDerNase(t, 0, 0, wild) : segel, an));
  }
  private forme(m: Netze['tuch'], f: Form): void {
    const p = m.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let j = 0, i = 0; j <= NV; j++) for (let q = 0; q <= NU; q++, i++) p.setXYZ(i, ...f((q / NU) * 2 - 1, j / NV));
    p.needsUpdate = true;
    m.geometry.computeVertexNormals();
  }
  private readonly m = new THREE.Matrix4();
  /** Der Wind vom Nieser: Schneegestöber läuft als breite Welle dicht über dem Meer davon, von ihr aus nach vorn. */
  private wehe(wind: THREE.InstancedMesh, k: ReturnType<typeof katzeImFilm>, ruhig: boolean): void {
    const t = k?.staub ?? null;
    wind.visible = !!k && t !== null && t > 0.1 && t < WIND + 1;
    if (!wind.visible) return;
    const [x, y, z] = k!.at, s = Math.sin(k!.ry), c = Math.cos(k!.ry);
    for (let i = 0; i < WEHT; i++) {
      // Vorn dicht, dahinter ein dünner Schweif
      const da = Math.max(0, t! - 0.1 - 1.1 * streu(i, 6) ** 2), u = da / WIND, vor = 6 + 174 * u, quer = (streu(i, 7) * 2 - 1) * (3 + 26 * Math.min(1, vor / 70));
      const hoch = Math.max(15 - vor * 0.62, MEER - y + 0.3 + 3.2 * streu(i, 8) ** 2 + (ruhig ? 0 : 0.5 * Math.sin(da * 6 + i))), groß = da && u < 1 ? (0.05 + 0.13 * streu(i, 9) ** 3) * smooth(0, 0.06, u) * (1 - smooth(0.8, 1, u)) : 0;
      wind.setMatrixAt(i, this.m.makeScale(groß, groß, groß).setPosition(x + quer * c + vor * s, y + hoch, z - quer * s + vor * c));
    }
    wind.instanceMatrix.needsUpdate = true;
  }
  /** Was vom Nieser am anderen Ufer ankommt: Flocken wehen ins Nest und wecken die Maus. */
  private wehtHerein(wind: THREE.InstancedMesh, w: World): void {
    const l = w.regie.lage('nachbarin'), t = l && l.haltung === 'geweckt' ? w.time - l.seit : -1;
    if (t < 0 || t > 3.2) return;
    wind.visible = true;
    for (let i = 0; i < WEHT; i++) {
      const s = (t - 1.1 * streu(i, 6)) / (0.9 + 0.6 * streu(i, 7)), u = smooth(0, 1, s), groß = i < 420 && s > 0 && s < 1.25 ? (0.03 + 0.07 * streu(i, 9) ** 2) * smooth(0, 0.1, s) * (1 - smooth(0.95, 1.25, s)) : 0;
      const quer = (streu(i, 8) * 2 - 1) * 4.4, hoch = 0.4 + streu(i, 5) * 2.3 + 0.35 * Math.sin(s * 7 + i);
      wind.setMatrixAt(i, this.m.makeScale(groß, groß, groß).setPosition(NEST[0] + quer + 5 * (1 - u), NEST[1] + hoch + 1.2 * (1 - u), NEST[2] + 14 - 13.4 * u));
    }
    wind.instanceMatrix.needsUpdate = true;
  }
  /** Sie holt Luft, und alles ringsum zieht es ihr ins Maul. */
  private saugt(wind: THREE.InstancedMesh, w: World): void {
    const l = w.regie.lage('katze'), t = l && l.haltung === 'holt Luft' ? w.time - l.seit : -1;
    if (t < 0.9) return;
    wind.visible = true;
    this.cat.nase.updateWorldMatrix(true, false);
    const stark = smooth(0.9, 2, t);
    for (let i = 0; i < WEHT; i++) {
      const s = (t * (0.55 + 0.25 * streu(i, 6)) + streu(i, 7)) % 1, u = s * s, a = streu(i, 8) * Math.PI * 2 + u * 2.2, r = (3 + 8 * streu(i, 5)) * (1 - u) ** 1.2, groß = i < 260 ? (0.05 + 0.08 * streu(i, 9) ** 2) * stark * smooth(0, 0.2, s) * (1 - smooth(0.9, 1, s)) : 0;
      this.ort.set(MAUL[0] + Math.cos(a) * r, MAUL[1] + Math.sin(a) * r, MAUL[2] + 17 * (1 - u)).applyMatrix4(this.cat.nase.matrixWorld);
      wind.setMatrixAt(i, this.m.makeScale(groß, groß, groß).setPosition(this.ort));
    }
    wind.instanceMatrix.needsUpdate = true;
  }
  /** Schnee, den der Nieser vor sich her bläst, `t` Sekunden danach */
  private stäube(staub: THREE.InstancedMesh, t: number | null): void {
    staub.visible = t !== null && t > 0 && t < 1.4;
    if (!staub.visible) return;
    for (let i = 0; i < FLECKEN; i++) {
      const s = Math.max(0, t! - streu(i, 1) * 0.12), a = streu(i, 2) * Math.PI * 2, weg = (1 - Math.exp(-s * 5)) * (7 + 9 * streu(i, 4)), r = weg * (0.19 + 0.56 * streu(i, 3)), groß = s && (0.035 + 0.1 * streu(i, 5) ** 3) * (1 - smooth(0.6, 1.25, s));
      staub.setMatrixAt(i, this.m.makeScale(groß, groß, groß).setPosition(Math.cos(a) * r, -1.6 + Math.sin(a) * r * 0.75 - s * s * 1.5, 7 + weg * 0.9));
    }
    staub.instanceMatrix.needsUpdate = true;
  }
}
/** Mitte ihres offenen Mauls, vom Kopf aus */
const MAUL = [0, -3.6, 4.2] as const;
const MEER = SEA.level, HOCH = new THREE.Vector3(0, 1, 0);
