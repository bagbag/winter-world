/** Die Landschaft rund um die Stadt. Steht auch dort, wo noch kein Areal eingeschaltet ist. */
import * as THREE from 'three';
import { clamp } from '../../core/math.ts';
import { Path, meets, pose, type XZ } from '../../core/path.ts';
import { plans } from '../../regions/all-plans.ts';
import { plots } from '../../regions/all-plots.ts';
import { bridgeLink, bridgePier } from '../../regions/harzmeer/bridge.ts';
import { KANTE } from '../../regions/harzmeer/kante/masse.ts';
import { flaschenbuerste, streichholz } from '../../regions/streichholzwald/trees.ts';
import { aufNaht } from '../../regions/naehte/wald.ts';
import { kahl } from '../../regions/streichholzwald/wald.ts';
import { FEST, SCHAF } from '../../sim/traffic.ts';
import { LINK_IN, LINK_OUT, WORKSHOP, TOWN_X, TOWN_Z, heightAt, lanes, quarterOf, walk } from '../../world/layout.ts';
import { cottages, distanceTo, glows, groundAt, inSpan, landRoads, plantTable, regionAt, REGIONS, ring, ringGates, ringHere, ringSpans, type RegionKey } from '../../world/table/index.ts';
import { built, regionHeight, roadsAcross } from '../../world/terrain.ts';
import { COPPER, copperLines, copperPads, offRoad, pieces, silk, thinLines } from '../../world/table/copper.ts';
import { GOLD } from '../../world/table/ground.ts';
import { CREEK, CREEK_HALF, RIBBON, RIBBON_HALF } from '../../world/table/shapes.ts';
import { fichte, saeule, tanne } from '../flora/conifers.ts';
import type { Tree, TreeShape } from '../forest.ts';
import { Geo } from '../geo.ts';
import type { Chart, GroundMaps } from '../maps.ts';
import { layTrack, ringTrack } from '../rolling/trackwork.ts';
import { buildBooks, buildCottages, buildHalfHill, buildLandmarks } from './bodies.ts';
import { buildEdges } from './edges.ts';
import { buildBench } from './props.ts';
import { buried } from './roehren.ts';
import { buildStops } from './stops.ts';

/** Einfache Häuser stehen nur, bis die Areale ihrer Region da sind. */
const homes = cottages.filter((c) => !plans[c.region]);
/** Grundstücke mit Areal beleuchten sich selbst. Der weite Schein, der einer Region nachts ihren Ton gibt, bleibt. */
const own = plots.filter((p) => plans[p.id.split('/')[0] as RegionKey]);
const dark = (x: number, z: number): boolean => own.some((p) => p.ground.some((b) => distanceTo(b, x, z) < 4)) || cottages.some((c) => !homes.includes(c) && Math.hypot(c.x - x, c.z - z) < 4);

const KINDS = ['flaschenbuerste', 'streichholz', 'muetzenholz', 'fichte', 'saeule', 'tanne'] as const;
export const landShapes: readonly TreeShape[] = [flaschenbuerste, (g, l) => streichholz(g, l), (g, l) => streichholz(g, l, true), fichte, saeule, tanne];
/** Fußwege außerhalb der Stadt */
const legs = walk.flatMap((n) => n.links.filter((l) => l.to > n.id).flatMap((l) => l.pts.slice(1).map((b, i) => [l.pts[i]!, b] as const))).filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.01 && [a, b].some(([x, z]) => Math.abs(x) > TOWN_X || Math.abs(z) > TOWN_Z));
const onPath = (x: number, z: number): boolean => legs.some(([[ax, az], [bx, bz]]) => {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - ax - dx * t, z - az - dz * t) < 2;
});
/** Wald außerhalb der Stadt; `first` ist die Nummer der ersten Form aus `landShapes`. Grundstücke und Fußwege bleiben frei. */
export const landTrees = (first: number): Tree[] =>
  plantTable(regionHeight, built, (x, z) => plots.some((p) => p.ground.some((b) => distanceTo(b, x, z) < 1)) || (!!plans.streichholzwald && kahl(x, z)) || onPath(x, z) || aufNaht(x, z))
    .map((t) => ({ x: t.x, z: t.z, s: t.s, ry: t.ry, kind: first + KINDS.indexOf(t.kind) }));
/** Ein Streichholz trägt keinen Schnee, den man abschütteln könnte. */
export const istHolz = (t: Tree, first: number): boolean => ['streichholz', 'muetzenholz'].includes(KINDS[t.kind - first]!);

