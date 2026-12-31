import * as THREE from 'three';
import { QUALITY } from './engine.ts';
import type { Part } from './geo.ts';
import type { SunShadow } from './shadows.ts';
import type { View } from './view.ts';

/**
 * Wie fein eine Qualitätsstufe zeichnet; die Werte stehen in `QUALITY`. Alles gilt je Bild und darf jederzeit wechseln.
 * `ganz` ist auf 0 aus: Dann bleibt jedes Teil, das nicht ohnehin nach `teile` geht.
 * Was zu sehen ist, wirft auch Schatten. Eine eigene Grenze nach Schattenpunkten ließe beim Zoomen mit einem Schlag viele verschwinden, denn deren Größe springt in Stufen.
 */
export type Fein = {
  /** Kleinstes Teil in Bildpunkten: Unbewegtes und Kleinkram. In der Entfernung `weit` ist es doppelt so groß, näher kaum größer: Aus der Totale zählt ein Balken am Haus nicht, über der Stadt schon. */
  readonly teile: number;
  readonly weit: number;
  /** Kleinste Leine in Bildpunkten, ohne `weit`. An Seilen hängt etwas, Lücken darin sähe man: 0 zeichnet jede. */
  readonly leinen: number;
  /** Dasselbe für Teile, die sonst immer vollständig bleiben: Bewegtes und große feste Netze. Kacheln zählen dann auch ab ihrem eigenen Rand. */
  readonly ganz: number;
  /** Gelände: erlaubter Fehler und kleinste Masche in Bildpunkten */
  readonly boden: number;
  readonly masche: number;
};
/** Das laufende Bild. `Stage` stellt es ein, gelesen wird es erst beim Zeichnen. Ohne Bühne (Tests, Aufwärmen) bleibt alles ganz. */
export const bild: { view: View | null; sonne: SunShadow | null; fein: Fein } = { view: null, sonne: null, fein: QUALITY.mittel.fein };

/**
 * Teile einer Form: Größe und letzte Ecke im Netz. Vorn stehen die `leinen` Leinen von der dünnsten zur dicksten, dahinter alles andere vom größten zum kleinsten.
 * So bleibt, was zu zeichnen ist, ein Stück am Stück (`anfang` bis `ecken`), obwohl für Leinen eine eigene Grenze gilt.
 */
export type Folge = { readonly keys: Float32Array; readonly ends: Uint32Array; readonly leinen: number };
export type Keyed = { readonly p: Part; readonly key: number; readonly leine: boolean };

/** Fester, bei jedem Start gleicher Streuwert je Bauteil */
const scatter = (i: number): number => {
  const h = Math.imul(i ^ (i >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 12)) >>> 0) / 4294967296;
};
/** Größe eines Teils, um ±25 % gestreut: Aus einem Zaun verschwindet eine Latte nach der anderen, nie der ganze Zaun. Leuchtendes bleibt länger, es strahlt über seinen Bildpunkt hinaus. */
export const bewerte = (parts: readonly Part[], seed = 0): Keyed[] => {
  const leinen = findeLeinen(parts);
  return parts.map((p, i) => ({ p, key: p.size * (1 + Math.abs(p.glow) * 0.8) * (0.75 + 0.5 * scatter(seed + i + 1)), leine: leinen.has(p) }));
};
export const reihe = (a: Keyed, b: Keyed): number => (a.leine !== b.leine ? (a.leine ? -1 : 1) : a.leine ? a.key - b.key : b.key - a.key);

