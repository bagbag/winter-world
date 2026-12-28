import type { BoardEntry, BoardPicture, Later, Order } from '../../contract.ts';
import { AUFTRITTE, type AuftrittName } from '../../regions/klemmenau/katzenwarte/auftritte.ts';
import { RADSCHALTER, RADTAPP, TURMPLATZ } from '../../regions/klemmenau/katzenwarte/tapp.ts';
import { NASE, RUHT, DAUER, leib, stelle } from '../../regions/klemmenau/katzenwarte/tischgang.ts';
import { smooth } from '../../core/math.ts';
import { blase } from '../../sim/szenen.ts';
import { MOMENTE, VORTRITT, tappZiel, type MomentName } from '../../sim/takt.ts';
import { ALLE, alle, letztes, zündeAlle } from '../../sim/streichholz.ts';
import { versteckspiel } from '../../sim/versteck.ts';
import { within } from '../../sim/visit.ts';
import type { World } from '../../sim/world.ts';
import { hölzer } from '../../world/wald.ts';
import { WACHE } from '../../regions/streichholzwald/feuerwache/plan.ts';
import type { View } from '../camera/arc.ts';

/**
 * Überraschungen: Seltenes, das ein Kind selbst startet. Eine neue ist ein Eintrag in `LISTE` und ein Bild in ui/spiel-bilder.ts.
 */
export type Überraschung = {
  readonly bild: BoardPicture; readonly name: string;
  /** Ein Satz für Vorleser, sobald es losgeht */
  readonly satz: string;
  /** Noch einer, wenn es geschafft ist */
  readonly schluss?: { readonly satz: string; readonly wann: (w: World) => boolean };
  /** Tagesstunden, in denen es geht. `ab`: Dorthin stellt ein Tipp sonst die Uhr. */
  readonly zeit?: (w: World) => { readonly von: readonly [number, number]; readonly ab: number };
  /** Braucht es Strom in der Welt? */
  readonly strom?: true;
  readonly los: (w: World) => boolean;
  readonly läuft: (w: World) => boolean;
  /** Blick nach `t` Sekunden. Darf mitwandern, und springt er weit, wird geschnitten; `hoch`: Bild im Hochformat. */
  readonly blick: (w: World, t: number, hoch: boolean) => View;
};
const nacht = { von: [18.5, 5] as const, ab: 21 };
const moment = (n: MomentName): Pick<Überraschung, 'los' | 'läuft'> => MOMENTE[n];
const fest = (v: View): Überraschung['blick'] => (_, __, hoch) => (hoch ? { ...v, dist: v.dist * 1.35 } : v);

/** Kurze Auftritte am Rand, die zur Tageszeit passen: reihum, damit nicht jedes Mal dasselbe kommt */
const BESUCHE: readonly { readonly was: AuftrittName; readonly von: readonly [number, number]; readonly blick: View; /** Die Kamera geht mit ihr mit */ readonly mit?: true }[] = [
  { was: 'hintenherum', von: [0, 24], blick: { x: 0, y: 22, z: -196, yaw: 0, pitch: 0.16, dist: 130 }, mit: true },
  { was: 'pfote', von: [7.5, 16.5], blick: { x: 70, y: -2, z: 238, yaw: Math.PI - 0.35, pitch: 0.3, dist: 52 } },
  { was: 'ohren', von: [7.5, 16.5], blick: { x: -374, y: 9, z: -60, yaw: Math.PI / 2 - 0.3, pitch: 0.18, dist: 66 } },
  { was: 'keks', von: [0, 24], blick: { x: 32, y: 0, z: 242, yaw: Math.PI - 0.3, pitch: 0.34, dist: 58 } },
];
let nächster = 0;

