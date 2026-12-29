import { clamp, lerp, smooth } from '../../core/math.ts';
import { kreis, kurve, regung, type Blatt, type Figurbild, type P, type Stift } from './stift.ts';

/* Die Lok tutet Sterne, dampft davon, fährt klein mit drei Wagen voller Sterne über den ganzen Himmel und kommt wieder heim. */
/** Hinten unten, Führerhaus mit Dach, Dampfdom, Schornstein, Nase, Schienenräumer */
const RAND: readonly P[] = [[-0.84, -0.38], [-0.84, 0.32], [-0.95, 0.42], [-0.92, 0.54], [-0.34, 0.54], [-0.31, 0.42], [-0.4, 0.32], [-0.4, 0.14], [-0.16, 0.14], [-0.14, 0.3], [0.02, 0.3], [0.04, 0.14], [0.32, 0.14], [0.31, 0.42], [0.22, 0.64], [0.6, 0.64], [0.51, 0.42], [0.5, 0.14], [0.68, 0.1], [0.78, -0.06], [0.76, -0.26], [0.98, -0.54], [0.64, -0.5], [0.58, -0.38]];
const ECKIG = new Set(RAND.map((_, i) => i).filter((i) => ![9, 10, 18, 19].includes(i)));
const TIPP = [0, 3, 15, 19, 21] as const;
type Rad = readonly [x: number, y: number, r: number, stern: number];
const RÄDER: readonly Rad[] = [[-0.58, -0.5, 0.21, 5], [-0.08, -0.5, 0.21, 5], [0.38, -0.56, 0.15, 6]];
const NABEN = [RÄDER[0]!, RÄDER[2]!].map(([x, y]): P => [x, y]);
const SCHLOT: P = [0.41, 0.7];
/** Zweimal tuten, abfahren, klein über den Himmel, zurück, noch ein Tuten */
const AKT = { tutet: [1.1, 1.8], ab: 2.5, fort: 4, klein: [3.9, 7.4], heim: [7, 8.4], gruß: 8.5 } as const;
const netz = { eck: null as readonly number[][] | null };
const WAGEN: readonly P[] = [[-0.5, 0.06], [0.5, 0.06], [0.4, -0.38], [-0.4, -0.38]];

const pfeift = (zeit: number): number => regung(zeit, 17.3, 2.2, 9), schaut = (zeit: number): number => regung(zeit, 10.9, 0.36, 3);
/** Wie die Lok beim Tuten federt: Breite und Höhe */
const federt = (t: number): number => (t < 0 || t > 0.6 ? 0 : Math.sin((t / 0.6) * Math.PI * 2) * (1 - t / 0.6));
const tuten = (s: Stift, t: number): void => s.schwung(SCHLOT, [0.12, 1], 0.62, 1.7, 9, t / 1.9, 1.1, 0.02);

function lok(s: Stift, b: Blatt, { rollt = 0, feder = 0, lid = 0, breit = s.dick }: { rollt?: number; feder?: number; lid?: number; breit?: number } = {}): readonly P[] {
  // Sie federt über den Rädern: hinab, dann hoch hinaus.
  const hebt = ([x, y]: P): P => [x * (1 + feder * 0.03), -0.38 + (y + 0.38) * (1 - feder * 0.09)], rand = RAND.map(hebt), fein = kurve(rand, true, ECKIG), { wach } = b;
  s.fläche(rand, wach, netz);
  s.wächst(fein, true, TIPP.map((p, i) => [p, i]), b, { breit });
  for (const [x, y, r, stern] of RÄDER) {
    s.wächst(kurve(kreis(x, y, r, 8), true), true, [[0, stern]], b, { breit: breit * 0.85, hell: 0.9 });
    if (wach) for (let i = 0; i < 3; i++) { const a = rollt / r + (i * Math.PI) / 3, u = Math.sin(a) * r * 0.86, v = Math.cos(a) * r * 0.86; s.strich([x - u, y - v], [x + u, y + v], breit * 0.5, wach * 0.5, wach * 0.5); }
  }
  if (wach) {
    // Kuppelstange
    const a = rollt / 0.21, u = Math.sin(a) * 0.11, v = Math.cos(a) * 0.11;
    s.strich([RÄDER[0]![0] + u, -0.5 + v], [RÄDER[1]![0] + u, -0.5 + v], breit * 0.8, wach, wach);
    const fenster: P[] = [[-0.72, 0.06], [-0.72, 0.34], [-0.52, 0.34], [-0.52, 0.06]];
    s.zug(fenster.map(hebt), breit * 0.7, () => wach * 0.8, true);
    // Ein Gesicht vorn am Kessel
    s.auge(hebt([0.4, 0]), 0.11, lid, wach, [2.4, 2, 0.9]);
    s.auge(hebt([0.62, 0]), 0.1, lid, wach, [2.4, 2, 0.9]);
    s.bogen(hebt([0.51, -0.15]), 0.11, -0.07, wach * 0.9);
  }
  return [...TIPP.map((i) => rand[i]!), ...NABEN];
}
function wagen(s: Stift, rollt: number, breit: number): void {
  s.zug(WAGEN, breit, () => 0.95, true);
  for (const x of [-0.26, 0.26]) {
    s.zug(kreis(x, -0.5, 0.16, 14), breit * 0.85, () => 0.85, true);
    const a = rollt / 0.16, u = Math.sin(a) * 0.14, v = Math.cos(a) * 0.14;
    s.strich([x - u, -0.5 - v], [x + u, -0.5 + v], breit * 0.5, 0.5, 0.5);
  }
  s.strich([0.46, -0.3], [0.72, -0.3], breit * 0.8, 0.9, 0.9);
  for (const [x, y, r] of [[-0.28, 0.16, 0.24], [0.02, 0.2, 0.28], [0.3, 0.15, 0.22], [-0.12, 0.38, 0.22], [0.17, 0.38, 0.2]] as const) s.stern([x, y], r, 1);
}

