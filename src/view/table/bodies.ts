/** Körper der fertigen Landschaft: Bücherstapel, Gleise, einfache Häuser und Wahrzeichen, die zu keinem Areal gehören. */
import { makeRng } from '../../core/math.ts';
import { pose } from '../../core/path.ts';
import { landmarks, regionAt, ring, type Built, type Cottage, type RegionHeight } from '../../world/table/index.ts';
import { chips } from '../../world/table/places.ts';
import { HALF_HILL, books } from '../../world/table/shapes.ts';
import type { Geo } from '../geo.ts';

const PAGE = 0xe9d9b2, DRY = { snow: 0 } as const;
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

/** Sagt, ob der Ring hier unter der Erde läuft */
type Buried = (x: number, z: number) => boolean;
/** Schlichte Portale, wo der Ring im Berg verschwindet */
export function buildPortals(g: Geo, built: Built, buried: Buried): void {
  const o = pose();
  for (let s = 1, was = false; s < ring.len; s += 1) {
    ring.at(s, o);
    const now = buried(o.x, o.z);
    if (now !== was && built.has(regionAt(o.x, o.z))) g.at(o.x, o.y - 0.2, o.z, Math.atan2(o.dx, o.dz), () => {
      for (const k of [-1, 1]) g.box(1.3, 5.2, 2.6, k * 2.4, 0, 0, 0xb9b2a6);
      g.box(7.2, 1.5, 3, 0, 4.8, 0, 0xc9c2b5).box(3.6, 4.9, 2.4, 0, 0, 0, 0x15151a, { snow: 0 });
    });
    was = now;
  }
}

