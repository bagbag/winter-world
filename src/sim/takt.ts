import { clamp, makeRng, type Rng } from '../core/math.ts';
import type { XZ } from '../core/path.ts';
import { AUFTRITTE } from '../regions/klemmenau/katzenwarte/auftritte.ts';
import { dabei } from '../regions/dabei.ts';
import { quarterAt, quarterOf } from '../world/layout.ts';
import { REGIONS } from '../world/table/regions.ts';
import { wartetWer } from './katzengang.ts';
import { receivers } from './parcels.ts';
import type { World } from './world.ts';

/** Etwas Besonderes. Von selbst kommt höchstens eines zur Zeit, von Hand auch mehreres. */
type Moment = {
  /** Kommt frühestens nach so vielen Sekunden wieder, sonst nach `PAUSE` */
  readonly pause?: number;
  /** Kommt frühestens so viele Sekunden nach dem Ankommen */
  readonly ab?: number;
  readonly katze?: true;
  /** Eine echte Seltenheit: `pause` gilt streng. Ist sie fällig, wartet sie auf ihren guten Augenblick und geht dann allem anderen vor. */
  readonly selten?: true;
  /** Ginge es jetzt, nur noch nicht im schönsten Augenblick? */
  readonly bald?: (w: World) => boolean;
  /** Wo es jetzt geschehen könnte, sonst null */
  readonly ort: (w: World) => XZ | null;
  /** Löst es aus. Was ohnehin gerade beginnt, bekommt nur den Platz im Takt. */
  readonly los: (w: World) => boolean;
  /** Läuft gerade, auch wenn es von selbst oder durch einen Knopf kam */
  readonly läuft: (w: World) => boolean;
};

const zwischen = (w: World, a: number, b: number): boolean => (a < b ? w.hour >= a && w.hour < b : w.hour >= a || w.hour < b);
const nacht = (w: World): boolean => w.daylight < 0.08;
const abstand = (w: World, [x, z]: XZ): number => Math.hypot(x - w.viewer.fx, z - w.viewer.fz);
const nächster = <T extends { readonly at: XZ }>(w: World, l: readonly T[]): T | undefined => l.reduce<T | undefined>((a, b) => (a && abstand(w, a.at) <= abstand(w, b.at) ? a : b), undefined);

/** Gegenden mit eigenem Stromkasten, in der Mitte ihrer Fläche */
const gegenden = REGIONS.filter((r) => r.key !== 'stadt').map(({ key, bounds: b }) => ({ q: quarterOf(key), at: [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2] as const }));
const kurzschluss = (w: World) => nächster(w, gegenden.filter((g) => w.power.mayShort(g.q)));

/** Stadtviertel und die Häuser darin, die Päckchen bekommen */
const viertel = [...new Set(receivers.map((h) => quarterAt(h.x, h.z)))].map((q) => {
  const l = receivers.filter((h) => quarterAt(h.x, h.z) === q);
  return { q, ids: l.map((h) => h.id), at: [l.reduce((s, h) => s + h.x, 0) / l.length, l.reduce((s, h) => s + h.z, 0) / l.length] as const };
});
const fertig = (w: World) => nächster(w, viertel.filter((v) => !w.events.gefeiert.has(v.q) && v.ids.every((id) => w.parcels.delivered.has(id))));

/** Stromausfall, Sturm oder der Weihnachtsmann: Dann schaltet sie nichts aus und geht nirgends spazieren. */
const andererTrubel = (w: World): boolean => w.power.out || w.power.failed.some(Boolean) || w.weather.kind === 'sturm' || w.events.t.schlitten! >= 0 || w.events.t.feuerwerk! >= 0;
const spazierwetter = (w: World): boolean => zwischen(w, 7.5, 15.5) && !andererTrubel(w);
/** So lange brennen die Lichter am Rad. Von selbst kommt sie nur, solange noch Leute dort sind. */
export const RADLICHT = 23.5;
export const tappZiel = (w: World, bis = 19.5): 'rad' | 'turm' | null => (dabei(w, 'klemmenau/katzenwarte:ausguck') && w.daylight < 0.4 ? 'turm' : zwischen(w, 8.8, bis) ? 'rad' : null);
/** Fällig war es schon vor `lang` Sekunden: Dann auch ohne den schönsten Augenblick. */
const überfällig = (w: World, n: 'tischgang', lang: number): boolean => { const k = w.events.takt; return !!k && k.wartetSeit(n) > lang; };

