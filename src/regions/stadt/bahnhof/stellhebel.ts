import { clamp, smooth } from '../../../core/math.ts';
import { pose } from '../../../core/path.ts';
import { NEIGUNG, STELLHEBEL, frei, hebel, richtung } from '../../../sim/weiche.ts';
import { RAILS } from '../../../world/layout.ts';
import type { World } from '../../../sim/world.ts';
import type { Beast } from '../../../view/folk/beasts.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Site } from '../../contract.ts';

/*
 * Der große Stellhebel im Zwickel hinter der Weiche: Hier stehen Kinder hinter einem Zaun und sehen jeden Zug auf sich zukommen, bevor er abbiegt.
 * Der Hebel zeigt dorthin, wohin es geht, sein Bild leuchtet: links See, rechts Stadt. Entlang dieses Gleises brennt eine Kette von Lampen,
 * das andere bleibt dunkel. So sieht man den Weg, bevor der Zug kommt. Wie der Hebel steht, sagt sim/weiche.ts.
 */
const { x: X, z: Z } = STELLHEBEL, ZAUN = X - 0.62, LÄNGE = 1.02;
const HOLZ = 0x8a6038, HELL = 0xa87a4a, EISEN = 0x3a3f48;
/** Vögel, die sich mit der Zeit dazusetzen: Platz auf dem Zaun */
const GÄSTE = [-0.52, 1.02, -1.18] as const;

const bock = (g: Geo): void => {
  g.box(0.52, 0.16, 0.7, 0, 0, 0, 0x6d6152, { stuff: 'stein' });
  for (const s of [-1, 1]) g.box(0.12, 0.34, 0.09, s * 0.12, 0.14, 0, EISEN);
  g.cyl(0.05, 0.05, 0.4, 0, 0.17, 0, 0xc9a24a, { rz: Math.PI / 2, snow: 0 }, 10);
  // Bogen mit zwei Kerben, in die der Hebel fällt
  for (let i = -5; i <= 5; i++) g.at(-0.17, 0.37, 0, 0, () => g.box(0.05, 0.05, 0.08, 0, Math.cos(i * 0.15) * 0.3, Math.sin(i * 0.15) * 0.3, 0xc9a24a, { snow: 0, rx: i * 0.15 }));
};
const stange = (g: Geo): void => {
  g.snow = 0;
  g.cyl(0.04, 0.055, LÄNGE, 0, 0, 0, 0xd8342c, {}, 10);
  g.cyl(0.05, 0.05, 0.13, 0, LÄNGE * 0.42, 0, 0xf4efe4, {}, 10);
  g.ball(0.12, 0, LÄNGE + 0.05, 0, 0xffc94f, { glow: 0.5 }, 14);
};
/** Rundes Bild auf einem Pfosten, dem Betrachter zu */
const tafel = (g: Geo, malen: (g: Geo) => void): void => {
  g.snow = 0.4;
  g.cyl(0.04, 0.05, 1.42, 0, 0, 0, HOLZ, {}, 8);
  g.at(0.04, 1.52, 0, Math.PI / 2, () => {
    g.cyl(0.35, 0.35, 0.05, 0, 0, -0.025, 0xf4efe4, { rx: Math.PI / 2 }, 18);
    malen(g);
  });
};
const see = (g: Geo): void => {
  g.snow = 0;
  g.cyl(0.31, 0.31, 0.02, 0, 0, 0.02, 0x5fb4e0, { rx: Math.PI / 2, glow: 0.12 }, 18);
  // Schlittschuh
  g.box(0.12, 0.2, 0.02, -0.06, -0.02, 0.045, 0xf4efe4, { glow: 0.2 });
  g.box(0.26, 0.09, 0.02, 0.01, -0.07, 0.045, 0xf4efe4, { glow: 0.2 });
  g.box(0.34, 0.03, 0.02, 0.01, -0.15, 0.045, 0x3a3f48);
  g.box(0.02, 0.07, 0.02, -0.08, -0.13, 0.044, 0x3a3f48);
  g.box(0.02, 0.07, 0.02, 0.09, -0.13, 0.044, 0x3a3f48);
  g.box(0.14, 0.04, 0.025, -0.06, 0.16, 0.047, 0xd8342c, { glow: 0.2 });
};
const stadt = (g: Geo): void => {
  g.snow = 0;
  g.cyl(0.31, 0.31, 0.02, 0, 0, 0.02, 0x3d4f86, { rx: Math.PI / 2, glow: 0.12 }, 18);
  for (const [x, w, h, c, d] of [[-0.09, 0.2, 0.2, 0xe2b64c, 0xd8342c], [0.11, 0.17, 0.27, 0xf4efe4, 0x3f7a55]] as const) {
    g.box(w, h, 0.02, x, -0.17, 0.04, c, { glow: 0.15 });
    g.box(w * 0.78, w * 0.78, 0.018, x, h - 0.17 - w * 0.39, 0.038, d, { rz: Math.PI / 4, glow: 0.15 });
    g.box(0.06, 0.07, 0.02, x, -0.09, 0.046, 0xffd978, { glow: 1 });
  }
};
/** Kranz aus Birnen um das Bild, das gerade gilt */
const birnen = (g: Geo): void => {
  g.snow = 0;
  for (let i = 0; i < 12; i++) g.ball(0.04, 0.09, 1.52 + Math.cos((i / 12) * Math.PI * 2) * 0.37, Math.sin((i / 12) * Math.PI * 2) * 0.37, 0xffd58a, { glow: 1.6 }, 7);
};

