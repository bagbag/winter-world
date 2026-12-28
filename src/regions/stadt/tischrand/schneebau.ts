import { smooth } from '../../../core/math.ts';
import { FERTIG, KOMMT, PFOSTEN, bau, haufen, geholfen, helfer, häuschen, kugeln, pfosten, sprung } from '../../../sim/schneebau.ts';
import type { World } from '../../../sim/world.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Draw, Site } from '../../contract.ts';

/* Der Haufen zum Selberbauen und der Pfosten dahinter. Wie weit er ist und wer was bringt, steht in sim/schneebau.ts. */
const SCHNEE = 0xeaf0f8, KOHLE = 0x1b1512, AST = 0x4a3426, HOLZ = 0x8a6038;
const kugel = (g: Geo): void => void g.ball(1, 0, 0, 0, SCHNEE, {}, 18);
const hügel = (g: Geo): void => {
  g.ball(0.5, 0, 0.04, 0, SCHNEE, { sy: 0.62 }, 16);
  for (const [x, z, r] of [[-0.42, 0.2, 0.17], [0.38, 0.27, 0.2], [0.16, 0.44, 0.13], [-0.24, 0.42, 0.11]] as const) g.ball(r, x, r * 0.5, z, SCHNEE, {}, 9);
};
/** Zweigarme an der Mitte, im Maß ihres Halbmessers */
const arme = (g: Geo): void => {
  g.snow = 0;
  for (const k of [-1, 1]) g.beam([k * 0.85, 0.15, 0], [k * 2.05, 0.85, 0.2], 0.075, AST).beam([k * 1.7, 0.65, 0.15], [k * 1.8, 1.15, 0.25], 0.05, AST);
  for (let i = -1; i <= 1; i++) g.ball(0.11, 0, i * 0.42, 0.98 - Math.abs(i) * 0.1, KOHLE, {}, 7);
};
/** Gesichter am Kopf, im Maß seines Halbmessers: froh, staunend, verschmitzt */
const gesicht = (art: number): Draw => (g) => {
  g.snow = 0;
  for (const k of [-1, 1]) if (art !== 2 || k < 0) g.ball(art === 1 ? 0.17 : 0.14, k * 0.34, 0.24, 0.89, KOHLE, {}, 8);
  if (art === 2) g.box(0.3, 0.07, 0.07, 0.34, 0.21, 0.9, KOHLE, { rz: -0.15 });
  if (art === 1) g.torus(0.13, 0.05, 0, -0.48, 0.84, KOHLE, {});
  else for (let i = -2; i <= 2; i++) g.ball(0.065, i * 0.17, -0.46 + (art === 2 ? 0.05 * i : 0.05 * i * i), 0.86 - 0.03 * i * i, KOHLE, {}, 6);
};
const nase = (g: Geo): void => void g.cone(0.21, 1.25, 0, -0.63, 0.45, 0xf08a2e, { rx: Math.PI / 2, snow: 0 }, 9);
const schal = (farbe: number, hell: number): Draw => (g) => {
  g.snow = 0;
  g.stuff = 'stoff';
  g.torus(1.02, 0.27, 0, 0, 0, farbe, { rx: Math.PI / 2 });
  g.box(0.42, 1.25, 0.14, 0.45, -1.3, 1.3, farbe, { rx: 0.12 });
  for (const y of [-0.55, -0.95]) g.box(0.44, 0.17, 0.16, 0.45, y, 1.32, hell, { rx: 0.12 });
};
/** Hüte, der Rand liegt auf dem Kopf auf */
const HÜTE: readonly Draw[] = [
  (g) => { // Zylinder
    g.snow = 0.3;
    g.cyl(1.05, 1.05, 0.13, 0, 0, 0, 0x3d5a8c, {}, 16).cyl(0.68, 0.74, 1.1, 0, 0.1, 0, 0x3d5a8c, {}, 16).cyl(0.76, 0.77, 0.3, 0, 0.14, 0, 0xffc94f, { snow: 0 }, 16);
  },
  (g) => { // Bommelmütze
    g.snow = 0; g.stuff = 'stoff';
    g.cyl(0.94, 0.96, 0.34, 0, -0.18, 0, 0xf4efe4, {}, 16).ball(0.88, 0, 0.12, 0, 0xc0392f, { sy: 0.95 }, 16).ball(0.32, 0, 1.08, 0, 0xf4efe4, {}, 10);
  },
  (g) => { // Eimer, verkehrt herum
    g.snow = 0.3;
    g.cyl(0.62, 0.9, 1.15, 0, -0.05, 0, 0x3f9a8c, { rz: 0.12 }, 16).cyl(0.92, 0.94, 0.12, 0, -0.06, 0, 0xf4efe4, { rz: 0.12, snow: 0 }, 16);
  },
  (g) => { // Strohhut mit Blume
    g.snow = 0.2;
    g.cyl(1.35, 1.4, 0.1, 0, 0, 0, 0xe0b45c, {}, 18).ball(0.76, 0, 0.12, 0, 0xe0b45c, { sy: 0.8 }, 14).torus(0.77, 0.09, 0, 0.16, 0, 0xa83f6c, { rx: Math.PI / 2, snow: 0 });
    for (let i = 0; i < 5; i++) g.ball(0.15, 0.5 + Math.cos(i * 1.257) * 0.2, 0.3 + Math.sin(i * 1.257) * 0.2, 0.68, 0xf4efe4, { snow: 0 }, 7);
    g.ball(0.13, 0.5, 0.3, 0.76, 0xffc94f, { snow: 0 }, 7);
  },
];
const SCHALS = [schal(0xd8342c, 0xf4efe4), schal(0x2f8f5b, 0xffd35c), schal(0x7a4fa8, 0xf2b6cf)];