const FABRIK: XZ = [-78, 60];
export const MOMENTE = {
  polarlicht: {
    ort: (w) => (nacht(w) && (w.weather.cloud < 0.4 || w.weather.auto) ? [0, -200] : null),
    los: (w) => {
      // Es reißt auf, während das Licht heraufzieht.
      if (w.weather.auto) w.weather.set('klar', 100);
      return w.events.trigger('polarlicht');
    },
    läuft: (w) => w.events.t.polarlicht! >= 0,
  },
  sternregen: {
    ort: (w) => (zwischen(w, 22, 5.6) && (w.weather.cloud < 0.4 || w.weather.auto) ? [0, -200] : null),
    los: (w) => {
      if (w.weather.auto) w.weather.set('klar', 70);
      return w.events.regnet();
    },
    läuft: (w) => w.events.regen !== null,
  },
  laternen: { ort: (w) => (zwischen(w, 16.4, 20) ? [-22, -11] : null), los: (w) => w.events.trigger('laternen'), läuft: (w) => w.events.procession },
  nebel: { ort: (w) => (w.weather.auto && zwischen(w, 4.5, 8.5) ? [-12, 5] : null), los: (w) => w.events.trigger('nebel'), läuft: (w) => w.weather.kind === 'nebel' },
  fest: {
    ort: (w) => (zwischen(w, 16.8, 23.5) ? (fertig(w)?.at ?? null) : null),
    los: (w) => {
      const v = fertig(w);
      return v !== undefined && w.events.feiert(v.q, v.at);
    },
    läuft: (w) => w.events.fest !== null,
  },
  kurzschluss: {
    ort: (w) => (nacht(w) ? (kurzschluss(w)?.at ?? null) : null),
    los: (w) => {
      const g = kurzschluss(w);
      return g !== undefined && w.power.short(g.q);
    },
    läuft: (w) => !w.power.out && gegenden.some((g) => w.power.failed[g.q]),
  },
  // Den Kreisel sieht nur, wer nah genug an der Fabrik ist.
  kreisel: { ort: (w) => (w.viewer.dist < 150 && abstand(w, FABRIK) < 60 && zwischen(w, 7, 19) ? FABRIK : null), los: (w) => w.workshop.kreiselAnstossen(), läuft: (w) => w.workshop.topRun >= 0 },
  fuchs: { ort: (w) => (w.people.fox.visible && w.people.fox.hold !== 'wurst' ? [w.people.fox.x, w.people.fox.z] : null), los: () => true, läuft: (w) => w.people.fox.visible && w.people.fox.hold === 'wurst' },
  konzert: { ort: (w) => (w.market.music ? [-12, 5] : null), los: () => true, läuft: () => false },
  // Der Ballon muss unterwegs sein und noch eine Weile oben bleiben.
  mütze: { ort: (w) => (zwischen(w, 9.6, 13.4) ? [-12, 5] : null), los: (w) => w.events.spielt('mütze'), läuft: (w) => w.events.szenen.has('mütze') },
  schneeball: { ort: (w) => (zwischen(w, 7.5, 16) ? [-60, -140] : null), los: (w) => w.events.spielt('schneeball'), läuft: (w) => w.events.szenen.has('schneeball') },
  blase: { ort: (w) => (zwischen(w, 8.5, 15.8) ? [20, 5] : null), los: (w) => w.events.spielt('blase'), läuft: (w) => w.events.szenen.has('blase') },
  flieger: { ort: (w) => (zwischen(w, 7.8, 16) ? [-60, -40] : null), los: (w) => w.events.spielt('flieger'), läuft: (w) => w.events.szenen.has('flieger') },
  hintenherum: { katze: true, ort: () => [-120, -240], los: (w) => w.events.zeigt('hintenherum'), läuft: (w) => w.events.auftritt?.was === 'hintenherum' },
  augen: { katze: true, ort: (w) => (nacht(w) ? [60, -200] : null), los: (w) => w.events.zeigt('augen'), läuft: (w) => w.events.auftritt?.was === 'augen' },
  keks: { katze: true, ort: () => [36, 200], los: (w) => w.events.zeigt('keks'), läuft: (w) => w.events.auftritt?.was === 'keks' },
  pfote: { katze: true, ort: (w) => (nacht(w) ? null : [74, 200]), los: (w) => w.events.zeigt('pfote'), läuft: (w) => w.events.auftritt?.was === 'pfote' },
  ohren: { katze: true, ort: (w) => (nacht(w) ? null : [-330, -60]), los: (w) => w.events.zeigt('ohren'), läuft: (w) => w.events.auftritt?.was === 'ohren' },
  // Sie braucht einen Ballon in der Luft.
  ballon: { katze: true, ort: (w) => (zwischen(w, 9.5, 15.5) ? [-330, -60] : null), los: (w) => w.events.zeigt('ballon'), läuft: (w) => w.events.auftritt?.was === 'ballon' },
  besuch: { katze: true, pause: 1200, ort: (w) => (zwischen(w, 17, 22) ? [186, 0] : null), los: (w) => w.events.trigger('katze'), läuft: (w) => w.events.t.katze! >= 0 },
  // Einmal quer über den Tisch. Schöner, wenn dabei ein Zug und ein Auto auf sie warten.
  tischgang: { katze: true, selten: true, ab: 700, pause: 2900, bald: (w) => spazierwetter(w), ort: (w) => (spazierwetter(w) && (wartetWer(w) || überfällig(w, 'tischgang', 400)) ? [250, 120] : null), los: (w) => w.events.zeigt('tischgang'), läuft: (w) => w.events.auftritt?.was === 'tischgang' },
  // Tapp, eines von beiden: das Rad bei Tag, das Turmlicht, wenn der Katzenwart oben ist und man es leuchten sieht.
  tapp: { katze: true, selten: true, ab: 400, pause: 1400, ort: (w) => (andererTrubel(w) ? null : tappZiel(w) === 'turm' ? [355, 15] : tappZiel(w) === 'rad' ? [308, 136] : null), los: (w) => { const z = tappZiel(w, RADLICHT); return z !== null && w.events.zeigt(z); }, läuft: (w) => w.events.auftritt?.was === 'rad' || w.events.auftritt?.was === 'turm' },
  // Einmal in vielen Stunden wartet der Zug auf Herrn Eilig.
  wunder: {
    ab: 3600, pause: 14400,
    ort: (w) => (zwischen(w, 6, 21) && !w.people.grace && !w.power.out ? [-12, 45] : null),
    los: (w) => (w.people.grace = true),
    läuft: () => false,
  },
} as const satisfies Record<string, Moment>;
export type MomentName = keyof typeof MOMENTE;
const NAMEN = Object.keys(MOMENTE) as MomentName[];
const moment = (n: MomentName): Moment => MOMENTE[n];

