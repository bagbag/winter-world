import type { BoardEntry, BoardPicture, Order } from '../../contract.ts';
import { AUFTRITTE, type AuftrittName } from '../../regions/klemmenau/katzenwarte/auftritte.ts';
import { RADSCHALTER, RADTAPP, TURMPLATZ } from '../../regions/klemmenau/katzenwarte/tapp.ts';
import { NASE, RUHT, DAUER, leib, stelle } from '../../regions/klemmenau/katzenwarte/tischgang.ts';
import { clamp, lerp, smooth } from '../../core/math.ts';
import { Events } from '../../sim/events.ts';
import { BALL, FLIEGER, TAKT, blase, flieger, landung, mütze, schneeball, type SzenenName } from '../../sim/szenen.ts';
import { MOMENTE, RADLICHT, tappZiel, type MomentName } from '../../sim/takt.ts';
import { alle, wartetAlle, zündeAlle } from '../../sim/streichholz.ts';
import { geschafft } from '../../sim/loeschke.ts';
import { versteckspiel } from '../../sim/versteck.ts';
import { within } from '../../sim/visit.ts';
import { MARKET, TREE } from '../../world/layout.ts';
import type { World } from '../../sim/world.ts';
import type { View } from '../camera/arc.ts';
import type { Motiv } from '../camera/rahmen.ts';
import { andere, weiter, überWald, type Sicht } from './waldblick.ts';

/**
 * Überraschungen: Seltenes, das ein Kind selbst startet. Eine neue ist ein Eintrag in `LISTE` und ein Bild in ui/spiel-bilder.ts.
 * Sie laufen nebeneinander. Was sich ausschließt, folgt allein aus dem, was jede braucht: die Katze, Strom, Dunkelheit.
 */
export type Überraschung = {
  readonly bild: BoardPicture; readonly name: string;
  /** Ein Satz für Vorleser, sobald es losgeht */
  readonly satz: string;
  /** Noch einer, wenn es geschafft ist */
  readonly schluss?: { readonly satz: string; readonly wann: (w: World) => boolean };
  /** Tagesstunden, in denen es am schönsten ist. `ab`: Dorthin stellt ein Tipp sonst die Uhr. `auch`: Dann geht es ebenso, damit nichts verschwindet, was gerade läuft. */
  readonly zeit?: (w: World) => { readonly von: readonly [number, number]; readonly ab: number; readonly auch?: readonly [number, number] };
  /** Braucht es Strom in der Welt? */
  readonly strom?: true;
  /** Braucht es die Katze? Es gibt nur eine. */
  readonly katze?: true;
  /** Zu diesen Stunden ist es noch zu sehen, wenn es schon läuft. Fehlt es: immer. Dorthin, wo es verschwände, stellt niemand die Uhr. */
  readonly sichtbar?: (w: World) => readonly [number, number];
  /** Was andere hören, die darauf warten müssen */
  readonly besetzt?: string;
  /** Hält den Anfang noch so viele Sekunden zurück, bis die Kamera da ist. Fehlt es, beginnt es sofort. */
  readonly wartet?: (w: World, sek: number) => void;
  readonly los: (w: World) => boolean;
  readonly läuft: (w: World) => boolean;
  /** Verdecken Buden oder Bäume das Ziel, dreht sich die Kamera darum herum. Sonst bleibt die Richtung aus `blick`. */
  readonly sucht?: true;
  /** Blick nach `t` Sekunden des Zuschauens. Darf mitwandern, und springt er weit, fliegt die Kamera hinüber; `hoch`: Bild im Hochformat. `motiv`: Das soll ganz und frei zu sehen sein, dann findet die Kamera Richtung und Abstand selbst. */
  readonly blick: (w: World, t: number, hoch: boolean, sicht?: Sicht) => View & { readonly motiv?: Motiv };
  /** Standbild für „Weniger Bewegung“, wo `blick` weit mitwandert. Fehlt es, gilt `blick`. */
  readonly ruhig?: (w: World, hoch: boolean) => View;
  /** Zu jemand anderem: ob es einen gibt, und los. Ein Tipp auf die laufende Kachel oder den Knopf im Bild ruft es. */
  readonly weiter?: { readonly gibt: (w: World) => boolean; readonly los: (w: World, hoch: boolean, sicht: Sicht) => void };
};
/** Alles am Himmel teilt sich die Nacht. Dunkel genug ist es ab gut halb sechs. */
const nacht = { zeit: () => ({ von: [17.6, 5] as const, ab: 21 }), sichtbar: () => [17.6, 6.2] as const };
const moment = (n: MomentName): Pick<Überraschung, 'los' | 'läuft'> => MOMENTE[n];
const fest = (v: View): Überraschung['blick'] => (_, __, hoch) => (hoch ? { ...v, dist: v.dist * 1.35 } : v);

