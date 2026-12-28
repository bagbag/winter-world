import { TAU } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { polster } from '../../einrichtung.ts';
import { C, FLOOR, dielen, draht, fleck, globe, kassette, kuppe, laterne, dreh, mark, stab, streifen, vorn } from './kit.ts';

/** Pfeiffers Dienststube, lokal zum Empfangsgebäude: x 3,36 bis 5,73, z −1,46 bis 1,61. Zifferblätter und Zeiger liegen beim Gebäude. */
const F = FLOOR, WALL = -1.44;
/** Tafel, auf der Pfeiffer über Herrn Eilig Buch führt */
export const TALLY = { x: 5.1, y: 1.36, z: WALL + 0.05, w: 0.84, h: 0.56 } as const;

const chalk = (g: Geo, ax: number, ay: number, bx: number, by: number) => mark(g, Math.hypot(bx - ax, by - ay), 0.014, TALLY.x + (ax + bx) / 2, TALLY.y + (ay + by) / 2, TALLY.z + 0.024, 0xf4f2ea, { rz: Math.atan2(by - ay, bx - ax) });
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

/** Seine Laterne am Haken: brennt nachts und übernimmt bei Stromausfall. `y` ist ihr Fuß. */
export const OFFICE_FLAME = [3.49, F + 0.7, 0.14] as const;

