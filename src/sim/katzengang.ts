import { damp } from '../core/math.ts';
import { pose, type Path } from '../core/path.ts';
import { perWorld } from '../core/per-world.ts';
import { RAHMEN } from '../world/fundstuecke.ts';
import { ANFANG, AN, BAHN, BEBT, DAUER, ENDE, RUMPF, SPRUNG, pfote, stelle, type Tritt } from '../regions/klemmenau/katzenwarte/tischgang.ts';
import { lanes, type Lane } from '../world/lanes.ts';
import { ring } from '../world/table/network.ts';
import { brakeWay, type LineVehicle } from './line.ts';
import type { World } from './world.ts';

/**
 * Wie die Welt Platz macht, wenn die Katze über den Tisch geht (Auftritt `tischgang`).
 *
 * Alles hier folgt allein daraus, wo sie gerade ist. Nichts wird gesperrt und später wieder freigegeben: Endet ihr Auftritt,
 * gleich warum, ist jeder Weg im selben Augenblick wieder frei.
 */
const SCHRITT = 0.1;
/** Wann ihre Schultern die Stelle `s` der Bahn erreichen */
export const zeitBei = (() => {
  const t = Array.from({ length: Math.ceil(DAUER / SCHRITT) + 1 }, (_, i) => stelle(i * SCHRITT));
  return (s: number): number => { const i = t.findIndex((q) => q >= s); return i < 0 ? AN : i * SCHRITT; };
})();
/** So weit vor den Schultern beginnt ihr Platz, so weit hinter der Hüfte endet er, und so breit ist er nach jeder Seite. */
export const VORAUS = 8, DAHINTER = 5;
const BREIT = 5.6;
type Stück = { readonly a: number; readonly b: number; /** Ihr Weg davor und dahinter, in Sekunden ihres Auftritts */ readonly kommt: number; readonly fort: number };
/** Wo ein Gleis oder eine Spur unter ihrer Bahn hindurchführt */
function kreuzt(weg: Path): readonly Stück[] {
  const out: Stück[] = [], p = pose();
  let a = -1, von = 0, bis = 0;
  for (let s = 0; s <= weg.len + 1; s += 0.5) {
    weg.at(Math.min(s, weg.len), p);
    const n = s <= weg.len && Math.abs(p.x - 285) < 105 && p.z > 60 ? BAHN.nearest(p.x, p.z) : null;
    if (n && n.d < BREIT && n.s > ANFANG - RUMPF && n.s < ENDE) {
      if (a < 0) a = s, von = bis = n.s;
      von = Math.min(von, n.s);
      bis = Math.max(bis, n.s);
    } else if (a >= 0) {
      out.push({ a, b: s, kommt: zeitBei(von - VORAUS), fort: zeitBei(bis + RUMPF + DAHINTER) });
      a = -1;
    }
  }
  return out;
}
let gleise: readonly Stück[] | null = null, straßen: ReadonlyMap<Lane, readonly Stück[]> | null = null;
export const ringstellen = (): readonly Stück[] => (gleise ??= kreuzt(ring));
export const spurstellen = (): ReadonlyMap<Lane, readonly Stück[]> => (straßen ??= new Map(lanes.map((l) => [l, l.land ? kreuzt(l.path) : []] as const).filter(([, k]) => k.length)));

/** Sekunden seit Beginn ihres Spaziergangs, -1 ohne ihn */
export const gang = (w: World): number => (w.events.auftritt?.was === 'tischgang' ? w.events.auftritt.t : -1);

/** So viele Sekunden vor ihr hält ein Zug und ein Auto. Reichlich, damit alle sanft bremsen und man sie warten sieht */
const ZUG = 26, AUTO = 14;
/** Wie weit die Spitze eines Ringzugs vor ihr noch darf. Wer nicht mehr sanft anhalten kann, ist lange vor ihr hinüber. `ahead`: Weg der Spitze bis zu einer Stelle des Rings */
export function zugHält(w: World, v: LineVehicle, ahead: (s: number) => number): number {
  const t = gang(w);
  let frei = Infinity;
  if (t < 0) return frei;
  for (const { a, kommt, fort } of ringstellen()) {
    if (t < kommt - ZUG || t > fort) continue;
    const d = ahead(a) - 3;
    // Der Zug bremst erst nach dieser Frage, deshalb das kleine Spiel.
    if (d >= brakeWay(v.v) - 0.5) frei = Math.min(frei, Math.max(0, d));
  }
  return frei;
}
/** Wie weit ein Auto noch darf, dessen Spitze auf `l` bei `s` ist, negativ davor. `v` ist sein Tempo. */
export function autoHält(w: World, l: Lane, s: number, v: number): number {
  const t = gang(w), stellen = t < 0 ? undefined : spurstellen().get(l);
  let frei = Infinity;
  for (const { a, kommt, fort } of stellen ?? []) {
    if (t < kommt - AUTO || t > fort) continue;
    const d = a - 1.2 - s;
    if (d >= (v * v) / 10 - 0.05) frei = Math.min(frei, Math.max(0, d));
  }
  return frei;
}
/** Steckt ein Auto schon auf ihrem Stück Straße, fährt es dort noch heraus. `spuren`: seine Spuren und wie weit sein Bug darauf ist */
export const steckt = (spuren: Iterable<readonly [Lane, number]>, len: number): boolean => [...spuren].some(([l, s]) => !!spurstellen().get(l)?.some(({ a, b }) => s > a + 0.5 && s - len < b));
/** Aus einer Bucht unter ihr fährt gerade niemand los. */
export function wartetInDerBucht(w: World, l: Lane): boolean {
  const t = gang(w);
  return t >= 0 && !!spurstellen().get(l)?.some(({ kommt, fort }) => t > kommt - AUTO && t < fort);
}