const HOCKER: View = { x: -374, y: 9, z: -60, yaw: Math.PI / 2 - 0.3, pitch: 0.18, dist: 66 };
/** Kurze Auftritte am Rand, die zur Tageszeit passen: reihum, damit nicht jedes Mal dasselbe kommt */
const BESUCHE: readonly { readonly was: AuftrittName; readonly von: readonly [number, number]; readonly blick: View; /** Die Kamera geht mit ihr mit */ readonly mit?: true }[] = [
  { was: 'hintenherum', von: [0, 24], blick: { x: 0, y: 22, z: -196, yaw: 0, pitch: 0.16, dist: 130 }, mit: true },
  { was: 'pfote', von: [7.5, 16.5], blick: { x: 70, y: -2, z: 238, yaw: Math.PI - 0.35, pitch: 0.3, dist: 52 } },
  { was: 'ohren', von: [7.5, 16.5], blick: HOCKER },
  { was: 'keks', von: [0, 24], blick: { x: 32, y: 0, z: 242, yaw: Math.PI - 0.3, pitch: 0.34, dist: 58 } },
];
let nächster = 0;
/** Was sie nur von selbst tut, will man auch sehen: der Ballon vom Hocker aus, die Augen hinter den Bergen und der Besuch am Schaltpult. */
const VON_SELBST: Readonly<Partial<Record<AuftrittName, View>>> = { ballon: HOCKER, augen: { x: 60, y: 20, z: -196, yaw: 0, pitch: 0.12, dist: 110 } };
const AM_PULT: View = { x: 384, y: 2, z: 33, yaw: -Math.PI / 2, pitch: 0.3, dist: 78 };
/** Auftritte mit eigener Kachel */
const EIGENE: readonly AuftrittName[] = ['rad', 'turm', 'tischgang'];
const katzeWartet = (w: World, sek: number): void => w.events.wartet('auftritt', sek);

const szeneWartet = (was: SzenenName) => (w: World, sek: number): void => w.events.wartet(was, sek);
const seit = (w: World, was: SzenenName): number => w.events.szenen.get(was)?.t ?? 0;