/** Vor ihr her, schräg von vorn, damit man ihr ins Gesicht sieht. Beim ersten Beben wartet die Kamera dort schon, am Ende bleibt sie über der Anlage. */
function vorIhr(t: number, hoch: boolean): View {
  const { at: [x, y, z], ry } = leib(stelle(Math.min(t + 0.4, DAUER - 5)));
  // Mitten unter den Leuten: Sie schauen hoch, rennen zur Seite, die Pfote setzt auf, sie winken.
  if (t > RUHT[1] - 3.6 && t < RUHT[1] + 2.6) {
    // Etwas neben ihrer Nase, dorthin rennen die meisten.
    const yaw = leib(stelle(RUHT[0])).ry + 0.5, neben = hoch ? 2.2 : 4;
    return { x: NASE[0] + Math.cos(yaw) * neben, y: hoch ? 6 : 3, z: NASE[1] - Math.sin(yaw) * neben, yaw, pitch: 0.05, dist: hoch ? 32 : 21 };
  }
  // Sie steht: nah heran an ihr Gesicht.
  if (t > RUHT[0] + 1 && t <= RUHT[1] - 3.6) return { x: x + Math.sin(ry) * 2, y: y + 5, z: z + Math.cos(ry) * 2, yaw: ry + 0.42, pitch: 0.06, dist: hoch ? 84 : 62 };
  // Anfangs fast von vorn, sonst stünde der große Bleistift vor ihr. Am Ende im Hochformat näher, damit nicht nur Fußboden zu sehen ist.
  const vorn = 2, ende = smooth(DAUER - 14, DAUER - 8, t);
  return { x: x + Math.sin(ry) * vorn, y: y + 9, z: z + Math.cos(ry) * vorn, yaw: ry + 0.5 - 0.4 * (1 - smooth(15, 20, t)), pitch: 0.2 + 0.14 * smooth(7, 10, t) * (1 - smooth(14, 18, t)), dist: hoch ? 128 - 36 * ende : 98 };
}

/** Erst der Druck auf den Schalter, dann was er bewirkt, zuletzt wer ihn zurücklegt. Dazwischen wird geschnitten. */
function tapp(w: World, hoch: boolean): View {
  const a = w.events.auftritt, t = a?.t ?? 0, [x, , z] = RADSCHALTER, weit = hoch ? 1.35 : 1;
  if (a?.was === 'turm') return { x: TURMPLATZ[0] - 22, y: 18, z: TURMPLATZ[2] + 3, yaw: -Math.PI / 2 + 0.75, pitch: 0.12, dist: 98 * weit };
  if (t < RADTAPP.aus + 2) return { x: x + 6, y: 10, z, yaw: Math.PI + 0.36, pitch: 0.16, dist: 70 * weit };
  if (t > RADTAPP.maus - 0.5 && t < RADTAPP.ein + 1) return { x: x + 2, y: 2.5, z: z - 1, yaw: Math.PI + 0.42, pitch: 0.55, dist: 32 * weit };
  return hoch ? { x: 312, y: 9, z: 172, yaw: Math.PI + 0.3, pitch: 0.14, dist: 112 } : { x: 315, y: 8, z: 172, yaw: Math.PI + 0.385, pitch: 0.11, dist: 80 };
}

/** Von der Wache aus zieht der Blick mit der Welle auf, schaut Löschke beim Läuten zu, sieht alle löschen, bleibt zuletzt bei dem einen, das noch raucht, und dann bei denen, die darunter jubeln. */
function überWald(w: World, hoch: boolean): View {
  const t = alle(w), [x, y, z] = WACHE, weit = hoch ? 1.35 : 1;
  if (t > ALLE.ende - 11 || t < 0) { const h = hölzer()[letztes()]!; const n = smooth(ALLE.ende - 6, ALLE.ende - 4, t < 0 ? ALLE.ende : t); return { x: h.x, y: h.y + 4.6 - 3.2 * n, z: h.z + n, yaw: 0.6 + 0.35 * n, pitch: 0.1 + 0.08 * n, dist: (24 - 9 * n) * weit }; }
  if (t > ALLE.an + ALLE.hin && t < ALLE.zurück - 4) return { x: x + 4.5, y: y + 2.6, z, yaw: -0.1, pitch: 0.12, dist: 15 };
  const auf = t < 20 ? smooth(1, 11, t) : 1 - 0.75 * smooth(ALLE.zurück + 14, ALLE.ende - 14, t);
  return { x: x + 26 * auf, y: 5, z: z + 6 * auf, yaw: 0.25, pitch: 0.2 + 0.16 * auf, dist: (44 + 96 * auf) * weit };
}

