import type { Geo, Opt } from '../../../view/geo.ts';
import { flieger, motiv } from './blatt.ts';
import { C, DRY, type Flaeche, feld } from './kit.ts';
import { titelband } from './schrift.ts';

/*
 * Das Dach ist der Papierhut der Drucker, gefaltet aus einem alten Tischrand-Boten und in den Nacken geschoben.
 * Zwei Papierflächen treffen sich im First; der First fällt von der Mitte zu den Spitzen links und rechts.
 */
const W = 7, TIEF = 4.15, KREMPE = 1.2, SPITZE = 3.5, KIPP = 0.12;
export const TRAUFE = 5;
/** Vergilbt, damit sich das Dach bei Tag vom Schnee abhebt */
const HUT = 0xc0b088, HUT_HELL = 0xd3c8aa;
const cos = Math.cos(KIPP), sin = Math.sin(KIPP);
const bauch = (x: number): number => Math.sqrt(Math.max(1 - Math.abs(x / W) ** 6, 0));
/** Höhe des Firsts über der Krempe an der Stelle x */
const first = (x: number): number => KREMPE + SPITZE * (1 - Math.min(Math.abs(x) / W, 1));
/** s = 1 vorn, −1 hinten; y zählt von der Unterkante nach oben. */
const punkt = (s: number, x: number, y: number, h: number): [number, number, number] => {
  const z = s * (TIEF * bauch(x) * (1 - Math.min(y / first(x), 1)) + h), u = y + h * 0.5;
  return [x, TRAUFE + u * cos + z * sin, z * cos - u * sin];
};
/** Fläche mit y nach unten ab Höhe `top`, von außen gesehen richtig herum */
const seiteVon = (s: number, top: number): Flaeche => (x, y, h) => punkt(s, s * x, top - y, h);
const schraeg = (s: number): Flaeche => (x, v, h) => punkt(s, s * x, (1 - v) * first(x), h);

export const SCHILD = { w: 9.4, h: 1.55, y: 5.55, z: 4.42 } as const;

/** Zeilenhöhen über der Unterkante; die Zeilen 1 und 2 machen links Platz für das Bild. */
const ZEILEN = [0, 1, 2, 3, 4, 5].map((i) => KREMPE + 0.34 + i * 0.44);
const BILD = { x: -2.7, w: 2.45, y: KREMPE + 0.6, h: 0.84 } as const;
/** Spalten einer Zeile. Keine läuft über den Mittelfalz. */
const spalten = (y: number): readonly (readonly [number, number])[] => {
  const half = W * (1 - (y - KREMPE) / SPITZE) - 0.75, pic = y > BILD.y - 0.1 && y < BILD.y + BILD.h + 0.1;
  return ([[-half, pic ? BILD.x - 0.15 : -0.1], [0.1, half]] as const).filter(([a, b]) => b - a > 0.3);
};
/** Aufdruck auf dem Hut: weit genug vor dem Papier, damit die Wölbung ihn nicht verschluckt */
const druck = (g: Geo, f: Flaeche, x: number, y: number, w: number, h: number, color: number, layer = 5): void => feld(g, f, x, y, w, h, color, layer, { snow: 0.3, nx: Math.ceil(w / 0.45) });

