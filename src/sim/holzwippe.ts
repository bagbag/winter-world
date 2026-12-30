import { lerp, smooth } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { floorAt } from '../world/layout.ts';
import { hölzer, landWald } from '../world/wald.ts';
import { FUSS, KRAN, LEINE, MITTE, NEU, SPITZE, halte, hinten, luft, richtung, zurStrecke, type Glut, type Platz } from './holzplatz.ts';
import { begehbar } from './loeschen/wege.ts';

/*
 * Die Wippe stellt ein neues Holz ohne Kran auf: ein Brett über einer Garnrolle, die Rolle auf einem Schneehaufen. Das Holz liegt mit dem Fuß über
 * dem Loch auf dem kurzen Ende, der Kopf im Schnee. Drückt man das kurze Ende hinunter, geht der Kopf hoch, und der Fuß kommt genau ins Loch: Er
 * bleibt immer über dem Loch, das Holz rutscht dafür auf dem Brett. Hier steht nur, wo sie Platz hat und wie sie liegt. Reine Rechnung.
 */
/** Vom Loch bis zur Rolle, vom Brett über der Rolle bis zu seinem kurzen und seinem langen Ende */
export const WEG = 1.31, KURZ = 1.6, LANG = 4.8;
/** Dicke des Bretts, halbe Dicke eines Holzes, Halbmesser der Rolle, und so hoch liegt das Brett über dem Loch */
export const DICKE = 0.1, HALB = 0.235, ROLLE = 0.45;
const HOCH = 1.3;
/** So weit hinter der Rolle stützt ein zweiter Haufen das lange Ende. */
export const STÜTZE = 4.35;
/** So weit außen an der Stange fassen die beiden an, so weit hinter dem Loch stehen die an den Seilen, und hier sind die Seile fest. */
export const GRIFFE = 0.74, SEIL = 3.9;
/** Gemessen wird vom Loch aus: `d` zum Kopf hin, `q` nach rechts davon. */
export type Wippe = {
  readonly i: number; /** Dorthin zeigt der liegende Kopf. */ readonly dir: number; /** Auf dieser Seite steht der Schlitten: 1 oder -1 */ readonly seite: 1 | -1; /** Auflage auf der Rolle */ readonly y: number;
  /** Neigung am Anfang (Kopf im Schnee), wenn das kurze Ende den Boden berührt, und wenn der Fuß unten im Loch steht */ readonly unten: number; readonly auf: number; readonly sitzt: number;
  readonly haufen: readonly [number, number]; readonly seile: readonly [XZ, XZ]; readonly luft: number;
};
export const punkt = (v: Wippe, d: number, q: number): XZ => { const h = hölzer()[v.i]!, s = Math.sin(v.dir), c = Math.cos(v.dir); return [h.x + s * d + c * q, h.z + c * d - s * q]; };
const fußY = (y: number, dick: number, w: number): number => y + dick / Math.cos(w) - WEG * Math.tan(w);
const achse = (i: number): number => DICKE + HALB * hölzer()[i]!.s;
/** So hoch ist der Fuß, wenn das Holz so geneigt ist. Tiefer als bis zum Grund des Lochs geht es nicht. */
export const fußBei = (v: Wippe, w: number): number => { const h = hölzer()[v.i]!; return w >= v.sitzt ? h.y + FUSS * h.hoch : fußY(v.y, achse(v.i), w); };
/** Nullstelle von f zwischen a und b, f(a) > 0 > f(b) oder umgekehrt */
const löst = (a: number, b: number, f: (x: number) => number): number => { const s = Math.sign(f(a)); for (let n = 0; n < 30; n++) { const m = (a + b) / 2; if (Math.sign(f(m)) === s) a = m; else b = m; } return (a + b) / 2; };
/** Die Wippe an diesem Loch mit dem Kopf nach `dir`. null: Der Boden ist dafür zu schief. */
function legt(i: number, dir: number, seite: 1 | -1): Omit<Wippe, 'seile' | 'luft'> | null {
  const h = hölzer()[i]!, s = Math.sin(dir), c = Math.cos(dir), boden = (d: number): number => floorAt(h.x + s * d, h.z + c * d), y = h.y + HOCH, dick = achse(i), lang = (SPITZE - FUSS) * h.hoch;
  const unten = löst(-0.5, 0.2, (w) => fußY(y, dick, w) + Math.sin(w) * lang - boden(lang) - 0.22 * h.s), auf = löst(0.3, 1.3, (w) => y - Math.sin(w) * KURZ - boden(WEG - Math.cos(w) * KURZ) - 0.06), sitzt = löst(auf, 1.35, (w) => fußY(y, dick, w) - h.y - FUSS * h.hoch);
  const haufen = [y - 2 * ROLLE - boden(WEG), y + Math.sin(unten) * STÜTZE - boden(WEG + STÜTZE)] as const;
  if (unten > -0.06 || unten < -0.27 || auf < 0.7 || auf > 1.12 || haufen[0] < 0.18 || haufen[0] > 0.75 || haufen[1] < 0.12 || haufen[1] > 1) return null;
  return { i, dir, seite, y, unten, auf, sitzt, haufen };
}
/** Bäume mit Zweigen brauchen mehr Platz als ein Holz. */
const äste = (x: number, z: number): readonly { readonly x: number; readonly z: number; readonly s: number }[] => landWald().filter((b) => b.kind !== 'streichholz' && b.kind !== 'muetzenholz' && Math.hypot(b.x - x, b.z - z) < 16);
/** Fuß und Kopf auf dem Weg vom Schlitten herüber. Erst geht es zur Seite, dann dreht es sich. */
function drüber(last: readonly [XZ, XZ], h: { readonly x: number; readonly z: number }, von: number, um: number, u: number, hoch: number): [XZ, XZ] {
  const r = (SPITZE - FUSS) * hoch, m = r / 2, e = von + um * dreht(u), nach = von + um, mx = lerp((last[0][0] + last[1][0]) / 2, h.x + Math.sin(nach) * m, u), mz = lerp((last[0][1] + last[1][1]) / 2, h.z + Math.cos(nach) * m, u);
  return [[mx - Math.sin(e) * m, mz - Math.cos(e) * m], [mx + Math.sin(e) * m, mz + Math.cos(e) * m]];
}
/** So weit hat es sich auf dem Weg herüber schon gedreht. */
export const dreht = (u: number): number => smooth(0.15, 0.95, u);
/** Die Halte rings um das Holz, dazu solche, bei denen er noch ein Stück daran vorbeizieht: Dann liegt die Ladung neben dem Loch und nicht davor. */
function* vorbei(i: number, spur: readonly XZ[], glut?: Glut): Generator<{ readonly l: readonly XZ[]; readonly s: readonly XZ[] }> {
  const h = hölzer()[i]!;
  for (const { l, s } of halte(i, spur, [3, 4.6, 6.2], glut)) {
    yield { l, s };
    const e = l.at(-1)!, a = Math.atan2(e[0] - h.x, e[1] - h.z);
    for (const q of [1.3, 1.75, -1.3, -1.75]) {
      const mehr: XZ = [e[0] + Math.sin(a + q) * 6.6, e[1] + Math.cos(a + q) * 6.6];
      if (begehbar(...mehr) && luft(e, mehr, i) > 0.75) yield { l: [...l, mehr], s: [...s, mehr] };
    }
  }
}
/** Halt und Wippe für dieses Holz, wenn man auf `spur` kommt. null: Dafür ist es hier zu eng, dann hilft der Kran. */
export function wippeFür(i: number, spur: readonly XZ[], glut?: Glut): { readonly platz: Platz; readonly wippe: Wippe } | null {
  const h = hölzer()[i]!, { hoch } = h, vorn = (MITTE - FUSS) * hoch, hint = (SPITZE - MITTE) * hoch;
  const bäume = äste(h.x, h.z), zweige = (a: XZ, b: XZ): number => bäume.reduce((d, t) => Math.min(d, zurStrecke(t.x, t.z, a, b) - 0.3 - 1.2 * t.s), 9);
  // Wohin das Holz überhaupt liegen kann, hängt nicht davon ab, wo der Schlitten hält.
  const frei = Array.from({ length: 48 }, (_, n) => (n * Math.PI) / 24).flatMap((dir) => {
    const s = Math.sin(dir), c = Math.cos(dir), r = (SPITZE - FUSS) * hoch, fuß: XZ = [h.x, h.z], kopf: XZ = [h.x + s * r, h.z + c * r];
    let weit = luft(fuß, kopf, i) - 0.36;
    if (weit < 0 || (weit = Math.min(weit, zweige(fuß, kopf), luft([h.x - s * 0.4 - c * 1.1, h.z - c * 0.4 + s * 1.1], [h.x - s * 0.4 + c * 1.1, h.z - c * 0.4 - s * 1.1], i) - 0.1)) < 0) return [];
    const roh = legt(i, dir, 1);
    return roh ? [{ dir, roh, weit, kopf }] : [];
  });
  if (!frei.length) return null;
  let best: { platz: Platz; wippe: Wippe } | null = null, wert = -Infinity;
  for (const { l, s } of vorbei(i, spur, glut)) {
    const [sx, sz] = hinten(s, LEINE), ry0 = richtung(s, LEINE), k = hinten(s, KRAN);
    for (let q = -2; q <= 2; q++) {
      const ry = ry0 + q * 0.15, vx = Math.sin(ry), vz = Math.cos(ry), längs = (h.x - sx) * vx + (h.z - sz) * vz, quer = (h.x - sx) * vz - (h.z - sz) * vx;
      // Links liegen die neuen Hölzer, dort hinaus wird getragen. Rechts lägen die alten im Weg.
      if (quer < 1.9 || quer > 7 || längs < -6 || längs > 9) continue;
      const liegt = luft([sx + vx * vorn, sz + vz * vorn], [sx - vx * hint, sz - vz * hint], i) - 0.3;
      if (liegt < 0.15) continue;
      const rolle: XZ = [sx - vx * 3.4, sz - vz * 3.4], last: [XZ, XZ] = [[sx + vx * vorn, sz + vz * vorn], [sx - vx * hint, sz - vz * hint]];
      for (const { dir, roh, weit, kopf } of frei) {
        const o = Math.atan2(Math.sin(dir - ry - Math.PI), Math.cos(dir - ry - Math.PI));
        if (Math.abs(o) > 1.4) continue;
        const at = (d: number, e: number): XZ => punkt(roh as Wippe, d, e), fuß = at(0, 0);
        const raum = Math.min(weit, zurStrecke(...k, fuß, kopf) - 1.7, zurStrecke(...kopf, ...last) - 1.2, zurStrecke(...at(WEG + 2, 0), ...last) - 1.4, zurStrecke(...at(-0.3, GRIFFE), ...last) - 1.45, zurStrecke(...at(-0.3, -GRIFFE), ...last) - 1.45, luft(rolle, at(WEG, 0), i) - 0.5);
        if (raum < 0) continue;
        // Von dort wird es herübergetragen, und unterwegs darf es nirgends anstoßen.
        let trägt = 9;
        const los = last.map(([x, z]): XZ => [x + vz * NEU, z - vx * NEU]) as [XZ, XZ];
        for (let n = 1; n < 12 && trägt >= 0; n++) trägt = Math.min(trägt, luft(...drüber(los, h, ry + Math.PI, o, n / 12, hoch), i) - 0.5);
        if (trägt < 0) continue;
        const fest = at(SEIL * hoch, 0), seile: XZ[] = [];
        // Einer links, einer rechts. Führte das Seil dort durch den Schlitten, stehen beide auf derselben Seite.
        for (const e of [-1, 1, -1, 1]) if (seile.length < 2) {
          const p = [[-3, 2.1], [-3.4, 1.8], [-2.6, 2.4], [-3, 2.7], [-2.2, 2.7], [-1.6, 3.2], [-3.8, 2.4]].map(([d, f]) => at(d!, f! * e)).find((p) => begehbar(...p) && luft(p, p) > 0.35 && luft(p, fest, i) > 0.06 && [0, 0.15, 0.3, 0.45, 0.6].every((u) => zurStrecke(lerp(p[0], fest[0], u), lerp(p[1], fest[1], u), ...last) > 1.05) && seile.every((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) > 1.1));
          if (p) seile.push(p);
        }
        if (seile.length < 2) continue;
        const v = Math.min(raum, 0.4) * 3 + Math.min(trägt, 0.3) * 2 + Math.min(liegt, 0.25) * 4 - Math.abs(längs - vorn) * 0.15 - Math.abs(quer - 2.8) * 0.25 - Math.abs(o) - Math.abs(q) * 0.05 - l.length * 0.03;
        if (v > wert) (wert = v), (best = { platz: { pts: l, ry, kran: KRAN, an: [sx - vx * hint, sz - vz * hint], k, oben: false, liegt, arm: 0, glieder: 6 }, wippe: { ...roh, seite: Math.sign((rolle[0] - fuß[0]) * Math.cos(roh.dir) - (rolle[1] - fuß[1]) * Math.sin(roh.dir)) as 1 | -1, seile: [seile[0]!, seile[1]!], luft: Math.min(raum, trägt) } });
      }
    }
  }
  return best;
}

