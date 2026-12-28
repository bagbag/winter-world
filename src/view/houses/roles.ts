/** Zeichen der Häuser mit Aufgabe: auch aus der Höhe auf einen Blick zu erkennen. */
import { TAU, type Rng } from '../../core/math.ts';
import type { SignOpts } from '../material.ts';
import { heart } from '../props.ts';
import { awning, bracket, displays } from './extras.ts';
import { type Frame, type Opening, floorBase, lantern, sprigBox } from './facade.ts';
import type { Look } from './look.ts';
import { DECKE, HOLZ, METALL, type Pen, STEIN, ZIEGEL, bulb, hoop, plate, rod } from './pen.ts';
import { bench, sled } from './props.ts';
import type { House } from '../../world/layout.ts';

const GOLD = 0xd0a23e, IRON = 0x2b2f33, SNOW = 0xe6edf6, CRUST = 0xb06f2c;
export const NAMES: Partial<Record<House['role'], { text: string; o: SignOpts }>> = {
  bäckerei: { text: 'Bäckerei Krume', o: { bg: '#7a2b2b' } },
  club: { text: 'Modellbauklub Kleine Welt', o: { bg: '#23415c' } },
  gasthof: { text: 'Zum Tellerrand', o: { bg: '#2f4a33' } },
  schule: { text: 'Alte Schule', o: { bg: '#4a3b2a' } },
  post: { text: 'Postamt', o: { bg: '#d2a23a', fg: '#2a2118' } },
};
/** Brezel in der xy-Ebene: unten der dicke Bauch, in der Mitte verschlungen, Enden auf dem Bauch */
function pretzel(p: Pen, x: number, y: number, z: number, r: number): void {
  const right: [number, number, number][] = [[-0.5, -0.62, 0.1], [-0.3, -0.3, 0.12], [0, -0.02, 0.1], [0.2, 0.3, 0.02], [0.42, 0.6, 0], [0.72, 0.66, 0], [0.98, 0.38, 0], [0.98, -0.04, 0], [0.74, -0.48, 0], [0.38, -0.76, 0], [0, -0.84, 0]];
  for (const s of [-1, 1])
    for (let i = 1; i < right.length; i++) {
      const [a, b, c] = right[i - 1]!, [d, e, f] = right[i]!, k = (0.09 + Math.min(1, i / 8) * 0.09) * r, lift = s > 0 && i < 4 ? 0.12 : 0;
      p.trim.beam([x + s * a * r, y + b * r, z + (c + lift) * r], [x + s * d * r, y + e * r, z + (f + lift) * r], k, CRUST, { snow: 0.4 });
      p.trim.ball(k, x + s * d * r, y + e * r, z + (f + lift) * r, CRUST, { snow: 0.4 }, 5);
      if (i > 4) for (const q of [0.3, 0.75]) p.near.box(0.05, 0.05, 0.04, x + s * (a + (d - a) * q) * r, y + (b + (e - b) * q) * r - 0.02, z + k, 0xf6f1e6, { rz: i + q, snow: 0 });
    }
}

