import type { XZ } from '../../../core/path.ts';
import type { Person, Pose } from '../../../sim/people.ts';
import type { Acting, OfferId, Script, Stand } from '../../../sim/visit.ts';
import type { World } from '../../../sim/world.ts';
import type { Life } from '../../contract.ts';
import { takt } from '../dienst.ts';
import { ASCHE, BALG, KACHELHAUS, OFEN, SCHMIEDE, SIEDLUNG, TRITT, TURM, toTable } from '../lage.ts';
import { BUNKER, FAHRT, HAUL, SCHLAG, ZUG, fahrt } from './takt.ts';

const ID = 'glutwinkel/grosser-ofen', SEIL: OfferId = `${ID}:zugseil`, WAGEN: OfferId = `${ID}:wagen`, AMBOSS: OfferId = `${ID}:amboss`;
const ofen = (x: number, z: number): XZ => toTable(OFEN, x, z), rund = (r: number, a: number): XZ => ofen(Math.sin(a) * r, Math.cos(a) * r);
const schmiede = (x: number, z: number): XZ => toTable(SCHMIEDE, x, z), turm = (x: number, z: number): XZ => toTable(TURM, x, z), siedlung = (x: number, z: number): XZ => [SIEDLUNG.x + x, SIEDLUNG.z + z];
const DIENST = [900, 900] as const, niemand = (): number => 0;

/* ------------------------------------------------------------ Wärmebänke */
/** Platz auf einer der beiden vorderen Bänke, `a` ist sein Winkel zur Tür. Hin geht es durch die Lücke im Rand und innen an der Bank entlang. */
const warm = (a: number): Stand => {
  const s = Math.sign(a), steps = Math.floor(Math.abs(a) / 0.2);
  return { at: rund(14.4, a), face: [OFEN.x, OFEN.z], lift: 0.19, via: [ofen(s * 2.6, 17.4), ofen(s * 3.05, 15.7), ...Array.from({ length: steps }, (_, i) => rund(i ? 13.45 : 14, s * (0.32 + (i * (Math.abs(a) - 0.32)) / Math.max(1, steps - 1))))] };
};
const RECHTS = [0.58, 0.71, 0.97, 1.1, 1.22].map(warm), LINKS = [-0.71, -0.84, -0.97, -1.1].map(warm);
/** Hier sitzt nur, wer den Platz seit Jahren hat, und hier liest Rußmann seine Post. */
const STAMM = warm(0.84), POST = warm(-0.58);

/* ---------------------------------------------------------------- Geräte */
/** Der Griff kommt herunter, solange der Balg sich füllt. */
function* ziehen(p: Person, a: Acting, s: Stand | null): Script {
  p.goal = Math.atan2(s!.face[0] - p.x, s!.face[1] - p.z);
  yield* takt(p, a, SEIL, ZUG, (u) => void (p.pose = u > 0.22 && u < 0.78 ? 'arbeit' : 'dirigiert'));
}
function* schmieden(p: Person, a: Acting, s: Stand | null): Script {
  p.goal = Math.atan2(s!.face[0] - p.x, s!.face[1] - p.z);
  yield* takt(p, a, AMBOSS, SCHLAG, () => void (p.pose = 'arbeit'));
}
/** Geht neben dem Wagen her, vom Trichter zum Ofen und zurück. */
const NEBEN = BUNKER.z + 1.4;
function* begleiten(p: Person, a: Acting): Script {
  const { people } = a.world, east = OFEN.ry + Math.PI / 2;
  yield* takt(p, a, WAGEN, FAHRT, (u) => {
    const [x, z] = ofen(BUNKER.x - HAUL * fahrt(u), NEBEN), step = Math.hypot(x - p.x, z - p.z), out = u > 0.1 && u < 0.35, back = u > 0.6 && u < 0.85;
    [p.x, p.z] = [x, z];
    p.speed = step / people.dt;
    p.pose = out || back ? 'geh' : 'arbeit';
    p.goal = out ? east + Math.PI : back ? east : OFEN.ry + Math.PI;
    p.note = out ? 'schiebt Sand zum Ofen und zählt die Schwellen' : back ? 'bringt glühendes Glas zurück, etwas zügiger' : u < 0.35 || u > 0.85 ? 'lässt Sand in den Fingerhut rieseln' : 'tauscht Sand gegen Glut';
  });
  p.speed = 0;
}

