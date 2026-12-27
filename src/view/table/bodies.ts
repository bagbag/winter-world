/** Körper der fertigen Landschaft: Bücherstapel, Gleise, einfache Häuser und Platzhalter für Wahrzeichen, die noch kein Areal liefert. */
import { makeRng } from '../../core/math.ts';
import { pose } from '../../core/path.ts';
import { cottages, inSpan, landmarks, regionAt, ring, type Built, type RegionHeight } from '../../world/table/index.ts';
import { chips } from '../../world/table/places.ts';
import { HALF_HILL, books } from '../../world/table/shapes.ts';
import type { Geo } from '../geo.ts';

const PAGE = 0xe9d9b2;
export function buildBooks(g: Geo): void {
  for (const b of books) g.at(b.x, b.y0, b.z, b.ry, () => {
    const h = b.y1 - b.y0, T = 0.45, W = b.w + 0.5, D = b.d + 0.5;
    g.box(W, T, D, 0, 0, 0, b.color, { snow: 0.05 }).box(W, T, D, 0, h - T + 0.05, 0, b.color, { snow: 0.12 });
    g.box(W - 1.6, h - T * 2 + 0.05, D - 1.4, 0, T, -0.4, PAGE, { snow: 0 });
    // Lagen im Schnitt
    for (let y = T + 0.35; y < h - T - 0.2; y += 0.62) g.box(W - 1.5, 0.09, D - 1.3, 0, y, -0.4, 0xc9b17f, { snow: 0 });
    g.box(W, h - 0.1, 0.7, 0, 0.05, D / 2 - 0.2, b.color, { snow: 0.1 });
    for (const k of [-0.42, -0.36, 0.36, 0.42]) g.box(0.35, h + 0.02, 0.2, W * k, 0.03, D / 2 + 0.12, 0xd9b04e, { snow: 0 });
    g.box(W * 0.42, h * 0.34, 0.12, 0, h * 0.34, D / 2 + 0.14, 0xe7d3a0, { snow: 0 });
  });
}

/** Schwellen und Schienen, wo das Land gebaut ist. Über dem Meer trägt die Zollstockbrücke aus dem Areal Harzmeer. */
export function buildRails(g: Geo, built: Built, bridged = true): void {
  const o = pose(), p = pose();
  for (let s = 0; s < ring.len; s += 1.24) {
    ring.at(s, o), ring.at(Math.min(ring.len, s + 1.27), p);
    const span = inSpan(o.x, o.z);
    if (!built.has(regionAt(o.x, o.z)) || span?.kind === 'tunnel' || (bridged && span)) continue;
    const ry = Math.atan2(o.dx, o.dz);
    for (const k of [0, 0.62]) g.box(1.9, 0.12, 0.26, o.x + o.dx * k, o.y + 0.02, o.z + o.dz * k, 0x4d3a2a, { ry, snow: 0.25 });
    for (const k of [-0.55, 0.55]) {
      const a = [o.x - o.dz * k, o.z + o.dx * k] as const, b = [p.x - p.dz * k, p.z + p.dx * k] as const;
      g.box(0.1, 0.14, Math.hypot(b[0] - a[0], b[1] - a[1]), (a[0] + b[0]) / 2, (o.y + p.y) / 2 + 0.13, (a[1] + b[1]) / 2, 0x8d8f96, { ry: Math.atan2(b[0] - a[0], b[1] - a[1]), snow: 0 });
    }
  }
}

/** Platzhalter: schlichte Portale, wo der Ring im Berg verschwindet */
export function buildPortals(g: Geo, built: Built): void {
  const o = pose();
  for (let s = 1, was = false; s < ring.len; s += 1) {
    ring.at(s, o);
    const now = inSpan(o.x, o.z)?.kind === 'tunnel';
    if (now !== was && built.has(regionAt(o.x, o.z))) g.at(o.x, o.y - 0.2, o.z, Math.atan2(o.dx, o.dz), () => {
      for (const k of [-1, 1]) g.box(1.3, 5.2, 2.6, k * 2.4, 0, 0, 0xb9b2a6);
      g.box(7.2, 1.5, 3, 0, 4.8, 0, 0xc9c2b5).box(3.6, 4.9, 0.3, 0, 0, 0, 0x15151a, { snow: 0 });
    });
    was = now;
  }
}

const WALL: Partial<Record<string, readonly number[]>> = {
  streichholzwald: [0xb5854c, 0xc79a5a, 0x9c6b3c], wollweiden: [0xf0dcc0, 0xd98f8f, 0x9db39a], buecherkuppen: [0xefe2c4, 0xb9c4d6, 0xd9c08c], gipsgebirge: [0xf3ede2, 0xe9d9d6, 0xd6dbe4], glutwinkel: [0xb0593a, 0x8d4630, 0xc27650],
};
const TILES: Partial<Record<string, number>> = { streichholzwald: 0xa8352c, wollweiden: 0x8d3a48, buecherkuppen: 0x3c557c, gipsgebirge: 0x8a93a8, glutwinkel: 0x37302f };
/** Einfache Wohnhäuser, Platzhalter für den Maßstab */
export function buildCottages(g: Geo, of: RegionHeight, built: Built): void {
  for (const c of cottages) {
    if (!built.has(c.region)) continue;
    const wall = WALL[c.region]!, tone = wall[Math.floor(c.tone * wall.length)]!;
    g.at(c.x, of(c.region, c.x, c.z), c.z, c.ry, () => {
      g.box(c.w, c.h + 1, c.d, 0, -1, 0, tone, { snow: 0 });
      g.roof(c.w + 0.8, c.d * 0.62, c.d + 1, 0, c.h, 0, TILES[c.region]!);
      g.box(0.6, 1.5, 0.6, c.w * 0.28, c.h + c.d * 0.35, 0, 0x7c5a4a);
      for (const s of [1, -1]) for (const x of [-0.3, 0.3]) g.box(0.85, 0.95, 0.08, c.w * x, c.h * 0.42, (s * c.d) / 2, 0xffce7a, { glow: 1.1, snow: 0 });
      g.box(0.8, 1.6, 0.1, 0, 0, c.d / 2, 0x5b3a28, { snow: 0 });
    });
  }
}

