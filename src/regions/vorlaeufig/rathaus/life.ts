import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import { hub, type Acting, type Offer, type Script, type Stand } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Life } from '../../contract.ts';
import { BANK, fahrgast } from '../../harzmeer/mitfahren.ts';
import { BAND, WORK, ZWINGE, bandtag, bautag } from '../kalender.ts';
import { FELD } from '../land/bild.ts';
import { EINSTIEG, KABINENSITZ, KABINENZ, RAD, kabine } from '../land/lage.ts';
import { FINGERHUT, HALL, LAKE, PIER, SCHNUR, SITZE, STAGE, STAND, VISE, aufzug, from } from './lage.ts';

const SKIZZE = 'Bürgermeisterin Skizze', DIENST = [900, 900] as const;
const skizze = (p: Person): number => (p.name === SKIZZE ? 1 : 0);
/** Für alle außer Skizze. Vorab wohnt an Abenden mit offener Stube zur Probe und kommt dann nicht. */
const gast = (a: number) => (p: Person, w: World): number => (p.name === SKIZZE || (p.name === 'Probebewohner Vorab' && phase(w) === 1 && w.hour >= WORK.to) ? 0 : a);
const hall = (x: number, z: number): XZ => [HALL.x + x, HALL.z + z], vise = (x: number, z: number): XZ => [VISE.x + x, VISE.z + z];
/** Der Hocker liegt 0,3 unter der Hüfte, siehe Sitzhöhe in einbau.md. */
const POLSTER = 0.03;
const hocker = (y: number): number => hub({ sitz: y + POLSTER });
const phase = (w: World): number => bautag(w.day).phase;

/** Am Band selbst: warten, schneiden, klatschen, Schnipsel sammeln. */
const band = function* (p: Person, a: Acting): Script {
  const w = a.world, vor = hall(0, 5.85), ende = BAND.at + BAND.dauer;
  yield* a.line(p, vor);
  while (!a.over(p)) {
    const h = w.hour;
    if (h < BAND.at) yield* a.stay(p, 0.4, 'eröffnet gleich etwas. Vermutlich das Band', 'steh', HALL_AT);
    else if (h < ende) yield* a.stay(p, 0.4, 'schneidet das Band durch', 'arbeit', HALL_AT);
    else if (h < ende + 0.2) yield* a.stay(p, 0.4, 'klatscht zuerst, damit jemand anfängt', 'klatscht', hall(0, 20));
    else yield* a.stay(p, 1, 'sammelt ein Stück Band für die Schüssel', 'arbeit', hall(0.5, 5));
  }
  yield* a.line(p, hall(0, 7.2));
};
const HALL_AT = hall(0, 0);

const zuschauen = function* (p: Person, a: Acting, stand: Stand | null): Script {
  const w = a.world;
  while (!a.over(p)) {
    const jetzt = w.hour > BAND.at + BAND.dauer * 0.6 && w.hour < BAND.at + 0.5;
    yield* a.stay(p, 0.5, w.hour < BAND.at ? 'ist das Publikum' : 'war dabei, als das Band eröffnet wurde', jetzt ? 'klatscht' : 'steh', stand?.face);
  }
};

/** Sitzt auf jedem Rang einmal Probe und klatscht. */
const tribuene = function* (p: Person, a: Acting): Script {
  const auf = (x: number, z: number): XZ => from(STAND, x, z);
  yield* a.line(p, auf(0, 2.1));
  for (const i of [2, 8, 14]) {
    if (a.over(p)) break;
    const [x, y, z] = SITZE[i]!, rang = Math.floor(i / 6) * 0.5;
    p.lift = rang;
    yield* a.line(p, auf(0, z + 0.1), 0.8);
    yield* a.line(p, auf(x, z + 0.05), 0.8);
    p.lift = hocker(y);
    yield* a.stay(p, 7, 'sitzt Probe', 'sitz', auf(x, 9));
    p.lift = rang;
    yield* a.stay(p, 4, `klatscht vom ${rang ? (rang > 0.5 ? 'dritten' : 'zweiten') : 'ersten'} Rang`, 'klatscht', auf(x, 9));
    yield* a.line(p, auf(0, z + 0.1), 0.8);
  }
  // Die Ränge in der Mitte wieder hinunter und davor stehen bleiben
  for (const [kante, y] of [[-0.8, 0.5], [0.35, 0]] as const) if (p.lift > y) {
    yield* a.line(p, auf(0, kante), 0.8);
    p.lift = y;
  }
  yield* a.line(p, auf(0, 2.1), 0.8);
  while (!a.over(p)) yield* a.stay(p, 6, 'findet das Publikum heute sehr geschlossen', 'schau', auf(0, 0));
  yield* a.line(p, [275.4, 141.6]);
};