/** Sekunden bis zum ersten Moment nach dem Ankommen und danach von einem Beginn zum nächsten */
const ERSTER = [60, 90] as const, ABSTAND = [150, 200] as const;
/** Zuerst kommt die Katze hintenherum. Schaut die Kamera woanders hin, wartet der Takt bis hierhin auf sie. */
const GEDULD = 150;
/** So lange lässt etwas Seltenes, das auf seinen Augenblick lauert, den Takt höchstens warten. */
const LAUERT = 60;
/** Nach etwas Selbstgestartetem genügt ein Atemzug. */
const HANDRUHE = 12;
/** So lange bleibt es nach etwas Großem mindestens ruhig. */
const RUHE = 45;
/** Seine Runde dauert den halben Abend. Nur ihr Anfang, in s, hat die Bühne für sich. */
const VORTRITT = 26;
/** Dasselbe erst nach einer halben Stunde wieder; ist sonst nichts möglich, nach einer Viertelstunde. */
const PAUSE = 1800, KURZ = 900;
/** So lange ohne Katze, dann ist sie die Nächste, notfalls noch einmal auf demselben Weg: Man soll sie jede Viertelstunde sehen. */
const KATZENLOS = 540;
/** So lange nach einer Katze kommt zuerst etwas anderes, damit sie etwas Besonderes bleibt. */
const KATZENPAUSE = 420;