function male(s: Stift, b: Blatt): readonly P[] {
  const { lebt: t, zeit, calm, wach } = b;
  if (t === Infinity) {
    const p = calm ? -1 : pfeift(zeit), z = schaut(zeit);
    tuten(s, p);
    return lok(s, b, { feder: federt(p), lid: z < 0 ? 0 : Math.sin((z / 0.36) * Math.PI) });
  }
  if (t < 0) return lok(s, b);
  const stöße = calm ? [AKT.tutet[0], 4, AKT.gruß - 1.6] : AKT.tutet, z = regung(zeit, 4.3, 0.24, 0), lid = z < 0 ? 0 : Math.sin((z / 0.24) * Math.PI);
  if (calm) {
    for (const a of stöße) tuten(s, t - a);
    return lok(s, b, { lid });
  }
  // Erst schwer, dann immer schneller hinaus
  const u = clamp((t - AKT.ab) / (AKT.fort - AKT.ab)), v = clamp((t - AKT.heim[0]) / (AKT.heim[1] - AKT.heim[0])), dx = t < AKT.heim[0] ? 2.4 * u * u * u : -2.4 * (1 - v) ** 2;
  let sterne: readonly P[] = [];
  if (t < AKT.fort || t > AKT.heim[0]) {
    s.lage(dx);
    sterne = lok(s, b, { rollt: dx, feder: federt(t - (stöße.findLast((a) => a <= t) ?? Infinity)) + federt(t - AKT.gruß), lid });
    for (const a of [...stöße, AKT.gruß]) tuten(s, t - a);
    s.lage();
  }
  // Klein über den ganzen Himmel, bergauf und bergab
  const [von, bis] = AKT.klein, q = (t - von) / (bis - von);
  if (q > 0 && q < 1) {
    const k = 0.36, vorn = lerp(-1.4, 3.1, q), berg = (x: number): number => 0.34 - x * x * 0.42;
    for (let i = 3; i > 0; i--) { const x = vorn - 0.72 - (i - 1) * 0.47; s.lage(x, berg(x), k); wagen(s, vorn / k, s.dick * 1.9); }
    s.lage(vorn - 0.2, berg(vorn - 0.2), k);
    lok(s, { ...b, wach: 1 }, { rollt: vorn / k, breit: s.dick * 1.9 });
    s.lage();
    // Hinter ihr bleibt eine Spur aus Sternen stehen.
    for (let i = 0; i < 26; i++) { const x = -1.1 + i * 0.088, seit = vorn - x - 0.05; if (seit > 0) s.stern([x, berg(x) + 0.34 + 0.09 * Math.sin(i * 2.3) + Math.min(0.12, seit * 0.06)], 0.05 + 0.035 * ((i * 0.618) % 1), smooth(0, 0.15, seit) * (1 - smooth(1.2, 2.6, seit)) * wach); }
  }
  return sterne.map(([x, y]): P => [x + dx, y]);
}

export const zug: Figurbild = { sterne: [...TIPP.map((i) => RAND[i]!), ...NABEN], male, regt: (zeit, calm) => schaut(zeit) >= 0 || (!calm && pfeift(zeit) >= 0) };
