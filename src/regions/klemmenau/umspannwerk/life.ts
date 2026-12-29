import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import type { World } from '../../../sim/world.ts';
import type { Acting, Offer, OfferId, OfferKind, PlanStep, Script, Stand } from '../../../sim/visit.ts';
import { besuchsart } from '../../../sim/stories/katze.ts';
import type { Life } from '../../contract.ts';
import { EIGEN, FERN, bleib, katze, platzAn, verweilen, zuschauen, type Regung } from '../dienst.ts';
import { punkt } from '../lage.ts';
import { AM_TELEFON, BÄNKE, GASSE, HAUPTTURM, HOCKER, LEITWARTE, PFORTE, RINGELHAEUSER, SPULENHAUS, STROMKREIS, TRAFOS, instrument } from './lage.ts';

export const OHMKE = 'Ingenieurin Ohmke';
const W = 'klemmenau/umspannwerk', DIENST = `${W}:dienst`, HOF = `${W}:hof`, TOR = `${W}:torbank`, BANK = `${W}:siedlungsbank`, WARTEN = `${W}:wartebank`, LAMPEN = `${W}:lampen`, KREIS = `${W}:stromkreis`, SCHILD = `${W}:schild`, ZEIGER = `${W}:zeiger`, SPULE = `${W}:spulenbank`;
const nie = () => 0;
/** So lange telefoniert Ohmke mit Volta. Um `von` klingelt es dreimal. */
export const ANRUF = { von: 16, bis: 17 } as const;

/* --------------------------------------------------------- Leitwarte */
const L = ([x, z]: XZ): XZ => punkt(LEITWARTE, x, z);
/** Herein durch die Pforte, dann in die Gasse zwischen Pult und Instrumenten */
const HEREIN: readonly XZ[] = [[PFORTE, 3.9], [PFORTE + 0.4, 1.8]], ANFANG: XZ = [instrument(0), GASSE];
const SITZ = 0.2;