export function role(p: Pen, l: Look, F: Frame, front: readonly Opening[], top: number, RH: number, r: Rng): void {
  const h = p.h, z = F.front(0), X = F.w / 2, n = p.near, t = p.trim, nm = NAMES[h.role];
  if (nm) {
    const y = h.role === 'club' ? 2.08 : 2.26, wide = Math.min(3.1, F.w - 1);
    if (h.role === 'gasthof') {
      // Hängt unter dem Erker, sonst verdeckt er es
      p.board(h.name || nm.text, 0, 1.96, F.front(1) + 0.61, 1.9, 0.4, nm.o);
      p.trim.box(2, 0.48, 0.06, 0, 1.72, F.front(1) + 0.57, 0x3a2a20, { snow: 0.8 });
      for (const s of [-0.7, 0.7]) p.trim.box(0.03, 0.3, 0.03, s, 2.15, F.front(1) + 0.5, 0x2b2f33, { snow: 0 });
    } else {
      p.board(h.name || nm.text, 0, y, F.front(1) + 0.13, wide, 0.5, nm.o);
      p.form.box(wide + 0.12, 0.6, 0.1, 0, y - 0.3, F.front(1) + 0.055, 0x3a2a20, { snow: 0.8 });
    }
  }
  const shopWindows = front.filter((q) => q.as === 'auslage');
  switch (h.role) {
    case 'bäckerei': {
      displays(p, F, shopWindows, 0x7a2b2b, (x, y, w) => {
        for (const [yy, zz, row] of [[y + 0.02, -0.2, 0], [y + 0.45, -0.38, 1]] as const) {
          const k = Math.round(w * (row ? 4 : 3.4));
          for (let i = 0; i < k; i++) {
            const u = x + ((i + 0.5) / k - 0.5) * (w - 0.1);
            if (row) n.ball(0.085, u, yy + 0.06, zz, [0xc98a3e, CRUST, 0xd9a662][i % 3]!, { sx: 1.25, sy: 0.7, snow: 0 }, 7);
            else if (i % 3 === 1) {
              n.box(0.24, 0.05, 0.2, u, yy, zz, 0x8a6242, { snow: 0 });
              for (let j = 0; j < 4; j++) n.ball(0.055, u - 0.06 + (j % 2) * 0.12, yy + 0.08, zz - 0.04 + (j >> 1) * 0.08, 0xd9a662, { snow: 0, sy: 0.7 }, 6);
            } else {
              n.ball(0.12, u, yy + 0.07, zz, CRUST, { sx: 1.3, sy: 0.65, snow: 0 }, 7);
              for (const q of [-0.06, 0, 0.06]) n.box(0.02, 0.012, 0.12, u + q, yy + 0.142, zz, 0xf0dcb0, { ry: 0.5, snow: 0 });
            }
          }
        }
      }, 0xe0b578);
      for (const q of shopWindows) awning(p, q.x, q.y + q.h + 0.34, z, q.w + 0.5, 0.6, 0xb5342f, 0xf4ecd8);
      // Riesenbrezel über dem ersten Stock, aus der ganzen Stadt zu sehen
      p.at(0, 0, F.front(1), 0, () => {
        const y = floorBase(F, 2) + 0.1;
        pretzel(p, 0, y, 0.34, 0.86);
        for (const s of [-1, 1]) rod(t, [s * 0.6, y + 0.3, 0], [s * 0.6, y + 0.4, 0.3], 0.03, IRON);
      });
      // Mehlsäcke und Brotkorb
      for (const [x, k] of [[-X + 0.35, 1], [-X + 0.62, 0.85]] as const) {
        t.ball(0.17 * k, x, 0.17 * k, z + 0.25, 0xefe8d8, { sy: 1.25, snow: 0.5 }, 8);
        n.cone(0.08, 0.14, x, 0.34 * k, z + 0.25, 0xefe8d8, { snow: 0.3 }, 6);
      }
      break;
    }
    case 'gasthof': {
      // Teller mit Rand, Messer und Gabel als Ausleger und flach an der Wand
      bracket(p, -X + 0.42, floorBase(F, 1) + 1.0, F.front(1), 1, () => {
          t.cyl(0.42, 0.42, 0.07, 0, -0.68, 0, 0xf1ede2, { rx: Math.PI / 2, snow: 0.3 }, 16);
          for (const s of [-1, 1]) {
            t.cyl(0.29, 0.29, 0.02, 0, -0.63, s * 0.045, 0xdfe6ea, { rx: Math.PI / 2, snow: 0 }, 14);
            hoop(t, 0.37, 0, -0.63, s * 0.03, 0x44607a, { sz: 0.6 });
          }
          t.box(0.05, 0.62, 0.03, -0.56, -0.95, 0, GOLD, METALL);
          for (const q of [-0.05, 0, 0.05]) t.box(0.02, 0.2, 0.034, -0.56 + q, -0.38, 0, GOLD, { snow: 0 });
          t.box(0.06, 0.8, 0.03, 0.56, -0.97, 0, GOLD, METALL);
      });
      // Derselbe Teller groß im Giebel
      p.at(0, top - RH * 0.5, F.front(F.floors - 1) + 0.03, 0, () => {
        p.form.cyl(0.62, 0.62, 0.07, 0, 0, 0.02, 0xf1ede2, { rx: Math.PI / 2, snow: 0.3 }, 20);
        t.torus(0.53, 0.035, 0, 0.035, 0.05, 0x44607a, { snow: 0.2 });
        t.cyl(0.36, 0.36, 0.02, 0, 0.025, 0.055, 0xdfe6ea, { rx: Math.PI / 2, snow: 0 }, 16);
        for (const q of [-0.09, 0, 0.09]) plate(t, 0.035, 0.32, 0.05, -0.88 + q, 0.22, 0, GOLD, METALL);
        plate(t, 0.215, 0.08, 0.05, -0.88, 0.16, 0, GOLD, METALL);
        plate(t, 0.06, 0.75, 0.05, -0.88, -0.56, 0, GOLD, METALL);
        plate(t, 0.13, 0.6, 0.05, 0.86, -0.02, 0, GOLD, METALL);
        plate(t, 0.06, 0.6, 0.05, 0.84, -0.6, 0, GOLD, METALL);
      });
      for (const s of [-1, 1]) lantern(p, s * 0.72, 1.4, z);
      // Fässer, Bank, Speisetafel
      for (const [x, y] of [[X - 0.32, 0], [X - 0.72, 0], [X - 0.52, 0.42]] as const) {
        t.cyl(0.17, 0.17, 0.42, x, y, z + 0.27, 0x8a5a34, HOLZ, 9);
        for (const q of [0.07, 0.32]) n.cyl(0.178, 0.178, 0.035, x, y + q, z + 0.27, 0x4a4d52, { snow: 0 }, 9);
      }
      p.at(-X + 0.95, 0, z + 0.09, 0, () => bench(p, r));
      n.box(0.4, 0.56, 0.03, 1.22, 0.1, z + 0.26, 0x26302c, { rx: -0.2, snow: 0.3 });
      for (let i = 0; i < 4; i++) n.box(0.26 - (i % 2) * 0.07, 0.022, 0.006, 1.2, 0.24 + i * 0.09, z + 0.27 - i * 0.018, 0xefe6d2, { rx: -0.2, snow: 0 });
      break;
    }
    case 'schule': {
      // Dachreiter mit Glocke
      p.at(0, top - 1, h.gable ? F.d * 0.22 : 0, 0, () => {
        const g = p.form;
        g.box(0.95, 0.9, 0.95, 0, 0, 0, 0xefe9dc, {});
        for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.12, 0.75, 0.12, a * 0.38, 0.9, b * 0.38, 0xefe9dc, HOLZ);
        g.cyl(0.13, 0.26, 0.36, 0, 1.12, 0, GOLD, { snow: 0 }, 9);
        n.ball(0.06, 0, 1.08, 0, 0x6a4a22, { snow: 0 }, 6);
        g.box(1.06, 0.1, 1.06, 0, 1.62, 0, 0xefe9dc, STEIN);
        g.cone(0.85, 1.15, 0, 1.7, 0, l.roofC, { ry: Math.PI / 4, ...ZIEGEL }, 4);
        g.cone(0.66, 0.95, 0, 1.98, 0, SNOW, { ry: Math.PI / 4, ...DECKE }, 4);
        t.ball(0.08, 0, 2.98, 0, GOLD, {}, 6);
        // Zifferblatt ohne Zeiger wäre eine Lüge; deshalb ein Stern
        for (let i = 0; i < 4; i++) t.box(0.5, 0.07, 0.03, 0, 0.42, 0.485, GOLD, { rz: (i * Math.PI) / 4, snow: 0 });
      });
      for (const s of [-1, 1]) {
        t.cyl(0.11, 0.12, 1.72, s * 0.66, 0.1, z + 0.16, 0xefe9dc, STEIN, 8);
        t.box(0.3, 0.1, 0.3, s * 0.66, 1.8, z + 0.16, 0xefe9dc, STEIN);
      }
      t.box(1.7, 0.14, 0.42, 0, 1.88, z + 0.2, 0xefe9dc, STEIN);
      // Schlittenreihe und Kreidetafel
      for (let i = 0; i < 2; i++) p.at(-X + 0.4 + i * 0.5, 0, z + 0.09, 0, () => sled(p, r));
      t.box(0.7, 0.5, 0.04, X - 0.62, 0.5, z + 0.12, 0x2c3f36, { snow: 0 });
      t.box(0.8, 0.06, 0.06, X - 0.62, 0.46, z + 0.133, 0x8a6242, HOLZ);
      n.add(heart(), X - 0.75, 0.76, z + 0.14, 0.09, 0.09, 0.02, 0xf4f0e6, { snow: 0 });
      for (const v of [0.66, 0.78, 0.88]) n.box(0.24, 0.02, 0.006, X - 0.46, v, z + 0.142, 0xf4f0e6, { snow: 0 });
      break;
    }
    case 'post': {
      // Posthorn: großes goldenes Rund mit Trichter
      p.at(0.12, F.top + RH * 0.42, F.front(F.floors - 1) + 0.2, 0, () => {
        const g = p.form;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU;
          g.beam([Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0], [Math.cos(b) * 0.62, Math.sin(b) * 0.62, 0], 0.085, GOLD, { snow: 0.4 });
        }
        g.beam([0, -0.62, 0.06], [-1.05, -0.5, 0.06], 0.07, GOLD, { snow: 0.4 });
        g.cyl(0.32, 0.09, 0.5, -1.2, -0.74, 0.06, GOLD, { rz: Math.PI / 2 - 0.1, snow: 0.3 }, 10);
        g.beam([0, -0.62, 0.06], [0.72, -0.78, 0.06], 0.045, GOLD, { snow: 0.4 });
        g.cyl(0.98, 0.98, 0.08, -0.1, -0.18, -0.16, 0x2f4a6a, { rx: Math.PI / 2, snow: 0.2 }, 24);
        t.torus(0.98, 0.05, -0.1, -0.14, -0.12, 0xf4ecd8, { snow: 0.3 });
        for (const s of [-1, 1]) rod(t, [s * 0.5, 0.36, -0.2], [s * 0.5, 0.36, 0], 0.03, IRON);
      });
      // Reihe gelber Briefkästen
      for (let i = 0; i < 3; i++) {
        const x = -X + 0.42 + i * 0.52;
        t.box(0.4, 0.62, 0.22, x, 0.42, z + 0.2, 0xe0b23a, METALL);
        t.box(0.44, 0.06, 0.28, x, 1.03, z + 0.21, 0xe0b23a, DECKE);
        n.box(0.26, 0.04, 0.01, x, 0.86, z + 0.315, 0x1d1b1a, { snow: 0 });
        n.box(0.18, 0.1, 0.01, x, 0.66, z + 0.315, 0xf4f0e6, { snow: 0 });
        t.box(0.08, 0.5, 0.08, x, 0, z + 0.2, IRON, { snow: 0 });
      }
      // Paketstapel in Warenfarben
      for (const [x, y, w, c, b] of [[X - 0.4, 0, 0.42, 0x4a6a9a, 0xf4ecd8], [X - 0.82, 0, 0.34, 0xd9b04a, 0xb5342f], [X - 0.45, 0.32, 0.32, 0xb5342f, 0xd0a23e]] as const) {
        t.box(w, w * 0.76, 0.3, x, y, z + 0.26, c, { snow: 0.7 });
        n.box(0.05, w * 0.77, 0.31, x, y, z + 0.26, b, { snow: 0.5 });
        n.box(w * 1.01, 0.05, 0.31, x, y + w * 0.35, z + 0.26, b, { snow: 0.3 });
      }
      break;
    }
    case 'club': {
      // Formsignal an der Ecke, Gleis als Gesims, Andreaskreuz neben der Tür
      const y = F.top;
      for (const [w, x, zz, ry] of [[F.w, 0, z, 0], [F.d, X, 0, Math.PI / 2], [F.d, -X, 0, -Math.PI / 2], [F.w, 0, -F.d / 2, Math.PI]] as const)
        p.at(x, 0, zz, ry, () => {
          for (const v of [0.02, 0.16]) t.box(w + 0.1, 0.035, 0.05, 0, y - 0.32 + v, 0.09, 0x8d959c, METALL);
          for (let i = 0, k = Math.round(w / 0.3); i < k; i++) plate(t, 0.11, 0.3, 0.05, ((i + 0.5) / k - 0.5) * w, y - 0.38, 0, 0x5a3f2c, HOLZ);
        });
      p.at(-X + 0.02, 0, z + 0.16, 0, () => {
        p.form.box(0.11, y + 1.5, 0.11, 0, 0, 0, 0x55585f, METALL);
        for (const [v, a] of [[1.3, 0.7], [0.75, 0]] as const) {
          p.form.box(0.95, 0.17, 0.04, 0.42 * Math.cos(a), y + v + 0.42 * Math.sin(a) - 0.085, 0.08, 0xb5342f, { rz: a, snow: 0.4 });
          p.form.cyl(0.16, 0.16, 0.05, 0.88 * Math.cos(a), y + v + 0.88 * Math.sin(a) - 0.02, 0.085, 0xb5342f, { rx: Math.PI / 2, snow: 0 }, 10);
          t.cyl(0.1, 0.1, 0.02, 0.88 * Math.cos(a), y + v + 0.88 * Math.sin(a) - 0.005, 0.115, 0xf4f0e6, { rx: Math.PI / 2, snow: 0 }, 9);
          t.box(0.6, 0.05, 0.012, 0.36 * Math.cos(a), y + v + 0.36 * Math.sin(a) - 0.025, 0.103, 0xf4f0e6, { rz: a, snow: 0 });
        }
        bulb(t, 0.06, 0.1, y + 1.05, 0.05, 0x6fd08a, -2.5);
        for (let i = 0; i < 9; i++) n.box(0.24, 0.025, 0.05, 0, 0.4 + i * 0.42, -0.07, 0x55585f, { snow: 0 });
      });
      for (const s of [-1, 1]) t.box(0.95, 0.15, 0.04, X - 0.6, 1.0, z + 0.12, 0xf4f0e6, { rz: s * 0.6, snow: 0.3 });
      for (const s of [-1, 1]) for (const k of [-1, 1]) t.box(0.18, 0.156, 0.05, X - 0.6 + k * 0.38 * Math.cos(0.6), 0.997 + k * s * 0.38 * Math.sin(0.6), z + 0.121, 0xb5342f, { rz: s * 0.6, snow: 0 });
      for (const s of [-1, 1]) lantern(p, s * 0.72, 1.4, z);
      break;
    }
    case 'chalet': {
      const y = top - RH * 0.38;
      // Geweih unter dem First oder Ski über Kreuz
      p.at(0, y, F.front(1) + 0.06, 0, () => {
        if (h.hue > 0.5) for (const s of [-1, 1]) t.box(0.09, 1.1, 0.03, 0, -0.55, 0.04 + s * 0.02, [0xb5342f, 0xd0a23e][(s + 1) / 2]!, { rz: s * 0.7, snow: 0 });
        else {
          t.box(0.2, 0.26, 0.05, 0, -0.18, 0.02, 0x6e4a2e, { snow: 0 });
          for (const s of [-1, 1]) for (const [a, b] of [[[0.03, 0], [0.3, 0.12]], [[0.3, 0.12], [0.36, 0.38]], [[0.18, 0.07], [0.16, 0.3]], [[0.3, 0.12], [0.48, 0.24]]] as const) rod(t, [s * a[0], a[1], 0.07], [s * b[0], b[1], 0.12], 0.02, 0xd9cbb0, { snow: 0 });
        }
      });
      sprigBox(p, 0, floorBase(F, 1) + 0.5, 1.2, r);
      break;
    }
    case 'hütte': {
      // Alter Förster: Eule am Giebel, Laterne, Schneemann
      p.at(0.0, top - RH * 0.5, F.front(0) + 0.1, 0, () => {
        n.ball(0.14, 0, 0.12, 0.05, 0x8a6a48, { sy: 1.3, snow: 0 }, 7);
        for (const s of [-1, 1]) n.cyl(0.05, 0.05, 0.02, s * 0.06, 0.2, 0.17, 0xf0e0b0, { rx: Math.PI / 2, snow: 0, glow: 0.8 }, 7);
      });
      break;
    }
    case 'wohn':
  }
}