const WALL: Partial<Record<string, readonly number[]>> = {
  streichholzwald: [0xb5854c, 0xc79a5a, 0x9c6b3c], wollweiden: [0xf0dcc0, 0xd98f8f, 0x9db39a], buecherkuppen: [0xefe2c4, 0xb9c4d6, 0xd9c08c], gipsgebirge: [0xf3ede2, 0xe9d9d6, 0xd6dbe4], glutwinkel: [0xb0593a, 0x8d4630, 0xc27650],
};
const TILES: Partial<Record<string, number>> = { streichholzwald: 0xa8352c, wollweiden: 0x8d3a48, buecherkuppen: 0x3c557c, gipsgebirge: 0x8a93a8, glutwinkel: 0x37302f };
/** Einfache Wohnhäuser. Sie stehen nur, solange ihre Region ausgeschaltet ist. */
export function buildCottages(g: Geo, of: RegionHeight, built: Built, list: readonly Cottage[]): void {
  for (const c of list) {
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

/** Wahrzeichen und Bauteile, die zur Landschaft gehören und bei eingeschalteter Region stehen bleiben. `skip` nennt, was dann ein Areal liefert. */
export function buildLandmarks(g: Geo, of: RegionHeight, built: Built, skip: ReadonlySet<string> = new Set()): void {
  const at = (id: string, ry: number, draw: () => void) => {
    const m = landmarks.find((q) => q.id === id)!;
    if (m.frei && built.has(m.region) && !skip.has(id)) g.at(m.x, of(m.region, m.x, m.z), m.z, ry, draw);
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
    // Zwei Beine mit Lötkegel, das längere ist der Pluspol. Am Bund fehlt wie beim Vorbild ein Stück.
    for (const s of [-1, 1]) g.box(0.9, 10, 0.9, s * 2.1, 0, 0, 0xc3c9cf, { snow: 0 }).cyl(0.75, 2, 1.1, s * 2.1, -0.2, 0, 0xb9c0c7, { snow: 0.15 }, 14);
    g.cyl(6.2, 6.2, 1.3, 0, 9, 0, 0x2f6fe0, { glow: 0.5, snow: 0.35 }, 28).box(1.2, 1.34, 7, -5.9, 8.98, 0, 0x2455b0, { snow: 0.2 });
    g.cyl(5.4, 5.4, 8.6, 0, 10.3, 0, 0x4f95ff, { glow: 1, snow: 0 }, 28).ball(5.4, 0, 18.9, 0, 0x5fa2ff, { glow: 1, snow: 0.2 }, 24);
    // Rippen im Glas geben dem Kolben von nahem Form.
    for (const y of [11.4, 14.2, 17]) g.cyl(5.5, 5.5, 0.16, 0, y, 0, 0x9cc6ff, { glow: 1.5, snow: 0 }, 28);
  });
  at('bleistift', 0.4, () => {
    // Steckt schräg im Papierberg, die Spitze nach unten
    const a = [0, -1, 0] as const, u = [0.3, 0.93, -0.2] as const, p = (k: number) => [a[0] + u[0] * k, a[1] + u[1] * k, a[2] + u[2] * k];
    g.beam(p(0), p(3), 0.5, 0xe3b970, { snow: 0 }).beam(p(3), p(26), 1.25, 0xf0b93a, { snow: 0.3 }).beam(p(26), p(28), 1.35, 0xb9bfc4, { snow: 0.2 }).beam(p(28), p(30.5), 1.2, 0xe79aa6, { snow: 0.4 });
  });
  if (built.has('klemmenau')) for (const [x, z, w, d] of chips) g.at(x, of('klemmenau', x, z), z, 0, () => {
    // Zwei Gehäusehälften mit Trennfuge, oben eine Kerbe für Beinchen 1 und die gelaserte Aufschrift
    g.box(w - 0.5, 1.2, d - 0.5, 0, 0.8, 0, 0x17191d, DRY).box(w, 0.7, d, 0, 1.75, 0, 0x202328, DRY).box(w - 0.5, 1.1, d - 0.5, 0, 2.4, 0, 0x1a1d21, DRY);
    g.cyl(1.3, 1.3, 0.06, -w / 2 + 0.7, 3.47, 0, 0x0c0d0f, DRY, 20).cyl(0.5, 0.5, 0.06, -w / 2 + 1.7, 3.47, d / 2 - 1.8, 0x8d939b, DRY, 14);
    const print = makeRng(w * 7 + d);
    for (const [row, high] of [[-0.14, 1.1], [0.12, 0.8]] as const) for (let u = -w * 0.24, k = 0; u < w * 0.34 && k < 14; k++) {
      const l = 0.5 + print() * 0.6;
      g.box(l, 0.04, high, u + l / 2, 3.49, d * row, 0x9aa1a9, DRY);
      u += l + (print() < 0.25 ? 1.1 : 0.35);
    }
    // Schnee nur dort, wo ihn der Wind liegen lässt: an der Nordkante
    g.ball(1, w * 0.12, 3.3, -d / 2 + 0.9, 0xeef3fa, { ...DRY, sx: w * 0.3, sy: 0.32, sz: 1 }, 12).ball(1, -w * 0.28, 3.3, -d / 2 + 1, 0xeef3fa, { ...DRY, sx: w * 0.12, sy: 0.4, sz: 1.2 }, 12);
    // Beinchen: heraus, hinunter und mit dem Fuß auf ein verzinntes Lötauge. An der Böschung sind sie länger, damit keines in der Luft steht.
    for (let u = -w / 2 + 1.5; u < w / 2 - 0.6; u += 2.4) for (const s of [-1, 1]) {
      const foot = s * (d / 2 + 1.2), y = Math.min(0, of('klemmenau', x + u, z + foot) - of('klemmenau', x, z));
      g.box(0.85, 0.22, 0.95, u, 1.95, s * (d / 2 + 0.4), 0xc7ccd1, DRY).box(0.7, 1.95 - y, 0.22, u, 0.15 + y, s * (d / 2 + 0.8), 0xbcc2c8, DRY);
      g.box(1.5, 0.12, 1.7, u, y, foot, 0xd2b45e, DRY).box(0.8, 0.2, 0.9, u, y + 0.1, s * (d / 2 + 1.15), 0xc7ccd1, DRY);
    }
    g.box(0.8, 0.12, 0.8, w / 2 - 1.6, 3.5, d / 2 - 1.6, 0x4dff9a, { glow: 2, snow: 0 });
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