export function hut(g: Geo): void {
  const paper: Opt = { snow: 0.34 };
  for (const s of [1, -1]) {
    feld(g, schraeg(s), -W, 0, 2 * W, 1, HUT, 0, { ...paper, nx: 28, ny: 5, back: true });
    // Umgeschlagene Krempe
    feld(g, seiteVon(s, KREMPE), -W, 0, 2 * W, KREMPE + 0.06, HUT_HELL, 9, { ...paper, nx: 28, back: true });
    feld(g, (x, y, h) => punkt(s, s * x, KREMPE, h + 0.072 * (1 - y)), -W, 0, 2 * W, 1, HUT_HELL, 0, { ...paper, nx: 28, back: true });
    // Grobe Druckzeilen, damit es auch von fern Zeitung ist
    const f = seiteVon(s, 0);
    ZEILEN.forEach((y, i) => { for (const [a, b] of spalten(y)) druck(g, f, a, -y - 0.13, b - a, i ? 0.17 : 0.24, i ? C.satz : C.bild); });
    feld(g, f, BILD.x, -BILD.y - BILD.h, BILD.w, BILD.h, C.bild, 5, { snow: 0.2, nx: 6, ny: 2 });
  }
}
/** Papier des Huts von unten, so breit wie die Halle */
export function hutInnen(g: Geo, halb: number): void {
  for (const s of [1, -1]) feld(g, (x, v) => punkt(s, s * x, (1 - v) * first(x), -0.07), -halb, 0, 2 * halb, 1, HUT_HELL, 0, { snow: 0, nx: 10, ny: 4, back: true, stuff: 'putz' });
}
export function hutNah(g: Geo): void {
  for (const s of [1, -1]) {
    const f = seiteVon(s, 0);
    // Feine Zeilen zwischen den groben
    ZEILEN.forEach((z, i) => { for (const d of [0.12, 0.21]) for (const [a, b] of spalten(z + d)) for (let k = 0, n = Math.ceil((b - a) / 1.7), w = (b - a) / n; k < n; k++) druck(g, f, a + k * w + 0.05, -z - d - 0.03, (w - 0.1) * ((i * 5 + k * 3) % 4 ? 1 : 0.6), 0.04, C.satz, 5.5); });
    motiv(g, f, s > 0 ? 'berg' : 'auge', BILD.x + 0.8, -BILD.y - BILD.h + 0.04, 0.76, 7, HUT_HELL);
    // Mittelfalz und Schatten unter dem Umschlag
    feld(g, f, -0.02, -first(0) + 0.05, 0.04, SPITZE - 0.1, C.satz, 3, { snow: 0.3, ny: 6 });
    feld(g, f, -W + 0.4, -KREMPE - 0.06, 2 * W - 0.8, 0.06, C.bild, 5, { snow: 0, nx: 27 });
    // Text auf der Krempe steht kopf, wie bei jedem gefalteten Hut
    const k = seiteVon(s, KREMPE);
    for (let i = 0; i < 5; i++) for (let c = 0; c < 8; c++) {
      if (s > 0 && c > 0 && c < 7) continue;
      const x = -6 + c * 1.52;
      feld(g, k, x + ((i * 3 + c) % 5 === 0 ? 0.5 : 0), 0.16 + i * 0.19, 1.3 - ((i * 3 + c) % 5 === 0 ? 0.5 : 0), 0.075, C.satz, 11.5, { snow: 0.4, nx: 2 });
    }
  }
  // Falz trifft fast immer das falsche Dach. Dieses hier am häufigsten.
  const at = (s: number, x: number, y: number): [number, number, number] => punkt(s, x, y, 0.1);
  flieger(g, ...at(1, -2.6, 2.7), 2.7, 0.75, 0.75);
  flieger(g, ...at(1, 3.6, 2), -2.5, 0.8, 0.7);
  flieger(g, ...at(-1, 1.2, 3.2), 0.4, 0.8, 0.75);
}

/** Schriftband vor der Krempe, den Titel setzt `schriftbandTitel`. Die Buchstaben leuchten bei Nacht, solange Strom da ist. */
export function schriftband(g: Geo): void {
  const { w, h, y, z } = SCHILD;
  g.box(w, h, 0.14, 0, y, z - 0.14, C.schild, { snow: 0.6 });
  for (const s of [-1, 1]) {
    g.box(w + 0.16, 0.08, 0.2, 0, s < 0 ? y - 0.06 : y + h - 0.02, z - 0.13, C.messing, { snow: 0.6 });
    g.box(0.1, h - 0.01, 0.2, s * (w / 2 + 0.03), y, z - 0.13, C.messing, { snow: 0.3 });
    for (const x of [1.6, 4.2]) g.beam([s * x, y + 0.5, z - 0.12], [s * x, y + 0.55, z - 0.55], 0.05, C.eisen, DRY);
  }
  // Doppelte Linie wie unter dem Titelkopf im Heft
  g.box(w - 0.9, 0.06, 0.05, 0, y + 0.2, z, 0xffcf86, { snow: 0, glow: 1.1 });
  g.box(w - 0.9, 0.022, 0.05, 0, y + 0.13, z, 0xffcf86, { snow: 0, glow: 1.1 });
}
export const schriftbandTitel = (g: Geo): void => titelband(g, 0, SCHILD.y + 0.94, SCHILD.z - 0.005, SCHILD.w - 1.3, 0.07, 0xffcf86, { snow: 0, glow: 1.35 });