/** Erst alle auf der Bühne, dann langsam näher an die Gesichter und an ihnen entlang. Schräg über die Köpfe der Zuhörer hinweg. Hochkant passen alle sechs nur von hier aus ins Bild, darum bleibt sie dort fast stehen. */
function vorDemChor(t: number, hoch: boolean): View {
  const { x, z } = MARKET.podium, nah = smooth(8, 24, t) * (1 - smooth(46, 59, t)), quer = Math.sin((t - 8) * 0.13) * nah;
  if (hoch) return { x: x + 0.05, y: 1.45, z, yaw: -0.42 + quer * 0.04, pitch: 0.2, dist: 8.7 - 0.1 * nah };
  return { x: x + quer * 0.7, y: 1.45, z, yaw: -0.3 + quer * 0.3, pitch: 0.2 - 0.07 * nah, dist: 7.5 - 2.3 * nah };
}
/** Mütze und Baum zusammen im Bild: weit, solange sie fliegt, nah, wenn sie sitzt. Dann etwas steiler, sonst ragt ein Dach davor. */
function mitMütze(w: World, hoch: boolean): View {
  const m = mütze(seit(w, 'mütze'), Events.balloon(w.hour)), [x, z] = TREE, weg = Math.hypot(m.x - x, m.z - z), k = clamp((weg + Math.abs(m.y - 9) * 1.4) / 40);
  return { x: (m.x + x) / 2, y: (m.y + 9 - 3 * (1 - k)) / 2 + 1 + 3 * k, z: (m.z + z) / 2, yaw: 0.1, pitch: 0.26 - 0.12 * k, dist: (26 + 58 * k + Math.max(0, weg - 24) * 0.9) * (hoch ? 1.3 : 1) };
}
/** Von schräg vorn: Er kommt auf einen zu, rollt vorbei und platzt. */
function vorDemBall(t: number, hoch: boolean): View {
  const b = schneeball(Math.min(t, BALL.platzt)), k = smooth(BALL.rollt, BALL.liegt, t);
  return { x: b.x, y: b.y, z: b.z, yaw: -0.45 + 0.5 * k, pitch: 0.16 + 0.06 * k, dist: (26 + 18 * k) * (hoch ? 1.35 : 1) };
}
/** Die Wiese, auf der die Papierflieger liegen bleiben */
const WIESE = { x: -113, y: 2, z: -137 } as const;
/** Erst dicht an der Rampe, dann neben dem Schwarm her mit der Stadt darunter, zuletzt über der Wiese, auf der sie landen */
function mitDenFliegern(t: number, hoch: boolean): View {
  const mitte = (FLIEGER / 2) * TAKT, m = flieger(t - mitte * smooth(0.5, 10, t), 0), weit = smooth(1, 11, t), da = smooth(landung(0) - 5, landung(0) + 3, t);
  return { x: lerp(m.x, WIESE.x, da), y: lerp(m.y - 2 * weit, WIESE.y, da), z: lerp(m.z, WIESE.z, da), yaw: 0.3, pitch: 0.2 + 0.2 * da, dist: (24 + 34 * weit - 6 * da) * (hoch ? 1.35 : 1) };
}
/** Standbilder für „Weniger Bewegung“: das Ganze auf einen Blick. Nur die Papierflieger brauchen Wechsel, zwei oder hochkant drei, mindestens zehn Sekunden auseinander. */
const STILL = {
  // Hochkant schwebt sie auf einen zu, so bleibt sie die ganze Zeit im Bild.
  blase: (_, hoch) => (hoch ? { x: 55, y: 24, z: 3, yaw: 1.4, pitch: 0.14, dist: 100 } : { x: 34, y: 20, z: 3, yaw: 0.2, pitch: 0.16, dist: 150 }),
  schneeball: (_, hoch) => (hoch ? { x: -76, y: 24, z: -182, yaw: -0.95, pitch: 0.16, dist: 130 } : { x: -75, y: 21, z: -180, yaw: -0.2, pitch: 0.16, dist: 118 }),
  mütze: (_, hoch) => ({ x: -10, y: 16, z: 3, yaw: 0.1, pitch: 0.14, dist: hoch ? 86 : 66 }),
  flieger: (w, hoch) => {
    const t = seit(w, 'flieger');
    if (t < 11) return mitDenFliegern(4, hoch);
    // Erst wenn der erste gleich aufsetzt, sonst läge die Wiese leer da.
    if (t > landung(0) - 1.5) return { ...WIESE, yaw: 0.3, pitch: 0.4, dist: hoch ? 100 : 60 };
    if (!hoch) return { x: -40, y: 38, z: -30, yaw: 0.3, pitch: 0.3, dist: 100 };
    return t < 24 ? { x: -120, y: 38, z: -90, yaw: 0.6, pitch: 0.15, dist: 130 } : { x: 20, y: 38, z: -30, yaw: 0.3, pitch: 0.15, dist: 100 };
  },
} satisfies Record<SzenenName, NonNullable<Überraschung['ruhig']>>;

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

