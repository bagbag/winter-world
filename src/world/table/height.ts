/** Gelände des ganzen Tisches als reine Funktion. Die Stadt kommt von außen und bleibt unangetastet. */
import { clamp, fbm, lerp, noise2, smooth } from '../../core/math.ts';
import { REGIONS, boundsOf, distanceTo, type Built, type RegionKey } from './regions.ts';
import { BOARD, FURNACE, HALF_HILL, LIGHT_ISLE, OPEN_BOOK, PEAKS, SALT, SANDBAR, SEA, SIEVE, YARN, books, local } from './shapes.ts';

const BOOK_INSET = 1.6;
export type Height = (x: number, z: number) => number;
/** Breite, auf der sich eine Region an die Randhöhe einer früheren anpasst */
export const BLEND = 12;
/** Oberseite der rohen Platte. Im Süden liegt sie tief, damit die offene Werkstatt frei bleibt. */
export const rawLevel = (key: RegionKey): number => (key === 'harzmeer' ? -6.35 : -0.3);

const hump = (x: number, z: number, cx: number, cz: number, rx: number, rz: number): number => {
  const d = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
  return d < 1 ? (1 - d) ** 2 : 0;
};

/** Eigenes Relief je Region, ohne Rücksicht auf Nachbarn, Wege und Gleise. Gilt auch außerhalb der Fläche. */
export const relief: Readonly<Record<Exclude<RegionKey, 'stadt'>, Height>> = {
  streichholzwald: (x, z) => 1.2 + (fbm(x * 0.02 + 3, z * 0.02 + 8, 3) - 0.35) * 9 + 6 * hump(x, z, -274, -12, 34, 22) + 7 * hump(x, z, -340, 30, 60, 50) - 2 * hump(x, z, -232, 8, 46, 34),
  klemmenau: (x, z) => {
    const [u, v] = local(BOARD, x, z), q = Math.hypot(Math.max(Math.abs(u) - 0.94, 0) * (BOARD.w / 2), Math.max(Math.abs(v) - 0.88, 0) * (BOARD.d / 2));
    // Leiterplatte auf Abstandshaltern; ringsum bleibt gewellter Schnee.
    return lerp(1.6, 0.2 + (fbm(x * 0.05, z * 0.05 + 4, 2) - 0.4) * 2, smooth(7, 7.8, q));
  },
  gipsgebirge: (x, z) => {
    // Vorberge: Die Hochebene um Oberputz liegt auf Bahnhöhe.
    let h = 0.8 + (fbm(x * 0.03 + 11, z * 0.03, 3) - 0.35) * 6 + 6.5 * smooth(0.95, 0.3, Math.hypot((x - 40) / 175, (z + 160) / 72));
    let m = 0;
    for (let i = 0; i < PEAKS.length; i++) {
      const p = PEAKS[i]!, dx = x - p[0], dz = z - p[1], R = p[3];
      if (dx * dx + dz * dz < R * R) m = Math.max(m, p[2] * (1 - Math.hypot(dx, dz) / R) ** p[4]);
    }
    if (m > 0) {
      const rib = 1 - Math.abs(fbm(x * 0.055 + 3, z * 0.055 + 31, 3) * 2 - 1);
      m *= 0.62 + rib * 0.52;
      h = Math.max(h, m);
    }
    h = lerp(8, h, smooth(SALT.r * 0.7, SALT.r, Math.hypot(x - SALT.x, (z - SALT.z) * 1.5)));
    return lerp(SIEVE.y, h, smooth(SIEVE.r, SIEVE.r + 5, Math.hypot(x - SIEVE.x, z - SIEVE.z)));
  },
  buecherkuppen: (x, z) => {
    let h = 0.6 + (fbm(x * 0.03, z * 0.03 + 21, 2) - 0.4) * 3;
    const at = local(OPEN_BOOK, x, z), u = at[0], q = Math.max(Math.abs(u), Math.abs(at[1]));
    // Aufgeschlagene Seiten wölben sich zum Falz hin.
    h = lerp(1 + 2.2 * Math.abs(Math.sin(clamp(Math.abs(u)) * 2.3)), h, smooth(0.98, 1.03, q));
    for (let i = 0; i < books.length; i++) {
      const b = books[i]!;
      if (Math.abs(x - b.x) + Math.abs(z - b.z) > b.w + b.d) continue;
      const l = local(b, x, z), a = l[0], c = l[1];
      // Eingerückt: Die Böschung ist eine Masche breit und bleibt so im Buchblock. Den Rand deckt der Einband.
      if (Math.abs(a) * b.w <= b.w - 2 * BOOK_INSET && Math.abs(c) * b.d <= b.d - 2 * BOOK_INSET) h = Math.max(h, b.y1);
    }
    return h;
  },
  glutwinkel: (x, z) => {
    const d = Math.hypot(x - FURNACE.x, z - FURNACE.z), n = fbm(x * 0.05 + 8, z * 0.05, 3);
    // Mulde um den Ofen, dahinter Schlackehalden
    const heap = 15 * hump(x, z, 236, -205, 30, 30) + 11 * hump(x, z, 362, -160, 26, 40) + 12 * hump(x, z, 296, -226, 40, 16) + 7 * hump(x, z, 224, -165, 16, 26);
    return 0.4 + (n - 0.4) * 4 * smooth(26, 50, d) + heap * (0.75 + n * 0.5);
  },
  wollweiden: (x, z) => {
    // Eine Decke wirft Falten: lange, weiche Wellen, nie Fels.
    const w = Math.sin(x * 0.045 + z * 0.03 + noise2(x * 0.012, z * 0.012) * 5) * 0.5 + 0.5;
    let h = 0.6 + w * 4.5 + 9 * hump(x, z, -250, 212, 52, 40) + 8 * hump(x, z, -362, 110, 44, 40) + 6 * hump(x, z, -170, 212, 40, 40) + 6 * hump(x, z, -180, 92, 26, 18);
    for (let i = 0; i < YARN.length; i++) {
      const y = YARN[i]!;
      h -= 1.4 * hump(x, z, y[0], y[1], y[2] * 1.4, y[2] * 1.4);
    }
    return h;
  },
  vorlaeufig: (x, z) => {
    const d = Math.hypot(x - HALF_HILL.x, z - HALF_HILL.z) / HALF_HILL.r;
    return HALF_HILL.h * Math.max(0, 1 - d * d) ** 0.8 * (0.86 + 0.28 * noise2(x * 0.16, z * 0.16));
  },
  harzmeer: (x, z) => {
    let h: number = SEA.bed;
    const shore = Math.min(x - boundsOf('harzmeer').x0, boundsOf('harzmeer').x1 - x), n = fbm(x * 0.045 + 2, z * 0.045 + 5, 3);
    h += 2.4 * smooth(8 + n * 26, 1 + n * 9, shore);
    h += 2.6 * smooth(1.05, 0.55, Math.hypot((x - SANDBAR.x) / SANDBAR.rx, (z - SANDBAR.z) / SANDBAR.rz) + (n - 0.5) * 0.5);
    h += 2.4 * smooth(1.05, 0.7, Math.hypot(x - LIGHT_ISLE.x, z - LIGHT_ISLE.z) / LIGHT_ISLE.r + (n - 0.5) * 0.4);
    return h;
  },
};

