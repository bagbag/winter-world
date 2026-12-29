import { TAU, clamp } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';
import type { World } from '../../../sim/world.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import { baustand } from '../bauplaetze/baustand.ts';
import { ACHSE, HAEUSER, WAGEN } from '../bauplaetze/lage.ts';
import { GATE, MASSE, auf, tuerX } from '../bauplaetze/masse.ts';
import { spielt, truppe, unterwegs, type Punkt, type Truppe, type Tun } from '../rathaus/truppe.ts';
import { STEIG, TEICH, steigFloor } from './lage.ts';

/**
 * Wer im Land zwischen den Bauwerken zu tun hat: Am Halt fegt einer und winkt die Züge ein, auf dem gezeichneten Teich laufen zwei Schlittschuh,
 * und an der Allee bringt einer Post, auch zu Häusern, die es noch nicht gibt. Alle brauchen nur sich selbst, keine eigenen Teile.
 */
export type Leute = { readonly figures: readonly Folk[]; readonly update: (w: World) => void };
type Haltung = Partial<Folk> & Pick<Folk, 'x' | 'z' | 'heading' | 'pose'>;
const TEMPO = 1.7;
const figur = (name: string, size: number, coat: number, hat: number): Folk => ({ x: 0, y: 0, z: 0, heading: 0, phase: size * 9, size, coat, hat, pose: 'steh', hold: '', carry: false, alpha: 0, name, kind: size < 0.9 ? 'kind' : 'mensch' });
/** Spielt `tut`, solange die Truppe da ist, sonst geht jeder `heim` oder kommt von dort. Aufgebrochen wird von da, wo er gerade steht. Auf dem Herweg fragt er `tut` mit −1, wo es losgeht. */
function leute(figures: readonly Folk[], folge: (w: World) => Truppe, heim: (i: number, von: XZ) => readonly XZ[], boden: (x: number, z: number) => number, tut: (w: World, t: number, i: number, f: Folk) => Haltung): Leute {
  const anfang = figures.map((): XZ | null => null);
  return {
    figures,
    update: (w) => {
      const stand = folge(w), { t, geht, brichtAuf } = stand;
      if (brichtAuf) figures.forEach((f, i) => { anfang[i] = [f.x, f.z]; });
      else if (!geht) anfang.fill(null);
      const gang = t === null ? unterwegs(figures.map((f, i) => heim(i, anfang[i] ?? start(tut(w, -1, i, f)))), stand, TEMPO) : [];
      figures.forEach((f, i) => {
        if (t !== null) Object.assign(f, { mood: 'froh', hold: '', alpha: 1 }, tut(w, t, i, f));
        else {
          const { da, ...ort } = gang[i]!;
          Object.assign(f, ort, { pose: da ? 'steh' : 'geh', mood: 'froh' });
        }
        f.y = boden(f.x, f.z);
      });
    },
  };
}
const start = ({ x, z }: Haltung): XZ => [x, z];
const eben = (): number => 0, offen = (von: number, bis: number) => (w: World): boolean => w.hour > von && w.hour < bis;

/* ------------------------------------------------------------------- Halt */