/** Leuchtet hinter dem Bild auf, das man eben gewählt hat */
const aufleuchten = (g: Geo): void => {
  g.snow = 0;
  g.cyl(0.5, 0.5, 0.02, 0, 1.52, 0, 0xffc85a, { rz: Math.PI / 2, glow: 2.6 }, 24);
};
/** So lange, in Sekunden */
const LEUCHTET = 2.6;

/** Lampen am Gleis: von wo bis wo hinter der Weiche, in welchem Abstand, wie weit neben der Mitte, wie viele nacheinander aufblitzen */
const KETTE = { von: 3, bis: 34, je: 2.3, neben: 1.25, takte: 3 } as const;
/** Die Lampen eines Wegs, beiderseits des Gleises; `takt` nimmt nur jede dritte. */
const kette = (weg: 'lake' | 'town', takt: number, malen: (x: number, z: number) => void): void => {
  for (let i = 0; KETTE.von + i * KETTE.je < KETTE.bis; i++) {
    if (i % KETTE.takte !== takt) continue;
    for (const s of [-1, 1]) {
      const o = RAILS[weg].at(KETTE.von + i * KETTE.je, pose());
      malen(o.x - o.dz * s * KETTE.neben, o.z + o.dx * s * KETTE.neben);
    }
  }
};

