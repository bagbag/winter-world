import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, OfferId, Script, Stand } from '../../../sim/visit.ts';
import type { Life } from '../../contract.ts';
import { busy, takt } from '../dienst.ts';
import { ALLEE, BLAESEREI, KARTON, SECHSERPACK, toTable } from '../lage.ts';
import { DISH, GANG, LEITER, PINSEL, PIVOT, STOOL, blasgang } from './gang.ts';

const ID = 'glutwinkel/glasblaeserei', PFEIFE: OfferId = `${ID}:pfeife`, TELLER: OfferId = `${ID}:malertisch`;
const glas = (x: number, z: number): XZ => toTable(BLAESEREI, x, z), allee = (x: number, z: number): XZ => toTable(ALLEE, x, z), karton = (x: number, z: number): XZ => toTable(KARTON, x, z), haus = (x: number, z: number): XZ => toTable(SECHSERPACK, x, z);
/** Bleibt bis zum nächsten Schritt im Tagesplan. */
const DIENST = [900, 900] as const, niemand = (): number => 0;

/* ------------------------------------------------------------- Bläserei */
/** Dreht sich mit der Pfeife zum Ofen und zurück, bläst, solange die Kugel wächst. */
function* blasen(p: Person, a: Acting): Script {
  yield* takt(p, a, PFEIFE, GANG, (u) => {
    p.goal = BLAESEREI.ry + Math.PI / 2 + blasgang(u).turn;
    p.pose = u > 0.25 && u < 0.64 ? 'bläst' : 'arbeit';
    p.note = u < 0.13 ? 'holt Glas aus dem Ofen' : u < 0.64 ? 'bläst eine Kugel. Bitte jetzt nichts Lustiges sagen' : u < 0.9 ? 'dreht und wartet. Glas hat es nicht eilig' : 'setzt die Kugel ab und weiß von keiner Schneeflocke';
  });
}
function* malen(p: Person, a: Acting, s: Stand | null): Script {
  p.goal = Math.atan2(s!.face[0] - p.x, s!.face[1] - p.z);
  yield* takt(p, a, TELLER, PINSEL, (u) => {
    p.pose = 'sitz';
    p.note = u < 0.84 ? 'malt Punkte. Es sind immer neun' : 'hält die Kugel ins Licht und zählt die Punkte nach';
  });
}

/* ------------------------------------------------------------ Kugelallee */
/** Reihenfolge der Runde: auf einer Seite hin, auf der anderen zurück */
const RUNDE: readonly (readonly [side: number, z: number])[] = [...[-10, -5, 0, 5, 10].map((z) => [1, z] as const), ...[10, 5, 0, -5, -10].map((z) => [-1, z] as const)];
/** Leiter hinstellen, hinauf, putzen, hinunter, weiter */
function* putzen(p: Person, a: Acting): Script {
  const w = a.world;
  function* climb(to: number): Script {
    p.pose = 'arbeit';
    for (const dir = Math.sign(to - p.lift); p.lift !== to; ) {
      p.lift = dir > 0 ? Math.min(to, p.lift + w.people.dt * 0.9) : Math.max(to, p.lift - w.people.dt * 1.1);
      yield;
    }
  }
  const notes = ['haucht eine Kugel an und poliert den Hauch wieder weg', 'putzt eine Kugel und sieht sich dabei beim Putzen zu', 'zupft am Docht. Die Kerze sitzt gerade', 'findet einen Fingerabdruck. Er ist sehr groß'];
  try {
    for (;;) for (const [side, z] of RUNDE) {
      if (a.over(p)) return;
      p.note = 'trägt die Leiter zur nächsten Kugel';
      yield* a.line(p, allee(0, z));
      yield* a.line(p, allee(side * 0.42, z), 0.7);
      const [x, y] = allee(side * 1.5, z);
      p.goal = Math.atan2(x - p.x, y - p.z);
      p.speed = 0;
      yield* climb(LEITER);
      p.note = p.circle.visit.pick(notes);
      for (const till = w.time + p.circle.visit.range(9, 15); w.time < till && !a.over(p); ) yield;
      yield* climb(0);
      yield* a.line(p, allee(0, z), 0.7);
    }
  } finally {
    p.lift = 0;
  }
}

