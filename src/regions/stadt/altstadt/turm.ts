import type { Geo } from '../../../view/geo.ts';
import { C, DRY, QUADER, bogen, gedreht, gesims, innen, kreis, leiste, mitTor, platte, quader, spitz, strebe, wand, type P2 } from './kit.ts';
import { girlande, kranz } from '../../einrichtung.ts';

/** Turm der Stadtkirche. Achse und Uhr liegen fest, daran hängen Kamera, Klang und Gewohnheit. */
export const TZ = 5.2;
const A = 1.95, B = 1.82;
/** Geschosse: Portal, Uhr, Blendfenster, Glockenstube, Giebel */
const E1 = 4.75, E2 = 8.1, E3 = 11.1, E4 = 14.6;
export const HELM = 24.9;
/** Drehpunkt der großen Glocke. Ihre Mitte hängt auf 13, wo auch ihr Klang sitzt. */
export const JOCH = 13.72;
export const UHR = { y: 6.6, r: 0.95, nord: { y: 15.5, r: 0.6 } } as const;
export const TÜR = { w: 1.5, h: 2.95, z: 6.98 } as const;
/** Vier Seiten: Süd, Ost, Nord, West */
export const SEITEN = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2);
/** Der Turm wird nachts von unten angestrahlt. */
const NACHTS = { glow: 0.17 } as const;
const OFFEN = spitz(2.05, 2.75, 0, E3 + 0.42);
const rundum = (g: Geo, fn: (i: number) => void): void => SEITEN.forEach((ry, i) => g.at(0, 0, TZ, ry, () => fn(i)));
const blatt = (g: Geo, y: number, z: number, r: number): void => {
  g.cyl(r, r, 0.08, 0, y - 0.04, z, 0xf7edd4, { rx: Math.PI / 2, glow: 0.55, snow: 0 }, 28);
  g.torus(r, r * 0.09, 0, y, z + 0.03, 0x6a4a22, DRY);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, l = r * (i % 3 ? 0.14 : 0.24);
    g.box(r * (i % 3 ? 0.05 : 0.09), l, 0.03, Math.sin(a) * r * 0.78, y + Math.cos(a) * r * 0.78 - l / 2, z + 0.05, 0x3a2a1c, { rz: -a, snow: 0 });
  }
};
export const zeiger = (r: number, minute: boolean) => (g: Geo): void => {
  const l = r * (minute ? 0.76 : 0.5), b = r * (minute ? 0.07 : 0.11);
  g.box(b, l, 0.03, 0, -r * 0.08, 0, 0x1d1510);
  g.cyl(b * 0.9, b * 0.9, 0.035, 0, -0.0175, 0, 0x1d1510, { rx: Math.PI / 2 }, 8);
};