export function stellhebel(site: Site): { readonly vögel: readonly Beast[]; readonly update: (w: World, calm: boolean) => void } {
  site.near(X, Z, (g) => {
    g.at(X, 0, Z, 0, () => bock(g));
    // Zaun rund um den Zwickel: vorn quer, seitlich schräg nach hinten
    const ecken = [[X + 1.7, Z - 1.75], [ZAUN, Z - 1.35], [ZAUN, Z + 1.35], [X + 1.7, Z + 1.75]] as const;
    for (let i = 0; i < 3; i++) {
      const [ax, az] = ecken[i]!, [bx, bz] = ecken[i + 1]!, l = Math.hypot(bx - ax, bz - az);
      g.at((ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax), () => [0.2, 0.47].forEach((y, k) => g.box(l + 0.06, 0.09, 0.045, 0, y, 0, (i + k) % 2 ? HOLZ : HELL)));
    }
    for (const [x, z] of ecken) {
      g.cyl(0.065, 0.075, 0.74, x, 0, z, HOLZ, {}, 7);
      g.ball(0.085, x, 0.76, z, 0xf2f6fc, { sy: 0.6 }, 7);
    }
    g.at(X - 0.1, 0, Z + 0.52, 0, () => tafel(g, see));
    g.at(X - 0.1, 0, Z - 0.52, 0, () => tafel(g, stadt));
  });
  const stock = site.part(stange), licht = [1, -1].map((s) => {
    const o = site.part(birnen);
    o.position.set(X - 0.1, 0, Z + s * 0.52);
    return o;
  }), hell = [1, -1].map((s) => {
    const o = site.part(aufleuchten);
    o.position.set(X - 0.13, 0, Z + s * 0.52);
    return o;
  });
  stock.position.set(X, 0.22, Z);
  const lichter = (['lake', 'town'] as const).map((weg) => Array.from({ length: KETTE.takte }, (_, takt) => {
    const mast = (g: Geo, x: number, z: number): Geo => g.cyl(0.03, 0.04, 0.3, x, 0, z, EISEN, {}, 5);
    return {
      an: site.part((g) => { g.snow = 0; kette(weg, takt, (x, z) => mast(g, x, z).ball(0.13, x, 0.34, z, 0xffc85a, { glow: 1.8 }, 9)); }),
      aus: site.part((g) => kette(weg, takt, (x, z) => mast(g, x, z).cyl(0.05, 0.07, 0.1, x, 0.29, z, 0x6d6a62, { snow: 0.3 }, 5))),
    };
  }));
  let kipp = 0, zuletzt = -1;
  // Abends stehen Hebel und Zunge im Licht: Man soll sehen, wohin der Zug abbiegt.
  site.lamp({ x: X + 0.4, z: Z, r: 5, color: 0xffb867, power: 0.85, q: -1 });
  site.lamp({ x: X - 9, z: Z + 0.6, r: 7.5, color: 0xffc98a, power: 0.5, q: -1 });

  const vögel = [0xc8452f, 0xd9a13a, 0x4d7f9c, 0xc8452f].map((coat, i): Beast => ({ kind: 'vogel', x: X, y: 1, z: Z, heading: 0, pose: 'steh', alpha: 1, size: 1.7, seed: i / 4, coat }));
  return {
    vögel,
    update: (w, calm) => {
      const { lage, nr, seit } = hebel(w), t = w.time, dt = clamp(t - zuletzt, 0, 0.1), zur = richtung(w) === 'stadt' ? 1 : 0;
      // Von Hand gestellt folgt er genau. Wechselt der Fahrplan die Richtung, schwenkt er weich hinüber.
      kipp = nr && seit < 2 ? -lage * NEIGUNG : kipp + (-lage * NEIGUNG - kipp) * (1 - Math.exp(-5 * dt));
      zuletzt = t;
      // Das Licht läuft vom Hebel fort. Bei weniger Bewegung brennen alle.
      const lauf = Math.floor(t * 3.5) % KETTE.takte;
      lichter.forEach((l, i) => l.forEach(({ an, aus }, k) => { an.visible = i === zur && (calm || k !== lauf); aus.visible = !an.visible; }));
      stock.rotation.x = kipp;
      const gewählt = lage > 0.5 ? 1 : lage < -0.5 ? 0 : -1, neu = nr && seit < LEUCHTET, puls = neu && !calm ? Math.abs(Math.sin(seit * 5)) * (1 - seit / LEUCHTET) : 0;
      licht.forEach((o, i) => void (o.visible = i === gewählt));
      hell.forEach((o, i) => {
        o.visible = !!neu && i === gewählt;
        // Wächst um die Bildmitte, nicht um den Fuß des Pfostens.
        o.scale.set(1, 1 + 0.25 * puls, 1 + 0.25 * puls);
        o.position.y = -1.52 * 0.25 * puls;
      });
      // Der Knauf wippt einladend, solange noch niemand gestellt hat.
      if (!nr && !calm && frei(w)) stock.rotation.x += 0.07 * Math.sin(t * 5) * smooth(0.55, 0.8, Math.sin(t * 0.9));
      vögel.forEach((o, i) => {
        // Der erste wohnt auf dem Knauf, mit jedem Stellen kommt einer dazu. Beim fünften Mal fliegen alle eine Runde.
        const da = i === 0 || nr > i + (seit > 1.2 ? 0 : 1), runde = nr > 0 && nr % 5 === 0, dauer = runde ? 4.2 : 1.1 + i * 0.12, u = nr ? clamp(seit / dauer) : 1, auf = Math.sin(u * Math.PI), neu = nr === i + 1 && i > 0 ? clamp((seit - 1.2) / 1.1) : 1;
        const [sx, sy, sz] = i ? [ZAUN, 0.57, Z + GÄSTE[i - 1]!] : [X, 0.22 + Math.cos(kipp) * (LÄNGE + 0.16), Z + Math.sin(kipp) * (LÄNGE + 0.16)];
        const a = runde ? u * Math.PI * 4 + i * 1.5 : 0, r = runde ? 1.5 * auf : 0, h = (calm ? 0.15 : runde ? 1.1 + i * 0.15 : 0.55) * auf;
        o.x = sx + Math.cos(a) * r * 0.5 - (1 - neu) * 5;
        o.y = sy + h + (1 - neu) * 2;
        o.z = sz + Math.sin(a) * r + (1 - neu) * (i % 2 ? 3 : -3);
        o.pose = (nr && u < 1 && !calm) || neu < 1 ? 'flieg' : 'steh';
        o.heading = neu < 1 ? Math.PI / 2 : runde && u < 1 ? -a : Math.PI / 2 + Math.sin(t * 0.7 + i * 2) * 0.6;
        o.alpha = da ? 1 : 0;
      });
    },
  };
}