/** Schreibtisch: Telegraf, grüne Lampe, das Buch über Herrn Eilig, Tee */
function schreibtisch(g: Geo): void {
  g.at(4.98, F, -1.02, 0, () => {
    g.stuff = 'holz';
    g.box(1.3, 0.05, 0.6, 0, 0.605, 0, C.holz);
    for (const [y, c] of [[0.63, C.holz], [0.595, C.holzDunkel]] as const) stab(g, [-0.65, y, 0.3], [0.65, y, 0.3], 0.025, c, { stuff: 'lack' });
    for (const s of [-1, 1]) {
      g.box(0.34, 0.6, 0.52, s * 0.44, 0, 0, C.holzDunkel);
      for (let i = 0; i < 3; i++) {
        kassette(g, 0.29, 0.165, s * 0.44, 0.115 + i * 0.18, 0.26, C.holz);
        kuppe(g, 0.018, s * 0.44, 0.115 + i * 0.18, 0.285, C.messing, { rx: Math.PI / 2, stuff: 'metall' });
      }
    }
    g.stuff = 'lack';
    vorn(g, 1.16, 0.006, 0.48, 0, 0.655, 0, 0x2f5a4c, { stuff: 'stoff' });
    // Das Buch, auf der Seite von heute; ein Band liegt schon voll daneben
    vorn(g, 0.36, 0.03, 0.25, 0.02, 0.661, 0.08, 0x7a2e2a, { ry: -0.08, stuff: 'stoff' });
    for (const s of [-1, 1]) {
      // Je Seite zwei Lagen: Zum Falz hin steigt das Papier an
      vorn(g, 0.17, 0.022, 0.23, 0.02 + s * 0.085, 0.69, 0.08, 0xe2d6bc, { ry: -0.08 });
      vorn(g, 0.165, 0.006, 0.225, 0.02 + s * 0.084, 0.713, 0.08, C.papier, { ry: -0.08, rz: s * -0.04 });
      for (let i = 0; i < 5; i++) mark(g, 0.12 - ((i + s) % 3) * 0.02, 0.008, 0.02 + s * 0.085, 0.7225, 0.01 + i * 0.035, 0x6a5a48, { rx: -Math.PI / 2, ry: -0.08 });
    }
    g.cyl(0.006, 0.004, 0.17, 0.2, 0.67, 0.2, 0x2a3a5a, { rz: Math.PI / 2 - 0.05, ry: 0.5 }, 5);
    // Lampe mit gewölbtem Glasschirm
    dreh(g, [[0.09, 0], [0.088, 0.014], [0.03, 0.028], [0.014, 0.05], [0.012, 0.25]], -0.4, 0.66, -0.08, C.messing, 10, { stuff: 'metall' });
    dreh(g, [[0.135, 0], [0.128, 0.035], [0.1, 0.075], [0.05, 0.1], [0, 0.106]], -0.4, 0.92, -0.04, 0x2f8a5a, 12, { glow: 1.8 });
    g.ball(0.04, -0.4, 0.925, -0.04, C.birne, { glow: 4 }, 6);
    // Telegraf mit Papierstreifen bis auf den Boden
    g.stuff = 'metall';
    vorn(g, 0.24, 0.05, 0.18, 0.42, 0.66, 0.0, C.holzHell, { stuff: 'holz' });
    dreh(g, [[0, -0.02], [0.07, -0.02], [0.074, 0], [0.07, 0.02], [0.02, 0.026], [0, 0.034]], 0.42, 0.82, -0.03, C.messing, 12, { rx: Math.PI / 2 });
    g.box(0.05, 0.1, 0.05, 0.42, 0.7, -0.03, C.messing);
    stab(g, [0.32, 0.74, 0.06], [0.52, 0.73, 0.06], 0.01, C.messing);
    dreh(g, [[0.022, 0], [0.024, 0.012], [0, 0.02]], 0.32, 0.744, 0.06, C.dunkel, 7);
    g.stuff = 'lack';
    // Der Streifen fällt über die Kante und ringelt sich, seit Tagen ungelesen
    streifen(g, [[0.42, 0.88, -0.02], [0.36, 0.86, 0.12], [0.29, 0.79, 0.27], [0.25, 0.66, 0.35], [0.25, 0.4, 0.36], [0.25, 0.16, 0.38], [0.25, 0.04, 0.43], [0.22, 0.012, 0.52], [0.12, 0.012, 0.6], [0.02, 0.05, 0.6], [-0.02, 0.09, 0.55], [0.03, 0.1, 0.5], [0.09, 0.05, 0.5], [0.05, 0.012, 0.56]], 0.035, C.papier);
    // Teetasse mit Henkel, ein angebissenes Butterbrot auf einem Fahrplan
    dreh(g, [[0.026, 0], [0.04, 0.03], [0.043, 0.08], [0.037, 0.08], [0.034, 0.065], [0, 0.065]], -0.2, 0.66, 0.17, 0xf0e8d8, 10);
    fleck(g, 0.034, -0.2, 0.727, 0.17, 0x7a3a1c, { rx: -Math.PI / 2 });
    draht(g, [[-0.16, 0.73, 0.17], [-0.128, 0.72, 0.17], [-0.13, 0.69, 0.17], [-0.166, 0.682, 0.17]], 0.006, 0xf0e8d8, 5);
    mark(g, 0.19, 0.15, -0.46, 0.663, 0.17, C.papier, { rx: -Math.PI / 2, ry: 0.2 });
    dreh(g, [[0.05, 0], [0.056, 0.012], [0.046, 0.022], [0, 0.022]], -0.46, 0.664, 0.17, 0xb87a3c, 8, { sz: 0.8, ry: 0.5 });
    vorn(g, 0.07, 0.007, 0.05, -0.46, 0.685, 0.17, 0xf0d070, { ry: 0.5 });
  });
}
/** Drehstuhl mit runder Lehne, die Sitzmulde passt nur Pfeiffer */
function drehstuhl(g: Geo): void {
  g.at(4.9, F, -0.38, 0.5, () => {
    dreh(g, [[0.17, 0.29], [0.205, 0.31], [0.2, 0.355], [0.12, 0.355], [0, 0.34]], 0, 0, 0, 0x7a2e2a, 12, { stuff: 'stoff' });
    g.stuff = 'metall';
    stab(g, [0, 0.05, 0], [0, 0.3, 0], 0.026, C.eisenDunkel);
    for (let i = 0; i < 4; i++) {
      const a = i * (TAU / 4), c = Math.cos(a), s = Math.sin(a);
      stab(g, [0, 0.1, 0], [c * 0.19, 0.035, s * 0.19], 0.016, C.eisenDunkel);
      kuppe(g, 0.026, c * 0.19, 0.012, s * 0.19, C.eisenDunkel);
    }
    g.stuff = 'holz';
    for (const s of [-1, 1]) stab(g, [s * 0.13, 0.32, 0.15], [s * 0.14, 0.62, 0.2], 0.014, C.holzDunkel);
    draht(g, [[-0.19, 0.6, 0.1], [-0.14, 0.63, 0.18], [0, 0.65, 0.215], [0.14, 0.63, 0.18], [0.19, 0.6, 0.1]], 0.024, C.holzDunkel, 8);
    g.stuff = 'lack';
    polster(g, 0.27, 0.19, 0.05, 0, 0.41, 0.185, 0x7a2e2a, { rx: 0.14 });
  });
}
/** Hebelbank am Fenster, jede Farbe hat ihre Aufgabe und einer klemmt */
function hebelbank(g: Geo): void {
  g.at(5.02, F, 1.18, 0, () => {
    g.stuff = 'metall';
    g.box(1.15, 0.2, 0.42, 0, 0, 0, 0x3a4248);
    g.box(1.15, 0.03, 0.5, 0, 0.2, 0, C.stahl);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.21, t = i === 1 ? 0.62 : i === 3 ? -0.05 : -0.32, c = [0xc8302a, 0xc8302a, 0x3f78b8, 0xf4efe4, 0xf0b93a][i]!, sin = -Math.sin(t), cos = Math.cos(t);
      // Kulisse, Stange, farbige Hülse, blank gegriffener Knauf
      g.box(0.05, 0.02, 0.36, x, 0.23, 0, 0x2a3036);
      stab(g, [x, 0.18, 0], [x, 0.2 + cos * 0.5, sin * 0.5], 0.018, C.stahl);
      g.beam([x, 0.2 + cos * 0.44, sin * 0.44], [x, 0.2 + cos * 0.68, sin * 0.68], 0.028, c, { stuff: 'lack' });
      stab(g, [x, 0.2 + cos * 0.68, sin * 0.68], [x, 0.2 + cos * 0.73, sin * 0.73], 0.013, C.stahl);
      g.ball(0.035, x, 0.2 + cos * 0.75, sin * 0.75, C.messing, {}, 7);
      stab(g, [x + 0.03, 0.2 + cos * 0.4, sin * 0.4 - 0.03], [x + 0.03, 0.2 + cos * 0.66, sin * 0.66 - 0.04], 0.007, C.stahl);
      for (const s of [-1, 1]) mark(g, 0.09, 0.05, x, 0.145, s * 0.2115, c, { ry: s < 0 ? Math.PI : 0, stuff: 'lack' });
    }
    g.stuff = 'lack';
    g.box(0.12, 0.09, 0.006, 0.21, 0.5, -0.03, C.papier, { rz: 0.1 });
    // Putzlappen und Ölkännchen, wegen des Klemmenden
    kuppe(g, 0.075, -0.36, 0.23, -0.17, 0xc8b890, { ry: 0.4, sy: 0.35, sz: 0.7, stuff: 'stoff' });
    dreh(g, [[0.045, 0], [0.045, 0.05], [0.02, 0.075], [0.006, 0.13], [0, 0.13]], 0.5, 0.23, 0.12, C.kupfer, 8, { stuff: 'metall' });
  });
}
/** Schlüsselbrett, Kelle, Mütze und Laterne an der Hallenwand */
function brett(g: Geo): void {
  g.at(3.38, F, -0.3, Math.PI / 2, () => {
    vorn(g, 0.72, 0.46, 0.025, 0, 1.16, 0.012, C.holzDunkel, { stuff: 'holz' });
    for (const s of [-1, 1]) { g.box(0.03, 0.49, 0.04, s * 0.36, 1.145, 0.02, C.holz, { stuff: 'holz' }); g.box(0.76, 0.03, 0.048, 0, 1.375 + s * 0.235, 0.02, C.holz, { stuff: 'holz' }); }
    for (let i = 0; i < 10; i++) {
      const x = -0.28 + (i % 5) * 0.14, y = 1.52 - Math.floor(i / 5) * 0.2;
      mark(g, 0.05, 0.022, x, y + 0.035, 0.026, C.papier);
      stab(g, [x, y, 0.02], [x, y, 0.05], 0.006, C.messing, { stuff: 'metall' });
      if (i === 7) continue; // Der fehlt seit dem Frühjahr
      g.at(x, y, 0.036, 0, () => {
        const o = { rz: ((i * 37) % 7 - 3) * 0.03, stuff: 'metall' } as const, c = i % 3 ? C.stahl : C.messing;
        fleck(g, 0.026, 0, -0.018, 0, c, o);
        fleck(g, 0.012, 0, -0.012, 0.001, 0x3a2418);
        vorn(g, 0.01, 0.075, 0.006, 0, -0.115, 0, c, o);
        mark(g, 0.026, 0.02, 0.013, -0.1, 0.002, c, o);
      });
    }
    g.box(1.0, 0.05, 0.05, -0.1, 0.98, 0.02, C.holzHell, { stuff: 'holz' });
    for (const x of [-0.44, -0.18, 0.16]) stab(g, [x, 1.0, 0.02], [x, 1.03, 0.1], 0.009, C.messing, { stuff: 'metall' });
    // Kelle: grüne Scheibe, weißer Spiegel
    g.cyl(0.075, 0.075, 0.015, -0.18, 0.72, 0.06, 0x3f9a62, { rx: Math.PI / 2 }, 14);
    fleck(g, 0.05, -0.18, 0.7275, 0.069, C.papier);
    vorn(g, 0.025, 0.22, 0.02, -0.18, 0.79, 0.06, C.holzHell, { stuff: 'holz' });
    // Dienstmütze mit Band, Schirm und Kokarde
    dreh(g, [[0.088, 0], [0.09, 0.05], [0.12, 0.09], [0.116, 0.108], [0.06, 0.116], [0, 0.112]], 0.16, 0.86, 0.11, 0xb23a34, 14, { stuff: 'stoff' });
    dreh(g, [[0.0915, 0.004], [0.0935, 0.044]], 0.16, 0.86, 0.11, 0x2a2220, 14, { stuff: 'stoff' });
    g.ball(0.085, 0.16, 0.862, 0.165, C.dunkel, { sy: 0.1, sz: 0.85, rx: 0.25 }, 8);
    fleck(g, 0.018, 0.16, 0.888, 0.206, C.messing, { stuff: 'metall' });
  });
  laterne(g, ...OFFICE_FLAME, 0xb23a34, 1.2);
}
/** Kanonenofen hinter der Tür, davor trocknen die Pantoffeln */
function ofen(g: Geo): void {
  g.at(3.78, F, -1.06, 0, () => {
    g.stuff = 'metall';
    vorn(g, 0.62, 0.012, 0.66, 0, 0, 0.08, 0x6a6e70);
    dreh(g, [[0.15, 0.08], [0.205, 0.12], [0.205, 0.18], [0.19, 0.22], [0.215, 0.42], [0.18, 0.58], [0.205, 0.6], [0.2, 0.63], [0.12, 0.66], [0, 0.665]], 0, 0, 0, 0x33393e, 13);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; stab(g, [Math.cos(a) * 0.14, 0.12, Math.sin(a) * 0.14], [Math.cos(a) * 0.2, 0.01, Math.sin(a) * 0.2], 0.022, 0x33393e); }
    // Feuertür mit Glut hinter dem Rost
    vorn(g, 0.2, 0.19, 0.05, 0, 0.255, 0.185, 0x2a2f33);
    mark(g, 0.15, 0.13, 0, 0.35, 0.214, 0x7a2410, { glow: -1.1, stuff: 'lack' });
    for (let i = 0; i < 5; i++) fleck(g, 0.022, -0.05 + i * 0.026, 0.31 + (i % 3) * 0.012, 0.218 + i * 0.0012, i % 2 ? 0xffb040 : 0xff7a24, { sy: 1.5 + (i % 3) * 0.6, glow: -2.4, stuff: 'lack' });
    for (let i = 0; i < 4; i++) stab(g, [-0.05 + i * 0.033, 0.28, 0.222], [-0.05 + i * 0.033, 0.42, 0.222], 0.006, C.dunkel);
    g.ball(0.016, 0.085, 0.35, 0.225, C.messing, {}, 5);
    // Rohr bis unter die Decke, mit Schelle
    dreh(g, [[0.045, 0.6], [0.045, 1.05], [0.053, 1.055], [0.053, 1.095], [0.045, 1.1], [0.045, 2.7]], 0, 0, -0.06, 0x3b3f44, 9);
    // Emaillierte Teekanne
    dreh(g, [[0.075, 0], [0.1, 0.02], [0.1, 0.065], [0.07, 0.105], [0.05, 0.11], [0.045, 0.122], [0, 0.128]], 0.02, 0.665, 0.07, 0xb23a34, 11, { stuff: 'lack' });
    g.ball(0.014, 0.02, 0.8, 0.07, C.dunkel, {}, 5);
    draht(g, [[0.1, 0.7, 0.07], [0.15, 0.72, 0.075], [0.175, 0.775, 0.08]], 0.014, 0xb23a34, 4, { stuff: 'lack' });
    draht(g, [[-0.06, 0.755, 0.07], [-0.05, 0.84, 0.07], [0.02, 0.875, 0.07], [0.09, 0.84, 0.07], [0.1, 0.755, 0.07]], 0.007, C.dunkel, 7);
    g.stuff = 'lack';
    for (const s of [-1, 1]) {
      vorn(g, 0.08, 0.02, 0.2, s * 0.065 + 0.02, 0.012, 0.4, 0x5c3a26, { ry: s * 0.15, stuff: 'stoff' });
      g.ball(0.042, s * 0.05 + 0.02, 0.035, 0.45, 0x3f6a4d, { sy: 0.8, sz: 1.5, ry: s * 0.15, stuff: 'stoff' }, 6);
    }
  });
}