/* ------------------------------------------------------------ Eierkarton */
function* packen(p: Person, a: Acting, s: Stand | null): Script {
  const { visit } = p.circle, notes = ['legt eine Kugel in ihre Mulde und deckt sie in Gedanken zu', 'zählt siebzehn Kugeln. Zählt sicherheitshalber noch einmal', 'dreht jede Kugel so, dass sie hinausschauen kann', 'streicht Holzwolle glatt'] as const;
  while (!a.over(p)) {
    const x = visit.pick([-3.6, -2.2, -0.9, 0.9, 2.2, 3.4]);
    p.note = 'geht auf dem Laufbrett, ohne zu wippen';
    yield* a.line(p, karton(x, 3.68), 0.8);
    yield* a.stay(p, visit.range(7, 13), visit.pick(notes), 'arbeit', karton(x, 0));
  }
  yield* a.line(p, s!.at);
}

export const life: Life = {
  people: [
    {
      name: 'Glasbläserin Perle', home: 'schachtel', coat: 0.6, hat: 0.4, day: [
        { hour: 11, text: 'frühstückt. Andere essen gerade zu Mittag', at: 'heim' },
        { hour: 13.4, text: 'geht durch die Allee und haucht eine Kugel an', visit: `${ID}:hauch` },
        { hour: 14.1, text: 'bläst Kugeln', visit: PFEIFE },
        { hour: 22, text: 'schaut zum Leuchtturm', visit: `${ID}:fernrohr` },
        { hour: 23.7, text: 'schläft und träumt rund', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Malgehilfe Tupfer', home: 'schachtel', coat: 0.93, hat: 0.13, day: [
        { hour: 9, text: 'rührt Farbe an', at: 'heim' },
        { hour: 12, text: 'vertritt sich die Beine', visit: ['schauen', 'sitzen'] },
        { hour: 15, text: 'bemalt Kugeln', visit: TELLER },
        { hour: 22.6, text: 'schläft', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Laternenputzerin Blank', home: 'schachtel', coat: 0.14, hat: 0.6, day: [
        { hour: 6.8, text: 'putzt die Laternen', visit: `${ID}:laternen` },
        { hour: 10, text: 'spült die Lappen aus', at: 'heim' },
        { hour: 13, text: 'hat frei und schaut trotzdem nach oben', visit: ['schauen', 'sitzen'] },
        { hour: 16.2, text: 'macht die Abendrunde', visit: `${ID}:laternen` },
        { hour: 20.5, text: 'schläft', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Murmel', kind: 'kind', home: 'schachtel', coat: 0.33, hat: 0.02, day: [
        { hour: 8, text: 'sucht den zweiten Handschuh', at: 'heim' },
        { hour: 9, text: 'ist draußen', visit: ['spielen', 'schauen'] },
        { hour: 12.5, text: 'isst Suppe', at: 'heim' },
        { hour: 14, text: 'ist draußen', visit: ['spielen', 'schauen'] },
        { hour: 19.5, text: 'schläft', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Packer Watte', home: 'sechserpack', coat: 0.1, hat: 0.35, day: [
        { hour: 7, text: 'zieht die Filzhandschuhe an', at: 'heim' },
        { hour: 9, text: 'packt', visit: `${ID}:packen` },
        { hour: 17, text: 'sieht nach der zwölften Mulde', visit: `${ID}:ei` },
        { hour: 18, text: 'sitzt vor der Tür', visit: `${ID}:hausbank` },
        { hour: 21.5, text: 'schläft wie in Watte', at: 'heim', asleep: true },
      ],
    },
  ],
  offers: [
    { id: PFEIFE, kind: 'helfen', node: 'vorplatz', room: [{ at: glas(PIVOT[0], PIVOT[2]), face: glas(PIVOT[0], -1), via: [glas(-1.7, 4.3)] }], stay: DIENST, roofed: true, appeal: niemand, notes: ['wärmt die Pfeife an'], script: blasen },
    { id: TELLER, kind: 'helfen', node: 'vorplatz', room: [{ at: glas(STOOL[0], STOOL[2]), face: glas(DISH[0], DISH[2]), via: [glas(2.7, 4.2)], lift: STOOL[1] - 0.5 }], stay: DIENST, roofed: true, appeal: niemand, notes: ['wählt einen Pinsel'], script: malen },
    { id: `${ID}:fernrohr`, kind: 'schauen', node: 'vorplatz', room: [{ at: glas(3.7, 5.02), face: glas(3.7, 9), via: [glas(2.6, 5.2)] }], stay: DIENST, appeal: niemand, notes: ['sieht nach dem Leuchtturm. Er hat ihre Linse', 'schaut durchs Fernrohr und winkt nicht. Fast nicht'] },
    { id: `${ID}:zuschauen`, kind: 'schauen', node: 'vorplatz', room: ([[-1.5, 5], [-0.6, 5.6], [0.5, 5.1], [1.4, 5.7], [-1.3, 6.5]] as const).map(([x, z]) => ({ at: glas(x, z), face: glas(-1.4, 2.4) })), stay: [18, 40], open: (w) => busy(w, PFEIFE) !== null, appeal: () => 2, notes: ['hält beim Zusehen die Luft an', 'schaut zu und bläst ein bisschen mit', 'wartet auf die Schneeflocke'] },
    { id: `${ID}:zweite-wahl`, kind: 'kaufen', node: 'vorplatz', room: ([-0.42, 0.42] as const).map((x) => ({ at: glas(-4.2 + x * 0.94 + 0.8 * 0.343, 5.2 - x * 0.343 + 0.8 * 0.94), face: glas(-4.2 + x * 0.94, 5.2 - x * 0.343) })), stay: [12, 20], hours: [9, 22], notes: ['überlegt, wofür man eine Banane aus Glas braucht', 'findet den Würfel eigentlich praktisch: Er rollt nicht weg'] },
    { id: `${ID}:hauch`, kind: 'helfen', node: 'allee', room: [{ at: allee(0.62, -10), face: allee(1.5, -10), via: [allee(0, -10)] }], stay: DIENST, appeal: niemand, pose: 'schau', notes: ['haucht eine Kugel an und wartet, was passiert'] },
    { id: `${ID}:laternen`, kind: 'helfen', node: 'allee', room: [{ at: allee(0, -9), face: allee(0, 10) }], stay: DIENST, appeal: niemand, notes: ['holt die Leiter'], script: putzen },
    { id: `${ID}:spiegeln`, kind: 'spielen', node: 'guckkugel', room: [{ at: allee(-0.62, 11.8), face: allee(-0.1, 13.2), lift: 0.24 }, { at: allee(0.62, 11.8), face: allee(0.1, 13.2), lift: 0.12 }], stay: [14, 26], pose: 'wink', notes: ['winkt in die Kugel. Es winkt jemand zurück', 'prüft, ob die Nase wirklich so groß ist'] },
    { id: `${ID}:packen`, kind: 'helfen', node: 'laufbrett', room: [{ at: karton(-2, 3.68), face: karton(-2, 0) }], stay: DIENST, appeal: niemand, notes: ['zieht die Handschuhe zurecht'], script: packen },
    { id: `${ID}:ei`, kind: 'schauen', node: 'laufbrett', room: [{ at: karton(3.9, 3.68), face: karton(4.375, 0) }], stay: [16, 24], notes: ['steht einen Augenblick still vor der zwölften Mulde', 'sagt dem Ei gute Nacht'] },
    { id: `${ID}:frühling`, kind: 'schauen', node: 'glocke', room: ([[265.9, -114.6], [267.3, -114.2], [268.9, -114.2], [270.3, -114.6]] as const).map((at) => ({ at, face: [268, -121.5] })), stay: [30, 80], notes: ['steckt die Nase zwischen die Streben. Drinnen ist April', 'zählt Blüten und verzählt sich gern'] },
    { id: `${ID}:haltebank`, kind: 'sitzen', node: 'halt', room: ([292.1, 293.1] as const).map((x) => ({ at: [x, -142.4], face: [x, -139], via: [[287.2, -141.7], [x, -141.7]], lift: 0.19 })), stay: [25, 60], notes: ['wartet auf den Zug, ohne mitfahren zu wollen', 'sieht nach, ob die Schienen noch da sind'] },
    { id: `${ID}:hausbank`, kind: 'sitzen', node: 'lagerhof', room: [{ at: haus(1.3, 1.75), face: haus(1.3, 9), via: [haus(1.3, 2.4)], lift: 0.2 }], stay: DIENST, hold: 'becher', notes: ['sitzt vor der Tür und lauscht, ob drüben etwas klirrt', 'trinkt Tee und sieht dem Zug nach, sobald einer kommt'] },
  ],
};
