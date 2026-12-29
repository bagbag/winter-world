import { TAU, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { InteriorPlan } from '../../contract.ts';
import { titel } from '../../buecherkuppen/schrift.ts';
import { polster } from '../../einrichtung.ts';
import type { Model, V3 } from '../../model.ts';
import { DRY, F, LAGE, Netz, brocken, efeu, mauer, relief, wurf, type Loch, type Mauer, type Wand } from './kit.ts';
import { FREI, heraus, wer } from './laden.ts';
import type { Stand } from './zustand.ts';

/*
 * Bergfried aus einer Papprolle. Winkel zählen ab +z (zum Betrachter) nach +x.
 * Die Wand ist vorn bis auf Brusthöhe des oberen Podests eingestürzt, dahinter steigt die Spindeltreppe.
 */
const INNEN = 1.86, SPINDEL = 0.26;
const aussen = (v: number): number => 2.3 - 0.026 * Math.max(0, v) + (v > KRANZ - 0.01 ? 0.2 : 0);
const KRANZ = LAGE * 22, WEHR = LAGE * 24;
const WAND: Wand = (u, v, s, p = 0) => {
  const r = s > 0.5 ? aussen(v) + p - (1 - s) * 0.4 : INNEN - p + s * 0.4;
  return [Math.sin(u) * r, v, Math.cos(u) * r];
};
/** Winkel in -π…π */
const wende = (u: number): number => Math.atan2(Math.sin(u), Math.cos(u));
/** Mauerkrone: vorn tief, links steil, rechts in Stufen hinauf zu den Zinnen */
const krone = (u0: number): number => {
  const u = wende(u0), rechts = u > 0, w = Math.abs(u), h = 4.5 + 5.1 * (rechts ? smooth(0.75, 2.15, w) : smooth(0.4, 1.15, w)) + (wurf(Math.floor(w * 5), rechts ? 3 : 8) - 0.5) * 0.7;
  if (h < WEHR - 0.35) return h;
  return (((u + TAU) * 9) / TAU) % 1 < 0.56 ? WEHR + LAGE * 3 : WEHR;
};
/** Treppe: beginnt neben der Tür und windet sich mit sinkendem Winkel hinauf. */
export const TREPPE = { stufen: 32, hoch: 0.2, winkel: 0.235, von: 1.42 } as const;
const PODEST = TREPPE.stufen * TREPPE.hoch;
/** Winkel, an dem die Treppe das Podest erreicht, und Ende des Treppenlochs: darunter bleiben 1,5 Kopffreiheit. */
const AN = TREPPE.von - TREPPE.stufen * TREPPE.winkel + TAU, LOCH = AN + 1.78;
const TUER: Loch = { u0: 1.46, u1: 1.96, v0: 0, v1: 2 };
const SCHARTEN: readonly Loch[] = [{ u0: -0.66, u1: -0.55, v0: 2, v1: 3.2 }, { u0: 2.7, u1: 2.81, v0: 2.8, v1: 4 }, { u0: 4.2, u1: 4.31, v0: 5.2, v1: 6.4 }].map((l) => (l.u0 < 0 ? { ...l, u0: l.u0 + TAU, u1: l.u1 + TAU } : l));
/** Hier fehlt der Stein, und man sieht, woraus die Burg wirklich ist. */
const PAPPE: Loch = { u0: 0.42, u1: 1.02, v0: 2.4, v1: 4 };
const MAUER: Mauer = { at: WAND, u0: 0, u1: TAU, krone, fuss: () => -0.5, stein: TAU / 23, keim: 11, loch: [TUER, ...SCHARTEN], kahl: PAPPE, rund: true, glattInnen: true };

const ring = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
const keil = (n: Netz, a: number, b: number, r0: number, r1: number, y0: number, y1: number, farbe: number): void =>
  n.block([ring(a, r0, y1), ring(b, r0, y1), ring(b, r1, y1), ring(a, r1, y1), ring(a, r0, y0), ring(b, r0, y0), ring(b, r1, y0), ring(a, r1, y0)], farbe);

/* ---------------------------------------------- Bretterkammer im Turmkopf */
/** Vorderwand als Sehne: Mitte M, längs L, nach vorn N */
const VON = 2.36, BIS = 4.92, HAUS = 1.6;
const A = ring(VON, INNEN - 0.05, PODEST), B = ring(BIS, INNEN - 0.05, PODEST), BREIT = Math.hypot(B[0] - A[0], B[2] - A[2]);
const L = [(A[0] - B[0]) / BREIT, (A[2] - B[2]) / BREIT] as const, N = [-L[1], L[0]] as const, M = [(A[0] + B[0]) / 2, (A[2] + B[2]) / 2] as const;
/** s längs der Vorderwand (rechts positiv), t davor */
const K = (s: number, y: number, t: number): V3 => [M[0] + L[0] * s + N[0] * t, PODEST + y, M[1] + L[1] * s + N[1] * t];
const DREH = Math.atan2(N[0], N[1]);
const FENSTER = { s: 0.52, y: 0.62, w: 0.66, h: 0.66 } as const, KTUER = { s: -0.72, w: 0.62, h: 1.34 } as const;
export const KAMMER: V3 = K(FENSTER.s, FENSTER.y + 0.33, 0);

const grund = (g: Geo): void => {
  mauer(g, MAUER);
  const n = new Netz(), holz = new Netz();
  // Kranz mit Kragsteinen, nur wo die Wand noch hoch genug steht
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; if (krone(a) > KRANZ + 0.3) keil(n, a - 0.05, a + 0.05, 2.02, 2.27, KRANZ - 0.34, KRANZ + 0.006, F.werkstein); }
  // Spindel und Stufen
  for (let i = 0; i < TREPPE.stufen; i++) {
    const a = TREPPE.von - i * TREPPE.winkel, y = (i + 1) * TREPPE.hoch;
    keil(n, a, a - TREPPE.winkel - 0.03, SPINDEL - 0.04, INNEN + 0.01, y - 0.27, y - 0.006, i % 3 ? F.werksteinDunkel : F.werkstein);
  }
  n.in(g, { snow: 0.12 });
  g.cyl(SPINDEL, SPINDEL, PODEST + 0.3, 0, -0.3, 0, F.werksteinDunkel, { snow: 0.4 }, 8);
  g.cyl(INNEN + 0.02, INNEN + 0.02, 0.3, 0, -0.28, 0, F.stein[4], { snow: 0.15 }, 18);
  // Gewände der Tür
  const gewaende = new Netz();
  for (const u of [TUER.u0, TUER.u1]) for (let i = 0; i < 5; i++) keil(gewaende, u - 0.05, u + 0.05, 1.9, 2.36, i * 0.4 + 0.01, i * 0.4 + 0.39, i % 2 ? F.werkstein : F.werksteinDunkel);
  keil(gewaende, TUER.u0 - 0.11, TUER.u1 + 0.11, 1.9, 2.38, 1.994, 2.34, F.werkstein);
  gewaende.in(g, { snow: 0.8 });
  // Podest: Bohlen als Keile, darunter Kragbalken
  const m = 13, bis = AN + TAU;
  for (let i = 0; i < m; i++) keil(holz, LOCH + ((bis - LOCH) * i) / m + 0.006, LOCH + ((bis - LOCH) * (i + 1)) / m - 0.006, SPINDEL - 0.03, INNEN + 0.02, PODEST - 0.12, PODEST + 0.006, [F.brett, 0x7f5836, 0x9a6d46][i % 3]!);
  // Kammer: Vorderwand aus Brettern mit Tür und Fenster
  const wand = (s0: number, s1: number, y0: number, y1: number, c: number, t = 0.05): void => holz.block([K(s0, y0, t), K(s1, y0, t), K(s1, y1, t), K(s0, y1, t), K(s0, y0, 0), K(s1, y0, 0), K(s1, y1, 0), K(s0, y1, 0)], c);
  const bretter = 15;
  for (let i = 0; i < bretter; i++) {
    const s0 = -BREIT / 2 + (BREIT * i) / bretter + 0.005, s1 = s0 + BREIT / bretter - 0.01, sm = (s0 + s1) / 2, c = [F.brett, F.brettHell, 0x80593a, 0x9b7048][Math.floor(wurf(i, 77) * 4)]!;
    if (Math.abs(sm - KTUER.s) < KTUER.w / 2) wand(s0, s1, KTUER.h, HAUS, c);
    else if (Math.abs(sm - FENSTER.s) < FENSTER.w / 2) { wand(s0, s1, 0, FENSTER.y, c); wand(s0, s1, FENSTER.y + FENSTER.h, HAUS, c); } else wand(s0, s1, 0, HAUS, c);
  }
  // Hinterlegung, sonst schiene die Kammer durch jede Fuge
  const rand = BREIT / 2 + 0.02, [f0, f1] = [FENSTER.s - FENSTER.w / 2, FENSTER.s + FENSTER.w / 2];
  for (const [s0, s1, y0, y1] of [[-rand, f0, 0, HAUS + 0.04], [f1, rand, 0, HAUS + 0.04], [f0, f1, 0, FENSTER.y], [f0, f1, FENSTER.y + FENSTER.h, HAUS + 0.04]] as const) wand(s0, s1, y0, y1, F.brettDunkel, -0.012);
  // Eckpfosten schließen den Spalt zur runden Mauer.
  for (const s of [-1, 1]) {
    const e = ([[0, 0.06], [HAUS - 0.006, 0.06], [HAUS - 0.006, -0.22], [0, -0.22]] as const).flatMap(([y, t]) => [K(s * (BREIT / 2 - 0.03), y, t), K(s * (BREIT / 2 + 0.12), y, t)]);
    holz.block([0, 1, 3, 2, 6, 7, 5, 4].map((i) => e[i]!), F.brettDunkel);
  }
  wand(KTUER.s - KTUER.w / 2 - 0.06, KTUER.s + KTUER.w / 2 + 0.06, 0, KTUER.h + 0.04, 0x6f7d74, 0.03);
  for (const s of [-1, 1]) wand(FENSTER.s + s * 0.38 - 0.05, FENSTER.s + s * 0.38 + 0.05, FENSTER.y - 0.06, FENSTER.y + FENSTER.h + 0.06, F.brettHell, 0.08);
  for (const y of [FENSTER.y - 0.05, FENSTER.y + FENSTER.h + 0.05]) wand(FENSTER.s - 0.43, FENSTER.s + 0.43, y - 0.05, y + 0.05, F.brettHell, 0.09);
  // Pultdach, hinten an der Turmwand höher; obenauf Schnee
  const weiss = new Netz(), dach = 12, tief = (s: number): number => Math.sqrt(Math.max(0.02, (INNEN - 0.02) ** 2 - s * s)) - Math.hypot(M[0], M[1]);
  for (let i = 0; i < dach; i++) {
    const s0 = -BREIT / 2 + (BREIT * i) / dach, s1 = s0 + BREIT / dach - 0.012, t0 = -Math.max(0.02, tief(s0)), t1 = -Math.max(0.02, tief(s1)), v = 0.34 + wurf(i, 6) * 0.12, y = (t: number): number => HAUS + 0.12 - t * 0.42;
    const blatt = (net: Netz, lo: number, hi: number, vor: number, c: number): void => net.block([K(s0, y(vor) + lo, vor), K(s1, y(vor) + lo, vor), K(s1, y(t1) + lo, t1), K(s0, y(t0) + lo, t0), K(s0, y(vor) + hi, vor), K(s1, y(vor) + hi, vor), K(s1, y(t1) + hi, t1), K(s0, y(t0) + hi, t0)], c);
    blatt(holz, 0, 0.06, v, i % 2 ? F.brettDunkel : 0x6d4b31);
    blatt(weiss, 0.06, 0.15 + wurf(i, 9) * 0.05, v - 0.07, F.schnee);
  }
  holz.in(g, { snow: 0.25 });
  weiss.in(g);
  // Ofenrohr
  const rohr = K(-1.05, 0, -0.5);
  g.cyl(0.08, 0.08, 1.3, rohr[0], PODEST + 1.65, rohr[2], F.eisen, DRY, 8); g.cone(0.17, 0.13, rohr[0], PODEST + 3, rohr[2], F.eisen, {}, 8);
  // Fensterkreuz; dahinter liegt die Kammer
  const p = K(FENSTER.s, 0, 0.02);
  g.box(0.03, FENSTER.h, 0.016, p[0], PODEST + FENSTER.y, p[2], F.brettDunkel, { ry: DREH, snow: 0 }); g.box(FENSTER.w, 0.03, 0.016, p[0], PODEST + FENSTER.y + FENSTER.h / 2, p[2], F.brettDunkel, { ry: DREH, snow: 0 });
  efeu(g, WAND, ranke, 330, 0.3, 21);
};
/** Mündung des Ofenrohrs */
export const ROHR: V3 = (() => { const r = K(-1.05, 0, -0.5); return [r[0], PODEST + 3.15, r[2]] as const; })();

