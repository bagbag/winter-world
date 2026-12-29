import { clamp, smooth } from '../../../core/math.ts';
import { bühne, type Auftritt } from '../auftritte.ts';

/*
 * „ELEFANT (ist noch drin)“: Der Rüssel schlürft Schnee und prustet ihn dem kleinen Eispinguin auf den Kopf. Beim zweiten Tipp hat der Block Füße und tanzt.
 * Beim dritten niest der Elefant, der Block saust in die Höhe, und darunter steht er in Unterhosen. Ohne three. Zeiten in Sekunden ab Beginn des Auftritts.
 */
export const ELEFANT = bühne('ding:eiselefant', ({ stufe }) => [4.2, 4.6, 5][stufe]!);
/** Ein Tipp zu Beginn des Niesers kommt erst danach dran, und auch dann soll die Haube noch in Ruhe schmelzen. */
export const SEKUNDEN = 18;
export const PRUST = { ab: 1.9, bis: 2.85 } as const;
export const TANZ = { ab: 0.55, bis: 3.7, takt: 0.36 } as const;
export const NIES = { ab: 1.35, landet: 3.65 } as const;
/** So lange liegt der Schnee auf dem Pinguin. */
const HAUBE = [11, 12.2] as const;
export type Eis = {
  /** Hub und Neigung des Ganzen, Schwellung beim Luftholen */ readonly hub: number; readonly wiegt: number; readonly dreh: number; readonly nickt: number; readonly dick: number;
  /** Nur die Hülle: Flughöhe und Schlingern */ readonly flug: number; readonly schlingert: number;
  /** Knicke der drei Rüsselglieder, positiv nach unten; Beule darin; Schwenk zum Pinguin */ readonly rüssel: readonly [number, number, number]; readonly beule: readonly [number, number, number]; readonly zielt: number;
  /** Fußhöhe links und rechts */ readonly füße: readonly [number, number];
  /** Der Elefant ist ganz zu sehen */ readonly nackt: boolean; readonly ohr: number; readonly augen: number;
  readonly haube: number;
};
export const RUHT: Eis = { hub: 0, wiegt: 0, dreh: 0, nickt: 0, dick: 1, flug: 0, schlingert: 0, rüssel: [0, 0, 0], beule: [1, 1, 1], zielt: 0, füße: [0, 0], nackt: false, ohr: 0, augen: 1, haube: 0 };
const berg = (a: number, b: number, c: number, d: number, t: number): number => smooth(a, b, t) * (1 - smooth(c, d, t));