/** Zirkel zieht die Zwinge nach und fährt im Fingerhut hinauf. Oben misst er. Es sind neunzig. */
const zwinge = function* (p: Person, a: Acting): Script {
  const w = a.world, korb = vise(FINGERHUT.x, FINGERHUT.z), davor = vise(FINGERHUT.x, 5.2), oben = () => aufzug(w.hour) * FINGERHUT.hub;
  // Nach einem Zeitsprung sitzt er gleich im Korb.
  if (oben() > 0.05 && p.alpha < 0.3) [p.x, p.z] = korb;
  else {
    for (const q of [vise(FINGERHUT.x, 6.4), vise(SCHNUR.x, 6.4), vise(SCHNUR.x, SCHNUR.z + 0.35)]) yield* a.line(p, q);
    while (!a.over(p) && w.hour < ZWINGE.dreh[1] + 0.02) {
      const zieht = w.hour >= ZWINGE.dreh[0];
      yield* a.stay(p, 0.4, zieht ? 'zieht die Zwinge ein Achtel nach' : 'wartet auf fünf Uhr, damit es stimmt', zieht ? 'arbeit' : 'steh', vise(SCHNUR.x, 0));
    }
    for (const q of [vise(SCHNUR.x, 6.4), vise(FINGERHUT.x, 6.4), davor]) yield* a.line(p, q);
    if (a.over(p) || w.hour >= ZWINGE.auf[0]) {
      while (!a.over(p)) yield* a.stay(p, 1, 'hat den Fingerhut verpasst und misst von unten', 'schau', korb);
      return;
    }
    // Der Rand ist einen Meter hoch, da hilft nur Schwung.
    p.lift = 1.05;
    yield* a.line(p, korb, 0.9);
  }
  // Wer oben ist, kommt auch bei Sturm erst wieder herunter, wenn der Korb es tut.
  p.pose = 'schau';
  while (w.hour < ZWINGE.auf[0] ? !a.over(p) : w.hour < ZWINGE.ab[1]) {
    const y = oben();
    p.lift = FINGERHUT.boden + y;
    p.goal = y > 14 ? Math.sin(w.time * 0.12) * 1.1 : 0;
    p.note = y > 14 ? 'misst von oben. Neunzig' : w.hour < 18 ? 'fährt im Fingerhut hinauf' : 'fährt zum Abendessen hinunter';
    yield;
  }
  p.lift = 1.05;
  yield* a.line(p, davor, 0.9);
  p.lift = 0;
};

/** Eine Runde im Klebebandrad. Eingestiegen wird, wenn eine der Kabinen `meine` unten vorbeikommt, ausgestiegen eine Runde später ebendort. */
const rad = (meine: readonly number[]) => function* (p: Person, a: Acting): Script {
  const w = a.world, unten = (): number | undefined => meine.find((i) => kabine(w.rad, i).a < 0.02);
  yield* a.line(p, EINSTIEG);
  let i = unten();
  while (i === undefined && !a.over(p)) {
    yield* a.stay(p, 0.2, 'wartet, bis ein Becher mit Boden kommt', 'steh', [RAD.x, RAD.z]);
    i = unten();
  }
  if (i === undefined) return;
  /** Schwung über den Becherrand und zurück */
  const hopp = function* (hinein: boolean): Script {
    for (const ab = w.time; w.time - ab < 0.9; ) {
      const t = (w.time - ab) / 0.9, k = hinein ? t : 1 - t, { x, y } = kabine(w.rad, i!);
      p.x = EINSTIEG[0] + (x - EINSTIEG[0]) * k;
      p.z = EINSTIEG[1] + (KABINENZ - EINSTIEG[1]) * k;
      p.lift = hub({ sitz: y - KABINENSITZ }) * k + Math.sin(t * Math.PI) * 1.3;
      yield;
    }
  };
  p.pose = 'steh';
  p.goal = Math.PI;
  p.note = 'steigt ein. Das Rad hält dafür nicht an';
  yield* hopp(true);
  // Die Runde endet unten, auch wenn die Zeit vorher um ist oder ein Sturm aufzieht.
  for (const ab = w.time; w.time - ab < 5 || kabine(w.rad, i).a > 0.02; ) {
    const { a: hoehe, x, y } = kabine(w.rad, i), oben = hoehe > 0.3 && hoehe < 0.7;
    p.x = x;
    p.z = KABINENZ;
    p.lift = hub({ sitz: y - KABINENSITZ });
    p.pose = 'sitz';
    p.goal = 0;
    p.note = oben ? 'sieht von oben, was alles noch fehlt' : 'fährt Klebebandrad und zieht nicht am Ende';
    yield;
  }
  p.pose = 'steh';
  p.note = 'steigt aus und dreht sich innen noch weiter';
  yield* hopp(false);
  p.lift = 0;
};