export const LISTE: readonly Überraschung[] = [
  {
    bild: 'katzenbesuch', name: 'Katze kommt vorbei', satz: 'Pst! Da ist jemand am Tischrand.',
    los: (w) => {
      const geht = BESUCHE.filter((b) => within(w.hour, b.von));
      return w.events.zeigt(geht[nächster++ % geht.length]!.was);
    },
    läuft: (w) => w.events.auftritt !== null,
    blick: (w, _, hoch) => {
      const a = w.events.auftritt, { blick: v, mit } = BESUCHE.find((b) => b.was === a?.was) ?? BESUCHE[0]!;
      return { ...v, x: mit && a ? AUFTRITTE[a.was].kopf(a.t)[0] : v.x, dist: v.dist * (hoch ? 1.3 : 1) };
    },
  },
  {
    bild: 'tapp', name: 'Katze drückt den Schalter', satz: 'Tapp! Was macht die Katze da?', strom: true,
    // Bei Tag das Riesenrad, am Abend das Turmlicht, solange der Katzenwart oben ist.
    zeit: (w) => (tappZiel(w) === 'turm' ? { von: [0, 24], ab: 0 } : { von: [8.8, 16.8], ab: 9 }),
    ...moment('tapp'),
    blick: (w, _, hoch) => tapp(w, hoch),
  },
  {
    bild: 'tischgang', name: 'Katze geht über den Tisch', satz: 'Der Boden bebt. Wer kommt denn da?', strom: true, zeit: () => ({ von: [7.5, 15], ab: 9 }),
    ...moment('tischgang'),
    los: (w) => {
      // Im Sturm sind alle drinnen, und man sähe sie nicht.
      if (w.weather.kind === 'sturm') w.weather.set('klar', 100);
      return w.events.zeigt('tischgang');
    },
    blick: (w, _, hoch) => vorIhr(w.events.auftritt?.t ?? 0, hoch),
  },
  { bild: 'hölzer', name: 'Alle Streichhölzer an!', satz: 'Alle Streichhölzer an! Schnell, Löschke!', zeit: () => ({ von: [15.5, 21], ab: 15.8 }), los: zündeAlle, schluss: { satz: 'Geschafft! Alle haben wieder eine Mütze.', wann: (w) => alle(w) > ALLE.ende - 5.5 }, läuft: (w) => alle(w) >= 0, blick: (w, _, hoch) => überWald(w, hoch) },
  { bild: 'polarlicht', name: 'Polarlicht', satz: 'Schau, der Himmel tanzt!', zeit: () => nacht, ...moment('polarlicht'), blick: fest({ x: 10, y: 34, z: -150, yaw: 0.1, pitch: 0.06, dist: 200 }) },
  { bild: 'sternregen', name: 'Sternschnuppen', satz: 'Es regnet Sternschnuppen. Wünsch dir was!', zeit: () => ({ von: [22, 5], ab: 22 }), ...moment('sternregen'), blick: fest({ x: -10, y: 34, z: -150, yaw: -0.1, pitch: 0.06, dist: 200 }) },
  { bild: 'feuerwerk', name: 'Feuerwerk', satz: 'Feuerwerk über dem Markt!', zeit: () => nacht, los: (w) => w.events.trigger('feuerwerk'), läuft: (w) => w.events.t.feuerwerk! >= 0, blick: fest({ x: -12, y: 20, z: 5, yaw: 0.2, pitch: 0.14, dist: 100 }) },
  { bild: 'laternen', name: 'Laternenumzug', satz: 'Die Kinder kommen mit ihren Laternen.', zeit: () => ({ von: [16.6, 19], ab: 17 }), ...moment('laternen'), blick: (w, _, hoch) => { const vorn = w.people.list.find((p) => p.note === 'führt den Laternenumzug an'); return { x: vorn?.x ?? -22, y: 1.5, z: vorn?.z ?? -11, yaw: 0.35, pitch: vorn ? 0.8 : 0.42, dist: (hoch ? 28 : 20) + (vorn ? 6 : 0) }; } },
  {
    bild: 'blase', name: 'Riesen-Seifenblase', satz: 'Eine riesige Seifenblase! Bitte nicht pusten.', zeit: () => ({ von: [8.5, 15.4], ab: 10 }), ...moment('blase'),
    blick: (w, _, hoch) => { const t = w.events.szene?.t ?? 0, b = blase(t); return { x: b.x, y: Math.max(8, b.y - 3), z: b.z, yaw: 0.35, pitch: 0.12, dist: hoch ? 72 : 54 }; },
  },
];

