import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Path, XZ } from '../src/core/path.ts';
import { plans } from '../src/regions/all-plans.ts';
import type { Block, Content } from '../src/regions/contract.ts';
import { World } from '../src/sim/world.ts';
import { LINK_IN, LINK_OUT, floorAt, heightAt, houses, poi, railMain, railTown, roads, walk } from '../src/world/layout.ts';
import { inSpan, landRoads, ring } from '../src/world/table/index.ts';

/**
 * Alles, was in einem Plan eine Grundfläche hat, gegen Wege, Plätze der Leute, Straßen und Gleise. Neues findet die Prüfung von selbst.
 * Laternen, Bäume und Kleinkram stehen in keinem Plan, sie prüft jedes Land selbst.
 */
/** Zwischen den Arealen ist Platz. Darin wird es eng, da genügt, dass niemand anstößt (wie `clear` in sim/meet.ts). */
const LAND = 0.65, ENG = 0.35, STRASSE = 2.7, GLEIS = 2;
/** Bahnsteige und Rampen reichen nah an den Zug. Wagen sind 0,86 je Seite breit. */
const RAMPE = 0.75, KANTE = 1;
/** So weit vor seiner Tür darf ein Weg das eigene Haus berühren, so weit um seinen Sitz jemand die Bank. */
const TÜR = 2.5, SITZ = 1.2;

type Ding = { readonly wo: string; readonly b: Block; readonly türen: readonly XZ[] };
type Punkt = { readonly art: 'Weg' | 'Platz' | 'Straße' | 'Gleis'; readonly name: string; readonly x: number; readonly z: number; /** Platz, zu dem der Weg führt */ readonly platz?: XZ; readonly sitzt?: boolean };

/**
 * raum: Leute der Region gehen hinein oder hinauf. sitz: gehört zum Platz, sonst bleibt sie frei. rand: man steht dicht davor, aber nicht darin.
 * rund: Die Ecken der Grundfläche sind leer, gemessen wird am Kreis. ring: Der Zug fährt hindurch.
 */
type Grund = 'raum' | 'sitz' | 'rand' | 'rund' | 'ring';
/** Mitte des Dings, Grund, was dort steht. Rückt es weg, wird neu geprüft. */
const AUSNAHMEN: readonly (readonly [x: number, z: number, grund: Grund, was: string])[] = [
  [-12, 41.6, 'raum', 'Bahnhofshalle'], [9.6, -16.2, 'sitz', 'Bank um die Linde'], [-74.8, -36.5, 'rand', 'Mauer am Feuer der Burgruine'], [105.3, -2.4, 'rand', 'Tresen der Skihütte'],
  [279.6, 138.8, 'sitz', 'Tribüne am Rathaus'],
  [215, 20, 'sitz', 'Bank am Fuß der großen Spule'], [352, 32, 'raum', 'Schutzraum der Katzenwarte'], [373.6, 33.4, 'rand', 'Gabentisch, davor die Bank'],
  [292.6, -142.4, 'sitz', 'überdachte Haltebank Glutwinkel'], [308, -178, 'rand', 'Großer Ofen, davor die Wärmebank'], [313.3, -152.9, 'raum', 'Trichter, unter dem der Sandwagen steht'], [282, -169.4, 'raum', 'Schmiede'],
  [-244.6, -31.2, 'sitz', 'Bank im Streichholzbriefchen'], [-232.5, -32.1, 'sitz', 'Ladekran, an dessen Fuß man kurbelt'],
  [-190, 122, 'raum', 'Mühle Ritsch'], [-175, 126.4, 'raum', 'Mühle Ratsch'], [-157.2, 124.4, 'raum', 'Mühle Rutsch'], [-253.1, 187.6, 'rand', 'Zählrahmen für die Schafe'],
  [-238, 124, 'raum', 'Spinnerei'], [-231, 125.5, 'rand', 'Wand am Spinnrad und an der Rampe'], [-226.7, 124.7, 'raum', 'Laderampe'], [-244.7, 124.3, 'raum', 'Färbeküche'], [-230, 138.5, 'rund', 'Dorfbrunnen'],
  [65, -137, 'raum', 'Packraum'], [103.7, -133.8, 'raum', 'Kaue'], [31, -158, 'raum', 'Werkstatt der Bahn'], [-11.2, -117.7, 'raum', 'Rasthaus in der Kanne'], [-40, -180, 'raum', 'Berghütte'], [30, -130, 'rund', 'Brunnen'],
  [54.7, 205, 'rund', 'Haufen am Leuchtturm'],
  [-261.8, -158.7, 'raum', 'Papiermühle'], [-245.6, -187.5, 'raum', 'Papierflieger als Dach auf Bleistiften'], [-165, -154.7, 'ring', 'Buchtunnel'],
  [-224, -165, 'raum', 'Druckerei'], [-230.5, -165, 'raum', 'Redaktion'], [-281.1, -141.5, 'raum', 'Lesesaal'],
];