export function turmGrund(g: Geo): void {
  const tor = spitz(TÜR.w, TÜR.h);
  // Unterbau: vorn die Tür, innen hohl
  g.at(0, 0, TZ + A, 0, () => wand(g, mitTor([[-A, -0.1], [A, -0.1], [A, E1], [-A, E1]], tor.map(([x, y], i): P2 => [x, i < 2 ? -0.1 : y])), [], 0, C.stein));
  for (const s of [-1, 1]) g.box(0.3, E1 + 0.1, A * 2, s * (A - 0.15), -0.1, TZ, C.stein);
  g.box(A * 2, 0.295, A * 2, 0, E1 - 0.3, TZ, C.stein);
  // Was am Turm vorspringt, endet hinten in der Giebelwand des Schiffs, sonst stünde es im Kirchenraum.
  for (const s of [-1, 1]) g.box(0.16, 0.6, A * 2 + 0.01, s * A, -0.1, TZ + 0.075, C.sockel, { snow: 0.6 });
  g.box(A * 2, E2 - E1 - 0.005, A * 2, 0, E1, TZ, C.stein, NACHTS);
  g.box(B * 2, E3 - E2 - 0.005, B * 2, 0, E2, TZ, C.stein, NACHTS);
  gesims(g, A * 2, A * 2 - 0.23, E1, TZ + 0.115, NACHTS.glow);
  for (const [y, w] of [[E2, A], [E3, B], [E4, B]] as const) gesims(g, w * 2, w * 2, y, TZ, NACHTS.glow);
  // Eckstreben
  for (const a of [-1, 1]) {
    g.at(0, 0, TZ + A, 0, () => strebe(g, a * (A - 0.24), 7.5, 0.48, 0.42));
    g.at(a * A, 0, TZ + A - 0.24, (a * Math.PI) / 2, () => strebe(g, 0, 7.5, 0.48, 0.42));
    g.at(a * A, 0, TZ - A + 0.305, (a * Math.PI) / 2, () => strebe(g, 0, 7.5, 0.35, 0.42));
  }
  // Uhr: im Norden sitzt sie im Giebel, darunter sähe sie nur das Kirchendach
  for (const [i, ry] of SEITEN.entries()) g.at(0, 0, TZ, ry, () => (i === 2 ? blatt(g, UHR.nord.y, B + 0.21, UHR.nord.r) : blatt(g, UHR.y, A + 0.05, UHR.r)));
  // Glockenstube, offen nach allen Seiten, innen warm beleuchtet
  rundum(g, (i) => {
    const feld: P2[] = [[-B, E3], [B, E3], [B, E4], [-B, E4]];
    g.at(0, 0, B, 0, () => {
      wand(g, feld, [OFFEN], 0.4, C.stein, NACHTS);
      leiste(g, bogen(2.2, 2.86, 0, E3 + 0.42), 0.15, 0.09, 0, C.werk, NACHTS);
      g.box(2.35, 0.14, 0.62, 0, E3 + 0.32, -0.12, C.werk, NACHTS);
    });
    g.at(0, 0, 0.4 - B, 0, () => wand(g, [[0.4 - B, E3], [B - 0.4, E3], [B - 0.4, E4], [0.4 - B, E4]], [OFFEN], 0, 0xc9a872, { glow: 0.8, snow: 0 }));
    // Giebel mit Schneedach
    g.at(0, E4 + 0.16, B - 0.02, 0, () => {
      platte(g, [[-B, 0], [B, 0], [0, 2.35]], 0.2, 0, 0, 0, C.stein, NACHTS);
      leiste(g, [[-B - 0.12, -0.02], [0, 2.5], [B + 0.12, -0.02]], 0.17, 0.3, -0.04, C.werk, { snow: 0.6, ...NACHTS });
      leiste(g, [[-B - 0.1, 0.13], [0, 2.63], [B + 0.1, 0.13]], 0.12, 0.26, -0.03, C.schnee);
      g.ball(0.13, 0, 2.78, 0.1, C.gold, { snow: 0.3 }, 8);
      if (i !== 2) leiste(g, kreis(0.52, 0, 0.84, 14), 0.12, 0.07, 0.2, C.werk, { zu: true, ...NACHTS });
    });
    g.roof(B * 2, 2.3, B * 2, 0, E4 + 0.16, 0, C.kupfer, { ry: Math.PI / 2, snow: 0.9 });
    // Fialen
    g.at(B - 0.05, E4 + 0.16, B - 0.05, 0, () => {
      g.box(0.56, 0.755, 0.56, 0, -0.005, 0, C.werk);
      g.box(0.68, 0.1, 0.68, 0, 0.75, 0, C.stein);
      g.cone(0.4, 1.35, 0, 0.85, 0, C.kupfer, { ry: Math.PI / 4, snow: 0.5 }, 4);
      g.ball(0.09, 0, 2.24, 0, C.gold, { snow: 0.3 }, 7);
    });
  });
  g.box(B * 2 - 0.7, 0.12, B * 2 - 0.7, 0, E3 + 0.08, TZ, C.holz, { snow: 0, glow: 0.5 });
  g.box(B * 2 - 0.7, 0.1, B * 2 - 0.7, 0, E4 - 0.12, TZ, C.holzHell, { snow: 0, glow: 0.8 });
  // Glockenstuhl
  // Die Glocken schwingen quer: Balken von Wand zu Wand, darauf eine Achse in Längsrichtung
  for (const z of [-1.18, -0.17, 1.12]) g.box(B * 2 - 0.7, 0.16, 0.13, 0, JOCH - 0.08, TZ + z, C.holz, { snow: 0, glow: 0.4 });
  g.beam([0, JOCH, TZ - 1.2], [0, JOCH, TZ + 1.16], 0.05, C.eisen, { snow: 0 });
  // Helm mit Graten, Kugel und Stange
  g.at(0, 0, TZ, Math.PI / 8, () => {
    g.cone(1.72, HELM - E4 - 0.5, 0, E4 + 0.5, 0, C.kupfer, { snow: 1.1, glow: 0.06 }, 8);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      g.beam([Math.sin(a) * 1.73, E4 + 0.5, Math.cos(a) * 1.73], [0, HELM + 0.05, 0], 0.045, C.kupferHell, { snow: 0.4 });
    }
    for (const t of [0.42, 0.7]) g.cyl(1.72 * (1 - t) - 0.01, 1.72 * (1 - t) + 0.07, 0.16, 0, E4 + 0.5 + t * (HELM - E4 - 0.5), 0, C.kupferHell, {}, 8);
  });
  g.ball(0.24, 0, HELM + 0.12, TZ, C.gold, { snow: 0.4 }, 10);
  g.cyl(0.03, 0.035, 1.0, 0, HELM + 0.3, TZ, C.gold, DRY, 6);
  portal(g);
}
/** Vorgezogenes Portal: Man verschwindet zwischen seinen Säulen, nicht davor. */
function portal(g: Geo): void {
  const z = TZ + A, t = 0.58, tor = spitz(TÜR.w, TÜR.h);
  platte(g, mitTor([[-1.36, -0.1], [1.36, -0.1], [1.36, 2.7], [0, 4.62], [-1.36, 2.7]], tor.map(([x, y], i): P2 => [x, i < 2 ? -0.1 : y])), t, 0, 0, z, C.werk, { glow: 0.06, snow: 0.3 });
  leiste(g, bogen(1.72, 3.1), 0.16, 0.1, z + t, C.stein);
  leiste(g, bogen(2.02, 3.33), 0.09, 0.07, z + t, C.sockel);
  leiste(g, [[-1.5, 2.58], [0, 4.78], [1.5, 2.58]], 0.16, t + 0.14, z - 0.02, C.werk, { snow: 0.5 });
  leiste(g, [[-1.47, 2.74], [0, 4.91], [1.47, 2.74]], 0.13, t + 0.06, z, C.schnee);
  for (const s of [-1, 1]) {
    g.box(0.26, 0.4, 0.12, s * 1.16, -0.1, z + t, C.sockel, { snow: 0.5 });
    g.cyl(0.07, 0.07, 1.42, s * 1.12, 0.28, z + t + 0.06, C.stein, DRY, 8);
    g.box(0.24, 0.16, 0.2, s * 1.12, 1.68, z + t + 0.05, C.werk);
  }
  // Stern im Giebel
  platte(g, [...kreis(0.34, 0, 3.72, 14)], 0.03, 0, 0, z + t, 0x35406e, DRY);
  const p: P2[] = Array.from({ length: 16 }, (_, i) => [Math.sin((-i / 8) * Math.PI) * (i % 2 ? 0.13 : 0.3), 3.72 + Math.cos((i / 8) * Math.PI) * (i % 2 ? 0.13 : 0.3)] as const);
  platte(g, p, 0.07, 0, 0, z + t, 0xffd98a, { snow: 0, glow: 2.2 });
  // Trittstein, bündig: Alle gehen zu ebener Erde
  g.box(1.9, 0.105, 0.9, 0, -0.06, z + t + 0.1, 0x9b9287, { snow: 0.3 });
}