/* -------------------------------------------------------- Thermometerturm */
const NULL = 17, SPROSSE: XZ = turm(4.5, 0), LUKE: XZ = turm(5.5, 0), BANK: XZ = turm(6.25, 0.35);
/** Gleitet auf fester Höhe oder an der Leiter von hier nach dort. */
function* steig(p: Person, w: World, to: XZ, y0: number, y1: number, speed: number, pose: Pose): Script {
  const [x, z] = [p.x, p.z], way = Math.hypot(to[0] - x, to[1] - z, y1 - y0);
  p.pose = pose;
  p.speed = pose === 'geh' ? speed : 0;
  for (let d = 0; d < way; ) {
    d = Math.min(way, d + speed * w.people.dt);
    [p.x, p.z] = [x + ((to[0] - x) * d) / way, z + ((to[1] - z) * d) / way];
    w.people.float(p, y0 + ((y1 - y0) * d) / way);
    yield;
  }
  p.speed = 0;
}
/** Hinauf zum Nullpunkt, ablesen, wieder hinunter */
function* ablesen(p: Person, a: Acting): Script {
  const w = a.world, foot = TURM.y + 0.5, top = TURM.y + NULL, seat = top + 0.52 - 0.3, inward = TURM.ry - Math.PI / 2;
  try {
    p.goal = inward;
    p.note = 'steigt zum Nullpunkt hinauf. Dort ist es am kältesten';
    yield* steig(p, w, SPROSSE, foot, top, 1.5, 'arbeit');
    p.goal = inward + Math.PI;
    yield* steig(p, w, LUKE, top, top, 0.7, 'geh');
    yield* steig(p, w, BANK, top, seat, 0.7, 'geh');
    p.goal = inward;
    p.pose = 'sitz';
    p.note = 'liest ab, wie kalt es ist, und schreibt „ja“ ins Buch';
    while (!a.over(p)) {
      w.people.float(p, seat);
      yield;
    }
    yield* steig(p, w, LUKE, seat, top, 0.7, 'geh');
    p.note = 'bringt das Ergebnis nach unten. Es ist dort dasselbe';
    yield* steig(p, w, SPROSSE, top, top, 0.7, 'geh');
    p.goal = inward;
    yield* steig(p, w, SPROSSE, top, foot, 1.8, 'arbeit');
  } finally {
    p.lift = 0;
  }
}

/** Wer friert, kommt. Kinder schlafen um diese Zeit. */
const frost = (p: Person, w: World): number => (p.kind === 'kind' ? 0.3 : w.daylight < 0.4 ? 2.5 : 1);