export function office(g: Geo): void {
  dielen(g, 3.37, 5.73, 81, [-0.7, 0.1]);
  // Uhrenbrett
  g.box(2.1, 0.09, 0.05, 4.62, 2.56, WALL + 0.02, C.holzDunkel, { stuff: 'holz' });
  g.box(2.1, 0.05, 0.12, 4.62, 1.74, WALL + 0.05, C.holzDunkel, { stuff: 'holz' });
  // Kreidetafel mit Strichlisten, darüber ein rennendes Männchen
  g.box(TALLY.w + 0.09, TALLY.h + 0.09, 0.03, TALLY.x, TALLY.y - TALLY.h / 2 - 0.045, TALLY.z - 0.025, C.holzHell, { stuff: 'holz' });
  for (const s of [-1, 1]) { vorn(g, 0.05, TALLY.h + 0.1, 0.03, TALLY.x + s * (TALLY.w / 2 + 0.025), TALLY.y - TALLY.h / 2 - 0.05, TALLY.z, C.holzHell, { stuff: 'holz' }); vorn(g, TALLY.w, 0.05, 0.03, TALLY.x, TALLY.y - 0.025 + s * (TALLY.h / 2 + 0.025), TALLY.z, C.holzHell, { stuff: 'holz' }); }
  mark(g, TALLY.w, TALLY.h, TALLY.x, TALLY.y, TALLY.z + 0.01, 0x24312d, { stuff: 'putz' });
  // Verwischtes von gestern, Kreide und Schwamm auf der Leiste
  for (const [x, y, w] of [[-0.12, -0.08, 0.3], [0.2, -0.15, 0.22]] as const) mark(g, w, 0.09, TALLY.x + x, TALLY.y + y, TALLY.z + 0.014, 0x33433e, { rz: 0.12 });
  g.box(TALLY.w * 0.6, 0.02, 0.06, TALLY.x, TALLY.y - TALLY.h / 2 - 0.05, TALLY.z + 0.03, C.holzHell, { stuff: 'holz' });
  vorn(g, 0.09, 0.035, 0.045, TALLY.x - 0.14, TALLY.y - TALLY.h / 2 - 0.03, TALLY.z + 0.035, 0xd9b04a, { stuff: 'stoff' });
  g.cyl(0.007, 0.007, 0.05, TALLY.x + 0.08, TALLY.y - TALLY.h / 2 - 0.045, TALLY.z + 0.035, 0xf4f2ea, { rz: Math.PI / 2 }, 5);
  fleck(g, 0.028, TALLY.x + 0.02, TALLY.y + 0.2, TALLY.z + 0.024, 0xf4f2ea);
  chalk(g, 0.01, 0.17, -0.03, 0.1);
  chalk(g, -0.03, 0.1, 0.02, 0.05);
  chalk(g, -0.03, 0.1, -0.09, 0.08);
  chalk(g, 0.0, 0.15, 0.06, 0.12);
  chalk(g, 0.0, 0.15, -0.07, 0.14);
  mark(g, 0.09, 0.07, TALLY.x + 0.09, TALLY.y + 0.105, TALLY.z + 0.024, 0xf4f2ea);
  schreibtisch(g);
  drehstuhl(g);
  hebelbank(g);
  brett(g);
  ofen(g);
  globe(g, 4.62, 2.42, 0.45, 3.05, 0.13, 1.9);
}