/** Was gerade die Bühne hat: der Satz dazu und wohin man schaut. Es läuft immer nur ein großes Ereignis. */
function besetzt(w: World): { readonly why: string; readonly hin: Order } | null {
  const { auftritt, t, fest: viertel } = w.events, zu = (why: string, to: Extract<Order, { kind: 'reisen' }>['to']) => ({ why, hin: { kind: 'reisen', to } as const });
  if (alle(w) >= 0) return zu('Alle Streichhölzer brennen gerade. Löschke kommt schon!', 'ort:feuerwache');
  if (auftritt) return zu('Die Katze ist doch gerade da!', AUFTRITTE[auftritt.was].at as `ort:${string}`);
  if (t.katze! >= 0) return zu('Die Katze ist gerade zu Besuch. Da ist sie!', 'ort:schaltpult');
  if (versteckspiel(w)) return zu('Die Katze hat sich gerade versteckt. Such sie zuerst!', 'ort:katzenwarte');
  if (t.schlitten! >= 0 && t.schlitten! < VORTRITT) return zu('Gerade fliegt der Weihnachtsmann. Schau nach oben!', 'tisch');
  if (t.feuerwerk! >= 0 || viertel) return zu('Gerade ist Feuerwerk. Schau hin!', 'ort:markt');
  if (w.events.procession) return zu('Gerade ist Laternenumzug. Schau hin!', 'ort:kirche');
  if (t.polarlicht! >= 0) return zu('Gerade leuchtet das Polarlicht. Schau hin!', 'tisch');
  if (w.events.regen) return zu('Gerade regnet es Sternschnuppen. Schau hin!', 'tisch');
  if (w.events.szene) return zu('Gerade ist schon etwas los. Danach geht es wieder.', 'tisch');
  return null;
}
/** Jetzt, nach einem Griff an die Uhr, oder warum gerade nicht */
function wann(w: World, ü: Überraschung): { readonly order: Order; readonly later?: Later } {
  const voll = besetzt(w);
  if (voll) return { order: voll.hin, later: { why: voll.why } };
  if (ü.strom && (w.power.out || w.power.failed.some(Boolean))) return { order: { kind: 'reisen', to: 'ort:schaltpult' }, later: { why: 'Der Strom ist weg. Gleich ist er wieder da.' } };
  const order: Order = { kind: 'überraschung', was: ü.bild }, zeit = ü.zeit?.(w);
  return zeit && !within(w.hour, zeit.von) ? { order, later: { hour: zeit.ab } } : { order };
}
export const überraschungen = (w: World): readonly BoardEntry[] => LISTE.map((ü) => ({ picture: ü.bild, name: ü.name, verb: ü.name, group: 'staunen', ...wann(w, ü) }));

/** Startet sie, wenn wirklich nichts im Weg ist. null: Es ging nicht. */
export function starte(w: World, was: BoardPicture): Überraschung | null {
  const ü = LISTE.find((q) => q.bild === was);
  if (!ü || besetzt(w) || !ü.los(w)) return null;
  w.events.takt?.selbstGestartet(ü.läuft);
  return ü;
}
