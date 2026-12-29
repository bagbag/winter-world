import type { XZ } from '../../core/path.ts';
import type { People, Person, Pose } from '../../sim/people.ts';
import { HOUR, hub, type Acting, type Script, type Stand } from '../../sim/visit.ts';
import type { World } from '../../sim/world.ts';
import { floorAt } from '../../world/layout.ts';
import { gleite, setze, type Lage } from '../gleiten.ts';
import type { Linie } from './linie.ts';
import { ABFAHRTEN, LIEGT, fahrt, imBoot, imFilm, imRumpf, liegt, stand, type Halt, type Platz } from './fahrplan.ts';

/** Bänke der Nussschale, Sitzhöhe schon abgezogen. Swantje steht hinten links am Ruder, neben dem Segel. */
export const RUDER: Platz = { at: [-0.62, 0.16, -1.45], ry: 0 }, BUG: Platz = { at: [0.35, 0.16, 1.7], ry: 0 };
export const BANK = { links: { at: [-0.72, 0.36, -0.75], ry: 0 }, rechts: { at: [0.82, 0.36, -0.75], ry: 0 }, vorn: { at: [0.7, 0.3, 1.05], ry: 0 } } as const satisfies Record<string, Platz>;

/** Wo der Steg liegt: am Kai und in Vorläufig links vom Boot, an der Insel rechts. Dort betritt man es in der Mitte. */
const landseite = (h: Halt): 1 | -1 => (h === 'insel' ? -1 : 1);
const AN_LAND: Readonly<Record<Halt, number>> = { hafen: 2.9, insel: 2.6, vorlaeufig: 2.85 };
export const amSteg = (h: Halt, neben = 0): Lage => {
  const s = landseite(h), x = LIEGT[h][0] + 0.1 + neben, z = LIEGT[h][1] - s * AN_LAND[h];
  return { x, y: floorAt(x, z), z, ry: s > 0 ? 0 : Math.PI };
};
type V = readonly [x: number, y: number, z: number];
const punkt = (w: World, at: V): V => { const l = imBoot(w, { at, ry: 0 }); return [l.x, l.y, l.z]; };
/** Über den Rand, zwischen die Bänke, auf den Platz. Hinaus derselbe Weg zurück. */
const weg = (w: World, h: Halt, { at }: Platz): V[] => { const s = landseite(h); return [punkt(w, [s * 1.62, 0.86, 0.1]), punkt(w, [s * 0.75, 0.2, 0.1]), punkt(w, at)]; };

/** Höhe der Kiste am Ruder */
export const KISTE = 0.35;
/** Wo die Fahrgäste im Film am Kai warten */
const WARTEPLATZ = new Map<Platz, number>([[BANK.links, -1.3], [BANK.rechts, 0.1], [BANK.vorn, 1.5]]);
/** Im Film steht Swantje auf der Kiste und fährt allein: Links und vorn verdeckte ein Fahrgast sie, rechts säße er selbst hinter dem Mast. */
const imFilmBoot: typeof imBoot = (w, platz) => {
  if (imFilm(w)) {
    if (platz === RUDER) return imRumpf(w, { at: [platz.at[0], platz.at[1] + KISTE, platz.at[2]], ry: platz.ry });
    const neben = WARTEPLATZ.get(platz);
    if (neben !== undefined) return { ...amSteg('hafen', neben), ry: 0 };
  }
  return imRumpf(w, platz);
};

export const eingesetzt = (p: Person): boolean => p.alpha < 0.1;
/** Bleibt an seinem Platz im Boot, bis `raus` gilt. */
export function* anBord(P: People, p: Person, platz: Platz, pose: Pose, raus: () => boolean, boot: typeof imBoot = imFilmBoot): Script {
  try {
    while (!raus()) {
      // Am Kai sitzt niemand.
      setze(P, p, boot(P.w, platz), pose === 'sitz' && boot === imFilmBoot && imFilm(P.w) ? 'steh' : pose);
      p.heading = p.goal;
      yield;
    }
  } finally {
    p.pose = 'steh';
    p.lift = 0;
  }
}
export const einsteigen = (P: People, p: Person, h: Halt, platz: Platz): Script => gleite(P, p, weg(P.w, h, platz), 1.5);
export function* aussteigen(P: People, p: Person, h: Halt, platz: Platz): Script {
  const s = amSteg(h);
  yield* gleite(P, p, [...weg(P.w, h, platz).slice(0, -1).reverse(), [s.x, s.y, s.z]], 1.5);
}