const gestell = (g: Geo): void => {
  const { arm, hoch } = PFOSTEN;
  g.snow = 0.5;
  g.cyl(0.055, 0.075, hoch + 0.2, 0, 0, 0, HOLZ, {}, 8).ball(0.09, 0, hoch + 0.24, 0, 0xf2f6fc, { sy: 0.7 }, 8);
  g.box(arm * 2 + 0.3, 0.075, 0.075, 0, hoch - 0.04, 0, HOLZ);
  for (const s of [-1, 1]) g.beam([s * 0.04, hoch - 0.42, 0], [s * 0.4, hoch - 0.02, 0], 0.028, HOLZ);
  // Häuschen mit warmem Fenster
  g.box(0.42, 0.32, 0.34, arm, hoch + 0.04, 0, 0xb5342f, { snow: 0 });
  g.box(0.15, 0.15, 0.02, arm, hoch + 0.11, 0.172, 0xffd078, { snow: 0, glow: 1.3 });
  for (const s of [-1, 1]) g.box(0.4, 0.045, 0.5, arm + s * 0.15, hoch + 0.42, 0, 0x5a3a26, { rz: -s * 0.72, snow: 0 });
};
const glöckchen = (g: Geo): void => {
  g.snow = 0;
  g.cyl(0.014, 0.014, 0.16, 0, -0.16, 0, 0x4a4f57, {}, 5).ball(0.11, 0, -0.24, 0, 0xffc94f, { glow: 0.25 }, 12).cyl(0.11, 0.2, 0.24, 0, -0.48, 0, 0xffc94f, { glow: 0.25 }, 16).torus(0.2, 0.025, 0, -0.47, 0, 0xe0a030, { rx: Math.PI / 2, glow: 0.2 }).ball(0.055, 0, -0.52, 0, 0x8a6428, {}, 8);
};
const zapfen = (g: Geo): void => {
  g.snow = 0;
  for (const [x, l] of [[-0.24, 0.3], [-0.1, 0.44], [0.05, 0.34], [0.19, 0.5], [0.3, 0.26]] as const) g.cone(0.045, l, x, -l, 0.1, 0xbfe6ff, { rx: Math.PI, glow: 0.35, stuff: 'lack' }, 7);
};
const dachschnee = (g: Geo): void => {
  for (const s of [-1, 1]) g.box(0.44, 0.11, 0.54, s * 0.15, 0, 0, 0xf4f8ff, { rz: -s * 0.72, snow: 0 });
  g.ball(0.12, 0, 0.16, 0, 0xf4f8ff, { sz: 2.1 }, 10);
};
const batzen = (g: Geo): void => void g.ball(0.17, 0, 0, 0, 0xf4f8ff, { sy: 0.62 }, 11).ball(0.09, 0.09, 0.07, 0.03, 0xf4f8ff, {}, 8);

