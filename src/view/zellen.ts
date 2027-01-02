import * as THREE from 'three';
import { anfang, bewerte, bild, ecken, folge, imBild, kleinsterWerfer, leineImBild, reihe, type Folge, type Keyed } from './fein.ts';
import { Baker, type Geo } from './geo.ts';
import { kastenBei } from './huelle.ts';
import { ablegen, packen } from './kopie.ts';
import { Strecken, Streckennetz } from './strecken.ts';

/**
 * Ein Netz aus Zellen: Alles Feste, in Kacheln wie in Arealen und im Zimmer. Gezeichnet werden nur Zellen, die zu sehen sind oder ins Bild schatten, und zwar in einem Aufruf.
 */

/** Ecken, ab denen eine Zelle in Viertel zerfällt, und deren kleinste Breite. Kleinere sparten Dreiecke, aber jedes Stück kostet Rechenzeit (`docs/qualitaet.md`). */
const VOLL = 36000, ENG = 10;
/** Was größer ist, und alle Leinen, hat eigene Zellen. Von weit her ist nur das zu sehen, und dann genügen wenige Stücke. */
const GROSS = 0.7;
/** Nur die kleinsten Zellen haben eine `folge`, die größeren ihre Viertel. */
export type Zelle = { readonly box: THREE.Box3; folge: Folge | null; readonly kinder: readonly Zelle[] };
const BOX = new THREE.Box3(), MID = new THREE.Vector3(), STRECKE = { ab: 0, bis: 0 };

/** Teilt geordnete Teile nach ihrem Ort in Viertel, solange es viele sind. Die Ordnung bleibt, und Nachbarn folgen aufeinander. */
function* zerlege(teile: readonly Keyed[], x0: number, x1: number, z0: number, z1: number, bissen: number, kleinste: [Zelle, readonly Keyed[]][]): Generator<boolean, Zelle> {
  const kinder: Zelle[] = [], zelle: Zelle = { box: new THREE.Box3(), folge: null, kinder };
  if (Math.max(x1 - x0, z1 - z0) < ENG * 2 || teile.reduce((n, { p }) => n + p.shape.getAttribute('position').count, 0) <= VOLL) return kleinste.push([zelle, teile]), zelle;
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, viertel: Keyed[][] = [[], [], [], []];
  for (let i = 0; i < teile.length; i++) {
    const q = teile[i]!, m = kastenBei(q.p.shape, q.p.at, BOX).getCenter(MID);
    viertel[(m.x > mx ? 1 : 0) + (m.z > mz ? 2 : 0)]!.push(q);
    if (i % bissen === bissen - 1) yield false;
  }
  for (const [k, v] of viertel.entries()) if (v.length) kinder.push(yield* zerlege(v, k % 2 ? mx : x0, k % 2 ? x1 : mx, k > 1 ? mz : z0, k > 1 ? z1 : mz, bissen, kleinste));
  return zelle;
}
/** Weitet den Kasten um die Ecken `pos[ab … bis]`. */
function weite({ min, max }: THREE.Box3, pos: ArrayLike<number>, ab: number, bis: number): void {
  let { x: x0, y: y0, z: z0 } = min, { x: x1, y: y1, z: z1 } = max;
  for (let i = ab; i < bis; i += 3) {
    x0 = Math.min(x0, pos[i]!);
    y0 = Math.min(y0, pos[i + 1]!);
    z0 = Math.min(z0, pos[i + 2]!);
    x1 = Math.max(x1, pos[i]!);
    y1 = Math.max(y1, pos[i + 1]!);
    z1 = Math.max(z1, pos[i + 2]!);
  }
  min.set(x0, y0, z0);
  max.set(x1, y1, z1);
}
/** Verschmilzt geordnete Teile (`reihe`) zu einem Netz aus Zellen. `schmal`: siehe `Baker`. Hält nach jeweils `bissen` Teilen inne. */
export function* zellennetz(sorted: readonly Keyed[], schmal: boolean, bissen = Infinity): Generator<boolean, { readonly form: THREE.BufferGeometry; readonly zelle: Zelle; /** In der Ordnung der Liste */ readonly teile: readonly Keyed[]; /** Wo im Netz die Ecken jedes Teils beginnen */ readonly erste: Uint32Array }> {
  const alles = new THREE.Box3(), kleinste: [Zelle, readonly Keyed[]][] = [];
  for (let i = 0; i < sorted.length; i++) {
    const { p } = sorted[i]!;
    alles.union(kastenBei(p.shape, p.at, BOX));
    if (i % bissen === bissen - 1) yield false;
  }
  yield false;
  const klein = sorted.findIndex((q) => !q.leine && q.key <= GROSS), kinder: Zelle[] = [], zelle: Zelle = { box: new THREE.Box3(), folge: null, kinder };
  for (const l of klein > 0 ? [sorted.slice(0, klein), sorted.slice(klein)] : [sorted]) kinder.push(yield* zerlege(l, alles.min.x, alles.max.x, alles.min.z, alles.max.z, bissen, kleinste));
  const baker = new Baker(kleinste.flatMap(([, teile]) => teile.map((q) => q.p)), schmal, true);
  yield false;
  while (!baker.step(bissen * 8)) yield false;
  yield false;
  const form = baker.geometry(), pos = form.getAttribute('position').array;
  let liste = 0, teil = 0, i = 0;
  for (const [z, teile] of kleinste) {
    z.folge = folge(teile, liste);
    liste = z.folge.ends[teile.length - 1] ?? liste;
    teil += teile.length;
    for (const ende = (baker.erste[teil] ?? pos.length / 3) * 3; i < ende; ) {
      weite(z.box, pos, i, (i = Math.min(ende, i + bissen * 96)));
      if (i < ende) yield false;
    }
  }
  const umfasse = (z: Zelle): THREE.Box3 => z.kinder.reduce((b, k) => b.union(umfasse(k)), z.box);
  form.boundingBox = umfasse(zelle).clone();
  // Aus dem Kasten statt aus allen Ecken: spart beim Nachreichen den zweiten Durchlauf.
  form.boundingSphere = zelle.box.getBoundingSphere(new THREE.Sphere());
  return { form, zelle, teile: kleinste.flatMap(([, t]) => t), erste: baker.erste };
}
/** Leinen ab `leine`, alles andere ab `size` */
function nimm(f: Folge, leine: number, size: number, out: Strecken): void {
  STRECKE.ab = anfang(f, leine);
  STRECKE.bis = ecken(f, size);
  // Metall zeichnet nur ab Vielfachen von vier Byte, sonst schreibt es die Liste um. Ein Dreieck mehr ist billiger.
  if (STRECKE.ab % 2 && STRECKE.bis > STRECKE.ab) STRECKE.ab -= 3;
  out.nimmt(STRECKE);
}
/** Sammelt, was das laufende Bild oder sein Schatten von der Zelle braucht. `drin`: Sie liegt ganz im Bild, dann fragt darunter niemand mehr. */
function sammle(z: Zelle, schatten: boolean, out: Strecken, leine: number, size: number, drin: boolean, lage?: THREE.Matrix4): void {
  if (!drin) {
    const { view, sonne } = bild, box = lage ? BOX.copy(z.box).applyMatrix4(lage) : z.box;
    if (!(schatten ? sonne?.trifftKasten(box) ?? true : view!.seiten.kasten(box))) return;
    drin = !schatten && z.kinder.length > 0 && view!.seiten.umfasstKasten(box);
  }
  if (z.folge) nimm(z.folge, leine, size, out);
  for (const k of z.kinder) sammle(k, schatten, out, leine, size, drin, lage);
}
/**
 * Stellt zusammen, was davon zu zeichnen ist: Teile ab `punkte` Bildpunkten, bei 0 alle, und keins unter `mindestens`. `lage`: wo das Netz steht, wenn es sich bewegt. false: nichts
 * Wie klein etwas sein darf, misst für alle Zellen derselbe Abstand `d`. Von jeder Zelle aus gemessen, fehlte manchem Haus über der Stadt das Fachwerk.
 */