/** Efeu links vorn bis unter die Zinnen, ein Ausläufer um die Tür */
function ranke(r: (k: number) => number): readonly [number, number] | null {
  // Drei Ranken aus einem Stock
  const v = r(0) ** 1.35 * 9.4, zweig = Math.floor(r(3) * 3), mitte = [-1.5 - v * 0.05, -1.1 + v * 0.02, -0.85 + v * 0.055][zweig]!, breit = Math.max(0.07, 0.34 - v * 0.03), u = mitte + 0.1 * Math.sin(v * 1.6 + zweig * 2) + (r(1) - 0.5) * 2 * breit * r(2) ** 0.5;
  if (v > [5.2, 9.4, 4.4][zweig]!) return null;
  return v < krone(u) + 0.15 && !SCHARTEN.some((l) => wende(l.u0) - 0.05 < u && u < wende(l.u1) + 0.05 && v > l.v0 && v < l.v1) ? [u, v] : null;
}

const nah = (g: Geo): void => {
  relief(g, MAUER);
  efeu(g, WAND, ranke, 700, 0.17, 57);
  efeu(g, WAND, (r) => { const v = r(0) * 3.4, u = 2.35 + 0.12 * Math.sin(v * 3) + (r(1) - 0.5) * (0.5 - v * 0.1); return [u, v]; }, 190, 0.16, 58);
  // Wellpappe: reicht unter die Nachbarsteine, denn der Rand der Lücke folgt dem Verband
  const n = new Netz(), wellen = 26, weg: V3 = [0, 3.2, 0];
  const u = (i: number): number => PAPPE.u0 - 0.22 + ((PAPPE.u1 - PAPPE.u0 + 0.44) * i) / (wellen * 2), welle = (i: number, v: number): V3 => ring(u(i), aussen(v) - (i % 2 ? 0.03 : 0.1), v);
  for (let i = 0; i < wellen * 2; i++) n.viereck(welle(i, PAPPE.v0 - 0.1), welle(i + 1, PAPPE.v0 - 0.1), welle(i + 1, PAPPE.v1 + 0.1), welle(i, PAPPE.v1 + 0.1), i % 2 ? F.pappe : F.pappeHell, weg);
  n.in(g, DRY);
  // Seil als Handlauf an der Spindel und Geländer vor dem Podest
  for (const a of [4.98, 5.45, 5.95, 6.42]) { const p = ring(a, INNEN - 0.12, PODEST); g.cyl(0.03, 0.035, 0.72, p[0], PODEST, p[2], F.brettDunkel, { snow: 0.4 }, 6); }
  for (const h of [0.36, 0.66]) for (let i = 0; i < 3; i++) { const a = [4.98, 5.45, 5.95, 6.42]; g.beam(ring(a[i]!, INNEN - 0.12, PODEST + h), ring(a[i + 1]!, INNEN - 0.12, PODEST + h), 0.018, 0xcdb084, { snow: 0.4 }); }
  // Tür der Kammer: Bänder, Klinke, Fußmatte. Zwei Decken lüften auf dem Geländer.
  const an = (s: number, y: number, t: number, w: number, h: number, d: number, c: number): void => { const p = K(s, y, t); g.box(w, h, d, p[0], p[1], p[2], c, { ry: DREH, snow: 0.1 }); };
  for (const y of [0.25, 0.98]) an(KTUER.s - 0.12, y, 0.045, 0.4, 0.045, 0.02, F.eisen);
  an(KTUER.s + 0.22, 0.62, 0.06, 0.05, 0.1, 0.05, F.senf); an(KTUER.s, 0.002, 0.24, 0.5, 0.02, 0.26, F.stroh);
  an(FENSTER.s, FENSTER.y - 0.07, 0.15, 0.8, 0.04, 0.16, F.brettHell);
  // Auf dem Fensterbrett: Tannenzapfen, der Größe nach
  for (let i = 0; i < 4; i++) { const p = K(FENSTER.s - 0.27 + i * 0.17, FENSTER.y - 0.03, 0.17); g.cone(0.028 + i * 0.008, 0.08 + i * 0.022, p[0], p[1], p[2], 0x6a4528, { snow: 0.3 }, 7); }
  // Besen neben der Turmtür, Fegerand
  const b = ring(2.16, 2.52, 0);
  g.beam([b[0] + 0.12, 0.3, b[2]], [b[0] - 0.12, 1.35, b[2] + 0.02], 0.024, F.brettHell, DRY); g.cone(0.13, 0.4, b[0] + 0.16, 0, b[2], F.stroh, { snow: 0.1 }, 8);
  // Herabgefallenes am Fuß
  for (let i = 0; i < 15; i++) { const a = -0.75 + wurf(i, 61) * 1.9, r = 2.5 + wurf(i, 62) * 1.1; brocken(g, Math.sin(a) * r, -0.1 - i * 0.004, Math.cos(a) * r, 0.25 + wurf(i, 63) * 0.4, i + 300); }
  // Eiszapfen am Sturz und unter dem Kranz
  for (let i = 0; i < 16; i++) { const a = 2.4 + wurf(i, 71) * 2.4, h = 0.18 + wurf(i, 72) * 0.4, p = ring(a, 2.2, KRANZ); g.cone(0.035, -h, p[0], KRANZ - 0.02, p[2], 0xcfe6f2, { snow: 0.2 }, 5); }
};

