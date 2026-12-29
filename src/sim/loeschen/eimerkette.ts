import type { Spot } from '../../contract.ts';
import { angleDamp, clamp, lerp, smooth } from '../../core/math.ts';
import { floorAt } from '../../world/layout.ts';
import { hölzer } from '../../world/wald.ts';
import { zurStrecke } from '../holzplatz.ts';
import { gespanne } from '../holztausch.ts';
import type { Person } from '../people.ts';
import { herz, lage, spitze, trifft, verreist } from '../streichholz.ts';
import type { World } from '../world.ts';
import { flugzeit } from './bahn.ts';
import { obenFrei } from './luftraum.ts';
import type { Bühne, Mittel } from './mittel.ts';
import { begehbar, eilt, laufen, strömung, wegZu, type Lauf, type Strömung } from './wege.ts';

/**
 * Eimerkette. Acht Leute stehen im Zickzack zwischen einem Schneehaufen und dem Holz und reichen Eimer von Hand zu Hand. Alle nehmen mit rechts und geben
 * mit links: Weil sie einander gegenüberstehen, kommen sich voll und leer nicht in die Quere. Der Schnee schmilzt unterwegs, und wer oben auf dem Tritt
 * steht, schüttet das Wasser mit Schwung hinauf. Einmal weicht die Flamme aus und hüpft in den leeren Eimer. Alle reichen sie brav weiter,
 * bis der Letzte hineinschaut. Dann geht es wie bei einer heißen Kartoffel zurück, und sie wird samt Schwung auf ihr Holz geschüttet.
 *
 * Alles folgt einem Takt: Jeden Schlag tauscht jeder mit einem seiner Nachbarn, abwechselnd mit dem einen und dem anderen. Die beiden an den Enden
 * haben dabei jeden zweiten Schlag frei: zum Schütten und zum Schöpfen.
 */
/** Abstand vom Holz bis zum Ersten, zwischen zweien längs und quer: So reichen zwei Arme gerade zusammen. */
const VORN = 2.15, LÄNGS = 0.56, QUER = 0.54;
/** So viele stehen höchstens und mindestens in der Reihe, der Chef mitgezählt. */
const REIHE = 8, KURZ = 6;
/** So hoch steht der Chef und so hoch der Zweite auf dem Tritt. */
export const TRITT = [0.6, 0.3] as const;
/** Höhe des Henkels über den Füßen: vor dem Bauch und beim Übergeben; und so weit vom Bauch weg */
const BAUCH = 0.57, ÜBERGABE = 0.63, VOR = 0.27, SEIT = 0.14;
/** Dauer eines Schlags in Sekunden: am Anfang, wenn es eilt, und mit der Flamme im Eimer */
const TAKT = 0.82, FLINK = 0.7, HEISS = 0.52;
/** In diesem Teil eines Schlags sind beim Tausch beide Hände am Henkel, und dann wechselt er. */
const FASST = 0.35, LÄSST = 0.52, TAUSCHT = 0.44;
/** Wann im Schlag geschüttet und geschöpft wird, und wo der Schwung innehält, damit sie hineinhüpfen kann */
const SCHÜTTET = 0.47, SCHÖPFT = 0.48, HÄLT_HIN = 0.62, LUGT_BEI = 0.3;
/** So viel Kraft nimmt ein Eimer. */
const WUCHT = 0.32;
const DAUER = { stellt: 1.6, hüpft: 0.75, lugt: 2.1, erschrickt: 0.9, schwindelt: 3 } as const;
/** So lange wartet, wer schon da ist, auf den Rest. */
const WARTET = 9;

