import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, Offer, OfferId, OfferKind, PlanStep, Script, Stand } from '../../../sim/visit.ts';
import { besuchsart, katzen } from '../../../sim/stories/katze.ts';
import type { Life } from '../../contract.ts';
import { bleib, katze, platzAn, verweilen, zuschauen, type Regung } from '../dienst.ts';
import { punkt } from '../lage.ts';
import { ABDRUCKMASS, BESUCH, SOHLENFORM } from './haltungen.ts';
import { turmFinster, turmlicht } from './tapp.ts';
import { AN_DER_FAHNE, AN_DER_GLOCKE, AUSGUCK, BÄNKE, DORFPLATZ, FISCHKRAN, GABENTISCH, KATZENKOPF, KORB, KURBEL, LUKE, SCHUTZRAUM, WARNTAFEL, amRohr, schwenk, stufe } from './lage.ts';

export const SCHNURR = 'Katzenwart Schnurr';
const K = 'klemmenau/katzenwarte', TURM = `${K}:ausguck`, WINDE = `${K}:winde`, FEGEN = `${K}:fegen`, TEE = `${K}:tee`, KANNE = `${K}:kanne`, GABEN = `${K}:gaben`, ZEHEN = `${K}:zehen`, BANK = `${K}:bank`, POSTEN = `${K}:posten`, TAFEL = `${K}:tafel`;
const nie = () => 0;

/* ----------------------------------------------------------- Ausguck */
type Punkt = readonly [x: number, y: number, z: number];
/** Fuß der Treppe, die Nadelstufen um den Korken, quer über seinen Deckel und die Leiter am Schaft hinauf durch die Luke */
const FUSS: XZ = [-1.68, 2.3];
const AUFSTIEG: readonly Punkt[] = [
  ...Array.from({ length: 15 }, (_, i): Punkt => { const [a, y] = stufe(i); return [Math.cos(a) * 2.75, y + 0.05, Math.sin(a) * 2.75]; }),
  [1.7, 3.5, -1.1], [LUKE[0], 3.5, LUKE[1]], [LUKE[0], KORB, LUKE[1]],
];
/** Geht oder klettert durch Punkte über dem Boden. Wo es senkrecht wird, schaut man zum Schaft. */
function* steigen(p: Person, a: Acting, weg: readonly Punkt[], tempo: number): Script {
  const w = a.world, schaft = punkt(AUSGUCK, 0, 0);
  let zeit = w.time;
  p.pose = 'geh';
  for (const [lx, y, lz] of weg) {
    const [x, z] = punkt(AUSGUCK, lx, lz);
    for (;;) {
      const dx = x - p.x, dz = z - p.z, dy = y - p.lift, flach = Math.hypot(dx, dz), d = Math.hypot(flach, dy), s = tempo * (w.time - zeit);
      zeit = w.time;
      p.goal = flach > 0.1 ? Math.atan2(dx, dz) : Math.atan2(schaft[0] - p.x, schaft[1] - p.z);
      p.speed = tempo;
      if (d <= Math.max(s, 0.01)) {
        [p.x, p.z, p.lift] = [x, z, y];
        break;
      }
      p.x += (dx / d) * s;
      p.z += (dz / d) * s;
      p.lift += (dy / d) * s;
      yield;
    }
  }
  p.pose = 'steh';
  p.speed = 0;
}