/** Mauerwerk und Kleinteile, in Stücken fürs Nachladen */
export const turmNah: readonly ((g: Geo) => void)[] = [
  (g) => {
    const tor = spitz(2.8, 4.9, 0, -0.1);
    rundum(g, (i) => {
      const s = 40 + i * 7;
      if (i !== 2) {
        g.at(0, 0, A, 0, () => {
          quader(g, 0.5 - A, A - 0.5, 0.6, E1 - 0.12, (x, y) => i !== 0 || !innen(tor, x, y), s);
          quader(g, 0.5 - A, A - 0.5, E1 + 0.16, E2 - 0.12, (x, y) => Math.hypot(x, y - UHR.y) > UHR.r + 0.1, s + 1, NACHTS);
        });
      }
      g.at(0, 0, B, 0, () => {
        // Zwei hohe Blendfenster mit Lamellen
        const f = [-0.72, 0.72].map((x) => spitz(0.78, 2.25, x, E2 + 0.4, 5));
        if (i !== 2) for (const [k, p] of f.entries()) {
          platte(g, p, 0.02, 0, 0, 0, 0x6d5d49, DRY);
          leiste(g, bogen(0.86, 2.31, k ? 0.72 : -0.72, E2 + 0.4, 5), 0.11, 0.09, 0, C.werk, { snow: 0.4, ...NACHTS });
          g.box(1.02, 0.1, 0.18, k ? 0.72 : -0.72, E2 + 0.3, 0.06, C.werk);
          for (let j = 0; j < 7; j++) g.box(0.68, 0.05, 0.09, k ? 0.72 : -0.72, E2 + 0.5 + j * 0.24, 0.04, C.holz, { rx: 0.5, snow: 0.2 });
        }
        quader(g, -B, B, E2 + 0.16, E3 - 0.12, (x, y) => i === 2 || !f.some((p) => innen(p, x, y) || innen(p, x + 0.12, y) || innen(p, x - 0.12, y)), s + 2, NACHTS);
      });
    });
  },
  (g) => {
    const weit = spitz(2.4, 3.0, 0, E3 + 0.3);
    rundum(g, (i) => {
      g.at(0, 0, B, 0, () => {
        quader(g, -B, B, E3 + 0.16, E4 - 0.12, (x, y) => !innen(weit, x, y), 80 + i, NACHTS);
        // Brüstung
        for (let k = -3; k <= 3; k++) g.box(0.09, 0.42, 0.09, k * 0.28, E3 + 0.44, -0.12, C.werk, { snow: 0, ...NACHTS });
        g.box(2.0, 0.09, 0.2, 0, E3 + 0.86, -0.12, C.werk, NACHTS);
        // Kreuzblumen unter dem Gesims
        for (let k = -5; k <= 5; k++) if (k) g.box(0.14, 0.14, 0.12, k * 0.33, E4 - 0.32, 0.03, C.werk, { rz: Math.PI / 4, snow: 0, ...NACHTS });
      });
      g.at(0, E4 + 0.16, B + 0.18, 0, () => {
        quader(g, -B + 0.1, B - 0.1, 0.06, 2.1, (x, y) => y < (B - Math.abs(x)) * 1.25 - 0.06 && Math.hypot(x, y - 0.84) > 0.64, 90 + i, { lage: 0.3, ...NACHTS });
        // Krabben auf den Giebelschrägen
        for (const s of [-1, 1]) for (let k = 1; k < 6; k++) g.ball(0.075, s * (B + 0.1) * (1 - k / 6), 0.2 + k * 0.417, 0.05, C.werk, { sy: 1.3 }, 5);
      });
      // Gauben im Helm, in jeder brennt ein Licht
      g.at(0, 18.5, 1.0, 0, () => {
        g.box(0.34, 0.5, 0.4, 0, 0, 0, C.kupferHell);
        g.box(0.2, 0.34, 0.03, 0, 0.07, 0.2, C.licht, { glow: 1.8, snow: 0 });
        g.roof(0.56, 0.36, 0.5, 0, 0.5, 0, C.kupfer, { ry: Math.PI / 2 });
      });
    });
    // Schindelringe am Helm
    g.at(0, 0, TZ, Math.PI / 8, () => {
      for (let k = 1; k < 13; k++) {
        const t = k / 14, r = 1.72 * (1 - t);
        g.cyl(r + 0.005, r + 0.035, 0.05, 0, E4 + 0.5 + t * (HELM - E4 - 0.5), 0, k % 2 ? 0x437f6b : 0x559a83, { snow: 0.7 }, 8);
      }
    });
    // Glockenstube: Lampe und das Seil, an dem man besser nicht zieht
    g.ball(0.1, 0, E4 - 0.28, TZ - 0.95, C.licht, { glow: 4, snow: 0 }, 8);
  },
  (g) => {
    // Portal: Gewände, Laternen, Tannengrün
    const z = TZ + A + 0.58;
    for (const [k, w] of [[0.14, 1.36], [0.34, 1.42]] as const) {
      leiste(g, bogen(w, 2.86 + (w - 1.36)), 0.09, 0.1, z - k - 0.05, k > 0.2 ? C.stein : C.sockel, DRY);
      for (const s of [-1, 1]) g.box(0.13, 0.22, 0.13, s * (w / 2), 0, z - k, C.sockel, DRY);
    }
    for (const s of [-1, 1]) {
      g.at(0, 0, z - 0.58, 0, () => quader(g, s > 0 ? 1.02 : -1.34, s > 0 ? 1.34 : -1.02, 0.4, 2.6, () => true, 140 + s, { lage: 0.34 }));
      g.at(s * 1.71, 2.35, TZ + A + 0.4, 0, () => {
        g.beam([0, 0.42, 0], [0, 0.42, 0.42], 0.025, C.eisen, DRY);
        g.beam([0, 0.1, 0], [0, 0.42, 0.34], 0.018, C.eisen, DRY);
        g.cone(0.17, 0.14, 0, 0.24, 0.42, C.eisen, { snow: 0.7 }, 6);
        g.cyl(0.12, 0.09, 0.28, 0, -0.04, 0.42, C.licht, { glow: 3.2, snow: 0 }, 6);
      });
      // Tannenbäumchen im Kübel, neben den Streben und nicht im Weg
      g.at(s * 2.98, 0, TZ + A + 0.2, 0, () => {
        g.cyl(0.2, 0.15, 0.26, 0, 0, 0, C.holz, {}, 8);
        for (const [y, r] of [[0.24, 0.32], [0.5, 0.25], [0.76, 0.17]] as const) g.cone(r, 0.42, 0, y, 0, C.tanne, { snow: 0.8 }, 7);
        for (let i = 0; i < 8; i++) g.ball(0.035, Math.cos(i * 2.4) * (0.3 - i * 0.028), 0.33 + i * 0.09, Math.sin(i * 2.4) * (0.3 - i * 0.028), i % 2 ? C.rot : C.gold, { glow: 0.8, snow: 0 }, 5);
      });
    }
    // Girlande über dem Bogen
    const b = bogen(1.5, 2.95, 0, 0, 11).filter(([, y]) => y > 1.2);
    const s = g.snow;
    g.snow = 0.5;
    // Vom Scheitel nach beiden Seiten, damit die Nadeln überall nach unten zeigen
    for (const q of [-1, 1]) girlande(g, b.filter(([x]) => x * q > -0.01).sort((m, n) => n[1] - m[1]).map(([x, y]) => [x * 1.04, y + 0.02, z + 0.1]), 0.15, { seed: 8, kugel: 0.5, licht: 0.34, glow: 2.6 });
    g.snow = s;
    // Ecksteine an den Streben
    for (const a of [-1, 1]) for (let k = 0; k < 9; k++) g.box(0.5, 0.3, 0.03, a * (A - 0.24), 0.72 + k * 0.33, TZ + A + (k < 8 ? 0.42 : 0.4), QUADER[(k * 5 + a + 1) % QUADER.length]!, { snow: 0 });
  },
];