/** Nach der Heimkehr, reihum alle 25 Sekunden */
const ERZAEHLT = ['erzählt von einer Welle. Sie wird jedes Mal größer', 'erzählt vom Leuchtturm. Von unten ist er noch höher', 'erzählt vom Westen. Da war nichts, und zwar sehr viel'] as const;
export type Strecke = { readonly umlauf: 0 | 1; readonly von: Halt; readonly nach: Halt; readonly note: string };
/** So lange vor dem Ablegen steigt man ein, in Weltstunden */
const EINSTIEG = 0.2;
/** Von wann bis wann eine Strecke dauert. Dazwischen liegende Halte bleibt man sitzen. */
const zeit = ({ umlauf, von, nach }: Strecke): { ab: number; an: number } => ({ ab: fahrt(umlauf, von === 'hafen' ? 'insel' : von === 'insel' ? 'vorlaeufig' : 'hafen').ab, an: fahrt(umlauf, nach).an });
/** Ein Fahrgast fährt seine Strecken nacheinander. Wo er sein muss, sagt die Uhr, auch nach einem Zeitsprung. `zugang` führt vom eigenen Platz auf den Steg. */
export const fahrgast = (platz: Platz, strecken: readonly Strecke[], warten: readonly [erst: string, dann: string], neben: number, zugang: readonly XZ[] = []) => function* (p: Person, a: Acting, eigen: Stand | null): Script {
  const w = a.world, P = w.people, mitten = eingesetzt(p);
  let da = !mitten;
  for (const [i, s] of strecken.entries()) {
    const { ab, an } = zeit(s), steg = amSteg(s.von, neben), blick: [number, number] = [steg.x, LIEGT[s.von][1]];
    if (w.hour >= an) continue;
    if (w.hour < ab) {
      if (!da && i) setze(P, p, steg, 'steh');
      da = true;
      p.note = warten[i ? 1 : 0];
      // Wer weiter weg wartet, steht eher auf. Vor der ersten Fahrt darf ihn der Tagesplan noch heimrufen.
      const wege = i ? [] : [...zugang, [steg.x, steg.z] as XZ], gang = wege.reduce((n, q, k) => { const v = k ? wege[k - 1]! : [p.x, p.z]; return n + Math.hypot(q[0] - v[0]!, q[1] - v[1]!); }, 0) / HOUR;
      while (w.hour < ab - EINSTIEG - gang) {
        if (!i && a.over(p)) return;
        yield* a.stay(p, 0.4, p.note, !i && eigen?.sitz ? 'sitz' : 'steh', !i && eigen ? eigen.face : blick);
      }
      p.lift = 0;
      for (const q of wege) yield* a.line(p, q);
      while (w.hour < ab - EINSTIEG) yield* a.stay(p, 0.4, p.note, 'steh', blick);
      if (liegt(w.hour) !== s.von) break;
      yield* einsteigen(P, p, s.von, platz);
    } else if (!da) p.alpha = 0;
    else break;
    da = true;
    p.note = s.note;
    p.mood = 'froh';
    yield* anBord(P, p, platz, 'sitz', () => w.hour >= an);
    p.mood = 'ruhig';
    yield* aussteigen(P, p, s.nach, platz);
  }
  if (eigen) for (const q of [...[...zugang].reverse(), eigen.at]) yield* a.line(p, q);
  p.lift = hub(eigen);
  for (const seit = w.time; !a.over(p); ) yield* a.stay(p, 1, ERZAEHLT[Math.floor((w.time - seit) / 25) % ERZAEHLT.length]!, eigen?.sitz ? 'sitz' : 'steh', eigen?.face);
};

type Tun = { readonly pose: Pose; readonly sagt: readonly [string, ...string[]] };
/** Wer allein fährt: geht zur Abfahrt an Bord, bleibt es bis zur Rückkehr und steigt daheim wieder aus. `weg` führt im Boot von der Bordwand zum Platz. */
export const bootsdienst = <H extends string>(boot: Linie<H>, platz: Platz, weg: readonly V[], tut: { readonly wartet: string; readonly faehrt: Readonly<Record<H, Tun>>; readonly liegt: Readonly<Partial<Record<H, Tun>>>; readonly danach: readonly [string, ...string[]] }) => function* (p: Person, a: Acting, eigen: Stand | null): Script {
  const w = a.world, P = w.people, los = boot.abfahrten[0]!, zurueck = los + boot.umlauf, daheim = (): boolean => boot.stand(w.hour).halt === boot.daheim, land: V = [p.x, p.y, p.z];
  const hinein = (): V[] => weg.map((at): V => { const l = boot.imBoot(w, { at, ry: 0 }); return [l.x, l.y, l.z]; });
  if (w.hour < zurueck) {
    const wartet = daheim() && !eingesetzt(p);
    while (daheim() && w.hour < los - EINSTIEG) {
      if (a.over(p)) return;
      yield* a.stay(p, 0.4, tut.wartet, 'arbeit', eigen?.face);
    }
    if (daheim() && wartet) yield* gleite(P, p, hinein(), 1.4);
    else p.alpha = 0;
    while (w.hour < zurueck) {
      const { halt, nach } = boot.stand(w.hour), { pose, sagt } = (halt && halt !== boot.daheim && tut.liegt[halt]) || tut.faehrt[nach], bis = w.time + 26;
      p.note = sagt[Math.floor(w.time / 26) % sagt.length]!;
      yield* anBord(P, p, platz, pose, () => w.hour >= zurueck || w.time >= bis || boot.stand(w.hour).halt !== halt || boot.stand(w.hour).nach !== nach, boot.imBoot);
      if (daheim() && w.hour < los - EINSTIEG && a.over(p)) break;
    }
    yield* gleite(P, p, [...hinein().reverse(), eigen ? [eigen.at[0], floorAt(...eigen.at), eigen.at[1]] : land], 1.4);
  }
  for (const seit = w.time; !a.over(p); ) yield* a.stay(p, 1, tut.danach[Math.floor((w.time - seit) / 25) % tut.danach.length]!, 'steh', eigen?.face);
};