type Posten = 'luke' | 'rohr' | 'glocke' | 'fahne';
/** Im Mastkorb steht der Schaft in der Mitte: Alle Wege führen rechts an ihm vorbei. */
const ECKE: XZ = [1.0, 0], VORN: XZ = [0.3, 1.15], ÜBER: Readonly<Record<Posten, readonly XZ[]>> = { luke: [], glocke: [], rohr: [ECKE, VORN], fahne: [ECKE, VORN] };
function* wache(p: Person, a: Acting): Script {
  const w = a.world, kopf = KATZENKOPF, T = (q: XZ) => punkt(AUSGUCK, ...q);
  let ort: Posten = 'luke', seit = w.time;
  const geh = function* (nach: Posten, tempo = 1.5): Script {
    if (nach === ort) return;
    const gemeinsam = ÜBER[ort] === ÜBER[nach] || (ÜBER[ort].length > 0 && ÜBER[nach].length > 0);
    const über = gemeinsam ? (ÜBER[ort].length ? [VORN] : []) : [...[...ÜBER[ort]].reverse(), ...ÜBER[nach]];
    for (const q of [...über, { luke: LUKE, rohr: amRohr(schwenk(w.time)), glocke: AN_DER_GLOCKE, fahne: AN_DER_FAHNE }[nach]]) yield* a.line(p, T(q), tempo);
    ort = nach;
  };
  yield* steigen(p, a, AUFSTIEG, 1.25);
  while (!a.over(p)) {
    const t = katze(w);
    if (turmFinster(w)) {
      // Die Lampe sitzt gleich über dem Korb. Ein Klaps genügt.
      yield* geh('glocke', 2.2);
      while (turmFinster(w) && !turmlicht(w) && !a.over(p)) yield* a.stay(p, 0.2, 'sucht den Schalter. Er war immer schon an', 'arbeit', T([0, 0]));
      yield* a.stay(p, 5, 'hat wieder Licht und winkt ihr nach. Amtlich winkt er ihr ab', 'wink', kopf);
      seit = w.time;
    } else if (t >= 0) {
      // Abgewehrt wird nur, solange noch niemand mit ihr verhandelt hat.
      const art = besuchsart(w), B = BESUCH[art], abwehr = art === 'abwehr';
      p.hold = '';
      if (t < B.da + 3) {
        yield* geh('glocke', 2.2);
        const [x, y, z] = [2.95, 0, -1.5];
        while (katze(w) >= 0 && katze(w) < B.da + 3 && !a.over(p)) yield* a.stay(p, 0.3, 'läutet. Einmal lang heißt Katze. Zweimal lang auch', 'arbeit', T([x + y, z]));
      } else if (abwehr && t < B.schreck - 0.5) {
        yield* geh('fahne', 2.2);
        while (katze(w) >= 0 && katze(w) < B.schreck - 0.5 && !a.over(p)) yield* a.stay(p, 0.3, 'schwenkt die Fahne zur Abwehr. Sie schaut daran vorbei zum Zug', 'wink', kopf);
      } else {
        if (!abwehr) yield* geh('fahne');
        yield* zuschauen(p, a, ['sucht das Seil', abwehr ? 'senkt die Fahne und wartet auf die Wirkung' : 'hat die Fahne eingerollt und winkt mit der Hand', abwehr ? 'notiert: Wirkung zeigt sich' : 'sagt, das könne jedem passieren', 'flüstert: „Na, Prinzessin“', abwehr ? 'winkt. Amtlich schwenkt er den Arm ab' : 'winkt. Ganz ohne Amt', 'flüstert. Sie schläft'], false);
        if (abwehr && katze(w) < 0) {
          w.chronicle.log('abwehr', 'Katzenwart Schnurr meldet erfolgreiche Abwehr. Sie ging, sobald sie fertig war.', 4);
          p.hold = 'brief';
          yield* bleib(p, a, 9, 'trägt ins Dienstbuch ein: abgewehrt. Dahinter ein kleines Herz', 'steh', kopf);
          p.hold = '';
        }
      }
      seit = w.time;
    } else if ((w.time - seit) % 60 < 42) {
      yield* geh('rohr');
      // Er wandert mit dem Fernrohr mit.
      p.note = 'sucht die Tischkante ab. Er sagt: nach Gefahren';
      p.pose = 'schau';
      const ry = schwenk(w.time), [px, pz] = T([0, 2.72]);
      [p.x, p.z] = T(amRohr(ry));
      p.goal = Math.atan2(px - p.x, pz - p.z);
      yield;
    } else {
      yield* geh('fahne');
      p.hold = 'becher';
      yield* bleib(p, a, 16, 'trinkt Tee und schaut dorthin, wo sie sonst immer sitzt', 'schau', kopf);
      p.hold = '';
    }
  }
  p.hold = '';
  yield* geh('luke');
  p.note = 'klettert hinunter und zählt die Klammern nach. Siebzehn';
  yield* steigen(p, a, [...AUFSTIEG.slice(0, -1).reverse(), [FUSS[0], 0, FUSS[1]]], 1.25);
}