type Platz = { readonly x: number; readonly z: number; /** So hoch steht er über dem Boden. */ readonly hoch: number };
export type Inhalt = 'leer' | 'voll' | 'flamme';
type Glied = { readonly e: Person; inhalt: Inhalt; /** So viele Schläge ist der Schnee schon unterwegs. */ alter: number };
/** Wie jemand gerade zugreift: beide Hände in der Welt, wie weit sich der Oberkörper dreht und beugt, und wie sehr das gilt, 0…1 */
export type Griff = { readonly dreh: number; readonly neigt: number; readonly l: Spot; readonly r: Spot; /** Kopf: Nicken, und Drehung gegen den Oberkörper */ readonly nickt: number; readonly schaut: number; readonly wie: number };
export type Eimer = {
  readonly inhalt: Inhalt; /** 0 Schnee, 1 geschmolzen */ readonly schmilzt: number;
  /** Wer ihn hält, und womit: 0 rechts, 1 links, dazwischen mit beiden */ readonly wer: Person; readonly links: number;
  readonly dreh: number; readonly kipp: number;
  /** Abgestellt: wo sein Henkel dann ist, und wie sehr das gilt, 0…1 */ readonly steht: number; readonly ort: Spot;
};
/** Was man von der Eimerkette sieht */
export type Eimerbild = {
  readonly holz: number; readonly eimer: readonly Eimer[]; readonly griffe: readonly (readonly [Person, Griff])[];
  readonly haufen: { readonly x: number; readonly z: number; readonly groß: number };
  /** Der Tritt: wo er steht, wer ihn trägt, und wie weit er schon steht, 0…1 */ readonly tritt: { readonly von: Platz; readonly bis: Platz; readonly wer: Person | null; readonly steht: number; readonly da: number };
  /** Aus diesem Eimer kommt gerade Wasser. */ readonly gießt: number | null;
  /** Die Flamme auf Abwegen: in welchem Eimer; `hüpft` 0…1 dorthin oder zurück; seit wann sie einer entdeckt hat */
  readonly fährt: { readonly eimer: number; readonly hüpft: number; readonly zurück: boolean; readonly lugt: number | null; readonly entdeckt: boolean } | null;
  /** Seit wann sie wieder auf ihrem Holz sitzt und ihr schwindlig ist */ readonly schwindelt: number | null;
};
export type Eimerkette = Mittel & { readonly art: 'eimer'; readonly bild: (w: World, b: Bühne | null) => Eimerbild | null };

const boden = (p: Platz): number => floorAt(p.x, p.z) + p.hoch;
const dreht = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const richtung = (a: { readonly x: number; readonly z: number }, b: { readonly x: number; readonly z: number }): number => Math.atan2(b.x - a.x, b.z - a.z);
const misch = (a: Spot, b: Spot, u: number): Spot => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u) });

/** Wo `n` Leute stehen, vom Holz weg, und dahinter der Haufen. Quer im Bild, notfalls im Bogen. null: Hier ist kein Platz. */
export function aufstellung(w: World, i: number, n: number): Platz[] | null {
  const h = hölzer()[i]!, blick = richtung(h, w.viewer), imWeg = gespanne(w);
  let best: Platz[] | null = null, wert = Infinity;
  for (let k = 0; k < 40; k++) for (const krumm of [0, 0.09, -0.09, 0.18, -0.18]) for (const seite of [1, -1]) {
    const a = (k / 40) * Math.PI * 2, mitte = a + (krumm * n) / 3, v = Math.abs(Math.abs(dreht(mitte - blick)) - 1.4) + Math.abs(krumm) * 2 + (seite > 0 ? 0 : 0.01);
    if (v >= wert) continue;
    const l: Platz[] = [];
    let x = h.x + Math.sin(a) * VORN, z = h.z + Math.cos(a) * VORN, geht = true;
    for (let m = 0; m <= n && geht; m++) {
      const q = a + krumm * m, s = (m % 2 ? -0.5 : 0.5) * QUER * seite, p: Platz = { x: x + Math.cos(q) * s, z: z - Math.sin(q) * s, hoch: TRITT[m] ?? 0 };
      geht = begehbar(p.x, p.z) && imWeg.every((g) => zurStrecke(p.x, p.z, ...g) > 1.5) && (!m || Math.abs(floorAt(p.x, p.z) - floorAt(l[m - 1]!.x, l[m - 1]!.z)) < 0.17);
      l.push(p);
      x += Math.sin(q) * LÄNGS;
      z += Math.cos(q) * LÄNGS;
    }
    if (geht && obenFrei(w, [l[0]!.x, l[0]!.z], i)) [best, wert] = [l, v];
  }
  return best;
}