/** Liegt der Punkt im Blick? Grob, ohne Verdeckung: Die Simulation kennt nur Ort und Ziel der Kamera. */
function imBlick({ x, y, z, fx, fz }: World['viewer'], [px, py, pz]: readonly [number, number, number]): boolean {
  const ax = fx - x, ay = -y, az = fz - z, bx = px - x, by = py - y, bz = pz - z;
  return (ax * bx + ay * by + az * bz) / (Math.hypot(ax, ay, az) * Math.hypot(bx, by, bz) || 1) > Math.cos(0.42);
}

/**
 * Der Taktgeber der eigenen Welt: Etwa alle drei Minuten Echtzeit geschieht etwas Besonderes, am liebsten dort, wo man hinschaut.
 * Er zählt erst, wenn jemand schaut. Filmwelten haben keinen, dort geschieht nichts ungebeten.
 */
export class Takt {
  /** Beginn des letzten Mals in `w.time` */
  readonly zuletzt = new Map<MomentName, number>();
  /** Sekunden bis zum nächsten */
  private rest = 0;
  private da = 0;
  private erster = true;
  private letzter = 0;
  private rng: Rng | null = null;
  private readonly w: World;

  constructor(w: World) {
    this.w = w;
  }
  step(dt: number): void {
    const { w } = this;
    if (!w.viewer.present) return;
    if (!this.rng) {
      // Wer jeden Abend vorbeischaut, soll nicht jedes Mal dasselbe sehen.
      this.rng = makeRng(Math.floor(w.stamp * 60));
      this.rest = this.rng.range(...ERSTER);
    }
    this.da += dt;
    this.rest -= dt;
    // Was ein Kind selbst startet, zählt nicht mit. Der Zufall wartet nur, bis es vorbei ist.
    if (this.vonHand.length) {
      this.vonHand = this.vonHand.filter((läuft) => läuft(w));
      if (this.vonHand.length) return;
      this.rest = Math.max(this.rest, HANDRUHE);
    }
    let los = false;
    for (const n of NAMEN) if (moment(n).läuft(w)) {
      los = true;
      this.zuletzt.set(n, Math.max(w.time - 60, this.zuletzt.get(n) ?? -Infinity));
    }
    if (los || w.power.out || w.weather.kind === 'sturm' || w.events.t.feuerwerk! >= 0 || (w.events.t.schlitten! >= 0 && w.events.t.schlitten! < VORTRITT)) this.rest = Math.max(this.rest, RUHE);
    // Seltenes darf früher als der Takt, aber nicht gleich nach dem Letzten. Fehlt nur noch sein schönster Augenblick, wartet das Übrige kurz.
    if (!los && !this.erster && this.katzenlos > RUHE * 2 && w.time - this.letzter >= ABSTAND[0]) {
      const fällig = NAMEN.filter((n) => moment(n).selten && this.wartetSeit(n) >= 0), rar = fällig.find((n) => moment(n).ort(w));
      if (rar && moment(rar).los(w)) return this.begann(rar);
      if (this.rest > -LAUERT && fällig.some((n) => moment(n).bald?.(w))) return;
    }
    if (this.rest > 0) return;
    const gruß = this.erster && imBlick(w.viewer, AUFTRITTE.hintenherum.kopf(AUFTRITTE.hintenherum.halt));
    if (this.erster && !gruß && this.da < GEDULD) return;
    const n = gruß ? 'hintenherum' : this.wahl(this.rng);
    if (n && moment(n).los(w)) {
      this.erster = false;
      this.begann(n);
    } else this.rest = 5;
  }
  private begann(n: MomentName): void {
    this.zuletzt.set(n, this.w.time);
    this.letzter = this.w.time;
    this.rest = this.rng!.range(...ABSTAND);
    this.w.emit('moment', NAMEN.indexOf(n));
  }
  /** Seit so vielen Sekunden dürfte es wieder, negativ davor. Nach dem Ankommen zählt `ab`. */
  wartetSeit(n: MomentName): number {
    const { ab = 0, pause = PAUSE } = moment(n);
    return Math.min(this.da - ab, this.her(n) - pause);
  }
  /** Läuft das, was jemand von Hand gestartet hat, noch? Auch mehreres zugleich */
  private vonHand: ((w: World) => boolean)[] = [];
  selbstGestartet(läuft: (w: World) => boolean): void {
    this.vonHand.push(läuft);
  }
  private her(n: MomentName): number {
    return this.w.time - (this.zuletzt.get(n) ?? -Infinity);
  }
  private wahl(rng: Rng): MomentName | null {
    const { w } = this, weite = Math.max(120, w.viewer.dist);
    const geht = NAMEN.flatMap((n) => {
      const m = moment(n);
      if (m.selten) return [];
      const at = this.da >= (m.ab ?? 0) ? m.ort(w) : null, her = this.her(n), pause = m.pause ?? PAUSE;
      // Nah am Blick zuerst, lange nicht Gesehenes vor Bekanntem.
      return at && her >= Math.min(pause, m.katze ? KATZENLOS : KURZ) ? [{ n, m, her, reif: her >= pause, wert: 1 / (1 + abstand(w, at) / weite) + clamp(her / (4 * PAUSE)) * 0.5 + rng() * 0.45 }] : [];
    });
    const beste = (l: typeof geht): MomentName | null => l.reduce<(typeof geht)[number] | null>((a, b) => (a && a.wert >= b.wert ? a : b), null)?.n ?? null;
    const frisch = this.katzenlos < KATZENPAUSE, andere = (l: typeof geht) => (frisch ? beste(l.filter((g) => !g.m.katze)) : null);
    const reif = geht.filter((g) => g.reif), wieder = geht.filter((g) => !g.m.pause && g.her >= KURZ), katzen = (l: typeof geht) => (this.katzenlos >= KATZENLOS ? beste(l.filter((g) => g.m.katze)) : null);
    return katzen(reif) ?? katzen(geht) ?? andere(reif) ?? beste(reif) ?? beste(wieder);
  }
  /** Sekunden seit der letzten Katze, höchstens seit dem Ankommen */
  private get katzenlos(): number {
    return Math.min(this.da, ...NAMEN.filter((n) => moment(n).katze).map((n) => this.her(n)));
  }
  /** Sekunden seit dem letzten Mal */
  save(): Record<string, number> {
    return Object.fromEntries([...this.zuletzt].map(([n, t]) => [n, Math.round(this.w.time - t)]));
  }
  /** `fort`: Sekunden seit dem Sichern. Unbekanntes fällt weg. */
  load(raw: unknown, fort: number): void {
    if (typeof raw !== 'object' || raw === null) return;
    for (const n of NAMEN) {
      const her = (raw as Record<string, unknown>)[n];
      if (typeof her === 'number' && her >= 0) this.zuletzt.set(n, this.w.time - her - Math.max(0, fort));
    }
  }
}
