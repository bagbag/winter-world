import type { ThingId } from '../../../contract.ts';
import { TAU, clamp, lerp, smooth } from '../../../core/math.ts';
import { perWorld } from '../../../core/per-world.ts';
import type { World } from '../../../sim/world.ts';
import type { V3 } from '../../model.ts';
import { EIS, STIEL, amBerg } from './masse.ts';

/*
 * Sechs Knopfpinguine stehen am Eis am Stiel an und plumpsen einer nach dem anderen hinein. Nummer 0 trägt einen Schwimmring und traut sich nie:
 * Er geht bis zur Spitze, schaut hinunter, schüttelt den Kopf und stellt sich wieder hinten an. Erst ein Tipp hilft.
 * Bild, Ringe und Prüfung lesen dieselbe Stellung. Ohne three. Orte gelten am Eisberg: x zum Stiel, y über dem Wasser, z nach vorn.
 */
export const PINGUINE: ThingId = 'ding:pinguine';
export const ZAHL = 6, MUTLOS = 0;
/** Sekunden je Platz in der Schlange. Ein Umlauf: vier Plätze, das Brett, das Wasser. */
export const TAKT = 9;
export const UMLAUF = TAKT * ZAHL;

/** Stelle auf dem Eis oder dem Stiel, `s` Einheiten hinter dem runden Ende */
const COS = Math.cos(EIS.neigung), SIN = Math.sin(EIS.neigung);
export const auf = (s: number, v: number, d = 0): V3 => [s * COS - EIS.mitte - d * SIN, (s - EIS.ufer) * SIN + d * COS, v];
/** Oberseite: Am Stiel ist das Eis schon ein Stück geschmolzen, dort geht es auf das Brett hinunter. */
export const mulde = (s: number, v = 0): number => -STIEL.tief * smooth(11.2, 12.7, s) * smooth(2.4, 1.3, Math.abs(v));
const steht = (s: number, v: number): V3 => auf(s, v, mulde(s));

const REIHE = -0.6, PLÄTZE = [4.3, 6, 7.7, 9.4] as const, SPITZE = 18.45, BRETT = steht(12, 0)[0], EINSTIEG = 1.9;
/** Rückweg des Mutlosen, an der Schlange vorbei */
const RÜCKWEG = [10.8, 1.95] as const;
/** Bauchhöhe über dem Boden überall, wo einer stehen oder watscheln kann: Hier tippt man sie an. */
export const BÄUCHE: readonly V3[] = ([...[...PLÄTZE, EINSTIEG].map((s) => [s, REIHE]), [12.7, 0], [15.5, 0], [SPITZE, 0], [3, 1.95], [6.5, 1.95], RÜCKWEG] as readonly (readonly [number, number])[]).map(([s, v]) => auf(s, v, mulde(s, v) + 0.7));

export type Lage = {
  readonly at: V3; /** Blick, 0 nach +z, am Eisberg gemessen */ readonly ry: number;
  /** Vorwärts geneigt */ readonly neig: number; /** Watscheln zur Seite */ readonly wank: number;
  /** Flossen: 0 angelegt, 1 abgespreizt */ readonly flossen: number;
  readonly kopf: number; readonly nick: number; /** 0 offen, 1 zu */ readonly lider: number;
  readonly da: boolean; /** steht auf eigenen Füßen und kann losspringen */ readonly frei: boolean;
};
type Weg = readonly (readonly [zeit: number, at: V3])[];
const ortAuf = (w: Weg, t: number): V3 => {
  const i = w.findIndex(([z]) => t < z);
  if (i <= 0) return i ? w.at(-1)![1] : w[0]![1];
  const [ta, a] = w[i - 1]!, [tb, b] = w[i]!, k = (t - ta) / (tb - ta);
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
};
/** Wo auf einem Weg mit Zeiten, dazu Blick in Laufrichtung (um Ecken weich, im Stehen `ruht`) und ob er gerade geht */
function lauf(w: Weg, t: number, ruht: number): { at: V3; ry: number; geht: number } {
  const von = w[0]![0], bis = w.at(-1)![0], a = ortAuf(w, t - 0.25), b = ortAuf(w, t + 0.25), dx = b[0] - a[0], dz = b[2] - a[2], geht = smooth(von - 0.2, von + 0.3, t) * smooth(bis + 0.2, bis - 0.3, t);
  return { at: ortAuf(w, t), ry: Math.hypot(dx, dz) < 0.01 ? ruht : ruht + dreh(Math.atan2(dx, dz) - ruht) * geht, geht };
}
const dreh = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const VOR = Math.PI / 2;