export const LISTE: readonly Überraschung[] = [
  {
    bild: 'katzenbesuch', name: 'Katze kommt vorbei', satz: 'Pst! Da ist jemand am Tischrand.', katze: true, besetzt: 'Die Katze ist doch gerade da!', wartet: katzeWartet,
    los: (w) => {
      const geht = BESUCHE.filter((b) => within(w.hour, b.von));
      return w.events.zeigt(geht[nächster++ % geht.length]!.was);
    },
    läuft: (w) => (w.events.auftritt !== null && !EIGENE.includes(w.events.auftritt.was)) || w.events.t.katze! >= 0,
    blick: (w, _, hoch) => {
      const a = w.events.auftritt, selbst = a ? VON_SELBST[a.was] : AM_PULT;
      if (selbst) return { ...selbst, dist: selbst.dist * (hoch ? 1.3 : 1) };
      const { blick: v, mit } = BESUCHE.find((b) => b.was === a?.was) ?? BESUCHE[0]!;
      return { ...v, x: mit && a ? AUFTRITTE[a.was].kopf(a.t)[0] : v.x, dist: v.dist * (hoch ? 1.3 : 1) };
    },
  },
  {
    bild: 'tapp', name: 'Katze drückt den Schalter', satz: 'Tapp! Was macht die Katze da?', strom: true, katze: true, besetzt: 'Die Katze ist doch gerade da!', wartet: katzeWartet,
    // Bei Tag das Riesenrad, am Abend das Turmlicht, solange der Katzenwart oben ist, sonst wieder das Rad mit seinen Lichtern.
    zeit: (w) => (tappZiel(w) === 'turm' ? { von: [0, 24], ab: 0 } : { von: [8.8, 16.8], ab: 9, auch: [8.8, RADLICHT] }),
    ...moment('tapp'),
    blick: (w, _, hoch) => tapp(w, hoch),
  },
  {
    bild: 'tischgang', name: 'Katze geht über den Tisch', satz: 'Der Boden bebt. Wer kommt denn da?', strom: true, katze: true, besetzt: 'Die Katze ist noch unterwegs. Warte, bis sie fort ist.', wartet: katzeWartet,
    // Später ist kaum noch jemand draußen, der vor ihr zur Seite springt.
    zeit: () => ({ von: [7.5, 15], ab: 9, auch: [7.5, 18.6] }),
    ...moment('tischgang'),
    los: (w) => {
      // Im Sturm sind alle drinnen, und man sähe sie nicht.
      if (w.weather.kind === 'sturm') w.weather.set('klar', 100);
      return w.events.zeigt('tischgang');
    },
    blick: (w, _, hoch) => vorIhr(w.events.auftritt?.t ?? 0, hoch),
  },
  { bild: 'hölzer', name: 'Alle Streichhölzer an!', satz: 'Alle Streichhölzer an! Schnell, Löschke!', los: zündeAlle, schluss: { satz: 'Geschafft! Alle Flammen schlafen.', wann: geschafft }, läuft: (w) => alle(w) !== null, wartet: wartetAlle, blick: überWald, weiter: { gibt: andere, los: weiter } },
  { bild: 'polarlicht', name: 'Polarlicht', satz: 'Schau, der Himmel tanzt!', ...nacht, ...moment('polarlicht'), blick: fest({ x: 10, y: 34, z: -150, yaw: 0.1, pitch: 0.06, dist: 200 }) },
  { bild: 'sternregen', name: 'Sternschnuppen', satz: 'Es regnet Sternschnuppen. Wünsch dir was!', ...nacht, ...moment('sternregen'), blick: fest({ x: -10, y: 34, z: -150, yaw: -0.1, pitch: 0.06, dist: 200 }) },
  { bild: 'feuerwerk', name: 'Feuerwerk', satz: 'Feuerwerk! Tipp in den Himmel, dann steigt deine eigene Rakete.', ...nacht, los: (w) => w.events.trigger('feuerwerk'), läuft: (w) => w.events.t.feuerwerk! >= 0, blick: (_, __, hoch) => ({ x: -16, y: hoch ? 34 : 22, z: 110, yaw: 0, pitch: 0.05, dist: hoch ? 236 : 208 }) },
  { bild: 'laternen', name: 'Laternenumzug', satz: 'Die Kinder kommen mit ihren Laternen.', zeit: () => ({ von: [16.6, 21.5], ab: 17 }), sichtbar: () => [17, 7], ...moment('laternen'), sucht: true, blick: (w, _, hoch) => { const vorn = w.people.list.find((p) => p.note === 'führt den Laternenumzug an'); return { x: vorn?.x ?? -22, y: 1.5, z: vorn?.z ?? -11, yaw: 0.35, pitch: vorn ? 0.6 : 0.36, dist: hoch ? 16 : 12.5 }; } },
  {
    bild: 'blase', name: 'Riesen-Seifenblase', satz: 'Eine riesige Seifenblase! Bitte nicht pusten.', zeit: () => ({ von: [8.5, 15.4], ab: 10, auch: [0, 24] }), ...moment('blase'), wartet: szeneWartet('blase'), ruhig: STILL.blase,
    blick: (w, _, hoch) => { const b = blase(seit(w, 'blase')); return { x: b.x, y: Math.max(8, b.y - 3), z: b.z, yaw: 0.35, pitch: 0.12, dist: hoch ? 72 : 54 }; },
  },
  {
    bild: 'chor', name: 'Der Chor singt', satz: 'Pst, der Chor singt! Sing ruhig mit.',
    // Früher ist die Bühne noch dunkel, und die Sänger sind unterwegs. Später machen die Buden zu, ehe das Lied aus ist.
    zeit: () => ({ von: [18.7, 19.2], ab: 19, auch: [0, 24] }),
    los: (w) => {
      // Im Sturm geht niemand auf die Bühne.
      if (w.weather.kind === 'sturm') w.weather.set('klar', 100);
      return w.market.singt();
    },
    läuft: (w) => w.market.ständchen || w.market.music === 'chor',
    blick: (_, t, hoch) => vorDemChor(t, hoch),
    ruhig: (_, hoch) => vorDemChor(0, hoch),
  },
  { bild: 'schneerolle', name: 'Schneeball rollt ins Tal', satz: 'Da rollt etwas vom Gipfel. Und es wird immer größer!', zeit: () => ({ von: [7.5, 15.4], ab: 10, auch: [0, 24] }), ...moment('schneeball'), wartet: szeneWartet('schneeball'), ruhig: STILL.schneeball, blick: (w, _, hoch) => vorDemBall(seit(w, 'schneeball'), hoch) },
  // Um eins fährt der Ballon genau über den Baum. Nachts schwebt sie von oben herab.
  { bild: 'baummütze', name: 'Mütze für den Baum', satz: 'Der große Baum friert. Da kommt eine Mütze geflogen!', zeit: () => ({ von: [12.2, 13.4], ab: 13, auch: [0, 24] }), ...moment('mütze'), wartet: szeneWartet('mütze'), ruhig: STILL.mütze, blick: (w, _, hoch) => mitMütze(w, hoch) },
  { bild: 'papierflieger', name: 'Papierflieger', satz: 'Achtung, Papierflieger! Einer nach dem anderen.', zeit: () => ({ von: [7.8, 15.4], ab: 10, auch: [0, 24] }), ...moment('flieger'), wartet: szeneWartet('flieger'), ruhig: STILL.flieger, blick: (w, _, hoch) => mitDenFliegern(seit(w, 'flieger'), hoch) },
];