/* ---------------------------------------------------------------- Innen */
/*
 * Wer hier wohnt, bleibt offen. Durchs Fenster sieht man nur: Jemand ordnet gern, liest abends und deckt für zwei.
 * Ortskoordinaten: x längs der Bretterwand, z = 0 an ihrer Innenseite, nach hinten negativ, y ab dem Podest.
 */
const TIEF = Math.hypot(M[0], M[1]), RUND = INNEN - 0.06, HOCH = HAUS + 0.02, WEIT = Math.acos(TIEF / RUND);
const LAMPE: V3 = [0.12, 1.16, -0.62];
const inKammer = (g: Geo, f: () => void): void => g.at(M[0], PODEST, M[1], DREH, f);
/** Gebogene Rückwand, a von -1 bis 1 */
const rueck = (a: number, y: number, vor = 0): V3 => [Math.sin(a * WEIT) * (RUND - vor), y, TIEF - Math.cos(a * WEIT) * (RUND - vor)];

export const kammerlicht = (turm: V3, s: () => Stand): InteriorPlan => ({
  at: [turm[0] + M[0], turm[1] + PODEST, turm[2] + M[1]], ry: DREH,
  box: { x0: -1.72, x1: 1.72, y0: 0, y1: HOCH + 0.02, z0: TIEF - RUND, z1: 0 },
  lights: [
    { kind: 'fenster', at: [FENSTER.s, FENSTER.y + 0.33, 0], size: [FENSTER.w, FENSTER.h], ry: Math.PI, on: () => 1 - s().laden },
    // Petroleum und Holz: Auf der Ruine gibt es kein Netz.
    { kind: 'kerze', at: LAMPE, color: 0xffb765, power: 1, on: () => (s().licht ? 1 : 0) },
    { kind: 'ofen', at: [-0.95, 0.4, -0.35], power: 0.5, on: () => (s().licht ? 1 : 0) },
  ],
});
/** Innenhaut aus Brettern und der Vorhang, einen Spalt offen */
export const kammerhaut = (g: Geo): void => inKammer(g, () => {
  const n = new Netz(), boden = new Netz(), m = 10;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * 2 - 1, b = ((i + 1) / m) * 2 - 1;
    // `Netz` wendet Flächen vom Bezugspunkt fort, er liegt deshalb hinter der Wand.
    n.viereck(rueck(a, 0), rueck(b, 0), rueck(b, HOCH), rueck(a, HOCH), F.brettHell, rueck((a + b) / 2, 0.8, -1));
    const vorn = (q: number, y: number): V3 => [rueck(q, 0)[0], y, 0];
    boden.viereck(rueck(a, 0.012), rueck(b, 0.012), vorn(b, 0.012), vorn(a, 0.012), F.brett, [0, -5, 0]);
    boden.viereck(rueck(a, HOCH), rueck(b, HOCH), vorn(b, HOCH), vorn(a, HOCH), F.brettDunkel, [0, 9, 0]);
  }
  n.in(g, { stuff: 'latten' }); boden.in(g, { stuff: 'bretter' });
  for (const s of [-1, 1]) g.box(0.16, FENSTER.h + 0.04, 0.02, FENSTER.s + s * 0.27, FENSTER.y - 0.02, -0.03, F.rot, { stuff: 'stoff', glow: 0.12, ry: s * 0.12 });
});
export const kammerzeug = (g: Geo): void => inKammer(g, () => {
  const holz = { stuff: 'holz' } as const, metall = { stuff: 'metall' } as const, stoff = { stuff: 'stoff' } as const;
  /** An die runde Wand stellen, Schauseite in den Raum */
  const anWand = (a: number, y: number, f: () => void): void => { const [x, , z] = rueck(a, 0, 0.02); g.at(x, y, z, -a * WEIT, f); };
  // Bett unter dem Bord, die Decke aus Streifen, das Kissen noch eingedrückt
  anWand(0.24, 0, () => {
    g.box(1.15, 0.3, 0.5, 0, 0, 0.3, F.brettDunkel, holz); g.box(1.1, 0.1, 0.46, 0, 0.3, 0.3, F.creme, stoff);
    for (let i = 0; i < 6; i++) g.box(0.148, 0.03, 0.5, -0.31 + i * 0.15, 0.39, 0.31, [F.rot, F.creme, F.blau, F.senf, 0x4f7a56, F.rot][i]!, stoff);
    polster(g, 0.24, 0.1, 0.36, -0.5, 0.39, 0.3, F.creme, { rz: -0.15 });
  });
  // Bord mit Gläsern, nach Größe und Farbe geordnet; eins fehlt
  anWand(0.3, 0.6, () => {
    g.box(1.05, 0.03, 0.17, 0, 0, 0.12, F.brettDunkel, holz);
    for (let i = 0; i < 8; i++) if (i !== 5) { const h = 0.09 + i * 0.012; g.cyl(0.04, 0.04, h, -0.44 + i * 0.125, 0.03, 0.12, [0x7a2f28, F.rot, 0xd8703c, F.senf, 0x8aa04a, 0, 0x3f6d94, 0x5a4a86][i]!, {}, 8); g.cyl(0.043, 0.043, 0.018, -0.44 + i * 0.125, 0.03 + h, 0.12, F.eisen, metall, 8); }
  });
  // Karte vom Tisch, mit Nadel dort, wo die Kapelle läutet
  anWand(0.3, 0.85, () => {
    g.box(0.72, 0.42, 0.02, 0, 0, 0.03, F.brett, holz); g.box(0.66, 0.36, 0.012, 0, 0.03, 0.04, F.creme, { stuff: 'putz' });
    g.box(0.34, 0.12, 0.006, -0.12, 0.08, 0.047, 0x86a06a); g.box(0.2, 0.17, 0.006, 0.2, 0.17, 0.047, 0x9fb7c9); g.box(0.6, 0.016, 0.006, 0, 0.22, 0.05, F.rot, { rz: 0.12 }); g.ball(0.022, 0.2, 0.27, 0.06, F.rot, {}, 6);
  });
  // Bücher am Bettende, auch sie nach der Größe
  anWand(0.78, 0.5, () => {
    g.box(0.5, 0.03, 0.2, 0, 0, 0.12, F.brettDunkel, holz);
    for (let i = 0; i < 7; i++) g.box(0.05, 0.15 + i * 0.018, 0.14, -0.19 + i * 0.058, 0.03, 0.12, [F.blau, F.rot, 0x4f7a56, F.senf, 0x5a4a86, F.brett, F.rot][i]!, { rz: i === 6 ? 0.12 : 0 });
  });
  // Tisch am Fenster: Kanne, zwei Becher, einer unbenutzt umgedreht
  g.box(0.86, 0.035, 0.36, FENSTER.s, 0.5, -0.27, F.brettHell, holz);
  for (const s of [-1, 1]) g.box(0.05, 0.5, 0.3, FENSTER.s + s * 0.36, 0, -0.27, F.brettDunkel, holz);
  g.at(FENSTER.s, 0.535, -0.27, 0, () => {
    g.ball(0.085, -0.17, 0.075, 0.02, F.blau, { sy: 0.85 }, 9); g.ball(0.018, -0.17, 0.16, 0.02, F.senf, {}, 5); g.beam([-0.1, 0.07, 0.02], [-0.03, 0.13, 0.03], 0.014, F.blau);
    g.cyl(0.036, 0.032, 0.075, 0.06, 0, 0.06, F.creme, {}, 8); g.cyl(0.032, 0.036, 0.075, 0.22, 0, 0.02, F.rot, {}, 8);
    // Zapfen, die noch einzuordnen sind
    for (let i = 0; i < 3; i++) g.cone(0.03, 0.08, 0.1 + i * 0.09, 0, -0.1, 0x6a4528, { rx: i ? 0 : 1.5 }, 6);
  });
  // Petroleumlampe am Haken
  g.beam([LAMPE[0], HOCH, LAMPE[2]], [LAMPE[0], LAMPE[1] + 0.13, LAMPE[2]], 0.008, F.eisen); g.cone(0.17, 0.1, LAMPE[0], LAMPE[1] + 0.05, LAMPE[2], 0x3f5a46, metall, 12);
  g.ball(0.055, LAMPE[0], LAMPE[1], LAMPE[2], 0xffd27a, { glow: 3, sy: 1.3 }, 8);
  // Kanonenofen unter dem Rohr
  g.cyl(0.17, 0.2, 0.62, -1.05, 0.05, -0.5, F.eisen, metall, 10); g.cyl(0.08, 0.08, 0.98, -1.05, 0.66, -0.5, F.eisen, metall, 8); g.box(0.16, 0.12, 0.02, -1.0, 0.24, -0.31, F.glut, { glow: 1.6, ry: 0.25 });
  // Flickenteppich
  for (let i = 0; i < 5; i++) g.box(0.9, 0.012, 0.09, 0.1, 0.014, -0.75 + i * 0.09, [F.blau, F.creme, F.rot, F.senf, F.blau][i]!, stoff);
});
/** Steht jemand so, dass er durchs Fenster schauen kann? Bezug für `before`. */
export const kammerfront = (turm: V3): readonly [V3, number] => [[turm[0] + M[0], turm[1], turm[2] + M[1]], DREH];