/** Absprung, Eintauchen, wieder oben. Sekunden im eigenen Takt auf dem Brett. */
const AB = 6.1, FLUG = 0.95, NASS = AB + FLUG;
const LANDET: V3 = [auf(SPITZE, 0)[0] + 2.3, 0, 0.3];
/** Bahn der Schwimmer: vorn um das Eis herum zurück zum runden Ende */
const BAHN: readonly V3[] = [LANDET, [13.6, 0, 4.2], [9.5, 0, 6.1], [3, 0, 6.3], [-4, 0, 6], [-8.6, 0, 3.8], [-9.3, 0, 0.4], [-7.6, 0, REIHE]];
const schwimmt = (k: number): { at: V3; ry: number } => {
  const s = clamp(k) * (BAHN.length - 1), i = Math.min(BAHN.length - 2, Math.floor(s)), u = s - i, p = (j: number): V3 => BAHN[clamp(j, 0, BAHN.length - 1)]!;
  const wert = (c: 0 | 2): number => { const [a, b, d, e] = [p(i - 1)[c], p(i)[c], p(i + 1)[c], p(i + 2)[c]]; return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u); };
  const weg = (c: 0 | 2): number => { const [a, b, d, e] = [p(i - 1)[c], p(i)[c], p(i + 1)[c], p(i + 2)[c]]; return 0.5 * (d - a + 2 * (2 * a - 5 * b + 4 * d - e) * u + 3 * (3 * b - a - 3 * d + e) * u * u); };
  return { at: [wert(0), 0, wert(2)], ry: Math.atan2(weg(0), weg(2)) };
};
const RUHIG: Omit<Lage, 'at' | 'ry'> = { neig: 0, wank: 0, flossen: 0, kopf: 0, nick: 0, lider: 0, da: true, frei: true };
const watschelt = (t: number, geht: number): Partial<Lage> => ({ wank: 0.2 * geht * Math.sin(t * 9), flossen: 0.35 * geht });
/** Wann der nächste Platz frei ist: Vorn rückt man zuerst auf. */
const rückt = (k: number): number => 1.4 + (3 - k) * 0.35;