/** Was dieser hier gerade im Weg ist: der Satz dazu und wohin man schaut */
type Hindernis = { readonly why: string; readonly hin: Order };
const hinzu = (bild: BoardPicture): Order => ({ kind: 'überraschung', was: bild });
const stört = (q: Überraschung): Hindernis => ({ why: q.besetzt ?? 'Gerade ist schon etwas los. Danach geht es wieder.', hin: hinzu(q.bild) });
/** Die Stunde, zu der sie beginnen kann, `uhr`: jetzt sofort. Sonst eine, zu der alles, was schon läuft, zu sehen bleibt, möglichst nah an ihrer schönsten. */
function stunde(w: World, ü: Überraschung, uhr: number): number | Hindernis {
  const zeit = ü.zeit?.(w);
  if (!zeit || within(uhr, zeit.von)) return uhr;
  const andere = LISTE.filter((q) => q.sichtbar && q.läuft(w)), verdeckt = (h: number) => andere.find((q) => !within(h, q.sichtbar!(w)));
  const fern = (h: number): number => { const d = Math.abs(h - zeit.ab); return Math.min(d, 24 - d); };
  // Volle Stunden: Auf der Kachel steht ein Zifferblatt.
  const beste = (spanne: readonly [number, number]): number | undefined => [zeit.ab, ...Array.from({ length: 24 }, (_, h) => h)].filter((h) => within(h, spanne) && !verdeckt(h)).sort((a, b) => fern(a) - fern(b))[0];
  return beste(zeit.von) ?? (zeit.auch && (within(uhr, zeit.auch) && !verdeckt(uhr) ? uhr : beste(zeit.auch))) ?? stört(verdeckt(zeit.ab)!);
}
/** Wann sie beginnen kann, oder warum gerade nicht. `uhr`: Dorthin ist die Uhr gerade unterwegs. */
export function wann(w: World, ü: Überraschung, uhr: number): number | Hindernis {
  if (ü.katze) {
    const da = LISTE.find((q) => q.katze && q.läuft(w));
    if (da) return stört(da);
    if (versteckspiel(w)) return { why: 'Die Katze hat sich gerade versteckt. Such sie zuerst!', hin: { kind: 'reisen', to: 'ort:katzenwarte' } };
  }
  if (ü.strom && (w.power.out || w.power.failed.some(Boolean))) return { why: 'Der Strom ist weg. Gleich ist er wieder da.', hin: { kind: 'reisen', to: 'ort:schaltpult' } };
  return stunde(w, ü, uhr);
}
export const überraschungen = (w: World, uhr: number): readonly BoardEntry[] => LISTE.map((ü) => {
  const e = { picture: ü.bild, name: ü.name, verb: ü.name, group: 'staunen', order: hinzu(ü.bild) } as const;
  if (ü.läuft(w)) return { ...e, läuft: true };
  const h = wann(w, ü, uhr);
  return typeof h !== 'number' ? { ...e, order: h.hin, later: { why: h.why } } : h === uhr ? e : { ...e, later: { hour: h } };
});