/** Dicker ist kein Seil mehr, kürzer sind es Haken, Bügel und Ringe. Ab `LANG` mal so lang wie dick gilt auch ein einzelnes Stück als Leine. */
const DICK = 0.8, KURZ = 3, LANG = 40;
/** Seile, Leinen und Girlanden: dünn und rund, sehr lang oder aus gleichen Stücken, die Ende an Ende ohne scharfen Knick weiterlaufen; sie dürfen sich um gut ihre halbe Dicke überlappen. */
function findeLeinen(parts: readonly Part[]): Set<Part> {
  const out = new Set<Part>(), lang = new Map<Part, number>(), nach = new Map<Part, Part[]>(), enden = new Map<string, { p: Part; at: THREE.Vector3; d: THREE.Vector3 }[]>();
  for (const p of parts) {
    if (p.size > DICK) continue;
    if (!p.shape.boundingBox) p.shape.computeBoundingBox();
    const b = p.shape.boundingBox!, e = p.at.elements, l = [0, 1, 2].map((k) => (b.max.getComponent(k) - b.min.getComponent(k)) * Math.hypot(e[k * 4]!, e[k * 4 + 1]!, e[k * 4 + 2]!));
    const long = Math.max(...l), k = l.indexOf(long);
    if (long < p.size * 1.05 || Math.min(...l) < p.size * 0.6) continue;
    if (long > p.size * LANG) out.add(p);
    lang.set(p, long);
    nach.set(p, []);
    const mid = b.getCenter(new THREE.Vector3()).applyMatrix4(p.at), d = new THREE.Vector3(e[k * 4]!, e[k * 4 + 1]!, e[k * 4 + 2]!).normalize();
    for (const s of [-1, 1]) {
      const at = mid.clone().addScaledVector(d, (s * long) / 2), own = { p, at, d: d.clone().multiplyScalar(s) }, nah = p.size * 0.6;
      // Zellen der Weite 1: Was in Reichweite liegt, steckt in höchstens acht davon.
      for (let x = Math.floor(at.x - nah); x <= Math.floor(at.x + nah); x++)
        for (let y = Math.floor(at.y - nah); y <= Math.floor(at.y + nah); y++)
          for (let z = Math.floor(at.z - nah); z <= Math.floor(at.z + nah); z++)
            for (const o of enden.get(`${x}/${y}/${z}`) ?? [])
              if (o.d.dot(own.d) < -0.5 && o.at.distanceTo(at) <= nah && Math.abs(o.p.size - p.size) < p.size * 0.1 && o.p.r === p.r && o.p.g === p.g && o.p.b === p.b) nach.get(p)!.push(o.p), nach.get(o.p)!.push(p);
      const k = `${Math.floor(at.x)}/${Math.floor(at.y)}/${Math.floor(at.z)}`;
      enden.get(k)?.push(own) ?? enden.set(k, [own]);
    }
  }
  // Jede Kette einmal ablaufen und messen
  const da = new Set<Part>();
  for (const p of nach.keys()) {
    if (da.has(p) || !nach.get(p)!.length) continue;
    const kette = [p];
    da.add(p);
    for (const q of kette) for (const o of nach.get(q)!) if (!da.has(o)) da.add(o), kette.push(o);
    if (kette.reduce((n, q) => n + lang.get(q)!, 0) >= KURZ) for (const q of kette) out.add(q);
  }
  return out;
}
export const folge = (sorted: readonly Keyed[]): Folge => {
  const ends = new Uint32Array(sorted.length);
  let n = 0;
  sorted.forEach((q, k) => (ends[k] = n += q.p.shape.getAttribute('position').count));
  return { keys: Float32Array.from(sorted, (q) => q.key), ends, leinen: sorted.filter((q) => q.leine).length };
};
/** Bauteile einer einzelnen Form ordnen */
export function ordnen(parts: readonly Part[]): { readonly parts: Part[]; readonly folge: Folge } {
  const sorted = bewerte(parts).sort(reihe);
  return { parts: sorted.map((q) => q.p), folge: folge(sorted) };
}
/** Hier beginnen die Leinen, die dicker als `size` sind. */
export function anfang({ keys, ends, leinen }: Folge, size: number): number {
  let i = 0;
  while (i < leinen && keys[i]! <= size) i++;
  return i ? ends[i - 1]! : 0;
}
/** Hier enden die übrigen Teile, die größer als `size` sind. */
export function ecken({ keys, ends, leinen }: Folge, size: number): number {
  let lo = leinen, hi = keys.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (keys[m]! > size) lo = m + 1;
    else hi = m;
  }
  return lo ? ends[lo - 1]! : 0;
}
/** Kleinste Größe in Welteinheiten, die in diesem Abstand noch gezeichnet wird, und dasselbe für Leinen */
export const imBild = (d: number, punkte: number): number => d * (bild.view?.px ?? 0) * punkte * (1 + (d / bild.fein.weit) ** 2);
export const leineImBild = (d: number): number => d * (bild.view?.px ?? 0) * bild.fein.leinen;

/** Was `BatchedMesh` vor jedem Zeichnen zusammenstellt. three gibt es nicht nach außen. */
type Liste = { _visibilityChanged: boolean; _multiDrawCount: number; readonly _multiDrawStarts: Int32Array; readonly _multiDrawCounts: Int32Array; readonly _indirectTexture: THREE.DataTexture };
/** Von welcher bis zu welcher Ecke ein Teil gezeichnet wird */
export type Strecke = { ab: number; bis: number };
export const GANZ: Strecke = { ab: 0, bis: Infinity }, NICHTS: Strecke = { ab: 0, bis: 0 };
const STRECKE: Strecke = { ab: 0, bis: 0 };
/**
 * Fragt vor jedem Zeichnen eines Sammelnetzes, welche Ecken jedes Teil wirklich braucht, im Bild und im Schatten getrennt.
 * Ersetzt die eigene Sichtprüfung von three, die im Schatten nur den Lichtkasten kennt.
 */