/** Wohin es gerade geht, in Worten der Fährfrau */
const UNTERWEGS: Readonly<Record<Halt, string>> = { insel: 'fährt hinüber zum Leuchtturm. Die Suppe fährt mit', vorlaeufig: 'fährt nach Vorläufig. Dort winkt immer einer', hafen: 'fährt heim, den langen Weg. Im Westen ist es so schön leer' };
/** Swantjes Weg durchs Boot, vom Heck zum Bug: Ruder, über die Bank, zwischen den Bänken, über die Bank, Bug */
const GANG: readonly V[] = [RUDER.at, [-0.72, 0.62, -0.75], [-0.6, 0.2, 0.15], [-0.6, 0.62, 1.05], BUG.at];
/** So lange vor dem Ablegen steht sie am Ruder, in Weltstunden */
const KLAR = 0.12;
/** Fährt nach dem Fahrplan. Liegt das Boot im Hafen, wird geputzt, gesessen und bei Nebel gesungen. Feierabend ist nur im Hafen. */
export function* faehrdienst(p: Person, a: Acting): Script {
  const w = a.world, P = w.people, nebel = (): boolean => w.weather.kind === 'nebel', imHafen = (): boolean => liegt(w.hour) === 'hafen';
  const klar = (): boolean => ABFAHRTEN.some((h) => w.hour >= h - KLAR && w.hour < h);
  let wo = imHafen() && !klar() ? 4 : 0;
  const geh = function* (hin: number): Script {
    for (const s = Math.sign(hin - wo); wo !== hin; ) yield* gleite(P, p, [punkt(w, GANG[(wo += s)]!)], 1.1);
  };
  if (!imHafen()) p.alpha = 0;
  else if (!eingesetzt(p)) {
    yield* einsteigen(P, p, 'hafen', { at: GANG[2]!, ry: 0 });
    const hin = wo;
    wo = 2;
    yield* geh(hin);
  }
  while (!imHafen() || klar() || !a.over(p)) {
    const nass = nebel();
    if (!imHafen()) {
      const { nach, halt } = stand(w.hour);
      p.note = nass ? 'singt gegen den Nebel an. Der Nebel bleibt, aber er hört zu' : halt === 'insel' ? 'reicht den Suppentopf hinüber' : halt ? 'hält das Boot fest, bis alle sitzen' : UNTERWEGS[nach];
      yield* anBord(P, p, RUDER, nass ? 'singt' : halt ? 'wink' : 'arbeit', () => stand(w.hour).nach !== nach || liegt(w.hour) !== halt || nebel() !== nass);
      continue;
    }
    if (klar()) {
      p.note = 'läutet und ruft: Alles an Bord';
      yield* geh(0);
      yield* anBord(P, p, RUDER, 'wink', () => !imHafen() || !klar());
      continue;
    }
    const sitzt = !nass && p.circle.visit() < 0.45, bis = w.time + p.circle.visit.range(14, 26);
    p.note = nass ? 'singt gegen den Nebel an. Der Nebel bleibt, aber er hört zu' : sitzt ? 'macht Pause vom Ablegen' : p.circle.visit() < 0.5 ? 'putzt die Bootslaterne. Quast soll sie sehen' : 'macht das Boot klar. Gleich geht es wirklich los';
    yield* geh(sitzt ? 1 : 4);
    yield* anBord(P, p, sitzt ? BANK.links : BUG, nass ? 'singt' : sitzt ? 'sitz' : 'arbeit', () => !imHafen() || klar() || a.over(p) || nebel() !== nass || w.time >= bis);
  }
  yield* geh(2);
  yield* aussteigen(P, p, 'hafen', { at: GANG[2]!, ry: 0 });
}
