import type { Geo } from '../../../view/geo.ts';
import { C, FLOOR, globe, lathe, mark, patch } from './kit.ts';

/** Pfeiffers Dienststube, lokal zum Empfangsgebäude: x 3,36 bis 5,73, z −1,46 bis 1,61. Zifferblätter und Zeiger liegen beim Gebäude. */
const F = FLOOR, WALL = -1.44;
/** Tafel, auf der Pfeiffer über Herrn Eilig Buch führt */
export const TALLY = { x: 5.1, y: 1.36, z: WALL + 0.05, w: 0.84, h: 0.56 } as const;

const chalk = (g: Geo, ax: number, ay: number, bx: number, by: number) => mark(g, Math.hypot(bx - ax, by - ay), 0.014, TALLY.x + (ax + bx) / 2, TALLY.y + (ay + by) / 2, TALLY.z + 0.024, 0xf4f2ea, { rz: Math.atan2(by - ay, bx - ax), glow: -0.4 });
/** So viele Striche passen auf die Tafel. Danach wischt Pfeiffer und fängt vorn an. */
export const TALLY_MAX = 40;
/** Ecken je Strich. Wer nur die ersten n Striche zeigen will, zeichnet n × STROKE Ecken. */
export const STROKE = 6;
/** Je Fehlversuch ein Strich, der fünfte quer */
export function tally(g: Geo): void {
  g.snow = 0;
  for (let n = 0; n < TALLY_MAX; n++) {
    const b = Math.floor(n / 5), k = n % 5, x = -0.35 + (b % 4) * 0.17, y = -0.02 - Math.floor(b / 4) * 0.13;
    if (k < 4) chalk(g, x + k * 0.028, y, x + k * 0.028 + 0.005, y - 0.09);
    else chalk(g, x - 0.015, y - 0.075, x + 0.1, y - 0.015);
  }
}

