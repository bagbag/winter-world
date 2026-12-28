import { bautag } from '../../regions/vorlaeufig/kalender.ts';
import { HALT } from '../../regions/vorlaeufig/bauplaetze/ablauf.ts';
import { EVE, baustand, site } from '../../regions/vorlaeufig/bauplaetze/baustand.ts';
import type { World } from '../world.ts';
import type { Tale, Telling } from './index.ts';

/* G6. Vorläufig wächst nach seinem Kalender, die Geschichte erzählt mit. */

const HÄUSER = 8;
/** Marken je Bau. Der Wind holt erst dann ein altes Haus, wenn alle acht stehen. */
const MARKEN = ['wind', 'strich', 'gerippe', 'pappe', 'fertig'] as const, STUFEN = MARKEN.length;
type F = Record<'marke', number>;
/** Letzte erreichte Marke, über alle Bauten gezählt */
function marke(day: number, hour: number): number {
  const { n, phase } = bautag(day + (hour >= EVE ? 1 : 0)), b = baustand(day, hour), bau = b.bau[b.hier]!;
  // Am ersten Bautag ist ein ganzes Haus das alte, das der Wind gerade holt.
  const bis = (h: number): boolean => bau >= h - 1e-6 && !(phase === 0 && bau === 1);
  const stufe = phase === 0 ? (bis(HALT.gerippe) ? 'gerippe' : bis(HALT.strich) ? 'strich' : 'wind') : phase === 1 ? (bis(HALT.pappe) ? 'pappe' : 'gerippe') : bis(HALT.fertig) ? 'fertig' : 'pappe';
  return n * STUFEN + MARKEN.indexOf(stufe);
}
const nr = (n: number): number => site(n) + 1;
/** Bürgermeisterin Skizze hat es wirklich bis zum Band geschafft. */
const geweiht = (w: World, haus: number): boolean => w.people.visits.rooms.get(`vorlaeufig/bauplaetze:hausweihe-${haus}`)?.seats.some((p) => p?.visible && p.pose !== 'geh') ?? false;
function erzähle({ w, tell }: Telling<F>, m: number, quiet = false): void {
  const n = Math.floor(m / STUFEN), was = MARKEN[m % STUFEN]!;
  tell(was === 'fertig' && geweiht(w, nr(n)) ? 'eröffnet' : was, n, quiet);
}

/** Eine Eigenheit je Haus; man sieht sie ihm an. */
const EIGEN = [
  'Das Preisschild hängt noch dran.', 'Es hat eine Tür im ersten Stock. Sie führt an die frische Luft.', 'Ein Fenster ist ein Knopf.', 'Der Kamin ist schief. Der Rauch hat sich daran gewöhnt.',
  'An der Wand steht noch die Teilenummer.', 'Ein Fensterladen sitzt verkehrt herum.', 'Eine Klammer hält es zusammen. Sie gehört jetzt dazu.', 'Es kam mit Schleife.',
];
const STRICHE = ['Neubaugebiet in Vorläufig: sehr flach.', 'In Vorläufig gibt es ein neues Haus. Man darf noch darüberlaufen.', 'In Vorläufig wurde ein Sofa gezeichnet. Das Haus kommt außen herum.'];
const GERIPPEN = ['hat bereits Kanten.', 'steht als Gerippe. Lüften ist kein Problem.', 'besteht aus Leisten und Zuversicht.'];
const PAPPEN = ['hat Wände. Eine fehlt noch, dafür ist die Aussicht gut.', 'ist jetzt aus Pappe. Sie steht erstaunlich gerade.', 'hat ein Dach und drei Wände. Die vierte ist bestellt.'];
const eine = (l: readonly string[], n: number): string => l[n % l.length]!;
const ALLEE = 'ort:bleistiftallee';

export const vorlaeufig: Tale<F> = {
  id: 'geschichte:vorlaeufig', title: 'Vorläufig wird größer', who: ['Bürgermeisterin Skizze', 'Landvermesser Zirkel', ALLEE], kind: 'bau', facts: { marke: -1 },
  awake: (w) => w.people.visits.rooms.has('vorlaeufig/bauplaetze:zeichentisch'),
  states: {
    baut: (t) => {
      const f = t.s.facts, jetzt = marke(t.w.day, t.w.hour), vorher = f.marke;
      // Wer die Uhr zurückstellt, hört nichts zweimal.
      if (jetzt <= vorher) return;
      f.marke = jetzt;
      const neu: number[] = [];
      for (let m = Math.max(vorher + 1, jetzt - STUFEN); m <= jetzt; m++) if (m % STUFEN || m >= HÄUSER * STUFEN) neu.push(m);
      const letzte = neu.at(-1), haus = neu.findLast((m) => MARKEN[m % STUFEN] === 'fertig');
      if (letzte === undefined) return;
      // Nach einem Sprung nur das letzte fertige Haus und das Neueste. Was beim ersten Blick schon steht, ist keine Meldung.
      if (vorher >= 0 && haus !== undefined && haus !== letzte) erzähle(t, haus);
      erzähle(t, letzte, vorher < 0);
    },
  },
  beats: {
    wind: { at: ALLEE, weight: 7, text: (n) => `Der Wind hat Haus ${nr(n)} mitgenommen. Es war niemand darin. Übrig bleibt der Strich.` },
    strich: { at: ALLEE, weight: 3, text: (n) => eine(STRICHE, n) },
    gerippe: { at: ALLEE, weight: 3, text: (n) => `Haus ${nr(n)} ${eine(GERIPPEN, n)}` },
    pappe: { at: ALLEE, weight: 4, text: (n) => `Haus ${nr(n)} ${eine(PAPPEN, n)}` },
    fertig: { at: ALLEE, weight: 6, text: (n) => `Haus ${nr(n)} ist fertig. ${EIGEN[site(n)]!}` },
    eröffnet: { at: ALLEE, weight: 6, text: (n) => `Bürgermeisterin Skizze eröffnet Haus ${nr(n)}. ${EIGEN[site(n)]!}` },
  },
  open: ({ facts }) => (facts.marke < HÄUSER * STUFEN - 1 ? 'Wer zieht wohl ein?' : 'Welches Haus ist morgen noch da?'),
};