/** Was Ohmke zum Besuch einträgt. Es kommt darauf an, was die Katze vorhat. */
const eintrag = (w: World): Regung => {
  const art = besuchsart(w), getippt = art === 'abwehr' || art === 'verspielt';
  return ['hört die Glocke und stellt den Tee vom Pult', getippt ? 'legt die Hand auf den Hauptschalter. Vorsorglich' : 'nimmt die Hand vom Hauptschalter. Vorsichtig', 'notiert die Uhrzeit. Das Licht ist aus', 'unterschreibt schon einmal',
    art === 'abwehr' ? 'trägt ein: Ursache pelzig' : getippt ? 'trägt ein: Ursache pelzig, tut ihr leid' : 'trägt ein: keine Vorkommnisse. Eines davon war sehr groß'];
};
/** Ohmkes Dienst: klopfen, aufschreiben, einmal in den Hof, mittags Brot, um vier telefonieren. Alles zu seiner Zeit. */
function* dienst(p: Person, a: Acting): Script {
  const w = a.world, um = (von: number, bis: number) => w.hour >= von && w.hour < bis, bis = (h: number) => (h - w.hour) * 27.5;
  const gasse = function* (...pts: XZ[]): Script {
    for (const q of pts) yield* a.line(p, L(q));
  };
  let draußen = -1, q = 0;
  while (!a.over(p)) {
    if (katze(w) >= 0) {
      yield* zuschauen(p, a, eintrag(w), false, [p.x, LEITWARTE.z + 9], () => a.over(p));
    } else if (um(ANRUF.von, ANRUF.bis)) {
      yield* gasse([1.3, GASSE]);
      p.hold = 'becher';
      yield* gasse(AM_TELEFON);
      yield* bleib(p, a, bis(ANRUF.bis), 'trinkt Tee am Telefon mit Volta. Beide halten die andere für leichtsinnig', 'steh', L([AM_TELEFON[0], 9]));
      yield* gasse([1.3, GASSE]);
      p.hold = '';
    } else if (um(12.6, 13.6) || w.hour >= 17) {
      const mittag = w.hour < 14;
      yield* gasse([HOCKER[0], GASSE], HOCKER);
      p.lift = SITZ;
      p.hold = mittag ? 'brot' : 'brief';
      yield* bleib(p, a, mittag ? bis(13.6) : 60, mittag ? 'isst das Butterbrot von links nach rechts' : 'trägt „unverändert“ ein, streicht es durch und trägt es wieder ein', 'sitz', L([HOCKER[0], 9]));
      p.lift = 0;
      p.hold = '';
      yield* gasse([HOCKER[0], GASSE]);
    } else if (um(9.4, 10.8) && draußen !== w.day && w.weather.kind !== 'sturm') {
      draußen = w.day;
      yield* gasse(ANFANG, HEREIN[1]!, HEREIN[0]!, [PFORTE, 4.6]);
      yield* a.walk(p, `${W}:hof`);
      yield* bleib(p, a, 9, 'vergleicht den Turm mit gestern. Er ist gleich hoch', 'schau', [HAUPTTURM.x, HAUPTTURM.z]);
      if (!a.over(p)) {
        yield* a.walk(p, `${W}:kasten`);
        yield* bleib(p, a, 9, 'zählt die Kennmelder. Sechs, wie gestern', 'schau', [252, -13.5]);
      }
      yield* a.walk(p, `${W}:pforte`);
      yield* gasse(...HEREIN, ANFANG);
    } else {
      // Mit dem Zeigestock ans Glas, dann warten, ob sich etwas ändert. Bisher nie.
      yield* gasse([instrument(q), GASSE]);
      p.hold = 'taktstock';
      yield* bleib(p, a, 1.6, 'klopft an jedes Glas, obwohl es nie hilft', 'arbeit', L([instrument(q), 0]));
      yield* bleib(p, a, 4, 'wartet, ob sich der Zeiger etwas dabei denkt', 'schau', L([instrument(q), 0]));
      p.hold = '';
      q = (q + 1) % 6;
    }
  }
  p.hold = '';
  p.lift = 0;
  yield* gasse(ANFANG);
}

/* --------------------------------------------------------------- Hof */
/** Am westlichen und östlichen Trafo, am Fuß des Turms. Zwischen den Trafos führt eine Gasse. */
const MITTE: XZ = [237.4, -19.6], TRAFO: Stand[] = TRAFOS.map((o) => ({ at: [o.x, -19.7], face: [o.x, o.z], via: [MITTE] })), TURM: Stand = { at: [239.6, -27.2], face: [HAUPTTURM.x, HAUPTTURM.z], via: [[237.4, -25.6]] };
function* rundgang(p: Person, a: Acting, start: Stand | null): Script {
  const w = a.world, runde: readonly (readonly [Stand, string, 'schau' | 'arbeit', '' | 'besen'])[] = [
    [TRAFO[0]!, 'stimmt das Summen. B-Dur, wie gestern', 'schau', ''], [TURM, 'fegt um den Turm. Er steht nicht gern im Schnee', 'arbeit', 'besen'],
    [TRAFO[1]!, 'fragt den Trafo, wie es ihm geht. Er summt', 'schau', ''], [TURM, 'fegt noch einmal. Die andere Schicht fegt linksherum', 'arbeit', 'besen'],
  ];
  let ort = start!, i = start === TRAFO[1] ? 2 : 0;
  const geh = function* (s: Stand): Script {
    if (s === ort) return;
    for (const q of [...ort.via!, ...s.via!, s.at]) yield* a.line(p, q);
    ort = s;
  };
  while (!a.over(p)) {
    const [s, note, pose, hold] = runde[i]!;
    yield* geh(s);
    p.hold = hold;
    if (katze(w) >= 0) yield* zuschauen(p, a, FERN, false);
    else if (w.power.level[EIGEN]! < 0.5) yield* bleib(p, a, 6, 'hört zum ersten Mal, wie still es ohne Summen ist', 'steh', s.face);
    else {
      yield* bleib(p, a, 22, note, pose, s.face);
      i = (i + 1) % runde.length;
    }
    p.hold = '';
  }
  yield* geh(start!);
}