export function office(g: Geo): void {
  for (let i = 0; i < 9; i++) patch(g, 2.36, 0.018, 4.55, F + 0.006, -1.2 + i * 0.34, 0x6e4526);
  // Uhrenbrett
  g.box(2.1, 0.09, 0.05, 4.62, 2.56, WALL + 0.02, C.holzDunkel);
  g.box(2.1, 0.05, 0.12, 4.62, 1.74, WALL + 0.05, C.holzDunkel);
  // Kreidetafel mit Strichlisten, darüber ein rennendes Männchen
  g.box(TALLY.w + 0.1, TALLY.h + 0.1, 0.04, TALLY.x, TALLY.y - TALLY.h / 2 - 0.05, TALLY.z - 0.025, C.holzHell);
  g.box(TALLY.w, TALLY.h, 0.02, TALLY.x, TALLY.y - TALLY.h / 2, TALLY.z, 0x24312d);
  g.ball(0.028, TALLY.x + 0.02, TALLY.y + 0.2, TALLY.z + 0.014, 0xf4f2ea, { sz: 0.3, glow: 0.4 }, 7);
  chalk(g, 0.01, 0.17, -0.03, 0.1);
  chalk(g, -0.03, 0.1, 0.02, 0.05);
  chalk(g, -0.03, 0.1, -0.09, 0.08);
  chalk(g, 0.0, 0.15, 0.06, 0.12);
  chalk(g, 0.0, 0.15, -0.07, 0.14);
  g.box(0.09, 0.07, 0.01, TALLY.x + 0.09, TALLY.y + 0.07, TALLY.z + 0.014, 0xf4f2ea, { glow: 0.4 });
  // Schreibtisch: Telegraf, grüne Lampe, das Buch über Herrn Eilig, Tee
  g.at(4.98, F, -1.02, 0, () => {
    g.box(1.3, 0.06, 0.6, 0, 0.6, 0, C.holz);
    g.box(1.2, 0.02, 0.5, 0, 0.66, 0, 0x2f5a4c);
    for (const s of [-1, 1]) {
      g.box(0.34, 0.6, 0.52, s * 0.44, 0, 0, C.holzDunkel);
      for (let i = 0; i < 3; i++) {
        g.box(0.28, 0.15, 0.02, s * 0.44, 0.05 + i * 0.18, 0.27, C.holz);
        g.ball(0.018, s * 0.44, 0.125 + i * 0.18, 0.29, C.messing, {}, 6);
      }
    }
    g.box(0.34, 0.05, 0.24, 0.02, 0.68, 0.08, 0x7a2e2a, { ry: -0.08 });
    for (const s of [-1, 1]) g.box(0.17, 0.02, 0.23, 0.02 + s * 0.085, 0.73, 0.08, C.papier, { ry: -0.08, rz: s * -0.06 });
    for (let i = 0; i < 4; i++) g.box(0.1, 0.004, 0.012, 0.11, 0.756, 0.01 + i * 0.04, 0x6a5a48);
    g.cyl(0.07, 0.09, 0.02, -0.4, 0.68, -0.08, C.messing, {}, 12);
    g.cyl(0.012, 0.012, 0.24, -0.4, 0.7, -0.08, C.messing, {}, 6);
    g.cyl(0.06, 0.13, 0.1, -0.4, 0.92, -0.04, 0x2f8a5a, { glow: 1.8 }, 12);
    g.ball(0.04, -0.4, 0.92, -0.04, C.birne, { glow: 4 }, 6);
    // Telegraf mit Papierstreifen bis auf den Boden
    g.box(0.24, 0.05, 0.18, 0.42, 0.68, 0.0, C.holzHell);
    g.cyl(0.07, 0.07, 0.03, 0.42, 0.8, -0.03, C.messing, { rx: Math.PI / 2 }, 14);
    g.box(0.05, 0.1, 0.05, 0.42, 0.72, -0.03, C.messing);
    g.beam([0.34, 0.76, 0.06], [0.52, 0.75, 0.06], 0.012, C.messing);
    let p = [0.42, 0.88, -0.02];
    for (const n of [[0.3, 0.84, 0.16], [0.24, 0.7, 0.32], [0.2, 0.4, 0.35], [0.12, 0.16, 0.38], [0.2, 0.012, 0.5], [0.0, 0.012, 0.58]]) {
      const l = Math.hypot(n[0]! - p[0]!, n[1]! - p[1]!, n[2]! - p[2]!);
      g.box(0.035, 0.005, l + 0.01, (p[0]! + n[0]!) / 2, (p[1]! + n[1]!) / 2, (p[2]! + n[2]!) / 2, C.papier, { ry: Math.atan2(n[0]! - p[0]!, n[2]! - p[2]!), rx: -Math.asin((n[1]! - p[1]!) / l) });
      p = n;
    }
    g.cyl(0.04, 0.035, 0.08, -0.18, 0.68, 0.16, C.papier, {}, 9);
    g.cyl(0.032, 0.032, 0.008, -0.18, 0.755, 0.16, 0x7a3a1c, {}, 9);
  });
  // Drehstuhl
  g.at(4.9, F, -0.38, 0.5, () => {
    g.cyl(0.2, 0.18, 0.06, 0, 0.3, 0, 0x7a2e2a, {}, 12);
    g.cyl(0.03, 0.03, 0.3, 0, 0, 0, C.eisenDunkel, {}, 7);
    for (let i = 0; i < 4; i++) g.beam([0, 0.1, 0], [Math.cos(i * 1.57) * 0.19, 0.02, Math.sin(i * 1.57) * 0.19], 0.018, C.eisenDunkel);
    g.box(0.32, 0.26, 0.04, 0, 0.42, 0.19, 0x7a2e2a, { rx: 0.14 });
  });
  // Hebelbank am Fenster, jede Farbe hat ihre Aufgabe und einer klemmt
  g.at(5.02, F, 1.18, 0, () => {
    g.box(1.15, 0.2, 0.42, 0, 0, 0, 0x3a4248);
    g.box(1.15, 0.03, 0.5, 0, 0.2, 0, C.stahl);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.21, t = i === 1 ? 0.62 : i === 3 ? -0.05 : -0.32, c = [0xc8302a, 0xc8302a, 0x3f78b8, 0xf4efe4, 0xf0b93a][i]!;
      const top: [number, number, number] = [x, 0.2 + Math.cos(t) * 0.72, Math.sin(t) * -0.72];
      g.beam([x, 0.18, 0], top, 0.018, C.stahl);
      g.beam([x, 0.2 + Math.cos(t) * 0.46, Math.sin(t) * -0.46], top, 0.028, c);
      g.ball(0.035, ...top, C.messing, {}, 7);
      g.box(0.09, 0.05, 0.012, x, 0.12, 0.215, c);
    }
    g.box(0.12, 0.09, 0.01, 0.21, 0.5, -0.03, C.papier, { rz: 0.1 });
  });
  // Schlüsselbrett, Kelle, Signalhorn und Mütze an der Hallenwand
  g.at(3.38, F, -0.3, Math.PI / 2, () => {
    g.box(0.72, 0.46, 0.03, 0, 1.16, 0.012, C.holzDunkel);
    for (let i = 0; i < 10; i++) {
      const x = -0.28 + (i % 5) * 0.14, y = 1.5 - Math.floor(i / 5) * 0.2;
      g.ball(0.012, x, y, 0.035, C.messing, {}, 5);
      if (i === 7) continue; // Der fehlt seit dem Frühjahr
      g.cyl(0.024, 0.024, 0.008, x, y - 0.039, 0.035, C.stahl, { rx: Math.PI / 2 }, 8);
      g.box(0.01, 0.07, 0.01, x, y - 0.12, 0.035, C.stahl);
      g.box(0.025, 0.012, 0.01, x + 0.01, y - 0.115, 0.035, C.stahl);
    }
    g.box(0.6, 0.05, 0.05, 0.02, 0.98, 0.02, C.holzHell);
    g.cyl(0.075, 0.075, 0.015, -0.18, 0.72, 0.06, 0x3f9a62, { rx: Math.PI / 2 }, 14);
    g.cyl(0.05, 0.05, 0.018, -0.18, 0.72, 0.061, C.papier, { rx: Math.PI / 2 }, 14);
    g.box(0.025, 0.2, 0.02, -0.18, 0.8, 0.06, C.holzHell);
    g.cyl(0.1, 0.09, 0.07, 0.16, 0.86, 0.1, 0xb23a34, {}, 14);
    g.cyl(0.115, 0.1, 0.03, 0.16, 0.93, 0.1, 0xb23a34, {}, 14);
    g.box(0.14, 0.012, 0.09, 0.16, 0.855, 0.18, C.dunkel, { rx: 0.2 });
    g.box(0.21, 0.022, 0.012, 0.16, 0.885, 0.192, C.messing);
  });
  // Kanonenofen hinter der Tür
  g.at(3.78, F, -1.06, 0, () => {
    lathe(g, [[0, 0.1], [0.17, 0.1], [0.21, 0.18], [0.19, 0.26], [0.22, 0.42], [0.18, 0.58], [0.2, 0.62], [0.12, 0.68], [0, 0.68]], 0, 0, 0, 0x33393e, 14);
    for (let i = 0; i < 3; i++) g.box(0.04, 0.12, 0.04, Math.cos(i * 2.1 + 0.5) * 0.15, 0, Math.sin(i * 2.1 + 0.5) * 0.15, 0x33393e);
    g.box(0.15, 0.13, 0.04, 0, 0.27, 0.2, C.feuer, { glow: -2.4 });
    for (let i = 0; i < 3; i++) g.box(0.012, 0.14, 0.02, -0.05 + i * 0.05, 0.265, 0.222, C.dunkel);
    g.cyl(0.045, 0.045, 0.72, 0, 0.66, -0.06, 0x3b3f44, {}, 9);
    g.cyl(0.085, 0.1, 0.1, 0.02, 0.68, 0.06, 0xb23a34, {}, 10);
    g.beam([0.1, 0.72, 0.06], [0.17, 0.77, 0.06], 0.014, 0xb23a34);
  });
  globe(g, 4.62, 2.42, 0.45, 3.05, 0.13);
}