const laden = (g: Geo): void => {
  // Angeschlagen am rechten Rand, hängt nach links
  g.box(FENSTER.w + 0.04, FENSTER.h + 0.02, 0.035, -(FENSTER.w + 0.04) / 2, 0, 0, 0x5f7480, { snow: 0.05 });
  for (const y of [0.1, 0.5]) g.box(FENSTER.w, 0.05, 0.02, -(FENSTER.w + 0.04) / 2, y, 0.025, F.brettHell, DRY);
  g.cyl(0.05, 0.05, 0.01, -(FENSTER.w + 0.04) / 2, 0.31, 0.02, F.russ, { rx: Math.PI / 2, snow: 0 }, 10);
};
const scharnier = K(FENSTER.s + FENSTER.w / 2 + 0.02, FENSTER.y - 0.01, 0.115);
/** Traufe über dem Fenster: Hier rutscht der Schnee, wenn der Laden knallt. */
export const TRAUFE: readonly V3[] = [-0.9, -0.3, 0.3, 0.9].map((s) => K(s, HAUS + 0.1, 0.5));

/* Wer hinter dem Laden nachschaut. Davor liegt Dunkel, damit man die Kammer nicht mit leerem Fenster sieht. */
const dunkel = (g: Geo): void => void g.box(FENSTER.w, FENSTER.h, 0.012, 0, -FENSTER.h / 2, 0, 0x0c0d12, DRY);
/** Zwei Köpfe, der kleine tiefer: In der Kammer ist für zwei gedeckt. Schal und Mütze lassen offen, wer es ist. `r` ist der Kopf, `s` und `y` seine Mitte im Fenster. */
const KÖPFE = [{ s: -0.04, y: 0.4, r: 0.225 }, { s: -0.17, y: 0.15, r: 0.165 }] as const;
/** Eine Spur Eigenlicht, wie vom Schein einer Kerze */
const WARM = { snow: 0, glow: 0.16 } as const, AUGE = { x: 0.4, y: 0.16, z: 0.78, r: 0.31 } as const;
const kopf = (i: number) => (g: Geo): void => {
  const { r } = KÖPFE[i]!, haut = i ? 0xf2c4a0 : 0xe8b48e, haar = i ? 0xb5622c : 0xe9e4da;
  g.ball(r, 0, 0, 0, haut, WARM, 14);
  // Nasenspitze und rote Backen
  g.ball(r * (i ? 0.19 : 0.27), 0, -r * 0.12, r * 1.02, i ? 0xe89a80 : 0xdc8a70, WARM, 8);
  for (const k of [-1, 1]) {
    g.ball(r * 0.17, k * r * 0.56, -r * 0.16, r * 0.76, i ? 0xf0a48c : 0xe59a7c, { ...WARM, sz: 0.4 }, 6);
    // Oberlid: Es liegt ruhig über dem Auge, darunter blinzelt der Augapfel.
    g.ball(r * AUGE.r * 1.1, k * r * AUGE.x, r * (AUGE.y + 0.17), r * (AUGE.z - 0.1), haut, WARM, 8);
    // Innen hoch, außen tief: Er staunt und ist nicht böse.
    g.beam([k * r * 0.2, r * 0.68, r * 0.86], [k * r * 0.66, r * 0.56, r * 0.74], r * (i ? 0.045 : 0.085), haar, WARM);
  }
  // Schultern im Mantel, damit kein Kopf in der Luft hängt
  if (!i) g.ball(r * 1.1, 0, -r * 1.12, -r * 0.25, 0x4f7a56, { ...WARM, sy: 0.6, sz: 0.75 }, 12);
  if (i) {
    // Mütze mit Umschlag und Bommel
    g.ball(r * 0.98, 0, r * 0.5, -r * 0.12, F.blau, WARM, 12); g.torus(r * 0.84, r * 0.17, 0, r * 0.62, 0, F.creme, { ...WARM, rx: Math.PI / 2 });
    g.ball(r * 0.26, 0, r * 1.52, -r * 0.12, F.creme, WARM, 6);
  } else {
    // Weißer Schopf, der Schal reicht bis unter die Nase
    for (const k of [-1, 0, 1]) g.ball(r * 0.36, k * r * 0.42, r * 0.86, r * 0.2, haar, WARM, 7);
    for (const [y, c] of [[-0.62, F.rot], [-0.9, F.creme]] as const) g.torus(r * 0.84, r * 0.2, 0, r * y, 0, c, { ...WARM, rx: Math.PI / 2 });
  }
};
const augen = (i: number) => (g: Geo): void => {
  const { r } = KÖPFE[i]!, a = r * AUGE.r;
  for (const k of [-1, 1]) {
    g.ball(a, k * r * AUGE.x, 0, 0, 0xfffaf0, WARM, 10); g.ball(a * 0.6, k * r * AUGE.x * 0.94, 0, a * 0.62, i ? 0x3f7fc0 : 0x5a8a4a, { ...WARM, sz: 0.7 }, 8);
    g.ball(a * 0.34, k * r * AUGE.x * 0.92, 0, a * 0.92, 0x120e0c, { snow: 0, sz: 0.6 }, 6); g.ball(a * 0.12, k * r * AUGE.x * 0.92 + a * 0.16, a * 0.2, a * 1.08, 0xffffff, { snow: 0, glow: 0.6 }, 5);
  }
};
/** Geringelter Ärmel mit Fäustling, er reicht nach vorn (+z). Ursprung am Handgelenk. */
const arm = (g: Geo): void => {
  for (let i = 0; i < 6; i++) g.beam([0, 0, -0.12 - i * 0.1], [0, 0, -0.02 - i * 0.1], 0.085, i % 2 ? F.creme : F.rot, { snow: 0, glow: 0.08 });
  g.torus(0.09, 0.03, 0, 0, -0.01, F.creme, { snow: 0, glow: 0.08 });
  g.ball(0.125, 0, 0, 0.11, F.blau, { snow: 0, glow: 0.08, sz: 1.1 }, 10); g.ball(0.055, 0, 0.12, 0.08, F.blau, { snow: 0, glow: 0.08, sy: 1.4 }, 8);
};
const SCHILD = { w: 1, h: 0.46 } as const;
const schild = (g: Geo): void => {
  g.beam([0, -0.16, 0], [0, 0.2, 0], 0.022, F.brettHell, DRY);
  g.box(SCHILD.w + 0.06, SCHILD.h + 0.06, 0.025, 0, 0.17, -0.004, F.brettDunkel, DRY); g.box(SCHILD.w, SCHILD.h, 0.03, 0, 0.2, 0, F.creme, { snow: 0, glow: 0.14 });
};
export const bergfried: Model<Stand> = {
  name: 'bergfried',
  area: { x0: -3.7, x1: 3.7, z0: -2.6, z1: 3.7, top: 11.1 },
  base: grund, detail: nah,
  parts: [
    { name: 'laden', at: scharnier, draw: laden },
    { name: 'dunkel', at: K(FENSTER.s, FENSTER.y + FENSTER.h / 2, 0.036), draw: dunkel },
    ...KÖPFE.flatMap(({ s, y, r }, i) => [
      { name: `kopf${i}`, at: K(FENSTER.s + s, FENSTER.y + y, 0.03), draw: kopf(i) },
      { name: `augen${i}`, parent: `kopf${i}`, at: [0, r * AUGE.y, r * AUGE.z] as const, draw: augen(i) },
    ]),
    { name: 'arm', at: K(FENSTER.s - 0.12, FENSTER.y + 0.2, 0), draw: arm },
    { name: 'schild', parent: 'arm', at: [0, 0.08, 0.12], draw: schild, schrift: (g) => titel(g, 'Niemand da!', 0, 0.2 + SCHILD.h / 2, 0.018, F.rot, { breite: SCHILD.w * 0.86, hoehe: SCHILD.h * 0.8 }) },
  ],
  // Offen steht der Laden fast ganz an der Wand.
  pose: ({ laden, besuch, zeit, stunde, ruhig }) => {
    const { seit, nr } = besuch, da = seit < FREI && seit > 0.12, art = wer(Math.max(1, nr)), weg = art === 'schild';
    // Der Knall lässt den Laden kurz nachzittern.
    const zittert = seit < 0.5 ? Math.sin(seit * 60) * 0.05 * (1 - seit / 0.5) * (ruhig ? 0.3 : 1) : 0;
    const müde = stunde > 1.5 && stunde < 4.8 ? 0.5 : 1, wink = ruhig ? 0 : 0.14 * Math.sin(zeit * 9);
    const blick = Math.sin((seit - 1.1) * 2.3), zwinkert = (b: number): number => 1 - 0.92 * smooth(b - 0.08, b, seit) * (1 - smooth(b + 0.06, b + 0.16, seit));
    const o = heraus(besuch, 0.1), dreht = smooth(1.35, 1.8, seit) * (1 - smooth(3.7, 4, seit));
    return {
      laden: { ry: DREH + (1 - laden) * 2.7 + Math.abs(zittert) },
      dunkel: { ry: DREH, show: da },
      ...Object.fromEntries(KÖPFE.flatMap((_, i) => {
        const h = heraus(besuch, i * 0.45), zwei = art === 'zwei', t = -0.42 * (1 - h);
        // Der Kleine drängelt sich vor, der Große rückt zur Seite und wieder heran.
        const schiebt = zwei ? heraus(besuch, 0.45) * (i ? 0 : 0.12) + (ruhig ? 0 : 0.018 * Math.sin(seit * 7 + i * 2.4) * h) : 0;
        return [
          [`kopf${i}`, { show: da && !weg && h > 0.02 && (i === 0 || zwei), x: N[0] * t + L[0] * schiebt, y: i ? -0.1 * (1 - h) : 0, z: N[1] * t + L[1] * schiebt, ry: DREH + (ruhig ? 0 : 0.3 * (i ? -blick : blick)), rz: ruhig ? 0 : 0.07 * Math.sin(seit * 1.9 + i * 2) }],
          [`augen${i}`, { sy: müde * zwinkert(1.9 + i * 0.35) * zwinkert(2.7 + i * 0.6) * (i ? 1 : zwinkert(2.95)) }],
        ];
      })),
      arm: { show: da && weg && o > 0.02, x: N[0] * (0.62 * o - 0.4), z: N[1] * (0.62 * o - 0.4), ry: DREH },
      // Hochkant durch das Fenster, dann dreht es sich um.
      schild: { ry: (1 - dreht) * 1.5, rz: wink * dreht },
    };
  },
  lamps: [], windows: [], signs: [], smokes: [],
};
