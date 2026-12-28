import type { XZ } from '../../../core/path.ts';
import type { Person } from '../../../sim/people.ts';
import type { Acting, Script, Stand } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Life } from '../../contract.ts';
import { ARBEIT, dauert, entlang, platz, reihum, unterwegs } from '../ablauf.ts';
import { punkt } from '../ort.ts';
import { FILZ, STAND } from './masse.ts';
import { muehle } from './zustand.ts';

const M = STAND.papiermuehle, L = STAND.papierlager, F = STAND.fall;
const m = (x: number, z: number): XZ => punkt(M, x, z), l = (x: number, z: number): XZ => punkt(L, x, z);
/** Dielen und Trittbrett über dem Fundament */
const DIELE = 0.06, BRETT = 0.18;
/** Er arbeitet hinter Bütte und Filztisch und sieht nach vorn hinaus. */
const BUETTE = platz(M, [-1.7, 0.15], [-1.7, 3], { via: [[-0.08, 3.4], [-0.08, 0.6]], lift: BRETT });
const AM_FILZ = m(1.1, 0.95), VOR_FILZ = m(FILZ[0], 3), PRESSE = m(3.4, 1.25), PRESSBAUM = m(3.5, 0.2), ENGE = m(2.05, 1.08);
/** Nach so vielen Bögen wird gepresst. */
const STOSS = 3;

/** Ein Bogen: eintauchen, heben, schütteln, hinübertragen, ablegen, Abschied, zurück. Das Sieb folgt ihm Schritt für Schritt (`sieb` in muehle.ts). */
function* schoepfe(p: Person, a: Acting): Script {
  const s = muehle(a.world), b = Math.floor(s.bogen), von = (u: number, v: number) => (q: number) => void (s.bogen = b + u + (v - u) * q);
  try {
    yield* dauert(p, a, 6.5, 'schöpft ein Blatt', 'arbeit', BUETTE.face, von(0, 0.52));
    p.lift = DIELE;
    p.note = 'trägt es hinüber. Mit beiden Händen';
    yield* unterwegs(p, a, AM_FILZ, von(0.52, 0.66));
    yield* dauert(p, a, 1.6, 'legt es auf den Filz', 'arbeit', VOR_FILZ, von(0.66, 0.755));
    p.mood = 'traurig';
    yield* a.stay(p, 1.8, 'verabschiedet sich davon', 'wink', VOR_FILZ);
    p.mood = 'ruhig';
    yield* dauert(p, a, 0.7, 'hebt das leere Sieb', 'arbeit', VOR_FILZ, von(0.755, 0.82));
    yield* unterwegs(p, a, BUETTE.at, von(0.82, 0.96));
    p.lift = BRETT;
  } finally {
    s.bogen = b + 1;
  }
}
function* presse(p: Person, a: Acting): Script {
  const s = muehle(a.world);
  try {
    p.lift = DIELE;
    p.note = 'geht zur Presse';
    yield* entlang(p, a, [AM_FILZ, ENGE, PRESSE]);
    yield* dauert(p, a, 4, 'dreht die Presse zu. „Nur Mut“', 'arbeit', PRESSBAUM, (q) => void (s.druck = q));
    yield* a.stay(p, 3, 'sieht lieber nicht hin', 'steh', m(3.4, 6));
    yield* dauert(p, a, 3, 'dreht die Presse wieder auf', 'arbeit', PRESSBAUM, (q) => void (s.druck = 1 - q));
    yield* entlang(p, a, [ENGE, AM_FILZ, BUETTE.at]);
    p.lift = BRETT;
  } finally {
    s.druck = 0;
  }
}
function* buette(p: Person, a: Acting): Script {
  while (!a.over(p)) {
    yield* schoepfe(p, a);
    if (muehle(a.world).bogen % STOSS === 0 && !a.over(p)) yield* presse(p, a);
  }
}
/** Der Zug kommt selten. Bis dahin hebt sie ein Ries an, überlegt es sich und lässt es wieder herunter. */
function* kran(p: Person, a: Acting): Script {
  const s = muehle(a.world), kurbel = l(5.1, 4.6), hoch = 0.4;
  try {
    while (!a.over(p)) {
      yield* dauert(p, a, 5, 'kurbelt zwei Ries nach oben', 'arbeit', kurbel, (q) => void (s.last = q * hoch));
      yield* a.stay(p, 4, 'hält Ausschau nach dem Güterzug', 'schau', l(12, 20));
      yield* dauert(p, a, 4, 'lässt sie wieder herunter. Er kommt wohl später', 'arbeit', kurbel, (q) => void (s.last = (1 - q) * hoch));
      yield* a.stay(p, 5, 'zählt nach. Es sind noch zwei', 'steh', l(6.6, 5.3));
    }
  } finally {
    s.last = null;
  }
}