/** Abstand eines Punkts von einer Grundfläche, 0 innen */
const abstand = ({ x, z, ry, w, d }: Block, px: number, pz: number): number => {
  const c = Math.cos(ry), s = Math.sin(ry), a = (px - x) * c - (pz - z) * s, b = (px - x) * s + (pz - z) * c;
  return Math.hypot(Math.max(0, Math.abs(a) - w / 2), Math.max(0, Math.abs(b) - d / 2));
};
const nah = (a: XZ, x: number, z: number, r: number): boolean => Math.hypot(a[0] - x, a[1] - z) < r;

const ding = (wo: string, b: Block): Ding => ({ wo, b, türen: houses.filter((h) => abstand(b, h.x, h.z) === 0).map((h) => h.door) });
/** Hoch über dem Boden: Leute und Züge kommen darunter durch, etwa unter dem Kragenknopf. Was wirklich hineinragt, misst freiraum.test.ts. */
const dach = (b: Block): boolean => b.base !== undefined && b.base - floorAt(b.x, b.z) >= 4;
const dinge: readonly Ding[] = [
  ...houses.map((h) => ding(h.key, { x: h.x, z: h.z, ry: h.ry, w: h.w, d: h.d, top: 4, solid: true })),
  ...Object.values(plans).flatMap((p) => [[p.key, p] as const, ...(Object.entries(p.districts) as [string, Content][])]).flatMap(([wo, c]) => (c.blocks ?? []).filter((b) => !dach(b)).map((b) => ding(wo, b))),
];

/** Punkte alle 0,2 entlang einer Linie */
function* linie(l: readonly XZ[]): Generator<XZ> {
  for (let i = 1; i < l.length; i++) {
    const [ax, az] = l[i - 1]!, [bx, bz] = l[i]!, n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2));
    for (let k = 0; k <= n; k++) yield [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n];
  }
}
function sammeln(): Punkt[] {
  const out: Punkt[] = [], name = new Map(Object.entries(poi).map(([k, i]) => [i, k]));
  for (const n of walk) for (const l of n.links) if (l.to > n.id) for (const [x, z] of linie(l.pts)) out.push({ art: 'Weg', name: `${name.get(n.id) ?? n.id} nach ${name.get(l.to) ?? l.to}`, x, z });
  for (const { offer, nodes } of new World().people.visits.rooms.values()) for (const s of typeof offer.room === 'number' ? [] : offer.room) {
    const erst = s.via?.[0] ?? s.at, ab = nodes.map((i) => walk[i]!).reduce((a, b) => (Math.hypot(a.x - erst[0], a.z - erst[1]) <= Math.hypot(b.x - erst[0], b.z - erst[1]) ? a : b));
    for (const [x, z] of linie([[ab.x, ab.z], ...(s.via ?? []), s.at])) out.push({ art: 'Platz', name: offer.id, x, z, platz: s.at, sitzt: !!s.lift || s.sitz !== undefined || offer.pose === 'sitz' || offer.kind === 'sitzen' });
  }
  const bahn = (art: 'Straße' | 'Gleis', was: string, p: Path): void => { for (let i = 0; i < p.n; i++) if (p !== ring || !inSpan(p.xs[i]!, p.zs[i]!)) out.push({ art, name: was, x: p.xs[i]!, z: p.zs[i]! }); };
  for (const { id, path } of [...roads, ...landRoads]) bahn('Straße', id, path);
  bahn('Gleis', 'Ring', ring);
  bahn('Gleis', 'Stadtgleis', railMain);
  bahn('Gleis', 'Lokalgleis', railTown);
  bahn('Gleis', 'Nordbogen', LINK_IN.path);
  bahn('Gleis', 'Südbogen', LINK_OUT.path);
  return out;
}
/** Punkte in Feldern, damit jedes Ding nur seine Umgebung ansieht */
const FELD = 16, felder = new Map<string, Punkt[]>();
for (const p of sammeln()) {
  const k = `${Math.floor(p.x / FELD)} ${Math.floor(p.z / FELD)}`, f = felder.get(k);
  if (f) f.push(p); else felder.set(k, [p]);
}

