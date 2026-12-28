import { TAU, clamp, smooth } from '../../../core/math.ts';
import { HOCKERBLICK, KEKS, PINSEL, RAHMEN } from '../../../world/fundstuecke.ts';
import { TABLE } from '../../../world/table/regions.ts';
import type { V3 } from '../../model.ts';
import { ACHSE, BANK, HALTUNG, nachAblauf, übergang, type Ablauf, type Haltung, type Katzenstand } from './haltungen.ts';
import { RADHOCH, RADKATZE, RADPLATZ, RADTAPP, TURMPLATZ, TURMTAPP, stehtVorn, tipptAnsLicht, zieltAufsLicht } from './tapp.ts';
import { ANFANG, DAUER, RUHT, RUNDE, VORN, leib, sprung, stelle, tritte } from './tischgang.ts';

/**
 * Kurze Auftritte der Katze an anderen Tischseiten. Sie gehören nicht zu G9: kein Strom, kein Fisch, kein Vertrauen.
 * Wie beim Besuch ist jeder Augenblick allein aus der Zeit berechnet.
 */
export type Auftritt = { readonly dauer: number; readonly text: string; readonly at: string;
  /** Gruppe der Katze: Lage, Drehung und die Richtung, aus der die Anlage sie anleuchtet */
  readonly platz: (t: number) => { readonly at: V3; readonly ry: number; readonly licht: readonly [x: number, z: number]; /** 1: Nur die Augen sind zu sehen */ readonly dunkel?: number };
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
/** Mitten durch die Landschaft. Alles Feste dazu steht in tischgang.ts. */
const wandern: Haltung = { ...stolzieren, brust: [0, 6.6, -10.4], hüfte: [0, 6.2, -26.8], sonst: [0, 0.6, 0] };
/** Halb geschlossen: So schaut eine zufriedene Katze. */
const LIDER = 0.5;

/** Nachts hinter dem Gipsgebirge, wo sie sonst nicht geht: Zuerst sind da nur zwei Augen. */
const lauern: Haltung = { ...HALTUNG.ducken, sonst: [0, 0.6, 0] };
/** Erst nach dem ersten langen Blinzeln kommt sie so weit ins Licht, dass man sie erkennt. */
const AUGEN = 26;
/** Auf dem Hocker an der linken Kante: Ohren, dann das ganze Gesicht, dann duckt sie sich, als wäre nichts gewesen. */
const OHREN: Ablauf = {
  dauer: 40, da: 4.6, fort: 34,
  schritte: [[0, 'ducken', 0], [12, 'schauen', 2.2], [25, 'ducken', 1.4]],
  blicke: [[6, 'zuschauer', 1.2], [9.5, 'baum', 0.8], [13.5, 'zug', 1.2], [19, 'zuschauer', 1.2], [32, null, 0.8]],
  blinzeln: [21.5, 28.5], schreck: -1,
};
/** Vom selben Hocker schaut sie dem Ballon nach, hebt einmal die Pfote und lässt es dann doch. */
const BALLON: Ablauf = {
  dauer: 40, da: 4.6, fort: 34,
  schritte: [[0, 'ducken', 0], [3.4, 'schauen', 2], [17, 'pfoteHoch', 1.8], [22.5, 'schauen', 1.6], [32.4, 'ducken', 2]],
  blicke: [[5.5, 'ballon', 1.4], [25, 'zuschauer', 1.4], [32, null, 0.8]],
  blinzeln: [12.5, 28], schreck: -1,
};
/** Der Hocker ist kaum breiter als sie: Sie springt auf der Stelle herauf und wieder hinunter. */
/** So viel höher sitzt sie auf dem Hocker als auf der Bank. */
const HOCKER = 4;
const aufHocker = (b: Ablauf, t: number): Katzenstand => ({ ...nachAblauf(b, Math.min(t, b.dauer - 1e-3))!, ort: [0, HOCKER - 50 * (1 - smooth(0, 2.4, t) * (1 - smooth(b.fort + 2, b.dauer, t)))], weg: 0, schmal: true });
/** Zusammengerollt der Länge nach auf dem vorderen Rahmen, das Kinn auf den Pfoten vor dem Keks */
const dösen: Haltung = {
  ...stolzieren,
  hüfte: [0, -3.4, -25.5], rücken: [0, -1.6, -18.5], brust: [0, -2.8, -11.4], kopf: [0, -2.9, -3.2], dreh: [0.16, 0, 0.1],
  pl: [2, BANK, -4.4], pr: [-2, BANK, -4.8], hl: [3.2, BANK, -21], hr: [-3.2, BANK, -21],
  schwanz: [1.75, 0.3, 1.5, 0.75, 1.5, 1, 1.4, 0.9], miene: [1, 0, 0, 0.1], sonst: [-Math.PI / 2, 0, 0],
};
const SCHLAF = 75;
/** Von hier bis hier blinzelt sie einmal hinaus. Die Maus am Keks hält so lange still (sim/maus.ts). */
export const BLINZELT = [27, 31.5] as const;
/** Vom Turm geht sie so viele Sekunden nach dem Herkommen wieder. */
const TURMWEG = 21;
/** Tastet vorn über den Rahmen nach dem Pinsel. Erst ganz zum Schluss schaut sie nach, was da eigentlich ist. */
const FISCHT = 34;
export const AUFTRITTE = {
  pfote: {
    dauer: FISCHT, text: 'Eine große Pfote sucht etwas auf dem vorderen Rahmen', at: 'ort:pinsel',
    meldung: 'Am vorderen Rahmen fehlt ein Pinsel beinahe. Eine Pfote war dreimal ganz nah dran.',
    halt: 12,
    kopf: () => [PINSEL.x, RAHMEN + 3, TABLE.z1 + 5.7],
    platz: (t) => {
      const hoch = smooth(0, 1.8, t) * (1 - smooth(FISCHT - 2, FISCHT, t)), schaut = fenster(t, 21, 31, 1.6, 1.4);
      return { at: [PINSEL.x, RAHMEN - 9.5 - 18 * (1 - hoch) + 9 * schaut, TABLE.z1 + 9.5], ry: Math.PI, licht: [0, -1] };
    },
    stand: (t) => {
      // Sie tastet hin und her und klopft auf das Holz. Oben zeigt die Pfote ihre Ballen, daran erkennt man sie sofort.
      const oben = fenster(t, 1.8, 20.6, 1.2, 1.2), tapp = Math.sqrt(0.5 + 0.5 * Math.sin((t - 2.6) * 2.4)) * oben, seit = 4.6 * Math.sin(t * 0.72) * oben, schaut = fenster(t, 21, 31, 1.6, 1.4);
      const h = HALTUNG.angeln;
      return { haltung: { ...h, pl: [h.pl[0] + seit, h.pl[1] - 9 * (1 - oben) + tapp * 6.5, h.pl[2] - 3 * (1 - oben)], pd: [0.1 - 1.15 * tapp, 0.1 + seit * 0.04, 0, 0], miene: [0.35 * (1 - schaut) + fenster(t, 26, 28.2, 0.9, 1), 0, 0, 0] }, ort: [0, 0], weg: 0, blick: { baum: schaut }, schreck: 0, schmal: true };
    },
  },
  ballon: {
    dauer: 40, text: 'Jemand sehr Großes schaut dem Ballon hinterher', at: 'ort:hocker',
    meldung: 'Der Ballon meldet einen Fahrgast zu wenig und eine Zuschauerin zu viel.',
    halt: 14,
    kopf: () => [HOCKERBLICK.x, 14, HOCKERBLICK.z],
    platz: () => ({ at: [TABLE.x0 - 8, RAHMEN, HOCKERBLICK.z], ry: Math.PI / 2, licht: [1, 0] }),
    stand: (t) => aufHocker(BALLON, t),
  },
  augen: {
    dauer: AUGEN, text: 'Zwei große Augen schauen aus dem Dunkeln', at: 'region:gipsgebirge',
    meldung: 'Nachts wurden über den Bergen zwei neue Monde gezählt. Beide haben geblinzelt.',
    halt: 8,
    kopf: () => [60, 20, TABLE.z0 - 8],
    platz: (t) => ({ at: [60, -8 + 24 * smooth(0, 3, t) * (1 - smooth(AUGEN - 3, AUGEN, t)), TABLE.z0 - 8], ry: 0, licht: [0, 1], dunkel: 1 - 0.8 * smooth(12.6, 16, t) }),
    stand: (t) => {
      const auf = smooth(3, 4.4, t), lang = Math.max(fenster(t, 9.5, 12.6, 1, 1.1), fenster(t, 17, 20.4, 1, 1.2)), kurz = fenster(t, 14.6, 14.9, 0.12, 0.12);
      return { haltung: { ...lauern, miene: [Math.max(1 - auf * 0.75, lang, kurz), 0, 0, 0] }, ort: [0, 0], weg: 0, blick: { zuschauer: smooth(6, 7.4, t), baum: 1 - smooth(6, 7.4, t) }, schreck: 0, schmal: true };
    },
  },
  ohren: {
    dauer: OHREN.dauer, text: 'Hinter dem Tischrand schauen zwei Ohren hervor', at: 'ort:hocker',
    meldung: 'Im Streichholzwald wuchsen kurzzeitig zwei spitze Berge. Sie drehten sich nach dem Zug um.',
    halt: 20,
    kopf: () => [HOCKERBLICK.x, 14, HOCKERBLICK.z],
    platz: () => ({ at: [TABLE.x0 - 8, RAHMEN, HOCKERBLICK.z], ry: Math.PI / 2, licht: [1, 0] }),
    stand: (t) => aufHocker(OHREN, t),
  },
  rad: {
    dauer: RADTAPP.dauer, text: 'Klick! Jemand hat das Klebebandrad ausgeschaltet', at: 'region:vorlaeufig',
    meldung: 'Der Schalter des Klebebandrads ist gefunden. Leider zuerst von einer Katze. Die Kantenmaus fand die andere Richtung.',
    halt: RADTAPP.aus + 5,
    kopf: () => [RADPLATZ[0] - 3, 14, RADPLATZ[2] - 4],
    platz: () => ({ at: RADPLATZ, ry: Math.PI, licht: [0, -1] }),
    stand: (t) => {
      const s = aufHocker(RADKATZE, t), [x, y, z] = s.haltung.pl;
      return { ...s, haltung: { ...s.haltung, pl: [x, y + (RADHOCH - HOCKER) * fenster(t, 8.6, 18.2, 1.6, 1.6), z] } };
    },
  },
  turm: {
    dauer: TURMTAPP.dauer, text: 'Klick! Auf der Katzenwarte ist das Licht aus', at: 'ort:katzenwarte',
    meldung: 'Das Turmlicht war kurz aus. Katzenwart Schnurr notierte: „Berührung, weich.“',
    halt: TURMTAPP.aus + 4,
    kopf: () => [TURMPLATZ[0] - 24, 22, TURMPLATZ[2]],
    platz: (t) => {
      const da = smooth(1, 1.8, t) * (1 - smooth(TURMWEG, TURMWEG + 0.8, t)), hoch = smooth(0, 1.2, t) * (1 - smooth(TURMWEG + 0.4, TURMWEG + 1.6, t));
      return { at: [TURMPLATZ[0] + 26 * (1 - da), TURMPLATZ[1] - 46 * (1 - hoch), TURMPLATZ[2]], ry: -Math.PI / 2, licht: [-1, 0] };
    },
    stand: (t) => {
      const zielt = fenster(t, 6.6, TURMTAPP.aus + 3, 1.8, 1.6), tippt = fenster(t, TURMTAPP.aus - 0.7, TURMTAPP.aus + 0.8, 0.6, 0.6), schaut = fenster(t, TURMTAPP.aus + 1.6, TURMWEG - 0.4, 1.3, 1), lang = fenster(t, TURMTAPP.aus + 4.4, TURMTAPP.aus + 7, 0.9, 1);
      const h = übergang(übergang(stehtVorn, zieltAufsLicht, zielt), tipptAnsLicht, tippt);
      return { haltung: { ...h, miene: [Math.max(lang, smooth(0.13, 0, Math.abs((t % 4.7) - 0.2))), 0, 0, 0] }, ort: [0, 0], weg: 0, blick: { zuschauer: schaut }, schreck: 0, schmal: true };
    },
  },
  tischgang: {
    dauer: DAUER, text: 'Der Boden bebt. Da kommt jemand sehr Großes', at: 'region:vorlaeufig',
    meldung: 'Eine Katze ging mitten durch Vorläufig. Sie trat auf nichts und niemanden. Die Pfotenabdrücke stehen jetzt unter Denkmalschutz, bis es schneit.',
    halt: RUHT[0] + 2,
    kopf: (t) => {
      const { at: [x, y, z], ry } = leib(stelle(t)), { hinter, tief } = sprung(t), v = VORN + 7;
      return [x + Math.sin(ry) * (v + (t < RUHT[0] ? -hinter : hinter)), y + 15 - tief, z + Math.cos(ry) * (v + (t < RUHT[0] ? -hinter : hinter))];
    },
    platz: (t) => {
      const { at: [x, y, z], ry } = leib(stelle(t)), { hinter, tief } = sprung(t), h = t < RUHT[0] ? -hinter : hinter;
      return { at: [x + Math.sin(ry) * h, y - tief, z + Math.cos(ry) * h], ry, licht: [-Math.SQRT1_2, -Math.SQRT1_2] };
    },
    stand: (t) => {
      const s = stelle(t), { vorn } = leib(s), hoch = (v: V3, y: number): V3 => [v[0], v[1] + y, v[2]], schaut = fenster(t, RUHT[0] - 0.5, RUHT[1], 1.4, 1.2), lang = fenster(t, RUHT[0] + 2.4, RUHT[0] + 5, 0.9, 1);
      const wiegt = 0.25 * Math.sin((s / RUNDE) * 2 * TAU);
      return {
        haltung: { ...wandern, brust: hoch(wandern.brust, vorn + wiegt), hüfte: hoch(wandern.hüfte, -vorn - wiegt), kopf: hoch(wandern.kopf, vorn - wiegt * 0.6), miene: [Math.max(lang, smooth(0.13, 0, Math.abs((t % 4.7) - 0.2))), 0, 0, 0] },
        ort: [0, 0], weg: s - ANFANG, blick: { zuschauer: schaut }, schreck: 0, schmal: true, tritte: tritte(s),
      };
    },
  },
  keks: {
    dauer: SCHLAF, text: 'Am Keks schläft jemand. Bitte leise', at: 'ort:keks',
    meldung: 'Am Keks wurde geschlafen. Jemand Kleines hat inzwischen gekostet. Beide sagen: Der war schon so.',
    halt: 20,
    kopf: () => [KEKS.x - 8, RAHMEN + 6, TABLE.z1 + 5.7],
    platz: (t) => ({ at: [KEKS.x - 6.5, RAHMEN - BANK - 40 * (1 - smooth(0, 2, t) * (1 - smooth(SCHLAF - 2, SCHLAF, t))), TABLE.z1 + 4.4 + ACHSE + 15 * (1 - smooth(1.2, 2.4, t) * (1 - smooth(SCHLAF - 2.4, SCHLAF - 1.2, t)))], ry: Math.PI, licht: [0, -1] }),
    stand: (t) => {
      const liegt = smooth(3, 6, t) * (1 - smooth(SCHLAF - 7, SCHLAF - 4, t));
      const wach = fenster(t, ...BLINZELT, 0.9, 1.2);
      return { haltung: { ...übergang({ ...stehen, sonst: [-Math.PI / 2, 1, 0] }, dösen, liegt), ...(liegt >= 1 && { miene: [1 - 0.55 * wach, 0, 0, 0.1 * (1 - wach)] }) }, ort: [-ACHSE, 0], weg: 0, blick: {}, schreck: 0, schmal: true };
    },
  },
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