/** Ohne Tipp: Stellung von Nummer `i`, wenn die Schlange `l` Sekunden läuft */
export function reihum(i: number, l: number): Lage {
  const n = Math.floor(l / TAKT), t = l - n * TAKT, k = (((n + i) % ZAHL) + ZAHL) % ZAHL, mutlos = i === MUTLOS;
  if (k < 4) {
    const von: V3 = k ? steht(PLÄTZE[k - 1]!, REIHE) : steht(EINSTIEG, REIHE), ab = rückt(k), q = lauf([[ab, von], [ab + 1.1, steht(PLÄTZE[k]!, REIHE)]], t, VOR);
    // Warten heißt: mal zum Betrachter schauen, mal dem Vordermann auf den Rücken.
    const schaut = smooth(4, 4.5, t) * smooth(6.6, 6, t) * (i % 2 ? 1 : 0.8);
    return { ...RUHIG, ...watschelt(t, q.geht), at: q.at, ry: q.ry, kopf: -0.95 * schaut };
  }
  const start = steht(PLÄTZE[3], REIHE), rand = steht(12.7, 0), spitze = steht(SPITZE, 0);
  if (k === 4) {
    if (mutlos) {
      const hin: Weg = [[0.2, start], [1.6, rand], [3.5, spitze]], her: Weg = [[6.2, spitze], [7.9, rand], [8.8, steht(...RÜCKWEG)]], q = t < 5 ? lauf(hin, t, VOR) : lauf(her, t, VOR);
      const beugt = smooth(3.6, 4.1, t) * smooth(5, 4.6, t), nein = smooth(4.9, 5.1, t) * smooth(6.1, 5.9, t);
      // Auf der Spitze dreht er auf der Stelle um und bleibt am Ende des Rückwegs so stehen.
      const um = t < 5 ? 0 : smooth(5.7, 6.2, t);
      return { ...RUHIG, ...watschelt(t, q.geht), at: q.at, ry: t < 5 ? q.ry : VOR - Math.PI * um + dreh(q.ry + VOR) * q.geht, neig: 0.42 * beugt, nick: 0.5 * beugt, kopf: 0.8 * nein * Math.sin((t - 4.9) * 11), flossen: Math.max(0.35 * q.geht, 0.6 * beugt), frei: true };
    }
    if (t < AB) {
      const q = lauf([[0.2, start], [1.6, rand], [3.7, spitze]], t, VOR), schwung = smooth(4.4, 4.7, t);
      // Zweimal wippen, dann los
      const hopp = schwung * Math.abs(Math.sin(((t - 4.5) / (AB - 4.5)) * TAU)) * 0.42;
      return { ...RUHIG, ...watschelt(t, q.geht), at: [q.at[0], q.at[1] + (t > 4.5 ? hopp : 0) + brett(t), q.at[2]], ry: q.ry, flossen: Math.max(0.35 * q.geht, schwung * 0.9), frei: t < 4.4 };
    }
    if (t < NASS) {
      const u = (t - AB) / FLUG;
      // Kopfüber mit dem Bauch voran: Ein Knopf kann es nicht besser.
      return { ...RUHIG, at: [lerp(spitze[0], LANDET[0], u), (spitze[1] - 0.26) * (1 - u) + 7.2 * u * (1 - u), lerp(spitze[2], LANDET[2], u)], ry: VOR, neig: 2.1 * smooth(0, 0.9, u), flossen: 1, frei: false };
    }
    return { ...RUHIG, at: [LANDET[0], -1.6, LANDET[2]], ry: VOR, neig: 1.4, da: false, frei: false };
  }
  if (mutlos) {
    const q = lauf([[0.1, steht(...RÜCKWEG)], [4.6, steht(2.6, 1.95)], [6, steht(EINSTIEG, REIHE)]], t, -VOR), um = smooth(6.4, 7.2, t);
    return { ...RUHIG, ...watschelt(t, q.geht), at: q.at, ry: -VOR + dreh(q.ry + VOR) * (t < 6.4 ? 1 : 0) + Math.PI * um, nick: 0.35 * smooth(0, 0.4, t) * (1 - smooth(6, 6.8, t)), frei: true };
  }
  // Wieder oben, rund um das Eis und mit einem Satz aufs Trockene
  const raus = 7.9, k2 = clamp((t - 0.3) / (raus - 0.3)), { at, ry } = schwimmt(k2), taucht = smooth(0.3, 0.9, t);
  if (t < raus) return { ...RUHIG, at: [at[0], -1.6 + 1.28 * taucht, at[2]], ry, neig: 1.32, nick: -0.9 * taucht, flossen: 0.35 + 0.35 * Math.sin(t * 8), wank: 0.1 * Math.sin(t * 5), da: t > 0.3, frei: false };
  const u = smooth(raus, raus + 0.8, t), ziel = steht(EINSTIEG, REIHE), end = BAHN.at(-1)!;
  return { ...RUHIG, at: [lerp(end[0], ziel[0], u), lerp(-0.32, ziel[1], u) + 2.6 * u * (1 - u), lerp(end[2], ziel[2], u)], ry: lerp(ry, VOR, u), neig: 1.32 * (1 - u), nick: -0.9 * (1 - u), flossen: 0.8 * (1 - u), frei: false };
}
/** Wie tief das Brett unter dem Springer nachgibt, an der Spitze, nach Sekunden im Takt */
const brett = (t: number): number => {
  if (t < 4.5) return -0.1 * smooth(2.4, 3.7, t);
  if (t < AB) return -0.1 - 0.16 * smooth(4.5, 4.8, t) * Math.max(0, Math.cos(((t - 4.5) / (AB - 4.5)) * 2 * TAU));
  return -0.26 * Math.exp(-(t - AB) * 1.7) * Math.cos((t - AB) * 13);
};

/* ------------------------------------------------ Tag, Nacht und Tipps */
/** Am Ende eines vergeblichen Versuchs ist niemand im Wasser. Dort hält die Schlange zur Nacht. */
const HALT = TAKT * 5;
export const schlafenszeit = (hour: number): boolean => hour >= 21.8 || hour < 6.2;
type Sprung = { readonly i: number; readonly ab: number; readonly von: Lage; readonly bad: V3 };
type Stand = { zeit: number; lief: number; /** seit wann alle schlafen */ ruht: number | null; wach: number; sprünge: readonly Sprung[]; /** wie viele der letzte Tipp springen ließ */ los: number };
const stand = perWorld('harzmeer/eiskante', (w): Stand => { const nacht = schlafenszeit(w.hour); return { zeit: w.time, lief: nacht ? HALT : TAKT * 2 + 2, ruht: nacht ? -Infinity : null, wach: -Infinity, sprünge: [], los: 0 }; });
const MÜDE = 3;
/** Bringt die Schlange auf den Stand der Uhr. Der Ablauf hängt an `w.time`: Steht die Weltuhr, hängt so niemand in der Luft. */
function jetzt(w: World): Stand {
  const s = stand(w), dt = w.time - s.zeit, nacht = schlafenszeit(w.hour);
  s.zeit = w.time;
  if (nacht && dt > UMLAUF) (s.lief = HALT), (s.ruht = -Infinity);
  else if (s.ruht !== null) {
    if (nacht) return s;
    (s.ruht = null), (s.wach = dt > UMLAUF ? -Infinity : w.time);
  } else if (w.time - s.wach > MÜDE) {
    const bis = Math.floor((s.lief - HALT) / UMLAUF + 1) * UMLAUF + HALT;
    s.lief += dt;
    if (nacht && s.lief >= bis) (s.lief = bis), (s.ruht = w.time);
  }
  return s;
}
/** Schlafen sie? */
export const schläft = (w: World): boolean => jetzt(w).ruht !== null;

