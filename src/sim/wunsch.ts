import type { ThingId } from '../contract.ts';
import { houses } from '../world/layout.ts';
import { griff } from './griffe.ts';
import type { Parcel } from './parcels.ts';
import { within } from './fabrikmass.ts';
import { EIN, LEGS, NIGHT, TOYS, type ToyKind } from './workshop.ts';
import type { World } from './world.ts';

export const RAD: ThingId = 'ding:wunschrad', FARBTOPF: ThingId = 'ding:farbtopf';
/** Regenbogen, damit jedes Kind seine Farbe findet */
export const FARBEN = [0, 0.075, 0.14, 0.35, 0.57, 0.76, 0.92] as const;

/** Hier kommt ein Brief in der Fabrik an. */
const brief = (): number => LEGS.findIndex((l) => l.id === 'rohr');
/** Sekunden nach der Ankunft: So bald geht die Tür auf, so lange bleibt das Kind auch nachts draußen. */
const FINDEN = 1.3, FREUDE = 75;
/** Sekunden von der Tür bis zum Geschenk */
const WEG = 1.5;

/** Etwas, das sich mit jedem Tipp um eins weiterdreht */
class Kranz {
  stelle = 0;
  /** Tipps, die schon eingerechnet sind */
  private mal = 0;
  readonly id: ThingId;
  readonly n: number;
  constructor(id: ThingId, n: number) {
    this.id = id;
    this.n = n;
  }
  /** Stelle nach dem jüngsten Tipp, auch bevor die Welt ihren nächsten Schritt macht */
  nach(w: World): number {
    return (this.stelle + Math.max(0, griff(w, this.id).mal - this.mal)) % this.n;
  }
  step(w: World): void {
    this.stelle = this.nach(w);
    this.mal = griff(w, this.id).mal;
  }
  ruht(w: World): boolean {
    return griff(w, this.id).mal === 0;
  }
}

/**
 * Mein Geschenk: Am Wunschrad sucht sich ein Kind Spielzeug und Farbe aus. Steht das Rad, fliegt der Brief los, und das Päckchen
 * trägt einen goldenen Stern bis zur Haustür. Ohne Tipp geschieht hier nichts, auch kein Zufall. Nichts davon wird gespeichert.
 */
export class Wunsch {
  private readonly w: World;
  private readonly rad = new Kranz(RAD, TOYS.length);
  private readonly topf = new Kranz(FARBTOPF, FARBEN.length);
  /** Gedreht, aber noch nicht abgeschickt */
  offen = false;
  /** Das Päckchen, solange es unterwegs ist, auch nach der Fabrik */
  gift: Parcel | null = null;
  /** „Päckchenreise“: das Päckchen, mit dem man reist oder zuletzt reiste. Eine abgebrochene Reise gibt Stern und Vorrang an die nächste ab. */
  reist: Parcel | null = null;
  /** Das jüngste Geschenk, das angekommen ist: Es sitzt vor seiner Tür. */
  daheim: { readonly house: number; readonly kind: ToyKind; readonly hue: number; readonly at: number } | null = null;
  /** 0 drinnen, 1 draußen: Ein Kind kommt aus der Tür und freut sich. Bei Nacht und Sturm nimmt es sein Geschenk mit hinein. */
  draußen = 0;