/* ------------------------------------------------------------ Bewegtes */
export const glocke = (r: number) => (g: Geo): void => {
  const k = r / 0.62;
  g.box(1.95 / k > 3 ? 1 : 0.5 * k, 0.18 * k, 0.2 * k, 0, -0.06 * k, 0, C.holz);
  gedreht(g, ([[0.62, -1.18], [0.66, -1.12], [0.5, -0.88], [0.4, -0.5], [0.35, -0.24], [0.22, -0.12], [0, -0.09]] as P2[]).map(([a, b]): P2 => [a * k, b * k]), 0, 0, 0, C.bronze, { glow: 0.35 }, 18);
  gedreht(g, ([[0, -0.3], [0.34, -0.5], [0.6, -1.16]] as P2[]).map(([a, b]): P2 => [a * k, b * k]), 0, 0, 0, 0x5d4520, { glow: 0.2 }, 12);
  g.torus(0.53 * k, 0.025 * k, 0, -0.9 * k, 0, 0xc79a48, { rx: Math.PI / 2 });
};
export const klöppel = (r: number) => (g: Geo): void => {
  const k = r / 0.62;
  g.beam([0, -0.2 * k, 0], [0, -1.1 * k, 0], 0.03 * k, C.eisen);
  g.ball(0.11 * k, 0, -1.16 * k, 0, C.eisen, {}, 8);
};
/** Türblatt, Scharnier bei x = 0, reicht um `s` zur Mitte */
export const flügel = (s: 1 | -1, nah: boolean) => (g: Geo): void => {
  const h = (x: number) => { const r = TÜR.w, u = TÜR.w / 2 - x; return TÜR.h - r * 0.866 + Math.sqrt(Math.max(0, r * r - (r / 2 + u) ** 2)); };
  for (let i = 0; i < 5; i++) {
    const a = (i * TÜR.w) / 10 + 0.008, b = ((i + 1) * TÜR.w) / 10 - 0.008, q: P2[] = [[a, 0.04], [b, 0.04], [b, h(b) - 0.02], [a, h(a) - 0.02]];
    platte(g, s > 0 ? q : q.map(([x, y]): P2 => [-x, y]).reverse(), 0.07, 0, 0, -0.035, i % 2 ? C.tür : 0x8c3830, DRY, true);
  }
  for (const y of [0.5, 1.6]) { g.box(0.6, 0.07, 0.1, s * 0.31, y, 0, C.eisen); g.ball(0.05, s * 0.6, y + 0.035, 0.04, C.eisen, {}, 5); }
  g.torus(0.07, 0.018, s * 0.62, 1.15, 0.07, C.gold);
  if (nah) kranz(g, 0.18, s * 0.36, 1.98, 0.09, { seed: 60 + s, dicke: 0.085 });
  else g.torus(0.18, 0.06, s * 0.36, 1.98, 0.08, C.tanne, DRY);
};
/** Wetterhahn, Blick nach +x. Den Schal hat jemand aus den Wollweiden geschickt. */
export function hahn(g: Geo): void {
  platte(g, [[-0.5, 0.1], [-0.2, 0.02], [0.18, 0.02], [0.36, 0.26], [0.42, 0.52], [0.3, 0.66], [0.2, 0.5], [0.05, 0.36], [-0.2, 0.36], [-0.4, 0.62], [-0.62, 0.5], [-0.66, 0.24]], 0.05, 0, 0, -0.025, C.gold, {}, true);
  platte(g, [[0.4, 0.5], [0.54, 0.46], [0.42, 0.42]], 0.056, 0, 0, -0.028, 0xe8862a, {}, true);
  platte(g, [[0.24, 0.62], [0.42, 0.6], [0.4, 0.74], [0.33, 0.68], [0.27, 0.76]], 0.058, 0, 0, -0.029, C.rot, {}, true);
  g.box(0.22, 0.1, 0.12, 0.31, 0.34, 0, C.rot, { rz: -0.35 });
  g.box(0.36, 0.09, 0.05, 0.05, 0.3, 0.05, C.rot, { rz: 0.25 });
}
/** Sekunden von einem Schlag der großen Glocke zum nächsten */
export const SCHLAG = 2.2;
/** Glockenzug neben dem Portal: Eisenplatte an der Strebe, Seil und Griff aus Messing. Ursprung ist die Öse oben. */
export const zugFest = (g: Geo): void => {
  g.box(0.34, 1.5, 0.05, 0, -1.42, -0.03, C.eisen, DRY);
  g.torus(0.06, 0.02, 0, 0.02, 0.05, C.eisen, DRY);
};
export const zugSeil = (g: Geo): void => {
  g.cyl(0.02, 0.02, 0.86, 0, -0.86, 0.06, 0xb02a2e, DRY, 6);
  gedreht(g, [[0, -1.27], [0.08, -1.24], [0.13, -1.14], [0.12, -1.06], [0.05, -0.95], [0.07, -0.88], [0.03, -0.84]], 0, 0, 0.06, 0xe0a83c, { snow: 0, glow: 0.3 }, 12);
};