export function sieben(b: THREE.BatchedMesh, braucht: (i: number, schatten: boolean) => Strecke): void {
  const l = b as unknown as Liste;
  if (!(l._multiDrawCounts instanceof Int32Array && l._multiDrawStarts instanceof Int32Array && l._indirectTexture)) throw new Error('BatchedMesh von three hat sich geändert, siehe fein.ts');
  const siebe = (schatten: boolean): void => {
    if (!bild.view) return;
    const { _multiDrawStarts: starts, _multiDrawCounts: counts } = l, wer = l._indirectTexture.image.data as Uint32Array, bytes = b.geometry.index?.array.BYTES_PER_ELEMENT ?? 1;
    let n = 0;
    for (let k = 0; k < l._multiDrawCount; k++) {
      const i = wer[k]!, { ab, bis } = braucht(i, schatten), c = Math.min(counts[k]!, bis) - ab;
      if (c <= 0) continue;
      starts[n] = starts[k]! + ab * bytes;
      counts[n] = c;
      wer[n++] = i;
    }
    l._multiDrawCount = n;
  };
  b.perObjectFrustumCulled = b.sortObjects = false;
  const { onBeforeRender, onBeforeShadow } = THREE.BatchedMesh.prototype;
  b.onBeforeRender = (...a) => {
    // Sonst nähme three die gesiebte Liste des letzten Durchgangs.
    l._visibilityChanged = true;
    onBeforeRender.apply(b, a);
    siebe(false);
  };
  b.onBeforeShadow = (...a) => {
    l._visibilityChanged = true;
    onBeforeShadow.apply(b, a);
    siebe(true);
  };
}
const LAGE = new THREE.Matrix4(), BALL = new THREE.Sphere(), BOX = new THREE.Box3();
/** Sammelnetz, dessen Teile an ihrer Lage stehen: Was weder zu sehen ist noch ins Bild schattet, entfällt. Mit `formen` (je Form, nach Kennung) entfällt nach `ganz` auch zu Kleines darin. */
export function sammelnetz(b: THREE.BatchedMesh, formen?: readonly Folge[]): void {
  sieben(b, (i, schatten) => {
    const { view, sonne, fein } = bild, id = b.getGeometryIdAt(i);
    b.getMatrixAt(i, LAGE);
    b.getBoundingSphereAt(id, BALL)!.applyMatrix4(LAGE).applyMatrix4(b.matrixWorld);
    if (schatten ? sonne && !sonne.trifft(BALL) : !view!.frustum.intersectsSphere(BALL)) return NICHTS;
    const f = fein.ganz ? formen?.[id] : undefined;
    if (!f) return GANZ;
    const d = Math.max(0, BALL.distanceToPoint(view!.pos)), size = imBild(d, fein.ganz), leine = leineImBild(d), k = LAGE.getMaxScaleOnAxis();
    STRECKE.ab = anfang(f, leine / k);
    STRECKE.bis = ecken(f, size / k);
    return STRECKE;
  });
}
/**
 * Einzelnes Netz aus geordneten Teilen; ohne `f` bleibt es immer vollständig. `immer`: nur auf den höheren Stufen vollständig.
 * Geprüft wird mit dem Kasten: three nimmt die Kugel, und die einer langen Wand reicht durch das halbe Zimmer.
 */
export function gestuft(mesh: THREE.Mesh, f: Folge | null, immer = false): void {
  const { geometry: g } = mesh, all = g.index?.count ?? g.getAttribute('position').count;
  const zeichne = (schatten: boolean): void => {
    const { view, sonne, fein } = bild, punkte = immer ? fein.ganz : fein.teile;
    if (!view) return;
    BOX.copy(g.boundingBox!).applyMatrix4(mesh.matrixWorld);
    const da = schatten ? (sonne?.trifftKasten(BOX) ?? true) : view.frustum.intersectsBox(BOX), d = f && punkte ? BOX.distanceToPoint(view.pos) : 0, size = imBild(d, punkte), leine = leineImBild(d);
    const ab = f && da ? anfang(f, leine) : 0;
    g.setDrawRange(ab, !da ? 0 : f ? ecken(f, size) - ab : all);
  };
  mesh.onBeforeRender = () => zeichne(false);
  mesh.onBeforeShadow = () => zeichne(true);
}