/** Was zu nah steht, je Ding und Weg einmal an der engsten Stelle. `genutzt` sammelt die Ausnahmen, die gebraucht wurden. */
function funde(liste: readonly Ding[], genutzt = new Set<number>()): string[] {
  const out = new Map<string, readonly [number, string]>();
  for (const { wo, b, türen } of liste) {
    const r = Math.hypot(b.w, b.d) / 2 + 3, land = wo in plans && wo !== 'stadt', fuß = b.base ?? heightAt(b.x, b.z), frei = AUSNAHMEN.findIndex(([x, z]) => nah([x, z], b.x, b.z, 0.6)), grund = AUSNAHMEN[frei]?.[2];
    const erlaubt = (p: Punkt, d: number, min: number): boolean => {
      if (p.art === 'Straße') return false;
      if (p.art === 'Gleis') return grund === 'ring';
      if (grund === 'rund') return Math.hypot(p.x - b.x, p.z - b.z) - Math.max(b.w, b.d) / 2 >= min;
      if (grund === 'rand') return p.art === 'Platz' && d > 0.15;
      if (grund === 'sitz') return !!p.platz && nah(p.platz, p.x, p.z, SITZ);
      // Die Stadt nennt ihre Wegpunkte ohne Region.
      return grund === 'raum' && (wo.startsWith('stadt/') || p.name.startsWith(wo.split('/')[0]!));
    };
    for (let i = Math.floor((b.x - r) / FELD); i <= Math.floor((b.x + r) / FELD); i++) for (let k = Math.floor((b.z - r) / FELD); k <= Math.floor((b.z + r) / FELD); k++) for (const p of felder.get(`${i} ${k}`) ?? []) {
      const fahrt = p.art === 'Straße' || p.art === 'Gleis';
      if (!fahrt && !b.solid) continue;
      const min = p.art === 'Straße' ? STRASSE : p.art === 'Gleis' ? (b.top <= RAMPE ? KANTE : GLEIS) : p.art === 'Weg' && land ? LAND : ENG, d = abstand(b, p.x, p.z);
      if (d >= min - 0.001) continue;
      if (!fahrt) {
        if (türen.some((t) => nah(t, p.x, p.z, TÜR))) continue;
        // Darauf oder darunter geht man frei.
        const boden = floorAt(p.x, p.z);
        if (boden >= fuß + b.top - 0.4 || boden + 2 <= fuß) continue;
        if (p.platz && p.sitzt && b.top < 1.6 && nah(p.platz, p.x, p.z, SITZ)) continue;
      }
      if (erlaubt(p, d, min)) { genutzt.add(frei); continue; }
      const key = `${wo} ${b.x} ${b.z} ${p.art} ${p.name}`;
      if (d < (out.get(key)?.[0] ?? Infinity)) out.set(key, [d, `${wo}, Ding bei ${b.x.toFixed(1)}/${b.z.toFixed(1)}: ${d.toFixed(2)} statt ${min} neben ${p.art} ${p.name} bei ${p.x.toFixed(1)}/${p.z.toFixed(1)}`]);
    }
  }
  return [...out.values()].map(([, text]) => text);
}

test('Nichts steht auf Wegen, Plätzen, Straßen oder Gleisen', () => {
  const genutzt = new Set<number>();
  assert.deepEqual(funde(dinge, genutzt), []);
  assert.deepEqual(AUSNAHMEN.filter((_, i) => !genutzt.has(i)).map(([x, z, , was]) => `${was} bei ${x}/${z}`), [], 'Diese Ausnahmen braucht niemand mehr');
});

test('Die Prüfung schlägt an', () => {
  const kiste = (wo: string, [x, z]: XZ): string[] => funde([ding(wo, { x, z, ry: 0.3, w: 1, d: 1, top: 1, solid: true })]);
  const mitte = (l: readonly XZ[]): XZ => [(l[0]![0] + l[1]![0]) / 2, (l[0]![1] + l[1]![1]) / 2], auf = (p: Path): XZ => [p.xs[p.n >> 1]!, p.zs[p.n >> 1]!];
  const hobel = walk[poi['streichholzwald:hobel']!]!, steht = [...felder.values()].flat().find((p) => p.platz && !p.sitzt)!;
  assert.ok(kiste('glutwinkel', mitte(hobel.links[0]!.pts)).some((f) => f.includes('Weg streichholzwald')));
  assert.ok(kiste('glutwinkel', auf(ring)).some((f) => f.includes('Gleis Ring')));
  assert.ok(kiste('glutwinkel', auf(landRoads[0]!.path)).some((f) => f.includes('Straße wald')));
  assert.ok(kiste('glutwinkel', steht.platz!).some((f) => f.includes(`Platz ${steht.name}`)));
});