/** Er fegt an der Kante hin und her. Der Zug hält bei z = 150. */
const KANTE = 152.62, FEGT = [262.4, 270.2] as const, FEGEN = 26;
const GLEIS: XZ = [(STEIG.x0 + STEIG.x1) / 2, 150];
export type Zug = 'keiner' | 'kommt' | 'steht' | 'fort';
/** `mitte`: Weg der Zugmitte bis zum Halt, dahinter negativ. `halb`: halbe Zuglänge */
export const zugLage = (mitte: number, halb: number): Zug => (Math.abs(mitte) < 1.5 ? 'steht' : mitte > 0 && mitte < halb + 42 ? 'kommt' : mitte < 0 && mitte > -halb - 26 ? 'fort' : 'keiner');
function amHalt(w: World): Zug {
  for (const { line, v } of w.ring.trains) {
    // Auf Umwegen fährt der Freitag auf einer eigenen Strecke; ob er hier ist, sagt nur sein Ort.
    const s = line.path.nearest(...GLEIS);
    if (s.d > 3) continue;
    const vor = line.ahead(v, s.s), lage = zugLage(vor > line.round / 2 ? vor - line.round : vor, v.len / 2);
    if (lage !== 'keiner') return lage;
  }
  return 'keiner';
}
export function bahnwärter(): Leute {
  const heim: readonly XZ[] = [[257.2, 153.4], [256, 156.6], [250, 157.4], [244.4, 171], [244.2, 180], auf(WAGEN, 5.4, -3), auf(WAGEN, 0, -3)];
  let seit: Zug = 'keiner', s = 0, zeit = 0;
  return leute([figur('Bahnwärter Vorläufig', 1.02, 0.6, 0.02)], truppe(FEGEN, 45, offen(7.4, 20.4)), (_, von) => [von, ...heim], (x, z) => (x > STEIG.x0 && x < STEIG.x1 && z > STEIG.z0 && z < STEIG.z1 ? steigFloor(x) : 0), (w, t) => {
    const dt = w.time - zeit, weg = FEGT[1] - FEGT[0];
    zeit = w.time;
    if (t < 0) s = 0;
    seit = amHalt(w);
    // Nur beim Fegen kommt er voran. Kommt ein Zug, bleibt er stehen, wo er gerade ist.
    if (seit === 'keiner' && dt > 0 && dt < 0.5) s = (s + dt * 0.55) % (2 * weg);
    const x = FEGT[0] + (s < weg ? s : 2 * weg - s);
    if (seit === 'keiner') return { x, z: KANTE, heading: s < weg ? Math.PI / 2 : -Math.PI / 2, pose: 'arbeit', hold: 'besen' };
    return { x, z: KANTE, heading: Math.PI, pose: seit === 'kommt' ? 'einwink' : seit === 'steht' ? 'grüßt' : 'nachwink' };
  });
}

/* ------------------------------------------------------------------- Teich */

/** Sie läuft außen, er innen: So kommen sie sich nie in die Quere. In der Mitte liegt das Papierboot. */
const AUSSEN = 3.9, INNEN = 2.4, EIS = 24, STURZ = 14.5, AUF = 19.4;
/** Anteil eines Wegs nach `u` von `dauer` Sekunden, mit einer Sekunde zum Anlaufen und einer zum Bremsen */
const gleitet = (u: number, dauer: number): number => {
  const q = clamp(u, 0, dauer), v = 1 / (dauer - 1);
  return q < 1 ? (v * q * q) / 2 : q < dauer - 1 ? v * (q - 0.5) : 1 - (v * (dauer - q) ** 2) / 2;
};
export function läuft(i: number, t: number): Haltung {
  const innen = i === 1, r = innen ? INNEN : AUSSEN;
  // Er schafft eine Runde und plumpst hin; sie dreht vier und macht dazwischen eine Pirouette.
  const runde = innen ? gleitet(t - 1.5, STURZ - 1.5) : 2 * gleitet(t, 11) + 2 * gleitet(t - 13, 11), a = (innen ? -0.6 : 0.4) - runde * TAU;
  const ort = { x: TEICH.x + Math.cos(a) * r, z: TEICH.z + Math.sin(a) * r }, voraus = Math.atan2(Math.sin(a), -Math.cos(a));
  if (!innen) return { ...ort, heading: voraus + (t > 11 && t < 13 ? gleitet(t - 11, 2) * TAU * 2 : 0), pose: t > 11 && t < 13 ? 'jubel' : 'eis', mood: 'lacht' };
  if (t < STURZ) return { ...ort, heading: voraus, pose: t < 1.5 ? 'steh' : t > STURZ - 1.4 ? 'stolper' : 'eis', mood: t > STURZ - 1.4 ? 'staunt' : 'froh' };
  return { ...ort, heading: voraus, pose: t < AUF ? 'hinfall' : 'lach', mood: 'lacht' };
}
export function eisläufer(): Leute {
  // Hinter der Schraubzwinge herum
  const heim: readonly XZ[] = [[363.5, 214], [361.5, 196], [357, 190.5], [345, 190.5]];
  return leute([figur('Eisläuferin', 0.86, 0.95, 0.1), figur('Anfänger auf dem Eis', 0.78, 0.33, 0.06)], truppe(EIS, 30, offen(8.2, 19.6)), (_, von) => [von, ...heim], eben, (_, t, i) => läuft(i, t));
}

