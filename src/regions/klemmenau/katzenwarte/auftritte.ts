import { clamp, smooth } from '../../../core/math.ts';
import { RAHMEN } from '../../../world/fundstuecke.ts';
import { TABLE } from '../../../world/table/regions.ts';
import type { V3 } from '../../model.ts';
import { ACHSE, BANK, HALTUNG, übergang, type Haltung, type Katzenstand } from './haltungen.ts';

/**
 * Kurze Auftritte der Katze an anderen Tischseiten. Sie gehören nicht zu G9: kein Strom, kein Fisch, kein Vertrauen.
 * Wie beim Besuch ist jeder Augenblick allein aus der Zeit berechnet.
 */
export type Auftritt = { readonly dauer: number; readonly text: string; readonly at: string;
  /** Gruppe der Katze: Lage, Drehung und die Richtung, aus der die Anlage sie anleuchtet */
  readonly platz: (t: number) => { readonly at: V3; readonly ry: number; readonly licht: readonly [x: number, z: number] };
  readonly stand: (t: number) => Katzenstand;
  /** Wann sie am schönsten zu sehen ist */
  readonly halt: number;
  /** Ihr Kopf auf dem Tisch: Dorthin schaut man, von dort klingt sie */
  readonly kopf: (t: number) => V3;
  /** Steht danach in der Zeitung */
  readonly meldung: string };

/** Geht hoch aufgerichtet, Pfote vor Pfote, der Schwanz steht. */
const stolzieren: Haltung = {
  ...HALTUNG.schleichen,
  hüfte: [0, 6.4, -27], rücken: [0, 7.3, -19], brust: [0, 6.8, -10.8], kopf: [0, 15.2, -2], dreh: [0.06, 0, 0],
  pl: [0.7, BANK, -9], pr: [-0.7, BANK, -9], hl: [0.8, BANK, -27.5], hr: [-0.8, BANK, -27.5],
  schwanz: [3.14, 0.95, 3.14, 1.45, 3.14, 1.4, 2.7, 0.75], miene: [0, 0, 0, 0], sonst: [Math.PI / 2, 0.55, 1],
};
const stehen: Haltung = { ...stolzieren, sonst: [Math.PI / 2, 1, 0] };

/* Hintenherum: von links nach rechts auf dem hinteren Rahmen. Zwischen Büchern und Gips und noch einmal zwischen zwei Gipsbergen bleibt sie stehen und schaut herüber. */
// Beide Enden liegen so weit innen, dass alle vier Pfoten auf dem Holz stehen. Herauf und hinunter springt sie auf der Stelle.
const VON = TABLE.x0 + 12, BIS = TABLE.x1 - 6, TEMPO = 14, SPRUNG = 2, LOS = SPRUNG + 0.75;
/** Wo sie stehen bleibt und wie viele Sekunden: lange genug, dass ein Kind ruft und noch jemand hinschaut */
const HALTE = [[-152, 7], [125, 9.5]] as const;
type Halt = { readonly ab: number; readonly bis: number };
const halte: readonly Halt[] = HALTE.reduce<Halt[]>((l, [x, sekunden]) => {
  const ab = (l.at(-1)?.bis ?? LOS) + (x - (HALTE[l.length - 1]?.[0] ?? VON)) / TEMPO;
  return [...l, { ab, bis: ab + sekunden }];
}, []);
const AN = halte.at(-1)!.bis + (BIS - HALTE.at(-1)![0]) / TEMPO, ENDE = AN + LOS;
/** Von 0 auf volles Tempo in `S` Sekunden, um `t` = 0 herum */
const S = 1.5, anlauf = (t: number): number => (t < -S / 2 ? 0 : t < S / 2 ? (t + S / 2) ** 2 / (2 * S) : t);
/** Weg nach `t` Sekunden: anlaufen, zweimal stehen bleiben, anhalten */
const strecke = (t: number): number => TEMPO * (anlauf(t - LOS) - anlauf(t - AN) - halte.reduce((s, h) => s + anlauf(t - h.ab) - anlauf(t - h.bis), 0));
/** 0…1, weich herein und hinaus */
const fenster = (t: number, ab: number, bis: number, herein: number, hinaus: number): number => smooth(ab, ab + herein, t) * (1 - smooth(bis - hinaus, bis, t));
/** Halb geschlossen: So schaut eine zufriedene Katze. */
const LIDER = 0.5;
export const AUFTRITTE = {
  hintenherum: {
    dauer: ENDE, text: 'Hinter den Bergen geht etwas sehr Großes spazieren', at: 'region:gipsgebirge',
    meldung: 'Wetterwartin Siebeck meldet ein Hoch über den Bergen. Es hatte Ohren.',
    halt: halte.at(-1)!.ab + 2,
    kopf: (t) => [VON + strecke(t) - 2, 20, TABLE.z0 - 5.7],
    platz: (t) => {
      // Sprung herauf und hinunter hinter dem Rahmen, damit sie nicht durch das Holz geht
      const drauf = smooth(0.9, 1.9, t) * (1 - smooth(ENDE - 1.9, ENDE - 0.9, t)), hoch = smooth(0, 1.4, t) * (1 - smooth(ENDE - 1.4, ENDE, t));
      return { at: [0, RAHMEN - BANK - 46 * (1 - hoch), TABLE.z0 - 5.7 - ACHSE - 15 * (1 - drauf)], ry: 0, licht: [0, 1] };
    },
    stand: (t) => {
      const weg = strecke(t), steht = Math.max(...halte.map(({ ab, bis }) => fenster(t, ab - 0.6, bis + 0.6, 1.4, 1.35)));
      const geht = smooth(SPRUNG, SPRUNG + 0.8, t) * (1 - smooth(AN - 0.6, AN + 0.8, t)) * (1 - steht);
      const blick = Math.max(...halte.map(({ ab, bis }) => fenster(t, ab - 0.8, bis, 1.6, 1.2)));
      // Sie entdeckt den Zuschauer: einmal große Augen, dann blinzelt sie langsam.
      const groß = Math.max(...halte.map(({ ab }) => fenster(t, ab + 0.9, ab + 3.6, 0.6, 1.2))), lang = Math.max(...halte.map(({ ab }) => fenster(t, ab + 3.9, ab + 6.4, 0.9, 1)));
      const kurz = smooth(0.13, 0, Math.abs((t % 4.7) - 0.2)) * (1 - groß);
      return { haltung: { ...übergang(stehen, stolzieren, geht), miene: [Math.max(LIDER * (1 - groß), lang, kurz), 0, 0, 0] }, ort: [VON + weg + ACHSE, 0], weg, blick: { zuschauer: clamp(blick) }, schreck: 0, schmal: true };
    },
  },
} as const satisfies Record<string, Auftritt>;
export type AuftrittName = keyof typeof AUFTRITTE;