/** Bodenarten, Gleisbett und Landstraßen */
export function paintLand(c: Chart): void {
  const color = new THREE.Color();
  c.land(0.5, (x, z) => {
    const g = groundAt(x, z, heightAt(x, z), built);
    return g.cover > 0 ? { color: color.setRGB(g.r, g.g, g.b, THREE.SRGBColorSpace), cover: g.cover } : null;
  });
  const along = (p: { readonly n: number; readonly xs: ArrayLike<number>; readonly zs: ArrayLike<number> }, on: (x: number, z: number) => boolean, draw: (line: XZ[]) => void) => {
    let line: XZ[] = [];
    for (let k = 0; k < p.n + 2; k += 2) {
      if (k < p.n && on(p.xs[k]!, p.zs[k]!)) line.push([p.xs[k]!, p.zs[k]!]);
      else {
        if (line.length > 1) draw(line);
        line = [];
      }
    }
  };
  if (built.has('klemmenau')) {
    // Für die Ferne als Farbe, für die Nähe als scharfe Form
    const gold = new THREE.Color(GOLD);
    for (const l of copperLines) c.band(l, COPPER.half * 2, gold).band(l, COPPER.half * 2, 'kupfer');
    for (const l of thinLines) c.band(l, COPPER.thin * 2, gold).band(l, COPPER.thin * 2, 'kupfer');
    for (const [x, z] of copperPads) {
      c.dot(x, z, COPPER.pad, gold).dot(x, z, COPPER.pad, 'kupfer');
      if (offRoad([x, z])) c.dot(x, z, COPPER.hole, 'strich');
    }
    for (const l of silk) c.band(l, 0.17, 'strich');
  }
  if (built.has('buecherkuppen')) c.band(RIBBON, RIBBON_HALF * 2, 'kupfer');
  if (built.has('wollweiden')) for (const l of pieces(CREEK, offRoad)) c.band(l, CREEK_HALF * 2, 'strich');
  along(ring, (x, z) => ringHere(built, x, z) && inSpan(x, z)?.kind !== 'brücke' && !buried(x, z), (l) => c.band(l, 3.6, 'kies'));
  for (const l of [LINK_IN, LINK_OUT]) c.band(Array.from(l.path.xs, (x, i): XZ => [x, l.path.zs[i]!]), 3.4, 'kies');
  landRoads.forEach((r, i) => {
    if (!r.pencil) along(roadsAcross[i]!, (x, z) => built.has(regionAt(x, z)), (l) => c.band(l, 4.2, 'straße'));
  });
  // Wo Wagen abbiegen, ist die Ecke mit befestigt.
  for (const { conn, land, path } of lanes) if (conn && land) along(path, (x, z) => built.has(regionAt(x, z)), (l) => c.band(l, 2.6, 'straße'));
  for (const { lane, s, lat } of [...FEST, ...SCHAF]) {
    const from = lane.path.at(s - 2.4, pose(), lat), to = lane.path.at(s + 2.4, pose(), lat);
    if (built.has(regionAt(from.x, from.z))) c.band([[from.x, from.z], [to.x, to.z]], 3, 'straße');
  }
  // Fußwege, wo ihre Region ihnen einen Belag gibt. Als Farbe im Boden folgen sie jedem Gelände.
  for (const [a, b] of legs) {
    const key = regionAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), trail = plans[key]?.trail;
    if (trail && built.has(key)) {
      c.band([a, b], trail.width, new THREE.Color(trail.color));
      for (const l of pieces([a, b], (q) => offRoad(q, 2.2))) c.band(l, trail.width, 'strich');
    }
  }
  // Zebrastreifen, wo ein Fußweg eine Landstraße quert. An Bahnübergängen liegen schon Bohlen.
  for (const [a, b] of legs) for (const r of landRoads) if (!r.pencil) for (const { sb, x, z } of meets(new Path([a, b], false, Math.hypot(b[0] - a[0], b[1] - a[1])), r.path)) {
    if (ringGates.some((g) => Math.hypot(g.x - x, g.z - z) < 5)) continue;
    const { dx, dz } = r.path.at(sb, pose());
    for (let k = -2; k <= 2; k++) c.band([[x - dz * k * 0.8 - dx * 0.72, z + dx * k * 0.8 - dz * 0.72], [x - dz * k * 0.8 + dx * 0.72, z + dx * k * 0.8 + dz * 0.72]], 0.48, 'strich');
  }
}

/** Alles Feste, samt den Schnittkanten zum Ausschnitt aus `edgeCut` */
export function landBodies(): Geo {
  const g = new Geo();
  buildEdges(g, regionHeight, built, [...(plans.harzmeer ? KANTE.map(([x0, x1]) => ({ z: TOWN_Z, x0, x1, y0: -99, y1: 99 })) : []), { z: TOWN_Z, x0: WORKSHOP.x0, x1: WORKSHOP.wingX, y0: WORKSHOP.y0, y1: WORKSHOP.wingY }, { z: TOWN_Z, x0: WORKSHOP.wingX, x1: WORKSHOP.x1, y0: WORKSHOP.y0, y1: WORKSHOP.y1 }]);
  if (built.has('buecherkuppen')) buildBooks(g);
  if (built.has('vorlaeufig')) buildHalfHill(g, regionHeight);
  const o = pose();
  layTrack({ at: (s, out) => void ring.at(s, out), from: 0, to: ring.len, ...ringTrack, skip: (s) => (ring.at(s, o), !ringHere(built, o.x, o.z)) }, g, 31, -1);
  buildCottages(g, regionHeight, built, homes);
  buildLandmarks(g, regionHeight, built, new Set(plans.streichholzwald ? ['schachtel'] : []));
  for (const { key } of REGIONS) if (key !== 'stadt' && !built.has(key)) buildBench(g, key);
  if (built.has('harzmeer') && !plans.harzmeer) bridge(g);
  buildStops(g);
  return g;
}
/** Bis das Areal sie baut, steht die Zollstockbrücke hier in ihrer groben Form: Sonst schwebte der Ring über dem Meer. */
function bridge(g: Geo): void {
  const { x0, x1, z } = ringSpans.find((s) => s.kind === 'brücke')!;
  for (let x = x0 + 10; x < x1; x += 20) {
    g.at(x, 0, z, 0, () => bridgeLink(x / 20).base(g));
    if (x + 10 < x1) g.at(x + 10, 0, z, 0, () => bridgePier.base(g));
  }
}

export function landLights(maps: GroundMaps): void {
  for (const l of glows) if (built.has(l.region) && (l.r >= 20 || !dark(l.x, l.z))) maps.add(l.x, l.z, l.r, l.color, quarterOf(l.region), l.power);
}