export function schneebau(site: Site): (w: World, calm: boolean) => void {
  const { x, y, z } = haufen(), haus = häuschen(), py = haus.y - PFOSTEN.hoch - 0.12;
  site.g.at(PFOSTEN.x, py, PFOSTEN.z, 0, () => gestell(site.g));
  site.lamp({ x: x + 0.3, z: z + 1.5, r: 5, color: 0xffb867, power: 0.8, q: -1 });
  const mound = site.part(hügel), leib = [0, 1, 2].map(() => site.part(kugel)), zweige = site.part(arme), kopf = [0, 1, 2].map((i) => site.part(gesicht(i))), möhre = site.part(nase), tücher = SCHALS.map((d) => site.part(d)), hüte = HÜTE.map((d) => site.part(d));
  const glocke = site.part(glöckchen), eis = site.part(zapfen), dach = site.part(dachschnee), klumpen = site.part(batzen);
  mound.position.set(x, y, z);
  glocke.position.set(PFOSTEN.x - PFOSTEN.arm, py + PFOSTEN.hoch - 0.05, PFOSTEN.z);
  eis.position.set(haus.x, py + PFOSTEN.hoch - 0.02, haus.z);
  return (w, calm) => {
    const b = bau(w), k = kugeln(w), ruhe = calm ? 0.25 : 1, t = w.time - b.stoß, voll = b.n >= FERTIG, mit = geholfen(w);
    // Getroffen wackelt er. Bevor er niest, winkt er zum Abschied und holt Luft.
    const luft = b.niest < 0 ? 0 : smooth(0, 1.1, b.niest) * (1 - smooth(1.4, 1.6, b.niest)), kipp = ((t < 3 ? 0.07 * Math.sin(t * 14) * Math.exp(-t * 3) : 0) + luft * -0.05 * Math.sin(b.niest * 40)) * ruhe;
    mound.scale.setScalar(1 - 0.42 * smooth(0, 4, b.n) * (b.niest < 0 ? 1 : 1 - smooth(1.5, 2.3, b.niest)));
    const auf = (h: number): number => x - Math.sin(kipp) * h;
    leib.forEach((o, i) => {
      const { r, y: h } = k[i]!;
      o.visible = r > 0.02;
      o.position.set(auf(h), y + h, z - 0.12 * luft * i);
      o.scale.set(r, r * (i ? 0.96 : 0.92), r);
    });
    const mitte = k[1]!, oben = k[2]!, gross = oben.r || 0.26, ky = y + oben.y, kz = z - 0.24 * luft;
    zweige.visible = b.n >= 5 && mitte.r > 0.1;
    zweige.position.set(auf(mitte.y), y + mitte.y, z);
    zweige.scale.setScalar(mitte.r);
    zweige.rotation.z = kipp + (voll && t < 2 ? 0.15 * Math.sin(t * 11) * ruhe : 0) + (b.niest >= 0 ? 0.3 * Math.sin(b.niest * 13) * (1 - smooth(1.1, 1.5, b.niest)) * ruhe : 0);
    kopf.forEach((o, i) => {
      o.visible = b.n >= 6 && i === b.nr % 3 && oben.r > 0.05;
      o.position.set(auf(oben.y), ky, kz);
      o.scale.setScalar(oben.r);
    });
    /** Fliegt aus der Hand eines Helfers an seinen Platz. Ist niemand da, der es bringt, plumpst es von oben darauf. */
    const bring = (o: typeof möhre, was: 'nase' | 'schal' | 'hut', wer: 0 | 1, zx: number, zy: number, zz: number, größe: number): void => {
      const h = helfer(b.da, wer), u = b.da >= 0 ? sprung(b.da, KOMMT[was]) : 0;
      o.visible = b.da >= 0 && ((mit && h.trägt === was) || u > 0) && größe > 0.02;
      if (!o.visible) return;
      const s = wer ? -1 : 1, [hx, hy, hz] = mit ? [x + h.x + s * 0.2, y + 0.62, z + h.z + 0.18] : [zx, zy + 0.5, zz];
      o.position.set(hx + (zx - hx) * u, hy + (zy - hy) * u + Math.sin(u * Math.PI) * 0.45, hz + (zz - hz) * u);
      o.rotation.set(0, (was === 'nase' ? 0.4 : 0) + (1 - u) * (u > 0 ? 7 : 0) * ruhe, kipp);
      o.scale.setScalar(größe);
    };
    const weg = b.niest < 0 ? 1 : 1 - smooth(1.6, 2.3, b.niest), hopp = voll && b.da > KOMMT.fertig && t < 0.7 ? Math.sin((t / 0.7) * Math.PI) * 0.4 * ruhe : 0, pust = b.niest > 1.5 ? (calm ? 0.2 : 1.1) * Math.sin(Math.min(1, (b.niest - 1.5) / 1.1) * Math.PI) : 0;
    bring(möhre, 'nase', 0, auf(oben.y), ky, kz + gross * 0.86, gross * weg);
    tücher.forEach((o, i) => (i === b.nr % 3 ? bring(o, 'schal', 1, auf(oben.y - gross), y + oben.y - gross * 0.78, kz, gross * weg) : void (o.visible = false)));
    hüte.forEach((o, i) => {
      if (i !== b.nr % 4) return void (o.visible = false);
      bring(o, 'hut', 0, auf(oben.y + gross), ky + gross * 0.72 + hopp + pust, kz - gross * 0.08, gross * weg);
      o.rotation.z += -0.1 + hopp * 0.8;
    });
    const p = pfosten(w), schwingt = (s: number, a: number, f: number, d: number): number => (s < 9 ? a * Math.sin(s * f) * Math.exp(-s * d) * ruhe : 0);
    glocke.rotation.set(schwingt(p.glocke, 0.35, 5.2, 0.55), 0, schwingt(p.glocke, 0.95, 5.2, 0.5));
    eis.rotation.set(schwingt(p.eis, 0.3, 9, 1.1), 0, schwingt(p.eis, 0.22, 11, 1));
    dach.visible = p.dach > 0.02;
    dach.position.set(haus.x, haus.y + 0.35, haus.z);
    dach.scale.set(1, Math.max(0.05, p.dach), 1);
    // Der Schnee rutscht nach vorn und landet auf dem Hut des rechten Helfers, ohne ihn im Schnee.
    const [hx, hz] = [x + helfer(-1, 1).x, z + helfer(-1, 1).z], oben1 = y + (mit ? 0.82 : 0.05);
    klumpen.visible = p.fällt >= 0 || p.kopf > 0.02;
    const u = p.fällt < 0 ? 1 : p.fällt;
    klumpen.position.set(haus.x + (hx - haus.x) * u, haus.y + 0.35 - (haus.y + 0.35 - oben1) * u * u, haus.z + (hz - haus.z) * u);
    klumpen.scale.setScalar(p.fällt < 0 ? Math.max(0.05, p.kopf) : 1.25);
  };
}