/** Sprung auf Zuruf: hinaus ins Wasser vor dem Eis, dort planschen, mit einem Satz zurück an den eigenen Platz. Am Eis geht es gerade weg und gerade heran, seitwärts erst über dem Wasser: So streift niemand seinen Nachbarn. */
const TREIBT = -0.3, HOCH = 0.35, PLATSCH = HOCH + 0.95, OBEN = PLATSCH + 0.55, ZURÜCK = 4.2;
export const SPRUNG = ZURÜCK + 1.2;
/** Jeder Springer hat seinen eigenen Badeplatz: Wer vorn stand, badet am nächsten zum Brett, denn dorthin rückt er weiter. Der Mutlose badet allein davor. */
const badeplatz = (i: number, nr: number): V3 => (i === MUTLOS ? [1.2, 0, 11.4] : [4.5 - 1.9 * nr, 0, 9.2]);
function gesprungen({ von, bad: w }: Sprung, t: number, heim: Lage): Lage {
  const winkt = smooth(OBEN, OBEN + 0.3, t);
  if (t < HOCH) return { ...von, at: [von.at[0], von.at[1] - 0.12 * Math.sin((t / HOCH) * Math.PI), von.at[2]], flossen: lerp(von.flossen, 1, t / HOCH), frei: false };
  if (t < PLATSCH) { const u = (t - HOCH) / (PLATSCH - HOCH); return { ...RUHIG, at: [lerp(von.at[0], w[0], smooth(0.1, 1, u)), lerp(von.at[1], TREIBT, u) + 11 * u * (1 - u), lerp(von.at[2], w[2], u)], ry: von.ry + dreh(-von.ry) * smooth(0, 0.6, u), neig: -0.5 * Math.sin(u * Math.PI), flossen: 1, frei: false }; }
  if (t < ZURÜCK) { const tief = 1.5 * Math.sin(smooth(PLATSCH, OBEN, t) * Math.PI); return { ...RUHIG, at: [w[0], TREIBT - tief + 0.07 * Math.sin(t * 5) * winkt, w[2]], ry: TAU * smooth(OBEN + 0.3, OBEN + 1.7, t), wank: 0.16 * Math.sin(t * 5) * winkt, flossen: 0.55 + 0.45 * Math.sin(t * 16) * winkt, frei: false }; }
  const u = (t - ZURÜCK) / (SPRUNG - ZURÜCK), k = smooth(0, 1, u);
  return { ...heim, at: [lerp(w[0], heim.at[0], smooth(0, 0.8, u)), lerp(TREIBT, heim.at[1], k) + 11 * u * (1 - u), lerp(w[2], heim.at[2], k)], ry: heim.ry * k, neig: heim.neig * k, flossen: lerp(1, heim.flossen, k), frei: false };
}
/** Ein Tipp. Der erste gilt dem Mutlosen; ab dem dritten springen alle anderen, die gerade stehen, von vorn nach hinten. Er traut sich nur auf Zuruf und bliebe ihnen sonst in der Flugbahn. Ist noch jemand unterwegs, springt niemand: In der Luft kämen sich sonst zwei in die Quere. */
export function anstoßen(w: World, mal: number): void {
  const s = jetzt(w);
  s.los = 0;
  s.sprünge = s.sprünge.filter((q) => w.time < q.ab + SPRUNG);
  if (s.ruht !== null || w.time - s.wach < MÜDE || mal === 2 || s.sprünge.length) return;
  const wer = mal === 1 ? [MUTLOS] : Array.from({ length: ZAHL }, (_, i) => i).filter((i) => i !== MUTLOS).sort((a, b) => reihum(b, s.lief).at[0] - reihum(a, s.lief).at[0]);
  let nr = 0;
  for (const i of wer) {
    const ab = w.time + nr * 0.22, von = reihum(i, s.lief + nr * 0.22);
    // Wer schon auf dem Brett steht, springt ohnehin gleich.
    if (!von.frei || (i !== MUTLOS && von.at[0] > BRETT)) continue;
    s.sprünge = [...s.sprünge, { i, ab, von, bad: badeplatz(i, nr) }];
    nr++;
  }
  s.los = nr;
}
/** Wie viele der letzte Tipp springen ließ. Danach richten sich Text und Ton. */
export const losgesprungen = (w: World): number => stand(w).los;
/** Stellung aller sechs. Nach einem Tipp klatscht die Schlange und hüpft, `ruhig` weniger hoch. */
export function pinguine(w: World, tipps: readonly { readonly zeit: number; readonly nr: number }[] = [], ruhig = false): readonly Lage[] {
  const s = jetzt(w), t = w.time, schlaf = s.ruht !== null ? smooth(0, MÜDE, t - s.ruht) : 1 - smooth(0, MÜDE, t - s.wach);
  return Array.from({ length: ZAHL }, (_, i) => {
    const p = reihum(i, s.lief), q = s.sprünge.find((v) => v.i === i && t >= v.ab && t < v.ab + SPRUNG);
    if (q) return gesprungen(q, t - q.ab, p);
    if (!p.da || !p.frei) return p;
    const atem = Math.sin(t * 1.3 + i * 1.1), platz = p.at[0];
    // Schlafend geht eine Welle durch die Reihe: Einer lehnt sich an, alle lehnen sich an.
    let stups = 0, hopp = 0;
    for (const z of tipps) {
      const her = t - z.zeit - (schlaf > 0.5 ? (platz + 6) * 0.13 : 0.35 + (i * 0.37) % 0.5);
      if (her <= 0 || her > 2.2) continue;
      if (schlaf > 0.5) stups = Math.max(stups, Math.sin(Math.min(1, her / 1.6) * Math.PI));
      else hopp = Math.max(hopp, Math.abs(Math.sin(her * 6.5)) * smooth(2.2, 1.4, her) * smooth(0, 0.2, her));
    }
    const h = hopp * (1 - schlaf);
    return { ...p, at: [p.at[0], p.at[1] + 0.35 * h * (ruhig ? 0.3 : 1), p.at[2]], flossen: Math.max(p.flossen, h), nick: Math.max(p.nick, schlaf * (0.5 + 0.06 * atem)), neig: p.neig + 0.2 * stups * schlaf, kopf: p.kopf * (1 - schlaf), lider: schlaf * (1 - 0.8 * stups), wank: p.wank + 0.03 * atem * schlaf };
  });
}
export type Spritzer = { readonly x: number; readonly z: number; readonly alter: number; readonly stark: number };
/** So viele spritzen höchstens zugleich, siehe `test/eiskante.test.ts`. */
export const SPRITZER = 5;
/** Wo es in den letzten `dauer` Sekunden gespritzt hat, in Tischkoordinaten */
export function spritzer(w: World, dauer: number): readonly Spritzer[] {
  const s = jetzt(w), n = Math.floor(s.lief / TAKT), t = s.lief - n * TAKT, aus: Spritzer[] = [], da = (u: number, v: number, alter: number, stark: number): void => { const [x, z] = amBerg(u, v); if (alter >= 0 && alter < dauer) aus.push({ x, z, alter, stark }); };
  const nr = (m: number): number => (((4 - m) % ZAHL) + ZAHL) % ZAHL;
  // Wer auf dem Brett dran war, in diesem Takt und im vorigen
  if (s.ruht === null) for (const [m, alter] of [[n - 1, t + TAKT - NASS], [n, t - NASS]] as const) if (nr(m) !== MUTLOS) da(LANDET[0], LANDET[2], alter, 1);
  for (const q of s.sprünge) { const [x, , z] = q.bad; da(x, z, w.time - q.ab - PLATSCH, q.i === MUTLOS ? 1.2 : 0.9); }
  return aus;
}
/** Biegung des Bretts an seiner Spitze */
export function brettbiegung(w: World): number {
  const s = jetzt(w), n = Math.floor(s.lief / TAKT), t = s.lief - n * TAKT, i = (((4 - n) % ZAHL) + ZAHL) % ZAHL;
  return s.ruht !== null ? 0 : i === MUTLOS ? -0.1 * smooth(1.8, 3.5, t) * smooth(7.8, 6.2, t) : brett(t);
}