/* --------------------------------------------------- Rund um den Platz */
const PLATZ: Regung = ['räumt den Platz. Sie hat Vorfahrt', 'zählt die Ohren. Zwei, alles in Ordnung', 'zündet eine Kerze an und sagt: „Da ist sie wieder“', 'blinzelt langsam zurück. Das gehört sich so', 'winkt. Sie winkt nicht zurück, hat aber die Pfoten dafür', 'flüstert. Sie schläft'];
const DRINNEN: Regung = ['hört die Glocke und nimmt noch einen Keks', 'fragt, ob jemand noch Tee möchte', 'merkt nichts vom Stromausfall. Hier brennen Kerzen', 'gießt nach', 'hört die Entwarnung und bleibt trotzdem sitzen'];
const D = (at: XZ, face: XZ, via: readonly XZ[] = [], sitz?: number) => platzAn(DORFPLATZ, at, face, via, sitz);
/** Man sitzt auf dem Rand der Zehe, die Füße im Abdruck. Kommt sie, tritt man an den Stadtrand des Platzes. */
const zehen: Stand[] = SOHLENFORM.zehen.map(([x, z]) => {
  const s = x < 0 ? -1 : 1, cx = x * ABDRUCKMASS, cz = z * ABDRUCKMASS;
  return D([cx, cz + 0.92], [cx, cz - 6], [[s * 1.95, 6.2], [s * 1.95, 4.3]], 0.05);
});
const RAND: readonly XZ[] = [[-1.6, 4.55], [-0.55, 4.55], [0.55, 4.55], [1.6, 4.55]].map(([x, z]) => punkt(DORFPLATZ, x!, z!));
const bänke: Stand[] = [-1, 1].flatMap((s) => [0.85, 1.75].map((z) => D([s * 4.5, z], [0, z], [[s * 6.4, 6.4], [s * 6.4, -0.4], [s * 3.95, -0.4], [s * 3.95, z]], 0.505)));
/** Vor der linken Bank ist die Aussicht am besten. */
const VORNE: readonly XZ[] = [[-3.5, -0.5], [-3.4, -1.7]].map(([x, z]) => punkt(DORFPLATZ, x!, z!));
/** Fegt den Fußwärmer im Ballen. Er ist nicht für die Bewohner. */
const BALLEN: XZ = [0, -0.65], NEBENAN: XZ = [1.6, 4.55];
function* fegen(p: Person, a: Acting, s: Stand | null): Script {
  const note = p.name === SCHNURR ? 'klopft den Fußwärmer aus. Falls jemand kalte Füße hat' : 'fegt den Abdruck frei. Bitte freihalten, steht auf dem Schild';
  while (!a.over(p)) {
    p.hold = 'besen';
    if (katze(a.world) < 0) yield* bleib(p, a, 30, note, 'arbeit', s!.face);
    else {
      p.hold = '';
      yield* a.line(p, punkt(DORFPLATZ, ...NEBENAN));
      yield* zuschauen(p, a, PLATZ, false);
      yield* a.line(p, s!.at);
    }
  }
  p.hold = '';
}
function* kurbeln(p: Person, a: Acting, s: Stand | null): Script {
  const w = a.world;
  while (!a.over(p)) {
    // Die Haltung „arbeit“ treibt den Kran an (sim/stories/katze.ts).
    const probe = w.stories.get(katzen).state === 'abwehr';
    if (katze(w) < 0) yield* bleib(p, a, 30, probe ? 'hebt die Fischdose zur Probe an. Für den Ernstfall, den er sich wünscht' : 'hebt die Dose hinüber. Vorsichtig, da ist Fisch drin', 'arbeit', s!.face);
    else {
      const amt = besuchsart(w) === 'abwehr';
      yield* zuschauen(p, a, [amt ? 'stellt sich zwischen Katze und Fisch. Rein dienstlich' : 'macht ihr den Weg zum Fisch frei', 'zeigt unauffällig auf die Dose', 'lässt vor Schreck fast die Dose herunter. Aber nur fast', 'flüstert: „Na, Prinzessin“', amt ? 'winkt. Amtlich schwenkt er den Arm ab' : 'winkt. Ganz ohne Amt', 'flüstert. Sie schläft'], false);
    }
  }
}
function* einschenken(p: Person, a: Acting, s: Stand | null): Script {
  while (!a.over(p)) {
    if (katze(a.world) >= 0) yield* zuschauen(p, a, DRINNEN, false, s!.face);
    yield* bleib(p, a, 12, 'gießt Tee ein. Wer hier Schutz sucht, sucht meistens Tee', 'arbeit', s!.face);
    yield* bleib(p, a, 16, 'hört zu, wie es letztes Mal war', 'steh', s!.face);
  }
}
/** Von der Tür am Tisch vorbei, die hinteren Plätze links herum */
const teeplätze: Stand[] = BÄNKE.map(([x, z, blick]) => platzAn(SCHUTZRAUM, [x, z], [x + Math.sin(blick) * 3, z + Math.cos(blick) * 3],
  z < -2 ? [[0, 4.6], [0, 2.3], [-1.8, 1.4], [-1.8, -1.6], [x, -1.85]] : [[0, 4.6], [0, 2.3], [Math.sign(x) * 2.05, 1.5], [Math.sign(x) * 2.05, z]], z < -2 ? 0.46 : 0.59));

