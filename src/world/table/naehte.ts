/**
 * Nähte zwischen den Regionen: Wo eine sichtbar endet. Boden, Bäume und alles, was auf der Naht steht, lesen dieselbe Linie.
 * Jede Naht hat einen Abstand (innen positiv, nahe der Kante genau) und die Kante selbst als Linie. Sie bleibt überall
 * mindestens zwei Einheiten in ihrer Region, damit an der Grenze nichts abgeschnitten wird.
 */
import type { XZ } from '../../core/path.ts';

type Kurve = (t: number) => number;
/** Abstand quer zu einer Kurve statt entlang der Achse */
const quer = (f: Kurve, t: number, d: number): number => d / Math.hypot(1, (f(t + 0.25) - f(t - 0.25)) * 2);
const strecke = (von: number, bis: number, schritt: number, punkt: (t: number) => XZ): XZ[] => {
  const n = Math.max(1, Math.round((bis - von) / schritt));
  return Array.from({ length: n + 1 }, (_, i) => punkt(von + ((bis - von) * i) / n));
};
const wellen = (...w: readonly (readonly [weite: number, zahl: number, versatz: number])[]): Kurve => (t) => {
  let s = 0;
  for (let i = 0; i < w.length; i++) s += w[i]![0] * Math.sin(t * w[i]![1] + w[i]![2]);
  return s;
};

/* Wollweiden: Die Decke liegt mit einem Saum auf dem Schnee vor dem Streichholzwald. Im Osten reicht sie bis an die Böschung zum Harzmeer und hängt darüber. */
const nord = (x: number): number => 85.6 + 1.9 * Math.sin(x * 0.047 + 0.6) + 0.8 * Math.sin(x * 0.121);
const ost = (z: number): number => -138.4 + 0.7 * Math.sin(z * 0.05 + 1) + 0.3 * Math.sin(z * 0.13);
/** Abgeschrägte Ecke: Hier quert der Ring fast rechtwinklig. */
const ECKE = -243;
export const wollrand = (x: number, z: number): number => Math.min(z - nord(x), ost(z) - x, (z - x + ECKE) * Math.SQRT1_2);
/** Der Saum als Linie von West nach Nord und Ost, die Decke liegt rechts davon. */
export const WOLLSAUM: readonly XZ[] = (() => {
  const out: XZ[] = [];
  for (let x = -380; nord(x) >= x - ECKE; x += 2) out.push([x, nord(x)]);
  for (let x = out.at(-1)![0] + 1; x < ost(x - ECKE); x += 1.5) out.push([x, x - ECKE]);
  for (let z = out.at(-1)![1] + 1; z <= 240; z += 2) out.push([ost(z), z]);
  return out;
})();

/* Glutwinkel: Der Boden ist warm, der Schnee schmilzt von der Asche weg und zieht sich in Zungen zurück. */
const glutWest = ((w) => (z: number): number => 210.6 + w(z))(wellen([2.6, 0.21, 0.4], [1.3, 0.47, 2], [0.5, 1.15, 0]));
const glutSüd = ((w) => (x: number): number => -81.6 + w(x))(wellen([2.6, 0.19, 1.2], [1.2, 0.43, 0.3], [0.5, 1.2, 2]));
export const glutrand = (x: number, z: number): number => Math.min(quer(glutWest, z, x - glutWest(z)), quer(glutSüd, x, glutSüd(x) - z));
/** Von Nord nach Süd und Ost, die Asche liegt links davon. */
export const GLUTSAUM: readonly XZ[] = (() => {
  const west = strecke(-240, -76, 1.25, (z) => [glutWest(z), z]).filter(([x, z]) => z <= glutSüd(x)), süd = strecke(206, 380, 1.25, (x) => [x, glutSüd(x)]).filter(([x, z]) => x >= glutWest(z));
  return [...west, ...süd];
})();

/* Bücherkuppen: ein Bogen Büttenpapier auf dem Schnee, mit gezupftem Rand. */
const buchOst = ((w) => (z: number): number => -119.6 + w(z))(wellen([0.7, 0.07, 1], [0.22, 0.9, 0], [0.16, 2.1, 1]));
const buchSüd = ((w) => (x: number): number => -78.4 + w(x))(wellen([0.6, 0.06, 2], [0.22, 0.8, 1], [0.16, 2.3, 0]));
export const buchrand = (x: number, z: number): number => Math.min(quer(buchOst, z, buchOst(z) - x), quer(buchSüd, x, buchSüd(x) - z));
/** Von Nord nach Süd und West, das Papier liegt rechts davon. */
export const BUCHSAUM: readonly XZ[] = (() => {
  const östlich = strecke(-240, -76, 1, (z) => [buchOst(z), z]).filter(([x, z]) => z <= buchSüd(x)), südlich = strecke(-380, -117, 1, (x) => [x, buchSüd(x)]).filter(([x, z]) => x <= buchOst(z)).reverse();
  return [...östlich, ...südlich];
})();

/* Vorläufig: einzelne Bögen Millimeterpapier, nicht ganz bündig aufgeklebt. Ihre Fugen liegen bei `BOGEN.x` und `BOGEN.z`. */
export const BOGEN = { x: [252.5, 306], z: [135, 186], nord: [79.6, 78.2, 80.6], west: [199.4, 197.6, 200.2] } as const;
const bogen = (fugen: readonly number[], kanten: readonly number[], t: number): number => {
  let n = 0;
  for (let i = 0; i < fugen.length; i++) if (t >= fugen[i]!) n++;
  return kanten[n]!;
};
/** Ecken der Papierkante von Süd nach Nord und Ost, das Papier liegt rechts davon. */
export const PLANSAUM: readonly XZ[] = [
  [BOGEN.west[2], 240], [BOGEN.west[2], BOGEN.z[1]], [BOGEN.west[1], BOGEN.z[1]], [BOGEN.west[1], BOGEN.z[0]], [BOGEN.west[0], BOGEN.z[0]], [BOGEN.west[0], BOGEN.nord[0]],
  [BOGEN.x[0], BOGEN.nord[0]], [BOGEN.x[0], BOGEN.nord[1]], [BOGEN.x[1], BOGEN.nord[1]], [BOGEN.x[1], BOGEN.nord[2]], [380, BOGEN.nord[2]],
];
/** Lauter gerade Stücke: hier lohnt der genaue Abstand, auch in den Ecken. */
export const planrand = (x: number, z: number): number => {
  let d = Infinity;
  for (let i = 1; i < PLANSAUM.length; i++) {
    const a = PLANSAUM[i - 1]!, b = PLANSAUM[i]!, ax = a[0], az = a[1], bx = b[0], bz = b[1];
    d = Math.min(d, Math.hypot(x - Math.max(Math.min(ax, bx), Math.min(Math.max(ax, bx), x)), z - Math.max(Math.min(az, bz), Math.min(Math.max(az, bz), z))));
  }
  return z >= bogen(BOGEN.x, BOGEN.nord, x) && x >= bogen(BOGEN.z, BOGEN.west, z) ? d : -d;
};