/* ---------------------------------------------------------- Siedlung */
const bank = (i: number, text: number): Stand[] => [-0.45, 0.45].map((u) => platzAn(BÄNKE[i]!, [u, 0.05], [u, text], [[u, 0.95]], 0.57));
const LATERNEN: readonly Stand[] = [267.4, 278.2].map((x) => ({ at: [x + 0.35, 21.75], face: [x, 22.6] }));
/** Wischen sieht aus wie Winken. Deshalb wird jede Leuchte gegrüßt. */
function* putzen(p: Person, a: Acting, s: Stand | null): Script {
  for (let i = 0; !a.over(p); i = 1 - i) {
    yield* a.line(p, LATERNEN[i]!.at);
    p.hold = '';
    if (katze(a.world) >= 0) yield* zuschauen(p, a, FERN, false);
    yield* bleib(p, a, 14, i ? 'wischt die zweite Leuchte. Von weitem sieht es aus wie Winken' : 'wischt die erste Leuchte. Die zweite ist inzwischen wieder beschneit', 'wink', LATERNEN[i]!.face);
    p.hold = 'eimer';
  }
  yield* a.line(p, s!.at);
}
const aufDemKreis = (w: number): XZ => [STROMKREIS.x + Math.cos(w) * STROMKREIS.r, STROMKREIS.z + Math.sin(w) * STROMKREIS.r];
/** Die Kinder sind der Strom: Sie rennen die Kupferbahn ab und bleiben stehen, wenn er ausfällt. */
function* fließen(p: Person, a: Acting, s: Stand | null): Script {
  const w = a.world, STÜCK = Math.PI / 8;
  let i = s === KINDER[1] ? 8 : 0, noch = 32;
  while (!a.over(p) || i % 16 !== (s === KINDER[1] ? 8 : 0)) {
    if (katze(w) >= 0 && !a.over(p)) yield* zuschauen(p, a, FERN, false);
    else if (w.power.level[EIGEN]! < 0.5 && !a.over(p)) yield* bleib(p, a, 1, 'steht still. Unterbrechung im Stromkreis', 'steh', [STROMKREIS.x, STROMKREIS.z]);
    else if (noch <= 0 && !a.over(p)) {
      yield* bleib(p, a, 7, 'macht Pause. Auch Strom muss einmal atmen', 'steh', [STROMKREIS.x, STROMKREIS.z]);
      noch = 32;
    } else {
      p.note = 'ist heute der Strom und rennt im Kreis';
      noch--;
      yield* a.line(p, aufDemKreis(++i * STÜCK), 2.3);
    }
  }
}
const KINDER: Stand[] = [0, Math.PI].map((w) => ({ at: aufDemKreis(w), face: [STROMKREIS.x, STROMKREIS.z], via: [[aufDemKreis(w)[0], 22.8]] }));

const h24 = RINGELHAEUSER.find((h) => h.nr === 24)!, vor24 = punkt(h24, -1.35, 3);
/** Wartebank unter der Bahn der Spule, um 0,5 nach links gedreht; Sitz 0,76 über dem Boden */
const B = -0.5, wartebank = [-0.4, 0.4].map((u) => platzAn(SPULENHAUS, [-2.6 + u * Math.cos(B), 4.55 - u * Math.sin(B)], [-2.6 + 5 * Math.sin(B), 4.5 + 5 * Math.cos(B)], [[-2.95 + u, 5.7]], 0.76));