/* ------------------------------------------------------------------- Allee */

/** Sein Weg läuft vor dem der anderen. Auf dem Hinweg kommen drei Häuser dran, auf dem Rückweg die übrigen. */
const VOR = 7.9, ZU = GATE + 0.6, TOUR = [0, 2, 4, 5, 3, 1] as const, BEGINN: XZ = [247.4, ACHSE + 12 - VOR];
const kasten = (i: number, z: number): XZ => auf(HAEUSER[i]!, tuerX(MASSE[i]!) + 1.65, z);
/** Eine Runde. Wo das Haus fertig ist, bekommt der Kasten einen Brief; wo nicht, liest er die Anschrift noch einmal und zuckt mit den Schultern. */
export function tour(fertig: readonly boolean[]): { readonly wege: readonly Punkt[]; readonly tut: readonly Tun[]; readonly dauer: number } {
  const wege: Punkt[] = [[0, ...BEGINN]], tut: Tun[] = [];
  let t = 0, ort = BEGINN;
  const geh = (nach: XZ): void => { t += Math.hypot(nach[0] - ort[0], nach[1] - ort[1]) / TEMPO; wege.push([t, ...nach]); ort = nach; };
  const bleib = (dauer: number, pose: string, mood: Tun[3]): void => { tut.push([t, t + dauer, pose, mood]); t += dauer; wege.push([t, ...ort]); };
  for (const i of TOUR) {
    geh(kasten(i, VOR));
    if (fertig[i]) {
      geh(kasten(i, ZU));
      // Erst liest er die Anschrift, dann ist der Brief im Kasten.
      bleib(1.3, 'steh', 'froh');
      bleib(1.3, 'greift', 'froh');
      geh(kasten(i, VOR));
    } else {
      bleib(2.4, 'schau', 'staunt');
      bleib(2, 'zuckt', 'staunt');
    }
  }
  geh(BEGINN);
  bleib(3, 'steh', 'froh');
  return { wege, tut, dauer: t };
}
/** So lange dauert die längste Runde, danach beginnt die nächste. */
export const RUNDE = Math.max(tour(HAEUSER.map(() => true)).dauer, tour(HAEUSER.map(() => false)).dauer);
export function postbote(): Leute {
  const heim: readonly XZ[] = [[245.4, 176.4], [244.2, 180], auf(WAGEN, 5.4, -3), auf(WAGEN, 0, -3)], folge = truppe(RUNDE, 80, offen(8, 17.4), () => 0, 20);
  let runde = tour([]), davor = Infinity, zeit = 0;
  return leute([figur('Briefträger', 1, 0.14, 0.62)], folge, (_, von) => [von, [von[0], BEGINN[1]], BEGINN, ...heim], eben, (w, t) => {
    // Welche Häuser stehen, gilt für die ganze Runde: Sonst spränge er, wenn eines fertig wird.
    const dt = w.time - zeit;
    zeit = w.time;
    if (t < 0 || t < davor || !(dt >= 0 && dt < 0.5)) runde = tour(baustand(w.day, w.hour).bau.map((b) => b === 1));
    davor = t;
    const { x, z, lauf, tut } = spielt(runde, t);
    return { x, z, heading: lauf ?? 0, pose: lauf === null ? tut?.[2] ?? 'steh' : 'geh', mood: tut?.[3] ?? 'froh', hold: tut?.[2] === 'greift' || tut?.[2] === 'zuckt' ? '' : lauf === null ? 'brief' : 'koffer' };
  });
}