export function eimerkette(): Eimerkette {
  let akt: 'kommt' | 'stellt' | 'läuft' = 'kommt', seit = 0, holz = -1, plätze: Platz[] = [], ström: Strömung | null = null, läufe = new Map<Person, Lauf>();
  let reihe: Glied[] = [], platzVon = new Map<Person, number>(), da = new Set<Person>(), erster = Infinity, erwartet = 0, geschrieben = -1;
  /** Der Takt: Schläge seit dem Beginn. `ruht`: bis dahin steht er still. `aus`: Dieser hier setzt in diesem Schlag aus, und sein Nachbar mit ihm. */
  let takt = 0, ruht = -Infinity, aus = -1, eile = -Infinity;
  /** In diesem Schlag gießt der Erste, und der Letzte schöpft. */
  let gießt = false, schöpft = false;
  /** Eimer Wasser in der Luft: wann sie ankommen */
  let luft: number[] = [], lodert = false, treffer = 0, gegossen = -Infinity;
  /** Die Fahrt der Flamme: seit wann, ob sie entdeckt ist, wann sie zurückhüpft und wann sie wieder saß */
  let fahrt: { seit: number; entdeckt: number; lugt: number; zurück: number; vergebens: number } | null = null, war = false, saß = -Infinity;
  let hurra = 0, hieß = 0, ein = Infinity, tritt = -Infinity, haufen = 0, fertig = Infinity;

  const n = (): number => reihe.length, schlag = (): number => Math.floor(takt), teil = (): number => takt - schlag();
  /** Mit wem `k` in Schlag `b` zu tun hat: ein Nachbar, −1 das Holz, `n()` der Haufen */
  const mit = (k: number, b: number): number => ((k + b) % 2 === 0 ? k + 1 : k - 1);
  const ort = (k: number): { x: number; z: number } => (k < 0 ? hölzer()[holz]! : plätze[k]!);
  const wo = (): number => reihe.findIndex((g) => g.inhalt === 'flamme');
  const geht = (e: Person, k: number, dt: number, schnell = 0): boolean => {
    const p = plätze[k]!;
    let l = läufe.get(e);
    if (!l) {
      const nah = Math.hypot(e.x - p.x, e.z - p.z) < 2.2, weg = nah ? [] : (ström?.weg(e.x, e.z) ?? wegZu(e.x, e.z, [p.x, p.z], 1)).slice(0, -1);
      // Das letzte Stück geht er zu seinem eigenen Platz.
      while (weg.length > 1 && Math.hypot(weg.at(-1)![0] - p.x, weg.at(-1)![1] - p.z) < 1.3) weg.pop();
      läufe.set(e, (l = { pts: [...weg, [p.x, p.z]], i: 0 }));
    }
    const steht = laufen(e, l, dt, schnell || eilt(l) * 1.1), d = Math.hypot(e.x - p.x, e.z - p.z);
    // Auf den Tritt steigt er mit dem letzten Schritt.
    e.lift = akt === 'kommt' ? 0 : p.hoch * (1 - smooth(0.1, 0.6, d));
    return steht;
  };
  /** Die letzten Schritte geht er, von weiter weg rennt er. */
  const tempo = (e: Person, k: number): number => (Math.hypot(e.x - plätze[k]!.x, e.z - plätze[k]!.z) > 2.5 ? 0 : 2.6);
  /** Tempo eines Schlags gerade */
  const dauer = (w: World, kurz: boolean): number => (fahrt?.entdeckt ?? 0) > 0 ? HEISS : (kurz || war ? FLINK : TAKT) * (w.time - eile < 6 ? 0.68 : 1);
  const sagt = (w: World, was: string): void => w.emit(`eimer-${was}`, holz);
  /** Sie ist wieder auf ihrem Holz, oder die Reihe geht auseinander. */
  const daheim = (w: World): void => { fahrt = null; saß = w.time; };

  /** Ein Schlag beginnt. */
  function beginntSchlag(w: World): void {
    aus = -1;
    for (const g of reihe) if (g.inhalt === 'voll') g.alter++;
    const k = wo();
    // Entdeckt soll sie zurück zum Holz: Zum Haufen hin gibt sie jetzt keiner mehr weiter.
    if (k >= 0 && fahrt && fahrt.entdeckt > 0 && mit(k, schlag()) > k) aus = k;
    const vorn = reihe[0]!.inhalt;
    // Einmal gießt er noch auf das leere Holz. Dann merkt er, dass etwas nicht stimmt, und behält seinen vollen Eimer.
    gießt = mit(0, schlag()) < 0 && (vorn === 'flamme' || (vorn === 'voll' && (!fahrt || fahrt.vergebens < 1)));
    schöpft = mit(n() - 1, schlag()) === n() && reihe[n() - 1]!.inhalt === 'leer';
  }
  /** Was in diesem Schlag zwischen `a` und `b` geschieht */
  function geschieht(w: World, a: number, b: number, kurz: boolean): void {
    const s = schlag(), um = (t: number): boolean => a < t && b >= t, letzter = n() - 1;
    if (um(TAUSCHT)) {
      let klang = false;
      for (let k = 0; k < letzter; k++) if (mit(k, s) === k + 1 && k !== aus) {
        const p = reihe[k]!, q = reihe[k + 1]!;
        [p.inhalt, q.inhalt, p.alter, q.alter] = [q.inhalt, p.inhalt, q.alter, p.alter];
        klang = true;
      }
      if (klang) sagt(w, 'reicht');
    }
    if (schöpft && um(SCHÖPFT)) reihe[letzter]!.inhalt = 'voll', reihe[letzter]!.alter = 0, sagt(w, 'schöpft');
    if (mit(letzter, s) === n() && reihe[letzter]!.inhalt === 'flamme' && fahrt && !fahrt.entdeckt && um(LUGT_BEI)) {
      // Erst schaut er hinein, dann schaut sie heraus.
      fahrt.lugt = fahrt.entdeckt = w.time;
      aus = letzter;
      ruht = w.time + DAUER.lugt;
      sagt(w, 'lugt');
    }
    const chef = reihe[0]!;
    if (!gießt) return;
    if (um(SCHÜTTET) && chef.inhalt === 'flamme' && fahrt) {
      chef.inhalt = 'leer';
      fahrt.zurück = w.time;
      sagt(w, 'wirft');
    } else if (um(SCHÜTTET) && chef.inhalt === 'voll') {
      const p = plätze[0]!, k = herz(w, holz);
      chef.inhalt = 'leer';
      gegossen = w.time;
      luft.push(w.time + 0.08 + flugzeit({ x: p.x, y: boden(p) + 0.95, z: p.z }, k));
      if (fahrt) fahrt.vergebens++;
      sagt(w, 'schüttet');
    }
    // Der Schwung ist vorbei, der Eimer noch oben und leer: Hinein mit ihr!
    if (um(HÄLT_HIN) && !kurz && !war && !fahrt && lodert && treffer > 0 && !lage(w, holz).winzig) {
      fahrt = { seit: w.time, entdeckt: 0, lugt: Infinity, zurück: Infinity, vergebens: 0 };
      war = true;
      verreist(w, holz);
      chef.inhalt = 'flamme';
      ruht = w.time + DAUER.hüpft;
      sagt(w, 'hüpft');
    }
  }

  function läuft(w: World, dt: number, kurz: boolean): void {
    const l = lage(w, holz);
    if (l.lodert < 0.5) (lodert = true), (treffer = 0);
    luft = luft.filter((um) => {
      if (w.time < um) return true;
      if (!fahrt && l.stufe === 3) treffer++;
      trifft(w, holz, 'leute', WUCHT);
      return false;
    });
    if (fahrt) {
      verreist(w, holz);
      const p = plätze[0]!;
      if (w.time >= fahrt.zurück + flugzeit({ x: p.x, y: boden(p) + 0.95, z: p.z }, spitze(w, holz))) daheim(w), sagt(w, 'sitzt');
    }
    // Stellt sie sich müde, jubeln alle mit dem Eimer in der Hand. Dann lodert sie wieder auf.
    const pause = l.stelltSich || l.lodert < 0.7;
    if (l.stelltSich && !hurra) sagt(w, 'hurra');
    hurra = clamp(hurra + (l.stelltSich ? dt * 3 : -dt * 5));
    if (w.time < ruht) return;
    const t = Math.max(0.3, dauer(w, kurz));
    for (let rest = dt / t; rest > 0; ) {
      const u = teil(), v = Math.min(rest, 0.08, 1 - u);
      // Zum Jubeln und Erschrecken hält er erst inne, wenn jeder seinen Eimer vor dem Bauch hat.
      if (u === 0 && pause) return;
      if (u === 0) beginntSchlag(w);
      geschieht(w, u, u + v, kurz);
      takt = u + v > 1 - 1e-9 ? schlag() + 1 : takt + v;
      rest -= v;
      if (w.time < ruht) return;
    }
  }

  /** Fehlt plötzlich einer, rücken die anderen zusammen. */
  function rücktNach(w: World, leute: readonly Person[], chef: Person): void {
    const übrig = reihe.filter((g) => g.e === chef || leute.includes(g.e));
    if (übrig.length === n()) return;
    reihe = übrig;
    if (fahrt && wo() < 0) daheim(w);
    ordnet(w);
  }
  /** Weist jedem seinen Platz zu. Danach gehen alle dorthin. */
  function ordnet(w: World): void {
    plätze = plätze.slice(0, n() + 1);
    platzVon = new Map(reihe.map((g, k) => [g.e, k]));
    läufe = new Map();
    [akt, seit, takt, aus] = ['stellt', w.time, 0, -1];
  }

  /** Ausrichtung und Hände von `k` gerade */
  function griff(w: World, k: number, chefDreh: number, wie: number): { griff: Griff; links: number; kipp: number; dreh: number } {
    const g = reihe[k]!, p = plätze[k]!, s = schlag(), u = teil(), y = g.e.y, partner = mit(k, s), allein = partner < 0 || partner >= n();
    const vorher = s > 0 ? mit(k, s - 1) : partner, a = richtung(p, ort(vorher)), b = richtung(p, ort(partner)), dreh = a + dreht(b - a) * smooth(0, FASST * 0.85, u);
    const hoch = 0.4 * hurra + 0.05 * hurra * Math.sin(w.time * 9 + k), bauch = (seite: number, vor = VOR, h = BAUCH, quer = 0): Spot => ({ x: p.x + Math.sin(dreh) * vor + Math.cos(dreh) * (seite * 0.035 + quer), y: y + h + hoch, z: p.z + Math.cos(dreh) * vor - Math.sin(dreh) * (seite * 0.035 + quer) });
    let l = bauch(1), r = bauch(-1), links = 0.5, kipp = 0, neigt = 0.06 + 0.02 * Math.sin(w.time * 2 + k), nickt = 0.12, schaut = 0;
    if (!allein && aus !== k && aus !== partner && s >= 0 && akt === 'läuft') {
      const q = plätze[partner]!, m = { x: (p.x + q.x) / 2, y: (y + reihe[partner]!.e.y) / 2 + ÜBERGABE, z: (p.z + q.z) / 2 }, zu = smooth(0, FASST, u) * (1 - smooth(LÄSST, 0.88, u));
      const bei = (seite: number): Spot => ({ x: m.x + Math.cos(b) * SEIT * seite, y: m.y, z: m.z - Math.sin(b) * SEIT * seite });
      l = misch(l, bei(1), zu);
      r = misch(r, bei(-1), zu);
      // Den alten Eimer hält die Linke, den neuen nimmt die Rechte.
      links = u < TAUSCHT ? 0.5 + 0.5 * smooth(0, 0.14, u) : 0.5 * smooth(0.86, 1, u);
      // Wer höher steht, beugt sich hinunter.
      neigt += (0.2 + 0.7 * Math.max(0, y - m.y + ÜBERGABE)) * zu;
    } else if (partner < 0 && akt === 'läuft' && gießt) {
      // Ausholen neben der Hüfte, dann mit Schwung nach vorn hinauf. Der Eimer schwingt über den Henkel hinaus.
      const holt = smooth(0.05, 0.28, u) * (1 - smooth(0.3, 0.44, u)), wirft = smooth(0.32, SCHÜTTET, u) * (1 - smooth(0.68, 0.95, u));
      const wärts = lerp(lerp(VOR, 0.14, holt), 0.37, wirft), h = lerp(lerp(BAUCH, 0.44, holt), 0.8, wirft);
      l = bauch(1, wärts, h, -0.15 * holt);
      r = bauch(-1, wärts, h, -0.15 * holt);
      kipp = -0.55 * holt + 1.55 * wirft;
      neigt = -0.1 * holt + 0.16 * wirft;
      nickt = -0.25;
    } else if (partner >= n() && akt === 'läuft' && schöpft) {
      const taucht = smooth(0.05, 0.4, u) * (1 - smooth(0.55, 0.9, u));
      l = bauch(1, lerp(VOR, 0.42, taucht), lerp(BAUCH, 0.37, taucht));
      r = bauch(-1, lerp(VOR, 0.42, taucht), lerp(BAUCH, 0.37, taucht));
      kipp = 1.05 * taucht * (1 - smooth(0.42, 0.6, u));
      neigt = 0.06 + 0.68 * taucht;
      nickt = 0.2;
    } else if (g.inhalt === 'flamme' && fahrt && w.time - fahrt.lugt < DAUER.lugt) {
      // Er schaut hinein und fährt dann zurück. Der Eimer bleibt tief: So sieht man beide Gesichter.
      const t = w.time - fahrt.lugt, weg = smooth(0.95, 1.15, t);
      l = bauch(1, lerp(0.31, 0.28, weg), lerp(0.5, 0.45, weg));
      r = bauch(-1, lerp(0.31, 0.28, weg), lerp(0.5, 0.45, weg));
      neigt = lerp(0.1, -0.12, weg);
      nickt = lerp(0.4, 0.15, weg);
    }
    // Ist sie entdeckt, schauen alle zu ihr. Vorher merkt es keiner, nur der Chef sucht sie oben.
    const bei = wo(), auf = fahrt ? smooth(0, 0.35, w.time - (fahrt.lugt < Infinity ? fahrt.lugt + 0.6 : fahrt.entdeckt || Infinity)) : 0;
    if (auf && bei >= 0 && bei !== k) (schaut = auf * clamp(dreht(richtung(p, plätze[bei]!) - dreh), -1, 1)), (nickt = lerp(nickt, 0.1, auf));
    else if (fahrt && !auf && !k && w.time - fahrt.seit > DAUER.hüpft) nickt = -0.3;
    else if (hurra) nickt = lerp(nickt, -0.2, hurra);
    return { griff: { dreh: clamp(dreht(dreh - (k ? g.e.heading : chefDreh)), -1.2, 1.2), neigt, l, r, nickt, schaut, wie }, links, kipp, dreh };
  }

  /** Gesicht und Worte zu dem, was `k` gerade erlebt */
  function miene(w: World, e: Person, k: number): void {
    const l = lage(w, holz), bei = wo();
    e.pose = 'schau';
    e.speed = 0;
    e.rush = false;
    e.hold = '';
    e.mood = 'froh';
    if (l.stelltSich) return void ((e.mood = 'lacht'), (e.note = 'hebt den Eimer. Hurra, sie schläft!'));
    if (l.lodert < 1.4) return void ((e.mood = 'staunt'), (e.note = 'erschrickt. Sie hat nur so getan!'));
    if (fahrt && fahrt.entdeckt && fahrt.zurück === Infinity) return void ((e.mood = 'staunt'), (e.note = k === bei ? 'hat eine Flamme im Eimer. Heiß, heiß, heiß!' : k > bei ? 'schaut ihr nach. Die war eben noch bei mir!' : 'macht sich bereit. Schnell weiter damit!'));
    if (fahrt && fahrt.zurück < Infinity) return void ((e.mood = 'lacht'), (e.note = 'lacht. Einmal hin und zurück!'));
    if (fahrt && k === 0) return void ((e.mood = 'staunt'), (e.note = 'wundert sich. Wo ist sie denn hin?'));
    if (fahrt && k === bei) return void (e.note = 'reicht einen leeren Eimer weiter. Warm ist der!');
    e.note = k === 0 ? 'schüttet mit Schwung. Hau ruck!' : k === n() - 1 ? 'schöpft Schnee, einen Eimer nach dem anderen' : 'nimmt mit rechts und gibt mit links';
  }

  return {
    art: 'eimer', weit: true, geduld: 30, mindestens: KURZ - 1,
    // So viele, wie hier Platz haben
    get helfer() { return Math.max(KURZ, plätze.length - 1) - 1; },
    geht: (w, i) => aufstellung(w, i, KURZ) !== null,
    beginnt(w, { ziel }) {
      plätze = [];
      for (let k = REIHE; k >= KURZ && !plätze.length; k--) plätze = aufstellung(w, ziel, k) ?? [];
      const m = plätze[Math.floor(plätze.length / 2)] ?? hölzer()[ziel]!;
      ström = strömung([m.x, m.z]);
      [akt, seit, holz, reihe, platzVon, läufe, da, erster, erwartet] = ['kommt', w.time, ziel, [], new Map(), new Map(), new Set(), Infinity, 0];
      [gießt, schöpft, lodert] = [false, false, false];
      [takt, ruht, aus, eile, luft, treffer, gegossen, fahrt, war, saß, hurra, ein, tritt, haufen, fertig] = [0, -Infinity, -1, -Infinity, [], 0, -Infinity, null, false, -Infinity, 0, Infinity, -Infinity, 0, Infinity];
    },
    // Der Chef steht auf dem Tritt. Ganz passte die Reihe nur ins Bild, wenn alle winzig wären.
    aufbau: () => [...plätze.slice(0, 1), ...plätze.slice(0, 3)].map(({ x, z }) => [x, z]),
    bereit: () => akt !== 'kommt' || (da.size >= KURZ - 1 && (da.size >= erwartet || hieß - erster > WARTET)),
    chef(w, { ziel, kurz, chef: e, leute }, dt) {
      if (!plätze.length) return;
      if (akt === 'kommt') {
        // Wer jetzt da ist, bildet die Reihe. Vorn steht, wer den Tritt gebracht hat, hinten, wer schöpft.
        const wer = [...da].filter((o) => leute.includes(o)).sort((a, b) => platzVon.get(a)! - platzVon.get(b)!);
        reihe = [e, ...wer].map((o) => ({ e: o, inhalt: 'leer', alter: 0 }));
        ordnet(w);
        tritt = w.time;
        sagt(w, 'stellt');
      }
      rücktNach(w, leute, e);
      if (akt === 'stellt') {
        const steht = geht(e, 0, dt, tempo(e, 0));
        e.mood = 'froh';
        e.note = 'ruft: Alle in eine Reihe! Eimer hoch!';
        if (steht) (e.pose = 'schau'), (e.goal = richtung(plätze[0]!, plätze[1]!));
        haufen = Math.min(1, haufen + dt / 1.2);
        if (steht && w.time - seit > (kurz ? 1.2 : DAUER.stellt) && reihe.every((g) => { const p = plätze[platzVon.get(g.e)!]!; return Math.hypot(g.e.x - p.x, g.e.z - p.z) < 0.02; })) (akt = 'läuft'), (seit = w.time);
        return;
      }
      if (lage(w, ziel).stufe === 3) läuft(w, dt, kurz);
      miene(w, e, 0);
      // Er steht oben und dreht sich ganz: vom Zweiten zum Feuer und zurück.
      e.goal = e.heading = angleDamp(e.heading, richtung(plätze[0]!, ort(mit(0, takt && !teil() ? schlag() - 1 : schlag()))), 11, dt);
    },
    nachbar(w, { leute }, m, dt) {
      const e = leute[m]!;
      if (!plätze.length) return;
      [hieß, erwartet] = [w.time, leute.length];
      if (geschrieben !== w.time) (geschrieben = w.time), ström?.rechnet(1500);
      if (akt === 'kommt') {
        // Der Erste bringt den Tritt, der Zweite schöpft hinten, die anderen stellen sich dazwischen.
        const k = m === 0 ? 1 : m === 1 ? Math.max(KURZ, plätze.length - 1) - 1 : m;
        platzVon.set(e, k);
        e.hold = k === 1 ? 'tritt' : 'eimer';
        e.mood = 'froh';
        e.note = k === 1 ? 'bringt einen Tritt. Damit es hoch genug ist' : 'kommt mit einem Eimer gerannt';
        if (!läufe.has(e) && !ström?.rechnet(0) && Math.hypot(e.x - plätze[k]!.x, e.z - plätze[k]!.z) > 2.2) return;
        if (!geht(e, k, dt)) return;
        da.add(e);
        erster = Math.min(erster, w.time);
        e.pose = 'schau';
        e.goal = richtung(plätze[k]!, plätze[k - 1]!);
        return;
      }
      const k = platzVon.get(e);
      if (k === undefined || !reihe[k]) {
        // Wer zu spät kommt, schaut von hier aus zu.
        e.speed = 0;
        e.rush = false;
        e.pose = 'schau';
        e.note = 'ist zu spät. Die Reihe ist schon voll!';
        return;
      }
      if (akt === 'stellt') {
        const steht = geht(e, k, dt, tempo(e, k)), schippt = k === n() - 1;
        e.note = schippt ? 'schaufelt einen Haufen zusammen' : 'stellt sich in die Reihe';
        e.hold = schippt ? 'schaufel' : '';
        if (!steht) return;
        e.pose = schippt ? 'arbeit' : 'schau';
        e.goal = schippt ? richtung(plätze[k]!, plätze[k + 1]!) : mitten(k);
        return;
      }
      miene(w, e, k);
      e.goal = mitten(k);
    },
    panne: () => fahrt !== null,
    tipp(w, at) {
      if (akt !== 'läuft' || lage(w, holz).stufe !== 3) return null;
      const h = hölzer()[holz]!, nah = (p: { readonly x: number; readonly z: number }): boolean => Math.hypot(at.x - p.x, at.z - p.z) < 1.1;
      if (fahrt && !fahrt.entdeckt && (nah(h) || plätze.some(nah)) && w.time - fahrt.seit > DAUER.hüpft) {
        fahrt.entdeckt = w.time;
        ruht = Math.max(ruht, w.time + DAUER.erschrickt);
        sagt(w, 'entdeckt');
        return 'Da ist sie! Sie fährt im Eimer mit!';
      }
      if (!plätze.some(nah) || w.time - eile < 6) return null;
      eile = w.time;
      sagt(w, 'eilt');
      return fahrt?.entdeckt ? 'Heiß, heiß, heiß! Schnell weiter!' : 'Hau ruck! Jetzt geht es schneller!';
    },
    packtEin(w) {
      ein = w.time;
      if (fahrt) daheim(w);
      for (const [e, k] of platzVon) if (e.visible) (e.lift = 0), k && (e.hold = k === 1 ? 'tritt' : 'eimer');
    },
    bild(w, b) {
      if (!plätze.length || !platzVon.size) return null;
      const l = lage(w, holz), weg = w.time - ein, von = plätze[0]!, bis = plätze[1]!;
      const trägt = [...platzVon].find(([, k]) => k === 1)?.[0] ?? null, hält = trägt?.hold === 'tritt' && trägt.visible ? trägt : null;
      const ruhe = plätze[n()] ?? plätze.at(-1)!, leer: Eimerbild = { holz, eimer: [], griffe: [], haufen: { x: ruhe.x, z: ruhe.z, groß: haufen * (1 - smooth(0, 6, Math.max(0, weg))) }, tritt: { von, bis, wer: hält, steht: hält ? (weg >= 0 ? 1 - smooth(0, 0.4, weg) : 0) : smooth(0, 0.5, w.time - tritt), da: hält || weg < 0 ? 1 : 0 }, gießt: null, fährt: null, schwindelt: null };
      if (!b || weg >= 0) return weg > 6 && !hält ? null : leer;
      if (akt === 'kommt') return hält ? leer : null;
      // Ist sie müde, stellt jeder seinen Eimer neben sich ab.
      if (l.stufe !== 3) fertig = Math.min(fertig, w.time);
      const ab = w.time - fertig, t = w.time - seit, beginnt = akt === 'stellt', wie = beginnt ? smooth(0.7, 1.2, t) : 1 - smooth(0.6, 1, ab);
      // Der Erste holt seinen vom Tritt, der Letzte stellt ihn zum Schaufeln weg. Die anderen haben ihn schon in der Hand.
      const abgestellt = (k: number): number => (!beginnt ? smooth(0, 0.6, ab) : k === 0 ? 1 - smooth(1.1, 1.6, t) : k === n() - 1 ? smooth(0, 0.3, t) * (1 - smooth(1.1, 1.6, t)) : 0);
      const eimer: Eimer[] = [], griffe: [Person, Griff][] = [];
      reihe.forEach((g, k) => {
        const p = plätze[k]!, { griff: hand, links, kipp, dreh } = griff(w, k, g.e.heading, wie), a = dreh + 0.4, r = k < TRITT.length ? 0.26 : 0.36, steht = abgestellt(k), unten: Spot = { x: p.x + Math.sin(a) * r, y: boden(p) + 0.27, z: p.z + Math.cos(a) * r };
        // Zum Abstellen und Aufheben gehen die Hände mit hinunter.
        const bückt = (o: Spot): Spot => misch(o, unten, steht);
        if (Math.hypot(g.e.x - p.x, g.e.z - p.z) < 0.15 || akt === 'läuft') griffe.push([g.e, steht > 0 ? { ...hand, l: bückt(hand.l), r: bückt(hand.r), neigt: lerp(hand.neigt, 0.6, steht) } : hand]);
        eimer.push({ inhalt: ab > 0 ? 'leer' : g.inhalt, schmilzt: smooth(0.15, 0.85, g.alter / Math.max(1, n() - 1)), wer: g.e, links: beginnt ? 0.5 * smooth(0.85, 1, wie) : links, dreh, kipp, steht, ort: unten });
      });
      const hier = wo(), zurück = !!fahrt && fahrt.zurück < Infinity, flug = fahrt ? flugzeit({ x: von.x, y: boden(von) + 0.95, z: von.z }, spitze(w, holz)) : 1;
      return {
        ...leer, eimer, griffe, gießt: w.time - gegossen < 0.2 ? 0 : null,
        fährt: fahrt && l.stufe === 3 ? { eimer: zurück ? 0 : hier, hüpft: zurück ? clamp((w.time - fahrt.zurück) / flug) : clamp((w.time - fahrt.seit) / DAUER.hüpft), zurück, lugt: fahrt.lugt < Infinity ? w.time - fahrt.lugt : null, entdeckt: fahrt.entdeckt > 0 } : null,
        schwindelt: w.time - saß < DAUER.schwindelt && l.stufe === 3 ? w.time - saß : null,
      };
    },
  };
  /** Mitten zwischen seinen beiden Nachbarn: Dorthin zeigen die Füße. */
  function mitten(k: number): number {
    const a = richtung(plätze[k]!, plätze[k - 1]!), b = richtung(plätze[k]!, plätze[k + 1]!);
    return a + dreht(b - a) / 2;
  }
}