/** Rathaus: Skizze ist im Amt, sobald sie durch das Portal gegangen ist. Alles andere findet davor, dahinter oder demnächst statt. */
export const life: Life = {
  people: [
    { name: SKIZZE, home: 'amtsstube', coat: 0.98, day: [
      // Jeder Abschnitt hat je Bautag genau ein offenes Angebot, die Wahl trifft der Kalender.
      { hour: 6, text: 'steht auf und eröffnet den Tag', visit: ['feiern', 'helfen'] }, { hour: 7.7, text: 'geht ins Amt', unterwegs: true, visit: ['feiern', 'helfen'] }, { hour: 8.7, text: 'geht zum Pult', unterwegs: true, visit: ['feiern', 'helfen'] },
      { hour: 10, text: 'geht ihren Amtsgeschäften nach', unterwegs: true, visit: ['feiern', 'helfen'] }, { hour: 13.6, text: 'geht ihren Amtsgeschäften nach', unterwegs: true, visit: ['feiern', 'helfen'] }, { hour: 16.1, text: 'geht ihren Amtsgeschäften nach', unterwegs: true, visit: ['feiern', 'helfen'] },
      { hour: 18, text: 'schließt vorn ab und geht hinten herum heim', unterwegs: true, visit: ['helfen'] }, { hour: 21.7, text: 'schläft. Das Bett ist eröffnet', at: 'heim', asleep: true },
    ] },
    { name: 'Fahrgast Demnächst', home: 'bauwagen', coat: 0.45, day: [{ hour: 6.2, text: 'geht zur Fähre', unterwegs: true, visit: 'vorlaeufig/rathaus:faehre' }, { hour: 18.5, text: 'schläft auf dem Koffer', at: 'heim', asleep: true }] },
  ],
  offers: [
    { id: 'vorlaeufig/rathaus:teelicht', kind: 'helfen', node: 'stube', room: [{ at: hall(2.95, -1.75), face: hall(2.72, -0.97) }], stay: DIENST, hours: [6, 7.7], roofed: true, pose: 'arbeit', open: (w) => phase(w) !== 0, appeal: skizze, notes: ['kocht Tee auf einem Teelicht', 'übt die Rede vor der Unterhose'] },
    { id: 'vorlaeufig/rathaus:portal', kind: 'helfen', node: 'portal', room: [{ at: hall(0, 0.95), face: hall(0, 12) }], stay: DIENST, hours: [7.7, 8.7], roofed: true, pose: 'wink', open: (w) => phase(w) !== 0, appeal: skizze, notes: ['ist ab jetzt im Amt'] },
    { id: 'vorlaeufig/rathaus:pult', kind: 'helfen', node: 'pult', room: [{ at: from(STAGE, 1.7, 0.4), face: from(STAGE, 1.7, 9) }], stay: DIENST, hours: [8.7, 10], pose: 'plauder', open: (w) => phase(w) !== 0, appeal: skizze, notes: ['hält eine Rede über Striche. Der Platz hört zu', 'begrüßt alle, die noch kommen'] },
    {
      id: 'vorlaeufig/rathaus:schreibtisch', kind: 'helfen', node: 'stube', room: [{ at: hall(3.5, -3.04), face: hall(3.5, -6), via: [hall(2.95, -2.6)], sitz: 0.48 }], stay: DIENST, roofed: true, pose: 'sitz',
      open: (w) => w.weather.kind === 'sturm' || (phase(w) === 0 ? w.hour >= 12 : phase(w) === 1 ? w.hour >= 18 || (w.hour >= 10 && w.hour < 13.6) : w.hour >= 16.1), appeal: skizze,
      notes: ['bestellt Holz für Häuser, die es noch nicht gibt', 'schreibt „vorläufig“ und streicht es wieder', 'zählt Eröffnungen. Eine fehlt immer'],
    },
    { id: 'vorlaeufig/rathaus:band', kind: 'feiern', node: 'band', room: 1, stay: DIENST, hours: [13.6, 16.1], notes: ['eröffnet das Band'], open: (w) => bandtag(w.day), appeal: skizze, script: band },
    { id: 'vorlaeufig/rathaus:ehrentribuene', kind: 'helfen', node: 'tribuene', room: 1, stay: DIENST, hours: [16.1, 18], notes: ['besetzt die Ehrentribüne'], open: (w) => phase(w) === 1, appeal: skizze, script: tribuene },
    { id: 'vorlaeufig/rathaus:zuschauen', kind: 'feiern', node: 'band', room: [[-1.9, 8.5], [-0.7, 8.8], [2, 8.6]].map(([x, z]) => ({ at: hall(x!, z!), face: hall(0, 5.4) })), stay: DIENST, hours: [11.5, 15.8], hold: 'fähnchen', open: (w) => bandtag(w.day), appeal: gast(60), notes: ['ist das Publikum'], script: zuschauen },
    { id: 'vorlaeufig/rathaus:brunnen', kind: 'schauen', node: 'brunnen', room: [{ at: hall(-2.8, 10.4), face: hall(0, 11.2) }, { at: hall(-2.1, 13.4), face: hall(0, 11.2) }], stay: [10, 24], hours: [8, 21], appeal: gast(1), notes: ['sieht in den gezeichneten Brunnen. Er ist tief gemeint', 'wirft keine Münze hinein. Sie bliebe liegen'] },
    { id: 'vorlaeufig/rathaus:hocker', kind: 'sitzen', node: 'tribuene', room: [0, 1, 4, 5].map((i) => { const [x, y, z] = SITZE[i]!; return { at: from(STAND, x, z), face: from(STAND, x, 9), via: [from(STAND, x * 0.8, 2.1)], sitz: y + POLSTER }; }), stay: [25, 60], hours: [9, 21], appeal: gast(1), notes: ['wartet, dass etwas eröffnet wird', 'sitzt reserviert'] },
    // Offen, sobald Zirkel losgeht: Wer nach einem Zeitsprung an einem festen Besuch vor verschlossener Tür steht, bleibt bis zum nächsten Schritt daheim.
    { id: 'vorlaeufig/rathaus:zwinge', kind: 'helfen', node: 'aufzug', room: 1, stay: DIENST, hours: [13, 19.4], take: 'laterne', notes: ['ist an der Schraubzwinge'], appeal: () => 0, script: zwinge },
    { id: 'vorlaeufig/rathaus:rast', kind: 'sitzen', node: 'aufzug', room: [0.6, 1.4, 4.4].map((x) => ({ at: vise(x, 5.75), face: vise(x, 12), via: [vise(x, 6.5)], sitz: 0.53 })), stay: [25, 60], hours: [8, 21], appeal: gast(1), notes: ['sieht dem Leim beim Trocknen zu', 'lehnt sich nicht an. Trocknet noch'] },
    // Zwei Schlangen mit eigenen Kabinen, damit nie zwei in denselben Becher springen. In den ungeraden sitzen Kinder.
    ...[[0, 4, 8], [2, 6]].map((meine, i): Offer => ({ id: `vorlaeufig/rathaus:rad-${i + 1}`, kind: 'spielen', node: 'rad', room: 1, stay: [50, 80], hours: [8, 21], appeal: gast(3), notes: ['fährt Klebebandrad und zieht nicht am Ende'], script: rad(meine) })),
    { id: 'vorlaeufig/rathaus:zeichnung', kind: 'schauen', node: 'zeichnung', room: [-5, -1.5, 2, 6].map((x) => ({ at: [FELD.x + x, 209.6], face: [FELD.x + x * 0.5, FELD.z] })), stay: [20, 45], hours: [7, 21.5], appeal: gast(2.5), notes: ['rät, was der Stift da malt', 'hat es gleich erkannt. Es ist etwas mit Strichen', 'hält Abstand. Der Stift schaut nicht nach hinten'] },
    { id: 'vorlaeufig/rathaus:leimsee', kind: 'schauen', node: 'seeufer', room: [-1.6, 0, 1.5].map((x) => ({ at: [286.8 + x, 195.5], face: [LAKE.x - 3 + x * 0.5, LAKE.z] })), stay: [14, 32], hours: [8, 20.5], appeal: gast(1.2), notes: ['beugt sich vor, weil eine Blase kommt', 'tut, als hätte die Blase nichts bedeutet', 'grüßt den Stiefel'] },
    { id: 'vorlaeufig/rathaus:faehre', kind: 'sitzen', node: 'warten', room: [{ at: [PIER.x + 0.45, PIER.z - 1.81], face: [PIER.x + 0.45, PIER.z + 8], via: [[PIER.x + 0.7, PIER.z - 0.3]], sitz: 0.59 }], stay: DIENST, hours: [5, 18.5], roofed: true, bring: 'koffer', take: 'koffer', appeal: () => 0, notes: ['wartet auf die Fähre. Laut Plan kommt sie, wenn sie da ist'], script: fahrgast(BANK.links, [
      { umlauf: 0, von: 'vorlaeufig', nach: 'hafen', note: 'fährt. Er sagt es allen, auch den Möwen' }, { umlauf: 1, von: 'hafen', nach: 'vorlaeufig', note: 'fährt zurück, damit er wieder warten kann' },
    ], ['wartet auf die Fähre. Laut Plan kommt sie, wenn sie da ist', 'ist angekommen. Von hier aus sieht das Warten ganz anders aus'], 2.6, [[PIER.x + 0.7, PIER.z + 0.2], [195, 160.2], [182.6, 160.2]]) },
  ],
};