/* ----------------------------------------------------------------- Bewegung */
export type Ort = { x: number; y: number; z: number; ry: number };
/** Das Brett: Unterseite über der Rolle, `ry` zum langen Ende, `neigt` hebt es dort. `klapp` 0: Die vordere Hälfte liegt gefaltet obenauf. */
export type Brett = Ort & { neigt: number; klapp: number };
/** Was außer dem Holz dazugehört: das Brett, die Rolle, und wie hoch die zwei Haufen schon sind, 0 bis 1 */
export type Zeug = { readonly brett: Brett; readonly rolle: Ort; readonly haufen: readonly [number, number] };
const um = (von: number, nach: number, u: number): number => von + Math.atan2(Math.sin(nach - von), Math.cos(nach - von)) * u;
/** Unter dem Holzschlitten steckt das gefaltete Brett zwischen den Kufen, dahinter läuft die Rolle an der Leine mit. */
export const HINTEN = 3.4;
export function verstaut(spur: readonly XZ[]): { brett: Brett; rolle: Ort } {
  const [x, z] = hinten(spur, LEINE), [a, b] = hinten(spur, LEINE + HINTEN), ry = richtung(spur, LEINE), vx = Math.sin(ry), vz = Math.cos(ry);
  return { brett: { x, y: floorAt(x, z) + 0.12, z, ry: ry + Math.PI, neigt: (floorAt(x - vx, z - vz) - floorAt(x + vx, z + vz)) / 2, klapp: 0 }, rolle: { x: a, y: floorAt(a, b) + ROLLE, z: b, ry: richtung(spur, LEINE + HINTEN) } };
}
/** Aufgelegt, bei dieser Neigung. `raus`: so weit nach hinten gezogen, vom Holz weg */
export function aufgelegt(v: Wippe, neigt: number, raus = 0): Brett {
  const [x, z] = punkt(v, WEG + Math.cos(neigt) * raus, 0);
  return { x, y: v.y - DICKE + Math.sin(neigt) * raus, z, ry: v.dir, neigt, klapp: 1 };
}
/** Steht das Holz schon, geht das kurze Ende senkrecht daran vorbei nach oben: Das Brett rutscht dabei nach hinten. */
export const lässtHoch = (v: Wippe, u: number): Brett => { const n = lerp(v.auf, v.unten, u); return aufgelegt(v, n, Math.max(0, KURZ - (KURZ * Math.cos(v.auf)) / Math.cos(n))); };
/** Mitte der Stange am kurzen Ende */
export const stange = (b: Brett): { x: number; y: number; z: number } => { const l = KURZ - 0.06, c = Math.cos(b.neigt); return { x: b.x - Math.sin(b.ry) * c * l, y: b.y - Math.sin(b.neigt) * l + DICKE / 2, z: b.z - Math.cos(b.ry) * c * l }; };
/** Neigung des Holzes beim Wippen, `u` 0…1: erst schwer in Gang, dann schnell, und mit einem Rums sitzt der Fuß im Loch. */
export const wippt = (v: Wippe, u: number): number => lerp(v.unten, v.sitzt, u ** 2 * (2.2 - 1.2 * u));
/** Das gefaltete Brett auf dem Weg vom Schlitten zur Rolle, 0…1: erst nach hinten unter dem Schlitten heraus, dann hinüber und von oben auf die Rolle */
export function getragen(v: Wippe, spur: readonly XZ[], u: number, weg = 0): Brett {
  const a = verstaut(spur).brett, b = aufgelegt(v, v.unten, weg), raus = smooth(0, 0.35, u), m = smooth(0.3, 0.88, u), vx = Math.sin(a.ry), vz = Math.cos(a.ry), x = lerp(a.x + vx * 2.9 * raus, b.x, m), z = lerp(a.z + vz * 2.9 * raus, b.z, m), hoch = Math.max(0, b.y + 0.12 - floorAt(x, z));
  return { x, z, ry: um(a.ry, b.ry, m), neigt: lerp(a.neigt, b.neigt, smooth(0.6, 1, u)), klapp: 0, y: lerp(lerp(a.y, floorAt(x, z) + hoch, smooth(0.28, 0.66, u)), b.y, smooth(0.88, 1, u)) };
}
/** Die Rolle auf dem Weg vom Schlitten auf ihren Haufen, 0…1. Sie rollt immer dorthin, wohin sie zeigt. */
export function gerollt(v: Wippe, spur: readonly XZ[], u: number): Ort {
  const a = verstaut(spur).rolle, [bx, bz] = punkt(v, WEG, 0), weit = Math.hypot(bx - a.x, bz - a.z), dahin = (r: number, x: number, z: number): number => (Math.sin(r) * x + Math.cos(r) * z < 0 ? r + Math.PI : r);
  // Los geht es nach hinten, weg vom Schlitten, und an kommt sie in der Richtung des Bretts.
  const ra = a.ry + Math.PI, rb = dahin(v.dir, bx - a.x, bz - a.z), f = weit * 1.1, u2 = u * u, u3 = u2 * u, h1 = u3 - 2 * u2 + u, h2 = -2 * u3 + 3 * u2, h3 = u3 - u2, d1 = 3 * u2 - 4 * u + 1, d2 = 6 * u - 6 * u2, d3 = 3 * u2 - 2 * u;
  const x = a.x * (1 - h2) + bx * h2 + (Math.sin(ra) * h1 + Math.sin(rb) * h3) * f, z = a.z * (1 - h2) + bz * h2 + (Math.cos(ra) * h1 + Math.cos(rb) * h3) * f, dx = (bx - a.x) * d2 + (Math.sin(ra) * d1 + Math.sin(rb) * d3) * f, dz = (bz - a.z) * d2 + (Math.cos(ra) * d1 + Math.cos(rb) * d3) * f, y = floorAt(x, z) + ROLLE;
  return { x, z, ry: u <= 0 ? ra : u >= 1 ? rb : Math.atan2(dx, dz), y: Math.max(y, lerp(y, v.y - DICKE - ROLLE, smooth(0.78, 1, u))) };
}
/** Das neue Holz auf dem Weg vom Schlitten aufs Brett, 0…1: Fuß, Richtung zum Kopf und Neigung. Es ist über dem Brett schon so schräg, wie es liegen wird. */
export function hinüber(v: Wippe, a: { readonly x: number; readonly y: number; readonly z: number; readonly ry: number; readonly steil: number }, u: number): Ort & { steil: number } {
  const h = hölzer()[v.i]!, r = ((SPITZE - FUSS) * h.hoch) / 2, m = smooth(0.12, 0.84, u), e = um(a.ry, v.dir, dreht(m)), steil = lerp(a.steil, v.unten, smooth(0.1, 0.5, u)), c = Math.cos(a.steil) * r, bc = Math.cos(v.unten) * r;
  const mx = lerp(a.x + Math.sin(a.ry) * c, h.x + Math.sin(v.dir) * bc, m), mz = lerp(a.z + Math.cos(a.ry) * c, h.z + Math.cos(v.dir) * bc, m), ay = a.y + Math.sin(a.steil) * r, by = fußBei(v, v.unten) + Math.sin(v.unten) * r;
  const my = lerp(ay, by, m) + 0.42 * smooth(0, 0.14, u) * (1 - smooth(0.84, 1, u)), cc = Math.cos(steil) * r;
  return { x: mx - Math.sin(e) * cc, y: my - Math.sin(steil) * r, z: mz - Math.cos(e) * cc, ry: e, steil };
}