export function wähleZellen(z: Zelle, schatten: boolean, out: Strecken, d: number, punkte: number, mindestens = 0, lage?: THREE.Matrix4): boolean {
  out.leere();
  sammle(z, schatten, out, Math.max(leineImBild(d), mindestens), Math.max(imBild(d, punkte), mindestens), false, lage);
  return out.n > 0;
}
/** Alle Teile ab `size` */
export function nimmGroße(z: Zelle, size: number, out: Strecken): void {
  if (z.folge) nimm(z.folge, size, size, out);
  for (const k of z.kinder) nimmGroße(k, size, out);
}
/**
 * Kleinkram eines Areals mit eigenem Netz nach derselben Regel: größte Teile zuerst, gezeichnet wird nur, was groß genug ist.
 * Ohne Schatten, dafür ist er zu fein. `immer`: Größeres, das auf den höheren Stufen vollständig bleibt; es darf Schatten werfen.
 */
export function graded(g: Geo, material: THREE.Material, receive = true, immer = false): THREE.Mesh {
  const gang = zellennetz(bewerte(g.parts).sort(reihe), false);
  let r = gang.next();
  while (!r.done) r = gang.next();
  const { form, zelle } = r.value, { count, array: { BYTES_PER_ELEMENT: bytes } } = form.index!, im = new Strecken(bytes), schatten = new Strecken(bytes), mesh = new Streckennetz(ablegen(packen(form)), material);
  mesh.receiveShadow = receive;
  mesh.castShadow = immer;
  mesh.teile(im, schatten);
  for (const s of [im, schatten]) s.nimmt({ ab: 0, bis: count });
  // three fragt je Durchgang, ob etwas davon zu sehen ist. Ohne Bühne (Aufwärmen) bleibt alles ganz.
  mesh.intersectsFrustum = (f) => {
    if (!bild.view) return true;
    const s = bild.sonne?.istLicht(f) ?? false, punkte = immer ? bild.fein.ganz : bild.fein.teile, d = punkte ? BOX.copy(zelle.box).applyMatrix4(mesh.matrixWorld).distanceToPoint(bild.view.pos) : 0;
    return wähleZellen(zelle, s, s ? schatten : im, d, punkte, s ? kleinsterWerfer() : 0, mesh.matrixWorld);
  };
  return mesh;
}