/** Ginge sie jetzt los: Müsste dann ein Zug auf sie warten, und wäre ein Auto in der Kehre? */
export function wartetWer(w: World): boolean {
  const zug = w.ring.trains.some(({ line, v }) => v.state === 'fährt' && ringstellen().some(({ a, kommt, fort }) => {
    const d = (w.ring.freitag?.train === v ? w.ring.freitag.ahead('ring', a) : line.ahead(v, a)) - 3, t = d / v.vmax;
    return d > 0 && t > Math.max(3, kommt - ZUG + 6) && t < fort - 6;
  }));
  return zug && w.traffic.cars.some((c) => c.lane.land && KEHRE.test(c.lane.edge.id) && (c.parked || c.v > 0.5));
}
const KEHRE = /südost$/;

/** Steht gleich vor ihr noch ein Zug oder fährt dort ein Auto, bleibt sie stehen und lässt ihm die Zeit. Geparkte Autos stören sie nicht, sie steigt darüber. */
function versperrt(w: World, t: number): boolean {
  for (const { a, b, kommt, fort } of ringstellen()) {
    if (t < kommt - 1.4 || t > kommt || t > fort) continue;
    for (const { line, v } of w.ring.trains) for (let i = 0; i < v.cars.length; i++) {
      line.carPose(v, i, q);
      const n = ring.nearest(q.x, q.z);
      if (n.d < 1 && n.s + v.cars[i]!.len / 2 > a && n.s - v.cars[i]!.len / 2 < b) return true;
    }
  }
  for (const [l, stellen] of spurstellen()) for (const { a, b, kommt } of stellen) {
    if (t < kommt - 1.4 || t > kommt) continue;
    if (w.traffic.cars.some((c) => !c.parked && c.lane === l && c.s > a && c.s - c.len < b)) return true;
  }
  return false;
}
const q = { ...pose(), dy: 0 };
/** Länger als das wartet sie auf niemanden: Dann hat er sich festgefahren, und sie steigt darüber. */
const GEDULD = 60;
type Spur = Tritt & { /** `w.time`, als die Pfote aufkam */ readonly zeit: number };
const stand = perWorld('katzengang', () => ({ tempo: 1, wartet: 0, fuß: [-1, -1, -1, -1], spuren: [] as Spur[] }));
/** So viele Abdrücke hinterlässt ein Spaziergang höchstens. */
export const TRITTE = 88;
/** Abdrücke ihrer Pfoten in der Landschaft, auch nachdem sie fort ist. Nichts davon wird gespeichert. */
export const spuren = (w: World): readonly Spur[] => stand(w).spuren;
/** Einmal je Schritt, solange sie geht: merkt sich, wo eine Pfote neu aufkommt. */
export function tritt(w: World): void {
  const s = stand(w), t = gang(w);
  if (t < LANDET) {
    if (t < 1) s.fuß.fill(-1), (s.spuren.length = 0);
    return;
  }
  for (let i = 0; i < 4; i++) {
    const p = pfote(i, stelle(t));
    if (p.hub > 0) s.fuß[i] = -1;
    else if (s.fuß[i]! < 0) {
      s.fuß[i] = 1;
      if (p.y > RAHMEN + 1) s.spuren.push({ x: p.x, y: p.y, z: p.z, ry: p.ry, zeit: w.time });
    }
  }
}
const LANDET = BEBT + SPRUNG;
/** Tempo ihrer Uhr, 1 oder langsamer. Einmal je Schritt fragen. */
export function gangtempo(w: World, dt: number): number {
  const s = stand(w), t = gang(w);
  if (t <= 0) s.tempo = 1;
  const voll = versperrt(w, t), hält = voll && s.wartet < GEDULD;
  s.wartet = voll ? s.wartet + dt : 0;
  return (s.tempo = damp(s.tempo, hält ? 0 : 1, 7, dt));
}