const sitzen = verweilen('sitz', FERN), schauen = verweilen('schau', FERN);
const FRÜH = 'Fritzi Kurz, Frühschicht', SPÄT = 'Sigi Lang, Spätschicht';
/** Am Tor lösen sich die Schichten ab. Alle anderen machen hier nur Pause. */
const ablösen: NonNullable<Offer['script']> = function* (p, a, s) {
  if (p.name === FRÜH) p.note = 'übergibt die Schicht: Nichts passiert, bitte so weitermachen';
  if (p.name === SPÄT) p.note = 'übernimmt die Schicht und verspricht, dass weiter nichts passiert';
  yield* sitzen(p, a, s);
};
const offers: readonly Offer[] = [
  { id: DIENST, kind: 'helfen', node: 'pforte', room: [platzAn(LEITWARTE, ANFANG, [ANFANG[0], 0], HEREIN)], stay: [900, 900], roofed: true, appeal: nie, notes: ['sieht nach, ob alles beim Alten ist'], script: dienst },
  { id: HOF, kind: 'helfen', node: 'hof', room: TRAFO, stay: [900, 900], appeal: nie, notes: ['tritt die Schicht an'], script: rundgang },
  { id: TOR, kind: 'sitzen', node: 'pause', room: bank(0, 5), stay: [40, 80], hours: [6, 22], notes: ['hält Pause, während es summt'], script: ablösen },
  { id: ZEIGER, kind: 'schauen', node: 'zeiger', room: [0.4, 1.5, 2.6].map((x) => platzAn(LEITWARTE, [x, 3.75], [x, 0])), stay: [18, 40], hours: [7, 20], notes: ['prüft am Zeiger, ob Strom da ist. Die Lampe daneben wäre auch ein Hinweis', 'liest die Zeiger ab und nickt'], script: schauen },
  { id: SPULE, kind: 'sitzen', node: 'spulenbank', room: bank(1, -5), stay: [30, 90], hours: [8, 20], notes: ['sitzt vor dem Spulenhaus. Tagsüber hält es still', 'ruht sich vom Zusehen aus'], script: sitzen },
  { id: WARTEN, kind: 'sitzen', node: 'warten', room: wartebank, stay: [900, 900], hours: [20, 6], appeal: nie, notes: ['wartet auf die Tür. Eben war sie noch da', 'wollte nur kurz klingeln. Die Tür fuhr vorbei'], script: sitzen },
  { id: BANK, kind: 'sitzen', node: 'platz', room: bank(2, 5), stay: [40, 90], hours: [8, 21], notes: ['sitzt ganz zufällig hier', 'rückt ein Stück. Es sind zwei Plätze'], script: sitzen },
  { id: SCHILD, kind: 'schauen', node: 'haus24', room: [{ at: vor24, face: punkt(h24, -1.35, 1.6) }], stay: [10, 18], hours: [8, 20], notes: ['liest das Schild am roten Faden. Es fehlt der Rest des Satzes'], script: schauen },
  { id: LAMPEN, kind: 'helfen', node: 'gasse', room: [LATERNEN[0]!], stay: [900, 900], hours: [14, 19.6], bring: 'eimer', appeal: nie, notes: ['geht mit dem Eimer von Leuchte zu Leuchte'], script: putzen },
  { id: KREIS, kind: 'spielen', node: 'gasse', room: KINDER, stay: [900, 900], hours: [8, 18.6], appeal: nie, notes: ['ist heute der Strom'], script: fließen },
];

/* -------------------------------------------------------- Tagespläne */
const daheim = (hour: number, text: string): PlanStep => ({ hour, text, at: 'heim' }), bett = (hour: number): PlanStep => ({ hour, text: 'schläft', at: 'heim', asleep: true });
const hin = (hour: number, text: string, visit: OfferId | readonly OfferKind[]): PlanStep => ({ hour, text, visit });
const BUMMEL: readonly OfferKind[] = ['schauen', 'sitzen'];