const offers: readonly Offer[] = [
  { id: TURM, kind: 'helfen', node: 'turm', room: [platzAn(AUSGUCK, FUSS, [0, 0])], stay: [900, 900], appeal: nie, notes: ['steigt auf den Ausguck. Fünfzehn Nadeln, siebzehn Klammern'], script: wache },
  { id: WINDE, kind: 'helfen', node: 'kran', room: [platzAn(FISCHKRAN, KURBEL, [0, KURBEL[1]], [[KURBEL[0], -3.1]])], stay: [900, 900], appeal: nie, notes: ['sieht nach dem Fisch'], script: kurbeln },
  { id: FEGEN, kind: 'helfen', node: 'platz', room: [D(BALLEN, [0, -6], [[1.95, 6.2], [1.95, 3.9]])], bring: 'besen', stay: [900, 900], appeal: nie, notes: ['fegt'], script: fegen },
  { id: TEE, kind: 'essen', node: 'schutzraum', room: teeplätze, hold: 'becher', stay: [60, 120], hours: [16.5, 23], roofed: true, notes: ['trinkt Schutztee', 'wartet die Entwarnung ab. Sie war gestern'], script: verweilenDrinnen },
  { id: KANNE, kind: 'helfen', node: 'schutzraum', room: [platzAn(SCHUTZRAUM, [1.0, -1.42], [0, -0.35], [[0, 4.6], [0, 2.3], [1.6, 1.2], [1.65, -0.9]])], stay: [900, 900], roofed: true, appeal: nie, notes: ['setzt Wasser auf'], script: einschenken },
  { id: GABEN, kind: 'schauen', node: 'gaben', room: [-0.6, 1.1].map((x) => platzAn(GABENTISCH, [x, 2.2], [x, 0])), bring: 'brief', stay: [14, 30], hours: [8, 20], notes: ['bringt ein Bild. Die Katze ist darauf größer als das Dorf, das stimmt', 'legt ein Geschenk dazu. Amtlich ist es Abwehrmaterial'], appeal: (p) => (p.hold === '' ? 0.6 : 0) },
  { id: ZEHEN, kind: 'sitzen', node: 'platz', room: zehen, stay: [40, 100], hours: [8, 22], notes: ['sitzt in ihrer Zehe und wackelt mit den eigenen', 'hält ihr den Platz warm'], script: verweilen('sitz', PLATZ, (s) => RAND[zehen.indexOf(s)]!) },
  { id: BANK, kind: 'sitzen', node: 'platz', room: bänke.slice(2), stay: [40, 100], hours: [8, 22], notes: ['sitzt am Rand. In der Mitte sitzt sie', 'übt langsames Blinzeln'], script: verweilen('sitz', PLATZ) },
  { id: POSTEN, kind: 'sitzen', node: 'platz', room: bänke.slice(0, 2), stay: [900, 900], hours: [8, 22], appeal: nie, notes: ['wartet auf die Katze und übt so lange langsames Blinzeln', 'sitzt früh da. Man will ja gute Plätze'], script: verweilen('sitz', PLATZ, (s) => VORNE[bänke.indexOf(s)]!) },
  { id: TAFEL, kind: 'schauen', node: 'tafel', room: [-0.9, 0, 0.9].map((x) => platzAn(WARNTAFEL, [x, 1.75], [x * 0.5, 0])), stay: [12, 24], hours: [7, 21], notes: ['liest die Katzenlage'], script: lesen },
];
/** Die Tafel zeigt die Lage (`PFOTEN` in sim/stories/katze.ts), also liest man auch, was gerade dort steht. */
function* lesen(p: Person, a: Acting, s: Stand | null): Script {
  const art = besuchsart(a.world), gern = p.circle.visit() < 0.5;
  if (art === 'verspielt') p.note = 'liest die Katzenlage: drei Pfoten. Sie will spielen';
  else if (art === 'freundschaft') p.note = gern ? 'liest die Katzenlage: null Pfoten' : 'ist über null Pfoten ein wenig enttäuscht';
  else p.note = gern ? 'liest die Katzenlage: eine Pfote' : 'fragt sich, welche Pfote gemeint ist';
  yield* verweilen('schau', PLATZ)(p, a, s);
}
function* verweilenDrinnen(p: Person, a: Acting, s: Stand | null): Script {
  const note = p.note;
  while (!a.over(p)) {
    if (katze(a.world) >= 0) yield* zuschauen(p, a, DRINNEN, true, s!.face);
    else yield* bleib(p, a, 60, note, 'sitz', s!.face);
  }
}