/** Eine Taube auf der Brüstung. Sie wohnen neben der Glocke und haben vorgesorgt. */
export const TAUBEN = [[-0.7, 0.3, 0x8d95a3], [-0.38, -0.5, 0x747c8c], [0.3, 0.2, 0xd9d6cf], [0.72, -0.2, 0x8d95a3]] as const;
export const taube = (c: number) => (g: Geo): void => {
    g.ball(0.11, 0, 0.12, -0.02, c, { sz: 1.5, rx: -0.3 }, 8);
    g.ball(0.068, 0, 0.26, 0.09, c, {}, 8);
    g.cone(0.02, 0.06, 0, 0.23, 0.16, 0xe8a03a, { rx: Math.PI / 2 }, 5);
    g.box(0.09, 0.02, 0.16, 0, 0.1, -0.2, 0x5d6472, { rx: 0.2 });
    for (const s of [-1, 1]) { g.ball(0.036, s * 0.068, 0.265, 0.085, C.rot, {}, 6); g.box(0.012, 0.07, 0.03, s * 0.03, 0, 0, 0xd06a4a); }
    g.torus(0.072, 0.012, 0, 0.27, 0.085, C.rot);
};
/** Flügel im Flug, Gelenk am Rücken */
export const schwinge = (s: 1 | -1, c: number) => (g: Geo): void => void g.box(0.34, 0.02, 0.17, s * 0.19, 0, 0, c, { snow: 0 });