/** Fährt gerade ein Ringzug durch den Buchtunnel oder dicht davor? */
const wagen = { x: 0, y: 0, z: 0, dx: 1, dz: 0, dy: 0 };
const imTunnel = (w: World): boolean => w.ring.line.vehicles.some((v) => v.v > 0.5 && v.cars.some((_, i) => {
  w.ring.line.carPose(v, i, wagen);
  return Math.hypot(wagen.x - STAND.buchtunnel.x, wagen.z - STAND.buchtunnel.z) < 16;
}));
/** Vor den Bögen: warten, bis ein Zug von Seite zu Seite fährt, und dann winken. */
function* zugfenster(p: Person, a: Acting, stand: Stand | null): Script {
  while (!a.over(p)) {
    const da = imTunnel(a.world);
    p.note = da ? 'winkt dem Zug. Er blättert vorbei' : 'wartet darauf, dass die Geschichte weiterfährt';
    yield* a.world.people.stay(p, () => a.over(p) || imTunnel(a.world) !== da, stand!.face, da ? 'wink' : 'schau');
  }
}

const offen: readonly [number, number] = [7, 16];
export const life: Life = {
  people: [
    {
      name: 'Papiermüller Bütten', home: 'bogen', coat: 0.35, day: [
        { hour: 5.5, text: 'sucht seine Strümpfe. Sie hängen auf der Leine', at: 'heim' }, { hour: 7, text: 'schöpft Papier', visit: 'buecherkuppen/papiermuehle:bütte' },
        { hour: 12, text: 'trinkt Tee', visit: 'buecherkuppen/papiermuehle:tee' }, { hour: 13, text: 'schöpft Papier', visit: 'buecherkuppen/papiermuehle:bütte' },
        { hour: 15.5, text: 'sieht nach der Leine', visit: 'buecherkuppen/papiermuehle:leine' }, { hour: 18.6, text: 'sieht nach, woraus die Flieger sind', visit: 'buecherkuppen/bibliothek:gutes-papier' },
        { hour: 19.3, text: 'blättert in leeren Seiten', at: 'heim' }, { hour: 22, text: 'träumt von Büttenrand', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Verladerin Palette', home: 'satzspiegel', coat: 0.55, day: [
        { hour: 6.5, text: 'frühstückt im Stehen', at: 'heim' }, { hour: 8.5, text: 'bedient den Kran', visit: 'buecherkuppen/papiermuehle:kran' }, { hour: 11.5, text: 'macht Mittag', at: 'heim' },
        { hour: 14, text: 'bedient den Kran', visit: 'buecherkuppen/papiermuehle:kran' }, { hour: 16.5, text: 'hat frei', visit: ['sitzen', 'schauen'] },
        { hour: 19.3, text: 'will nur kurz zuhören', visit: 'buecherkuppen/aufklappbuch:zuhören' }, { hour: 21, text: 'faltet Servietten auf Stoß', at: 'heim' }, { hour: 23, text: 'schläft', at: 'heim', asleep: true },
      ],
    },
  ],
  offers: [
    { id: 'buecherkuppen/papiermuehle:zugfenster', kind: 'schauen', node: 'zugfenster', room: [-5.9, 0, 5.9].map((x) => platz(STAND.buchtunnel, [x, 6.9], [x, 0])), hours: [8, 19], stay: [90, 150], notes: ['wartet auf den Zug'], script: zugfenster },
    { id: 'buecherkuppen/papiermuehle:bütte', kind: 'helfen', node: 'mühle', room: [BUETTE], roofed: true, notes: ['schöpft ein Blatt'], script: buette, ...ARBEIT },
    { id: 'buecherkuppen/papiermuehle:tee', kind: 'helfen', node: 'mühle', room: [platz(M, [0.6, 3.05], [1.1, 1.9], { lift: DIELE })], hold: 'becher', roofed: true, notes: ['trinkt Tee. Die nassen Bögen hören zu'], ...ARBEIT },
    { id: 'buecherkuppen/papiermuehle:leine', kind: 'helfen', node: 'mühlentreppe', room: [platz(M, [7.4, 3.2], [7, 4.2], { via: [[7.2, 8]] })], pose: 'schau', notes: ['prüft, ob die Bögen trocken sind. Und die Strümpfe'], ...ARBEIT },
    { id: 'buecherkuppen/papiermuehle:kran', kind: 'helfen', node: 'lagertreppe', room: [platz(L, [5.5, 6.15], [5.1, 4.6], { via: [[5.7, 8.3]] })], notes: ['bedient den Kran'], script: kran, ...ARBEIT },
    {
      id: 'buecherkuppen/papiermuehle:zusehen', kind: 'schauen', node: 'mühle', room: [-3, -1.8, -0.7].map((x) => platz(M, [x, 4], [-1.7, 1.6])), stay: [20, 45], hours: offen, roofed: true,
      open: (w) => w.people.visits.at('buecherkuppen/papiermuehle:bütte').length > 0, notes: ['sieht einem Blatt beim Entstehen zu', 'ist ganz leise. Es ist ein Abschied'],
    },
    {
      id: 'buecherkuppen/papiermuehle:fallblick', kind: 'sitzen', node: 'fallblick', room: [3.55, 4.15].map((x) => platz(F, [x, -2.88], [x, 5], { via: [[5.2, -2], [x, -2.1]], lift: 0.22 })), hours: [8, 19], stay: [40, 90],
      notes: ['sucht die Stelle, an der das Lesebändchen steckt', 'liest das Buch, das hier liegt. Schon wieder von vorn'],
      script: function* (p, a, stand) { yield* reihum(p, a, stand!.face, [{ sec: 9, note: p.note, pose: 'sitz', hold: 'noten' }, { sec: 6, note: 'sieht dem Band beim Fallen zu', pose: 'sitz' }]); },
    },
  ],
};