/** Platzhalter: schlichte, maßhaltige Körper. Jeder verschwindet, sobald sein Areal ein Modell liefert (`skip`). */
export function buildPlaceholders(g: Geo, of: RegionHeight, built: Built, skip: ReadonlySet<string> = new Set()): void {
  const at = (id: string, ry: number, draw: () => void) => {
    const m = landmarks.find((q) => q.id === id)!;
    if (m.platzhalter && built.has(m.region) && !skip.has(id)) g.at(m.x, of(m.region, m.x, m.z), m.z, ry, draw);
  };
  at('schachtel', 0.35, () => {
    // Aufrecht stehende Streichholzschachtel, die Lade nach oben herausgezogen
    g.box(15, 22, 7.6, 0, -0.5, 0, 0xc8302a, { snow: 0.4 });
    for (const s of [-1, 1]) g.box(0.12, 20.5, 6.4, s * 7.56, 0.4, 0, 0x4a2f28, { snow: 0 }), g.box(11.5, 15, 0.12, 0, 3.5, s * 3.84, 0xf4e3b4, { snow: 0 });
    g.box(13.8, 5.6, 6.4, 0, 20.5, 0, 0x3f78b8, { snow: 0.2 }).box(12.9, 0.4, 5.5, 0, 25.9, 0, 0xe9d9b2, { snow: 0.6 });
    const rng = makeRng(4);
    for (let i = 0; i < 9; i++) { const x = -5.6 + i * 1.4, h = 4.4 + rng() * 1.8, z = (rng() - 0.5) * 3.4; g.box(0.62, h, 0.62, x, 25.6, z, 0xe3b970, { snow: 0 }).ball(0.72, x, 25.9 + h, z, 0xc8302a, { sy: 1.25, snow: 0.6 }, 8); }
    for (const s of [1, -1]) {
      // Fenster im Etikett: Hier wohnt jemand.
      for (const y of [5.5, 9.5, 13.5]) for (const x of [-4, 0, 4]) g.box(1.7, 2.1, 0.1, x, y, s * 3.92, 0xffcf80, { glow: 1.2, snow: 0 });
      g.box(13.4, 0.5, 0.14, 0, 18.7, s * 3.86, 0xf0b93a, { snow: 0 });
    }
  });
  at('leuchtdiode', 0.3, () => {
    for (const s of [-1, 1]) g.box(0.9, s > 0 ? 11 : 9, 0.9, s * 2.1, 0, 0, 0xc3c9cf, { snow: 0.3 });
    g.cyl(6.2, 6.2, 1.5, 0, 9, 0, 0x3f86ff, { glow: 0.9, snow: 0.5 }, 24).cyl(5.4, 5.4, 9, 0, 10.4, 0, 0x4f95ff, { glow: 1.2, snow: 0 }, 24).ball(5.4, 0, 19.4, 0, 0x5fa2ff, { glow: 1.2, snow: 0.35 }, 20);
  });
  at('bleistift', 0.4, () => {
    // Steckt schräg im Papierberg, die Spitze nach unten
    const a = [0, -1, 0] as const, u = [0.3, 0.93, -0.2] as const, p = (k: number) => [a[0] + u[0] * k, a[1] + u[1] * k, a[2] + u[2] * k];
    g.beam(p(0), p(3), 0.5, 0xe3b970, { snow: 0 }).beam(p(3), p(26), 1.25, 0xf0b93a, { snow: 0.3 }).beam(p(26), p(28), 1.35, 0xb9bfc4, { snow: 0.2 }).beam(p(28), p(30.5), 1.2, 0xe79aa6, { snow: 0.4 });
  });
  if (built.has('klemmenau') && !skip.has('schaltkreise')) for (const [x, z, w, d] of chips) g.at(x, of('klemmenau', x, z), z, 0, () => {
    g.box(w, 2.6, d, 0, 0.7, 0, 0x26282c, { snow: 0.35 });
    g.cyl(0.8, 0.8, 0.05, -w / 2 + 2, 3.32, 0, 0x4a4d52, { snow: 0 }, 12);
    for (let u = -w / 2 + 1.5; u < w / 2; u += 2.4) for (const s of [-1, 1]) g.box(0.8, 1.7, 0.5, u, 0, s * (d / 2 + 0.2), 0xc7ccd1, { snow: 0.3 });
    g.box(0.8, 0.25, 0.8, w / 2 - 1.6, 3.3, d / 2 - 1.6, 0x4dff9a, { glow: 2, snow: 0 });
  });
}
/** Aufgeklebtes Zeitungspapier und überstehender Draht am halbfertigen Hügel */
export function buildHalfHill(g: Geo, of: RegionHeight): void {
  const { x, z, r } = HALF_HILL, rng = makeRng(9);
  for (let i = 0; i < 26; i++) {
    const a = -1.2 + rng() * 2.4, d = r * (0.55 + rng() * 0.5), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    g.beam([px, of('vorlaeufig', px, pz) - 0.3, pz], [px + Math.cos(a) * 1.5, of('vorlaeufig', px, pz) + 1.8 + rng() * 1.6, pz + Math.sin(a) * 1.5], 0.09, 0x9ea3a6, { snow: 0.2 });
  }
}