/* -------------------------------------------------------- Tagespläne */
const daheim = (hour: number, text: string): PlanStep => ({ hour, text, at: 'heim' }), bett = (hour: number): PlanStep => ({ hour, text: 'schläft', at: 'heim', asleep: true });
const hin = (hour: number, text: string, visit: OfferId | readonly OfferKind[]): PlanStep => ({ hour, text, visit });

export const life: Life = {
  offers,
  people: [
    { name: SCHNURR, home: 'kork', coat: 0.07, hat: 0.07, day: [daheim(8, 'frühstückt Fisch. Aus Solidarität'), hin(9.3, 'sieht nach der Fischdose', WINDE), daheim(11.2, 'schläft für den Dienst vor'), daheim(15, 'führt das Dienstbuch. Unter „Name“ steht: Prinzessin, durchgestrichen'), hin(16.2, 'geht auf Wache', TURM), hin(22, 'holt den Besen', FEGEN), bett(23)] },
    { name: 'Ada Filz', home: 'schutzraum', coat: 0.93, day: [daheim(6.6, 'strickt am nächsten Fußwärmer. Größe 86'), hin(8.6, 'fegt den Dorfplatz', FEGEN), daheim(10.4, 'zählt die Tassen'), hin(13, 'schnappt Luft', ['schauen', 'sitzen']), hin(16.4, 'kocht Tee für alle, die Schutz suchen', KANNE), bett(22)] },
    { name: 'Motte Filz', kind: 'kind', home: 'schutzraum', coat: 0.15, day: [daheim(7.4, 'malt eine Katze. Das Blatt reicht nicht'), hin(9.4, 'bringt ein Bild zum Gabentisch', GABEN), hin(10.6, 'spielt auf dem Platz', ZEHEN), daheim(12, 'isst Fischstäbchen und hebt eines auf'), hin(14, 'streift herum', ['schauen', 'sitzen']), hin(17.2, 'wartet auf die Katze', POSTEN), bett(20.4)] },
    { name: 'Blinzelforscher Behr', home: 'schutzraum', coat: 0.55, day: [daheim(7.8, 'blinzelt sein Spiegelbild an. Es gewinnt'), hin(10, 'liest die Katzenlage', TAFEL), hin(11, 'setzt sich zum Forschen', ['sitzen']), daheim(13, 'wertet drei Blinzler aus'), hin(15, 'geht spazieren', ['schauen', 'sitzen']), hin(17, 'setzt sich in Position', POSTEN), hin(20.6, 'sucht Schutz bei einer Tasse Tee', TEE), bett(22.4)] },
  ],
};