/** Höhe einer Region an einer Stelle, auch genau auf der Grenze. Unterscheidet so die beiden Seiten einer Kante. */
export type RegionHeight = (key: RegionKey, x: number, z: number) => number;

/** Gelände je Region, an die früheren gebauten Nachbarn angeschlossen. `town` wird nur in den Grenzen der Stadt gefragt. */
export function joinRegions(town: Height, built: Built): RegionHeight {
  // Das Meer übernimmt nur von links und rechts, oben ist seine Kante.
  const earlier = new Map(REGIONS.map((r, i) => [r.key, REGIONS.slice(0, i).filter((n) => {
    if (!built.has(n.key) || distanceTo(n.bounds, clamp(n.bounds.x0, r.bounds.x0, r.bounds.x1), clamp(n.bounds.z0, r.bounds.z0, r.bounds.z1)) > 0) return false;
    return !(r.key === 'harzmeer' && n.bounds.z1 <= r.bounds.z0);
  })] as const));
  const joined: RegionHeight = (key, x, z) => {
    if (key === 'stadt') return town(x, z);
    if (!built.has(key)) return rawLevel(key);
    const own = relief[key](x, z);
    let near = Infinity, sum = 0, weight = 0;
    const list = earlier.get(key)!;
    for (let i = 0; i < list.length; i++) {
      const n = list[i]!, b = n.bounds, qx = clamp(x, b.x0, b.x1), qz = clamp(z, b.z0, b.z1);
      if (Math.abs(x - qx) >= BLEND || Math.abs(z - qz) >= BLEND) continue;
      const d = Math.hypot(x - qx, z - qz);
      if (d >= BLEND) continue;
      const h = joined(n.key, qx, qz);
      if (d < 1e-6) return h;
      // Gewichtung nach Abstand hält auch die Ecken stetig, an denen drei Regionen zusammenstoßen.
      const w = smooth(BLEND, 0, d) / (d * d);
      near = Math.min(near, d), sum += h * w, weight += w;
    }
    return weight ? lerp(sum / weight, own, smooth(0, BLEND, near)) : own;
  };
  return joined;
}
