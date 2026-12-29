import type { Person } from '../../../sim/people.ts';
import type { Acting, Script, Stand } from '../../../sim/visit.ts';
import type { Life } from '../../contract.ts';
import { ARBEIT, GROSSE, bleib, dauert, platz } from '../ablauf.ts';
import { BUCH, KISSEN, RAND, SPRUNG, VORLESER, ZEILEN, ZEILENENDE, stelle } from './masse.ts';
import { buch, klappe } from './zustand.ts';

const HIER = 'buecherkuppen/aufklappbuch' as const, ZEILE = `${HIER}:zeile` as const;
/** Zurück an den Anfang geht es zwischen den Zeilen, damit niemand über Wörter und Kissen läuft. */
const GASSE = 1;
const ANFANG: readonly Stand[] = ZEILEN.slice(0, 3).map((v) => platz(BUCH, [SPRUNG.von, v], [ZEILENENDE, v], { via: [[RAND, v - GASSE], [SPRUNG.von, v - GASSE]] }));
/** Eine Zeile entlang, von Wort zu Wort. Punkt nimmt die Punkte ernst. */
function* huepfen(p: Person, a: Acting, stand: Stand | null): Script {
  const w = a.world, { bilder } = buch(w), i = ANFANG.indexOf(stand!), v = ZEILEN[i]!, u = (k: number) => SPRUNG.von + k * SPRUNG.weit, vorn = stelle(ZEILENENDE + 6, v), nimmtErnst = p.name === 'Schulkind Punkt';
  /** Das eigene Bild und alle, an deren Zeile gerade niemand hüpft */
  const zu = (): void => {
    const seats = w.people.visits.rooms.get(ZEILE)?.seats;
    bilder.forEach((_, j) => { if (j === i || !seats?.[j]) klappe(w, j, false); });
  };
  try {
    while (!a.over(p)) {
      for (let k = 0; k < SPRUNG.zahl; k++) {
        // Das Bild bleibt stehen, bis das nächste fast erhüpft ist. Stehen schon zwei, will das dritte nicht fehlen.
        if (k === SPRUNG.zahl - 3) zu();
        yield* dauert(p, a, 0.5, 'liest mit den Füßen', 'steh', vorn, (q) => {
          [p.x, p.z] = stelle(u(k + q), v);
          p.lift = Math.sin(q * Math.PI) * 0.45;
        });
        p.lift = 0;
        if (nimmtErnst && SPRUNG.punkte.includes(k + 1)) yield* a.stay(p, 2.4, 'bleibt stehen. Hier ist ein Punkt', 'steh', stelle(u(k + 1), v + 4));
        else yield* a.stay(p, 0.12, 'liest mit den Füßen', 'steh', vorn);
      }
      klappe(w, i, true);
      if (bilder.filter((b) => b.auf).length > 1) bilder.forEach((_, j) => klappe(w, j, true));
      p.mood = 'froh';
      yield* a.stay(p, 3, 'hat die Zeile geschafft. Da steht das Bild', 'lach', stelle(ZEILENENDE - 5, -6));
      p.mood = 'ruhig';
      p.note = 'rennt zum Anfang der nächsten Zeile. Es ist dieselbe';
      yield* a.line(p, stelle(ZEILENENDE, v - GASSE));
      yield* a.line(p, stelle(SPRUNG.von, v - GASSE), 3.4);
      yield* a.line(p, stand!.at);
    }
  } finally {
    p.lift = 0;
    zu();
  }
}

const BURG = 1, DRACHE = 2;
function* vorlesen(p: Person, a: Acting, stand: Stand | null): Script {
  const w = a.world, z = buch(w), face = stand!.face;
  try {
    z.liest = true;
    klappe(w, BURG, true);
    while (!a.over(p)) {
      p.hold = 'buch';
      yield* bleib(p, a, 8, 'liest vor. Es war einmal, siehe Seite eins', 'steh', face);
      yield* bleib(p, a, 6, 'liest leiser. Hinter ihm raschelt Papier', 'steh', face);
      if (a.over(p)) break;
      klappe(w, DRACHE, true);
      yield* bleib(p, a, 2.5, 'liest weiter. Er hat nichts gemerkt', 'steh', face);
      p.mood = 'staunt';
      yield* bleib(p, a, 3.5, 'dreht sich um. Der Drache steht in keiner Fußnote', 'schau', stelle(28, -5));
      p.mood = 'ruhig';
      klappe(w, DRACHE, false);
    }
  } finally {
    z.liest = false;
    p.hold = '';
    for (const i of [BURG, DRACHE]) klappe(w, i, false);
  }
}
/** Wer zuhört, sieht den Drachen zuerst. */
function* zuhoeren(p: Person, a: Acting, stand: Stand | null): Script {
  const z = buch(a.world), kind = p.kind === 'kind';
  for (let still = 0; !a.over(p); ) {
    const drache = z.liest && z.bilder[DRACHE]!.auf;
    p.mood = drache ? (kind ? 'froh' : 'staunt') : 'ruhig';
    still = drache ? 0 : still + 1;
    const note = !z.liest ? 'sitzt auf einem Buch und wartet auf den Anfang' : drache ? (kind ? 'ruft: Hinter dir!' : 'hat den Drachen kommen sehen') : kind ? 'hört zu und schaut auf die Burg' : 'hört zu. Eigentlich nur wegen der Kinder';
    yield* bleib(p, a, 0.8, note, p.name === 'Herr Nachwort' && still > 9 ? 'schlaf' : 'sitz', stand!.face);
  }
  p.mood = 'ruhig';
}
const kissen: readonly Stand[] = KISSEN.map(([u, v]) => platz(BUCH, [u, v - 0.28], [VORLESER.u, -4], { via: [[RAND, v - 0.8], [u, v - 0.8]], sitz: 0.28 }));
export const life: Life = {
  offers: [
    { id: ZEILE, kind: 'spielen', node: 'seite', room: ANFANG, notes: ['liest mit den Füßen'], script: huepfen, ...ARBEIT },
    { id: `${HIER}:vorlesen`, kind: 'helfen', node: 'seite', room: [platz(BUCH, [VORLESER.u, VORLESER.v], [VORLESER.u, 8], { via: [[RAND, 0], [VORLESER.u, 0]] })], bring: 'laterne', take: 'laterne', notes: ['liest vor'], script: vorlesen, ...ARBEIT },
    { id: `${HIER}:zuhören`, kind: 'sitzen', node: 'seite', room: kissen, bring: 'laterne', hold: '', take: 'laterne', notes: ['hört zu'], script: zuhoeren, ...ARBEIT },
    { id: `${HIER}:umblättern`, kind: 'schauen', node: 'seite', room: [27, 31].map((u) => platz(BUCH, [u, 14.4], [u - 6, 0], { via: [[RAND, 14.4]] })), hours: [9, 17.5], stay: [30, 60], appeal: GROSSE, notes: ['sucht die Stelle, an der es weitergeht', 'liest eine Zeile im Gehen und merkt sich nur den Anfang'] },
  ],
};
