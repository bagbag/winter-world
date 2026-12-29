import type { ThingId } from '../../../contract.ts';
import { TAU, lerp, smooth } from '../../../core/math.ts';
import { TREE } from '../../../world/town.ts';

/*
 * Der Große Baum auf einen Tipp hin. Erster: Die Lichter gehen aus und laufen bunt hinauf, oben zwinkert der Stern. Zweiter: Die Farben laufen im Kreis herum.
 * Dritter: Der Stern rutscht den Baum hinunter, sieht Sternchen und saust wieder hinauf.
 * Ohne three. Bild und Klang lesen beide hier.
 */
export const BAUM: ThingId = 'ding:markttanne';
export type Kunst = 'lauf' | 'wirbel' | 'rutsch';
export const kunst = (nr: number): Kunst => (['lauf', 'wirbel', 'rutsch'] as const)[(nr - 1) % 3]!;
export const FARBEN = 5;
/** Sekunden ab dem Tipp: So lange ist es dunkel, dann läuft das Licht hinauf. */
export const DUNKEL = 0.35, HINAUF = 1.76;
/** So lange bleiben die Lichter bunt. */
export const BUNT = 6.6;
/** Der Stern: holt Schwung, landet, hat ausgeschlafen, saust los, ist oben, sitzt wieder. */
export const STERN = { ab: 0.3, unten: 2.9, wach: 4.6, los: 4.95, oben: 5.85, sitzt: 6.4, ende: 7.5 } as const;
export const MERKT = 9;
/** Ist der Stern gerade unterwegs? `tipps` schließt den jüngsten ein, der zählt nicht mit. */
export function sternFort(tipps: readonly { readonly zeit: number; readonly nr: number }[]): boolean {
  let ab = -Infinity;
  const jetzt = tipps.at(-1)?.zeit ?? 0;
  for (const q of tipps.slice(0, -1)) if (kunst(q.nr) === 'rutsch' && q.zeit - ab >= STERN.ende) ab = q.zeit;
  return jetzt - ab < STERN.ende;
}

/** Fuß der untersten Lichterreihe, Höhe bis zur obersten, Platz des Sterns */
export const FUSS = 1.35, HOCH = 8.35, SPITZE = 11.35;
/** Halbe Breite des Baums in dieser Höhe */
export const breit = (y: number): number => Math.max(0, 3.05 * (1 - (0.86 * (y - FUSS)) / HOCH));

/** Ein Licht: `h` 0 unten … 1 oben, `a` sein Winkel */
export type Licht = { readonly h: number; readonly a: number };
/** `farbe` -1: wie immer, -2: aus */
export type Schein = { readonly farbe: number; readonly groß: number };
export const IMMER: Schein = { farbe: -1, groß: 1 };
const AUS: Schein = { farbe: -2, groß: 1 };
/** Wie ein Licht `t` Sekunden nach dem Tipp leuchtet; null: Es ist noch oder schon wieder wie vorher. */
export function schein(art: Kunst, t: number, { h, a }: Licht, ruhig: boolean, tief = TIEF): Schein | null {
  const reihe = Math.round(h * 10), an = (ab: number): number => (ruhig ? 1.25 : 1.4 + 1.1 * Math.exp(-6 * (t - ab)));
  if (art === 'lauf') {
    // Jedes zehnte Licht läuft ein wenig voraus, so steigt es als Welle und nicht in Stufen.
    const ab = ruhig ? 0.2 + h * 3 : DUNKEL + h * HINAUF, bis = BUNT + (1 - h) * 0.9;
    if (t >= bis) return IMMER;
    return t >= ab ? { farbe: reihe % FARBEN, groß: an(ab) } : ruhig ? null : AUS;
  }
  if (art === 'wirbel') {
    const ab = (1 - h) * (ruhig ? 2 : 0.9), bis = BUNT + h * 0.9;
    if (t < ab) return null;
    if (t >= bis) return IMMER;
    const band = (2 * a) / TAU + 3 * h + t * (ruhig ? 0.3 : 1.7);
    return { farbe: ((Math.floor(band) % FARBEN) + FARBEN) % FARBEN, groß: an(ab) };
  }
  // Wo der Stern vorbeikommt, knipst er die Lichter an. Ist er wieder oben, leuchten alle auf.
  const y = FUSS + h * HOCH, vorbei = rutschzeit(y, tief), { sitzt, ende } = STERN;
  if (t >= ende + (1 - h) * 0.8) return IMMER;
  if (t >= sitzt) return { farbe: (reihe + 2) % FARBEN, groß: 1.4 + (ruhig ? 0 : 0.8 * Math.exp(-4 * (t - sitzt))) };
  return t >= vorbei ? { farbe: reihe % FARBEN, groß: an(vorbei) } : t < 0.1 ? null : ruhig ? IMMER : AUS;
}
/** Tempo der Rutschpartie: Er kommt langsam ins Rutschen. */
const FAHRT = 1.35;
/** Tiefer rutscht er nicht: Dort steht er vor dem Kübel im Schnee. */
export const TIEF = 0.62;
/** Was unter ihm liegt, geht erst an, wenn er gelandet ist. */
const rutschzeit = (y: number, tief: number): number => (y < tief ? STERN.unten + (tief - y) * 0.08 : STERN.ab + (STERN.unten - STERN.ab) * Math.min(1, Math.max(0, (SPITZE - y) / (SPITZE - tief))) ** (1 / FAHRT));