export const life: Life = {
  offers,
  people: [
    { name: OHMKE, home: 'ring91', coat: 0.58, hat: 0.58, day: [daheim(5, 'frühstückt dasselbe wie gestern'), hin(7.2, 'geht zum Dienst, immer auf derselben Seite', DIENST), daheim(19, 'liest den Schaltplan noch einmal. Er endet gut'), bett(21.6)] },
    { name: FRÜH, home: 'ring47', coat: 0.1, day: [daheim(4.6, 'sucht im Dunkeln das Licht und findet den Beruf'), hin(6.4, 'geht zur Frühschicht', HOF), hin(13.8, 'übergibt an die Spätschicht', TOR), daheim(15, 'legt die Füße hoch'), hin(17.4, 'vertritt sich die Beine', ['sitzen']), bett(20.4)] },
    { name: SPÄT, home: 'ring68', coat: 0.34, day: [daheim(8.6, 'frühstückt, wenn andere Mittag essen'), hin(10.4, 'geht ein paar Schritte', BUMMEL), daheim(12, 'packt die zweite Mütze ein'), hin(13.9, 'geht zur Übergabe', TOR), hin(14.8, 'tritt die Spätschicht an', HOF), bett(21.8)] },
    { name: 'Mika Kurz', kind: 'kind', home: 'ring47', coat: 0.05, day: [daheim(7, 'liest Hausnummern vor: Gelb, Lila, Schwarz'), hin(9.4, 'geht Strom spielen', KREIS), daheim(12.2, 'isst Nudeln. Es sind Drähte, sagt Mika'), hin(14, 'geht noch einmal Strom spielen', KREIS), daheim(17.8, 'ist entladen'), bett(19.6)] },
    { name: 'Jule Lumen', kind: 'kind', home: 'ring82', coat: 0.75, day: [daheim(7.4, 'malt Ringe an'), hin(9.6, 'geht Strom spielen', KREIS), daheim(12, 'hat schon wieder Hunger'), hin(14.2, 'geht noch einmal Strom spielen', KREIS), daheim(17.6, 'behauptet, gar nicht müde zu sein'), bett(19.8)] },
    { name: 'Lampenputzer Lumen', home: 'ring82', coat: 0.14, day: [daheim(7.6, 'wringt den Lappen aus'), hin(10.6, 'sieht nach, was die Nacht beschneit hat', BUMMEL), daheim(12.4, 'isst bei Kerzenlicht. Aus Prinzip'), hin(15.2, 'geht die Leuchten wischen', LAMPEN), daheim(19.2, 'prüft, ob es im Kühlschrank wirklich dunkel wird'), bett(21.8)] },
    { name: 'Herr Umlauf', home: 'ring15', coat: 0.86, day: [daheim(8.8, 'dreht den Kaffee dreimal um'), hin(10.8, 'geht zum Spulenhaus', SPULE), daheim(13, 'übt Klingeln'), hin(20.8, 'will im Spulenhaus nur kurz klingeln', WARTEN), bett(23.6)] },
    { name: 'Frau Toleranz', home: 'ring33', coat: 0.45, day: [daheim(7.2, 'misst das Ei nach. Plus minus fünf Prozent'), hin(10, 'geht nachsehen, ob Strom da ist', ZEIGER), daheim(12.6, 'hat gegen nichts etwas'), hin(15.4, 'geht spazieren, ungefähr geradeaus', BUMMEL), bett(21.2)] },
    { name: 'Trude Ring', home: 'ring24', coat: 0.97, day: [daheim(7, 'gießt den Kaktus. Er widersteht'), hin(9, 'liest die Hausnummer nach', SCHILD), daheim(10, 'hat überhaupt nichts vor um drei'), hin(15, 'geht zufällig zur Bank', BANK), daheim(17, 'denkt über die Bank nach'), bett(21)] },
    { name: 'Theo Faden', home: 'ring56', coat: 0.66, day: [daheim(7.4, 'bügelt den guten Schal'), hin(10.2, 'dreht eine Runde', BUMMEL), daheim(12, 'übt vor dem Spiegel, überrascht zu sein'), hin(15.05, 'kommt zufällig an der Bank vorbei. Seit elf Jahren', BANK), daheim(17.2, 'findet, es lief gut'), bett(22)] },
  ],
};