// Tagespläne beginnen mit der kleinsten Stunde, auch bei der Nachtschicht: Der Kern rechnet den Aufbruch rückwärts durch die Liste.
export const life: Life = {
  people: [
    {
      name: 'Heizer Rußmann', home: 'kachelhaus', coat: 0.35, hat: 0.15, day: [
        { hour: 2.2, text: 'liest Löschkes Brief', visit: `${ID}:post` },
        { hour: 3, text: 'zieht am Blasebalg', visit: SEIL },
        { hour: 4.6, text: 'schaufelt Asche', visit: `${ID}:asche` },
        { hour: 6.2, text: 'trinkt heißen Kakao', visit: `${ID}:feierabend` },
        { hour: 7.6, text: 'schläft. Bitte leise', at: 'heim', asleep: true },
        { hour: 17, text: 'frühstückt im Dunkeln', at: 'heim' },
        { hour: 22, text: 'geht zum Ofen', unterwegs: true, visit: `${ID}:tür` },
      ],
    },
    {
      name: 'Lore vom Wagen', home: 'kachelhaus', coat: 0.03, hat: 0.55, day: [
        { hour: 2.2, text: 'macht Pause am Ofen', visit: `${ID}:wärmebank` },
        { hour: 2.7, text: 'fährt Sand und Glas', visit: WAGEN },
        { hour: 6, text: 'schläft', at: 'heim', asleep: true },
        { hour: 14.5, text: 'ist schon wieder wach', unterwegs: true, visit: ['sitzen', 'schauen'] },
        { hour: 18.5, text: 'isst zu Abend, also Frühstück', at: 'heim' },
        { hour: 22, text: 'fährt Sand und Glas', visit: WAGEN },
      ],
    },
    {
      name: 'Balgzieher Schnauf', home: 'schachtel', coat: 0.55, hat: 0.95, day: [
        { hour: 5.6, text: 'schläft und atmet dabei sehr gleichmäßig', at: 'heim', asleep: true },
        { hour: 15, text: 'schnappt Luft', unterwegs: true, visit: ['kaufen', 'schauen', 'sitzen'] },
        { hour: 19, text: 'ruht noch ein wenig', at: 'heim' },
        { hour: 22.2, text: 'zieht am Blasebalg', visit: SEIL },
      ],
    },
    {
      name: 'Schmiedin Öse', home: 'schachtel', coat: 0.7, hat: 0.08, day: [
        { hour: 5.5, text: 'sucht den Hammer. Er liegt immer noch da', at: 'heim' },
        { hour: 7, text: 'schmiedet Aufhänger', visit: AMBOSS },
        { hour: 12, text: 'macht Mittag im Warmen', visit: `${ID}:wärmebank` },
        { hour: 13.6, text: 'schmiedet Aufhänger', visit: AMBOSS },
        { hour: 17.2, text: 'schaut, was die anderen machen', unterwegs: true, visit: ['schauen', 'sitzen'] },
        { hour: 21.5, text: 'schläft', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Ableserin Quecksilber', home: 'kachelhaus', coat: 0.48, hat: 0.99, day: [
        { hour: 5.8, text: 'spitzt den Bleistift', at: 'heim' },
        { hour: 8, text: 'liest das Thermometer ab', visit: `${ID}:nullpunkt` },
        { hour: 10.5, text: 'erzählt allen, wie kalt es ist', unterwegs: true, visit: ['sitzen', 'schauen'] },
        { hour: 16, text: 'liest das Thermometer noch einmal ab', visit: `${ID}:nullpunkt` },
        { hour: 18, text: 'wärmt sich auf', visit: ['sitzen'] },
        { hour: 21, text: 'schläft', at: 'heim', asleep: true },
      ],
    },
    {
      name: 'Frau Fröstel', home: 'teekanne', coat: 0.86, hat: 0.75, day: [
        { hour: 1.8, text: 'schläft unter vier Decken', at: 'heim', asleep: true },
        { hour: 9.5, text: 'zieht eine Jacke an, dann noch eine. Die Kanne hält warm, aber man weiß ja nie', at: 'heim' },
        { hour: 11, text: 'sitzt auf der Ofenbank', visit: `${ID}:ofenbank` },
        { hour: 14.5, text: 'wärmt sich innen auf', at: 'heim' },
        { hour: 17, text: 'sitzt auf ihrem Stammplatz', visit: `${ID}:stammplatz` },
      ],
    },
    {
      name: 'Nachbar Klamm', home: 'kachelhaus', coat: 0.25, hat: 0.45, day: [
        { hour: 0.5, text: 'schläft doch', at: 'heim', asleep: true },
        { hour: 7.5, text: 'wäscht. Eine Socke fehlt', at: 'heim' },
        { hour: 9.5, text: 'hängt Wäsche auf', visit: `${ID}:wäsche` },
        { hour: 14, text: 'wartet, bis alles trocken ist', visit: ['sitzen', 'schauen'] },
        { hour: 18, text: 'sortiert Socken', at: 'heim' },
        { hour: 20, text: 'kann nicht schlafen und geht zum Ofen', unterwegs: true, visit: ['sitzen', 'schauen'] },
      ],
    },
  ],
  offers: [
    // Rußmann zuerst: Die Tür liegt unter dem Bogen, deshalb brennt der Ofen auch bei Sturm.
    { id: `${ID}:tür`, kind: 'helfen', node: 'rampe', room: [{ at: ofen(0.5, 14.8), face: [OFEN.x, OFEN.z], via: [ofen(0.2, 18)] }], stay: DIENST, roofed: true, appeal: niemand, pose: 'schau', notes: ['spricht leise, um die Flamme nicht zu erschrecken', 'sieht nach der Flamme. Sie sieht zurück', 'flüstert der Flamme den Wetterbericht zu. Den milden'] },
    { id: `${ID}:post`, kind: 'helfen', node: 'rampe', room: [POST], stay: DIENST, appeal: niemand, pose: 'sitz', hold: 'brief', notes: ['liest Löschkes Brief. Es geht wieder um Eimer', 'antwortet Löschke gewissenhaft und mit Rußflecken'] },
    { id: SEIL, kind: 'helfen', node: 'balg', room: [-0.5, 0.5].map((z) => ({ at: toTable(BALG, -8.42, z), face: toTable(BALG, -4, z), via: [toTable(BALG, -9.2, 2), toTable(BALG, -9.2, z)], lift: 0.1 })), stay: DIENST, appeal: niemand, notes: ['zieht am Seil, damit das Feuer Luft bekommt', 'zieht am Seil. Das Feuer schnauft, der Rest auch'], script: ziehen },
    { id: `${ID}:asche`, kind: 'helfen', node: 'asche', room: [{ at: toTable(ASCHE, 0.7, 3.5), face: toTable(ASCHE, 0.2, -1) }], stay: DIENST, appeal: niemand, pose: 'arbeit', hold: 'schaufel', notes: ['schaufelt Asche und macht einen Bogen um den Schneemann'] },
    { id: `${ID}:feierabend`, kind: 'helfen', node: 'rampe', room: [POST], stay: [36, 44], appeal: niemand, pose: 'sitz', hold: 'becher', notes: ['trinkt heißen Kakao. Lauwarm wäre ihm ehrlicher'] },
    { id: WAGEN, kind: 'helfen', node: 'asche', room: [{ at: ofen(BUNKER.x, NEBEN), face: ofen(BUNKER.x, BUNKER.z), via: [ofen(2, 24.6), ofen(6, NEBEN)] }], stay: DIENST, appeal: niemand, notes: ['klopft an den Trichter'], script: begleiten },
    { id: AMBOSS, kind: 'helfen', node: 'schmiede', room: [{ at: schmiede(0.5, 1.7), face: schmiede(0.35, 0.5), via: [schmiede(0.5, 3.4)] }], stay: DIENST, roofed: true, appeal: niemand, notes: ['schmiedet goldene Haken für Perles Kugeln', 'schlägt auf den Nagel. Er war gerade und bleibt es', 'biegt eine Büroklammer in Form'], script: schmieden },
    { id: `${ID}:nullpunkt`, kind: 'helfen', node: 'turm', room: [{ at: SPROSSE, face: turm(0, 0), via: [turm(4.7, 5.2), turm(4.9, 1.6)] }], stay: [70, 90], appeal: niemand, notes: ['zählt die Sprossen. Es sind noch alle da'], script: ablesen },
    { id: `${ID}:wäsche`, kind: 'helfen', node: 'leine', room: [{ at: siedlung(-20 + TRITT.x, TRITT.z), face: siedlung(-20 + TRITT.x, 0), via: [siedlung(-20 + TRITT.x, TRITT.z + 0.7)], lift: TRITT.y }], stay: DIENST, appeal: niemand, pose: 'arbeit', open: (w) => w.weather.snowfall < 0.05, notes: ['hängt Wäsche auf ein warmes Rohr', 'sucht den Partner einer Socke', 'glättet eine Decke von beiden Seiten'] },
    { id: `${ID}:stammplatz`, kind: 'sitzen', node: 'rampe', room: [STAMM], stay: DIENST, appeal: niemand, hold: 'becher', notes: ['sitzt am Ofen und findet es zugig', 'sitzt auf ihrem Platz. Er ist vorgewärmt, von ihr'] },
    { id: `${ID}:wärmebank`, kind: 'sitzen', node: 'rampe', room: [...RECHTS, ...LINKS], stay: [35, 80], hold: 'becher', appeal: frost, notes: ['wärmt sich die Hände am Becher und den Rücken gar nicht', 'schaut ins Teelicht und fragt nicht, wie lange es noch reicht', 'rückt ein Stück näher an die Glut'] },
    { id: `${ID}:flamme`, kind: 'schauen', node: 'rampe', room: ([[-2.7, 19.9], [-0.3, 20.9], [1.2, 20], [2.6, 20.6]] as const).map(([x, z]) => ({ at: ofen(x, z), face: [OFEN.x, OFEN.z] as const })), stay: [14, 28], appeal: frost, notes: ['hält die Hände Richtung Feuer', 'schaut ins Licht und redet automatisch leiser'] },
    { id: `${ID}:rohrbank`, kind: 'sitzen', node: 'rohrbank', room: [-137.4, -138.5].map((z) => ({ at: [351.75, z] as const, face: [358, z] as const, lift: 0.31 })), stay: [30, 60], notes: ['sitzt unter dem warmen Rohr und wartet auf den nächsten Tropfen', 'hört den Spatzen beim Zusammenrücken zu'] },
    { id: `${ID}:ofenbank`, kind: 'sitzen', node: 'tür:kachelhaus', room: [{ at: toTable(KACHELHAUS, 1.42, 2.5), face: toTable(KACHELHAUS, 1.42, 9), via: [toTable(KACHELHAUS, 1.42, 3.2)], lift: 0.2 }], stay: DIENST, appeal: niemand, hold: 'becher', notes: ['sitzt auf der Ofenbank, Rücken an der Kachel', 'bewacht den Schlaf der Nachtschicht'] },
  ],
};