/** Der Stern neben dem Baum: Lage am Tisch, Größe, Drehung um die Hochachse und in sich. `duselt` 0…1: Er sieht Sternchen. */
export type Lage = { readonly x: number; readonly y: number; readonly z: number; readonly s: number; readonly ry: number; readonly rz: number; readonly duselt: number; readonly staucht: number };
const KLEIN = 0.78;
/** Abstand von der Mitte, in dem er auf den Zweigen sitzt; ganz unten steht er vor dem Kübel. */
const sitz = (y: number): number => (y < 1.6 ? 2.95 : breit(y) + 0.42);
/** `vorn`: aus welcher Richtung jemand zuschaut; `tief`: wie weit er hinunter muss, um vor ihm zu landen */
export function stern(t: number, vorn: number, ruhig: boolean, tief = TIEF): Lage {
  const [tx, tz] = TREE, { ab, unten, wach, los, oben, sitzt } = STERN, an = (a: number, r: number, y: number) => ({ x: tx + Math.sin(a) * r, y, z: tz + Math.cos(a) * r });
  const DAVOR = sitz(tief), STEHT = tief;
  const oben0 = an(vorn, 0, SPITZE), still = { ry: vorn, rz: 0, duselt: 0, staucht: 1, s: 1 };
  if (ruhig) {
    // Er verblasst oben, erscheint unten und kehrt ebenso zurück.
    const da = smooth(ab, ab + 0.6, t) * (1 - smooth(sitzt - 0.6, sitzt, t)), s = Math.abs(da * 2 - 1);
    return da < 0.5 ? { ...oben0, ...still, s } : { ...an(vorn, DAVOR, STEHT), ...still, s: s * KLEIN };
  }
  if (t < ab) return { ...oben0, ...still, rz: 0.25 * Math.sin(t * 24), staucht: 1 - 0.2 * smooth(0, ab, t) };
  if (t < unten) {
    const u = ((t - ab) / (unten - ab)) ** FAHRT, y = lerp(SPITZE, tief, u), ende = smooth(0.94, 1, u), a = vorn - 2.25 * TAU * (1 - u);
    return { ...an(a, lerp((breit(y) + 0.45) * smooth(0, 0.12, u), DAVOR, ende), y), ...still, ry: a, rz: -u * TAU * 4, s: lerp(1, KLEIN, smooth(0, 0.2, u)) };
  }
  if (t < los) {
    // Plumps. Er schwankt, blinzelt und duckt sich zum Sprung.
    const s = t - unten, duckt = smooth(wach, los - 0.05, t);
    return { ...an(vorn, DAVOR, STEHT - 0.16 * duckt), ...still, s: KLEIN, rz: 0.32 * Math.sin(s * 5.2) * Math.exp(-0.7 * s) * smooth(0, 0.2, s), duselt: smooth(0.1, 0.3, s) * (1 - smooth(wach - unten - 0.3, wach - unten, s)), staucht: 1 - 0.3 * Math.exp(-7 * s) - 0.35 * duckt };
  }
  if (t < oben) {
    const u = (t - los) / (oben - los), y = lerp(STEHT, SPITZE + 1.9, 1 - (1 - u) ** 1.6);
    return { ...an(vorn, lerp(DAVOR + 0.5 * Math.sin(u * Math.PI), 0, smooth(0.55, 1, u)), y), ...still, s: lerp(KLEIN, 1, u), staucht: 1.3 - 0.3 * u };
  }
  const u = Math.min(1, (t - oben) / (sitzt - oben)), s = t - sitzt;
  return { ...an(vorn, 0, lerp(SPITZE + 1.9, SPITZE, u * u)), ...still, ry: vorn + TAU * 2 * smooth(0, 1, u), staucht: s > 0 ? 1 - 0.28 * Math.exp(-6 * s) * Math.cos(18 * s) : 1 };
}