function spielt(stufe: 0 | 1 | 2, t: number, ruhig: boolean): Eis {
  const k = ruhig ? 0.4 : 1;
  if (stufe === 0) {
    const runter = berg(0, 0.35, 1.35, 1.75, t), hoch = berg(PRUST.ab - 0.1, PRUST.ab + 0.12, 3.1, 3.9, t), prustet = berg(PRUST.ab, PRUST.ab + 0.1, PRUST.bis, PRUST.bis + 0.15, t);
    // Der Schluck wandert von der Spitze in den Block, zweimal.
    const beule = (i: number): number => 1 + 0.42 * [0.45, 0.95].reduce((s, ab) => s + Math.exp(-(((t - ab - (2 - i) * 0.16) / 0.1) ** 2)), 0) + 0.12 * prustet * Math.sin(t * 40 + i * 2);
    return {
      ...RUHT, dick: 1 + 0.09 * k * berg(0.7, 1.7, PRUST.ab, PRUST.bis, t), wiegt: 0.025 * k * prustet * Math.sin(t * 38), nickt: -0.05 * k * berg(1.4, 1.8, PRUST.ab, PRUST.ab + 0.2, t),
      rüssel: [0.1 * runter - 0.75 * hoch, 0.12 * runter - 0.35 * hoch, 0.75 * runter - 0.15 * hoch], beule: [beule(0), beule(1), beule(2)], zielt: -0.56 * berg(1.4, PRUST.ab, 3.1, 3.8, t),
      ohr: 0.5 * k * prustet * Math.sin(t * 22), augen: 1 - 0.8 * berg(1.5, 1.7, PRUST.bis, 3.1, t),
    };
  }
  if (stufe === 1) {
    const steht = berg(0, 0.4, TANZ.bis, TANZ.bis + 0.35, t), hub = 0.4 * steht + 0.05 * k * Math.sin(t * 14) * Math.exp(-t * 4), an = berg(TANZ.ab, TANZ.ab + 0.2, TANZ.bis - 0.3, TANZ.bis, t);
    const takt = ((t - TANZ.ab) / TANZ.takt) * Math.PI, schritt = Math.sin(takt);
    return {
      ...RUHT, hub: Math.max(0, hub + 0.05 * k * an * Math.abs(schritt)), wiegt: 0.075 * k * an * schritt, dreh: 0.24 * k * an * Math.sin(takt / 4),
      rüssel: [-0.25 * an, 0.3 * k * an * schritt, 0.3 * k * an * schritt], füße: [0.2 * an * Math.max(0, schritt), 0.2 * an * Math.max(0, -schritt)], ohr: 0.3 * k * an * schritt,
    };
  }
  // Haa, haa, haaa — tschi. Nach dem Aufprall federt der Block noch einmal.
  const holt = [0.05, 0.45, 0.85].reduce((s, ab, i) => s + smooth(ab, ab + 0.22, t) * (i === 2 ? 0.5 : 0.25), 0) * (1 - smooth(NIES.ab, NIES.ab + 0.08, t));
  const u = clamp((t - NIES.ab) / (NIES.landet - NIES.ab)), flug = (ruhig ? 2 : 2.25) * (1 - Math.abs(2 * u - 1) ** 2.6), nackt = u > 0 && u < 1, schreck = berg(NIES.ab + 0.45, NIES.ab + 0.75, NIES.landet - 0.6, NIES.landet - 0.25, t);
  const plumps = t > NIES.landet ? Math.exp(-(t - NIES.landet) * 7) * Math.sin((t - NIES.landet) * 20) : 0;
  return {
    ...RUHT, dick: 1 + 0.12 * k * holt - 0.05 * k * plumps, nickt: -0.1 * k * holt + 0.12 * k * berg(NIES.ab, NIES.ab + 0.08, NIES.ab + 0.2, NIES.ab + 0.45, t),
    flug, schlingert: ruhig ? 0 : 0.14 * Math.sin(u * Math.PI * 3) * Math.sin(u * Math.PI),
    rüssel: [-0.45 * holt + 0.3 * berg(NIES.ab, NIES.ab + 0.08, NIES.ab + 0.25, NIES.ab + 0.5, t) - 0.55 * schreck, -0.3 * holt - 0.5 * schreck, -0.3 * holt - 0.5 * schreck],
    // Den Rüssel zur Seite, sonst sähe man die Unterhose nicht.
    zielt: -0.8 * schreck,
    nackt, // Erst wenn der Block hoch genug ist, stehen die Ohren ab, und vor der Landung legt er sie an.
    ohr: schreck * (1.2 + 0.2 * k * Math.sin(t * 16)), augen: t < NIES.ab ? 1 - 0.85 * smooth(0.7, 1.2, t) : 1 + 0.5 * schreck, wiegt: 0.02 * k * schreck * Math.sin(t * 30),
  };
}
export function eis(folge: readonly Auftritt[], jetzt: number, ruhig = false): Eis {
  const a = folge.findLast((f) => f.ab <= jetzt);
  if (!a) return RUHT;
  const haube = folge.filter((f) => f.stufe === 0 && f.ab <= jetzt).reduce((m, f) => Math.max(m, smooth(PRUST.ab + 0.3, PRUST.bis, jetzt - f.ab) * (1 - smooth(...HAUBE, jetzt - f.ab))), 0);
  return { ...spielt(a.stufe, jetzt - a.ab, ruhig), haube };
}