  constructor(w: World) {
    this.w = w;
  }
  get kind(): ToyKind {
    return TOYS[this.rad.nach(this.w)]!;
  }
  get hue(): number {
    return FARBEN[this.topf.nach(this.w)]!;
  }
  step(dt: number): void {
    const { w, daheim } = this;
    if (daheim) {
      const t = w.time - daheim.at, raus = t > FINDEN && (t < FREUDE || (within(w.hour, 7.5, 19) && w.weather.kind !== 'sturm'));
      this.draußen = Math.max(0, Math.min(1, this.draußen + (raus ? dt : -dt) / WEG));
    }
    if (!this.rad.ruht(w)) this.offen = true;
    this.rad.step(w);
    this.topf.step(w);
    if (this.offen && this.rad.ruht(w) && this.topf.ruht(w)) {
      this.gift = w.parcels.wish(this.kind, this.hue, brief());
      this.offen = !this.gift;
    }
  }
  /** Geschenk eines Kindes: mit Stern, und es geht überall vor */
  eigen(p: Parcel): boolean {
    return p === this.gift || p === this.reist;
  }
  /** „Päckchenreise“ ohne Wunschrad: ein neues Geschenk vom ersten Brief an. Eines vom Wunschrad reist daneben weiter und kommt auch an. null: Der Weg in die Fabrik ist gerade besetzt. */
  schick(kind: ToyKind, hue: number): Parcel | null {
    const p = this.w.parcels.wish(kind, hue, brief());
    if (!p) return null;
    if (!this.gift || this.gift === this.reist) this.gift = p;
    this.reist = p;
    return p;
  }
  /** Das Päckchen steht vor der Tür und wird aufgemacht. */
  ankunft(p: Parcel): void {
    if (!this.eigen(p)) return;
    if (p === this.gift) this.gift = null;
    if (p === this.reist) this.reist = null;
    this.daheim = { house: p.house, kind: p.kind, hue: p.hue, at: this.w.time };
    this.draußen = 0;
    this.w.chronicle.log('griff', this.meldung!, 5);
  }
  /** Das Geschenk ist gerade erst da, in dem Haus brennt Licht. */
  freut(house: number): boolean {
    return this.daheim?.house === house && this.w.time - this.daheim.at < FREUDE;
  }
  /** Haustür, die jetzt offen steht */
  get tür(): { readonly x: number; readonly z: number } | null {
    const { daheim: d, draußen: k } = this, h = d && houses[d.house]!;
    return h && k > 0 && (k < 1 || this.w.time - d.at < 30) ? { x: h.door[0], z: h.door[1] } : null;
  }
  /** Was angekommen ist, als Satz */
  get meldung(): string | null {
    const d = this.daheim;
    return d && `${houses[d.house]!.name}: Hier ist ${EIN_NEU[d.kind]} mit goldenem Stern angekommen.`;
  }
  /** Lage für die Kamera: das reisende Päckchen, nach der Ankunft noch kurz die Haustür */
  get ort(): { x: number; y: number; z: number } | null {
    const { gift, daheim: d, w } = this;
    if (gift) {
      const [x, y, z] = w.parcels.position(gift);
      return { x, y: y + 0.5, z };
    }
    if (!d || w.time - d.at > 20) return null;
    const h = houses[d.house]!;
    return { x: h.door[0], y: h.y + 0.6, z: h.door[1] };
  }
  /** Was das Geschenk gerade erlebt, als Satz; null, wenn keines unterwegs ist */
  get unterwegs(): string | null {
    const p = this.gift;
    if (!p) return null;
    switch (p.state) {
      case 'werk':
        if (within(this.w.hour, ...NIGHT)) return 'Die Wichtel schlafen. Morgen früh bauen sie an deinem Geschenk weiter.';
        return p.leg < LEGS.findIndex((l) => l.id === 'c1') ? 'Dein Wunsch ist angekommen und wird gerade gelesen. Folge dem goldenen Stern.'
          : p.leg < LEGS.findIndex((l) => l.id === 'a2') ? 'Dein Geschenk wird gerade gebaut. Folge dem goldenen Stern.' : 'Dein Geschenk wird gerade eingepackt. Folge dem goldenen Stern.';
      case 'beiseite': case 'schlitten':
        return 'Dein Geschenk fliegt heute mit dem Weihnachtsmann.';
      case 'band':
        return 'Dein Geschenk rollt gerade zum Päckchenzug.';
      case 'waggon':
        return 'Dein Geschenk fährt mit dem Päckchenzug.';
      case 'halle':
        return 'Dein Geschenk wartet am Bahnhof auf den Lieferwagen.';
      default:
        return `Dein Geschenk ist fast da. Es wohnt bald hier: ${houses[p.house]!.name}`;
    }
  }
}
const EIN_NEU: Record<ToyKind, string> = { teddy: 'ein Teddy', bahn: 'eine Eisenbahn', kreisel: 'ein Kreisel', haus: 'ein Puppenhaus', drachen: 'ein Drachen', steine: 'ein Turm Bauklötze', pferd: 'ein Schaukelpferd' };
/** Was das Rad gerade zeigt, als Satz */
export const gewuenscht = (k: ToyKind): string => `Du wünschst dir ${EIN[k]}.`;
