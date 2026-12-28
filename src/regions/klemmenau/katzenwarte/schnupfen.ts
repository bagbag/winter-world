import { clamp, smooth } from '../../../core/math.ts';
import type { Anker, Lage } from '../../../sim/regie.ts';
import type { World } from '../../../sim/world.ts';
import { RAHMEN } from '../../../world/fundstuecke.ts';
import { TABLE } from '../../../world/table/regions.ts';
import type { V3 } from '../../model.ts';
import { HALTUNG, übergang, type Haltung, type Katzenstand } from './haltungen.ts';

/**
 * Die Katze hat Schnupfen (Folge „Hatschi!“). Im Film führt sie die Regie als Ding `katze`: Der Halt sagt, wo sie sitzt, `haltung`, was sie dort tut.
 * Alles Weitere folgt aus der Zeit seit Beginn der Station. Im Alltag kommt nichts davon vor.
 */
export const TUN = ['schaut', 'kitzelt', 'holt Luft mit Flocke', 'holt Luft', 'verkneift', 'niest', 'lauscht', 'schnäuzt', 'frei', 'schiebt', 'erschrickt'] as const;
export type Katzentun = (typeof TUN)[number];
/** Ihr Platz am vorderen Tischrand hinter dem Harzmeer, dem Nest der Maus gegenüber und neben dem Pinsel */
export const SÜDRAND: Lage = { x: 98, y: RAHMEN, z: TABLE.z1 + 8, ry: Math.PI };
/** Sekunden nach Beginn von „schnäuzt“: ab hier tutet sie, bis dahin hält sie das Tuch schon */
export const TRÖÖT = { ab: 3, bis: 5.2 } as const;
/** Sekunden nach Beginn von „niest“, bis der Wind losgeht */
export const NIESWIND = 0.05;
/** Sekunden, in denen die Pfote schiebt, und wie weit */
export const SCHUB = { ab: 1.3, bis: 2.4, weit: 3.6 } as const;

const { schauen, gähnen } = HALTUNG, still = [0, 0, 0] as const;
const kitzelt: Haltung = { ...schauen, dreh: [0.1, 0, 0.04], miene: [0.08, 0, 0, 0.1], sonst: still };
const haaa: Haltung = { ...gähnen, dreh: [-0.36, 0, 0.03] };
const nies: Haltung = { ...schauen, rücken: [0, 5, -17.5], brust: [0, 11, -9], kopf: [0, 18, 2], dreh: [0.3, 0, 0.05], miene: [1, 0.62, 0, 1], sonst: still };
const zurück: Haltung = { ...schauen, brust: [0, 12.6, -13], kopf: [0, 22.6, -8.6], dreh: [-0.1, 0, 0.05], miene: [0, 0.42, 0, 0.5], sonst: still };

/** Eine Pfote fest auf der Nase, das Maul zu: Es soll noch nicht heraus. */
const nichtJetzt = (): Haltung => {
  const h = { kopf: [0, 20, -5], dreh: [0.1, 0, 0.06] } as const;
  return { ...schauen, ...h, brust: [0, 11.8, -11], pl: amKopf(h, [0.7, -3, 8]), pd: [-1.35, -1.2, 0, -0.08], miene: [0, 0, 0, 0.75], sonst: still };
};

/** Punkt am Kopf von ihr aus, wie ihn `Katze` setzt: gedreht um Y, X, Z */
const amKopf = ({ kopf, dreh: [nick, gier, neig] }: Pick<Haltung, 'kopf' | 'dreh'>, [x, y, z]: V3): V3 => {
  const u = x * Math.cos(neig) - y * Math.sin(neig), v = x * Math.sin(neig) + y * Math.cos(neig);
  const h = v * Math.cos(nick) - z * Math.sin(nick), w = v * Math.sin(nick) + z * Math.cos(nick);
  return [kopf[0] + u * Math.cos(gier) + w * Math.sin(gier), kopf[1] + h, kopf[2] - u * Math.sin(gier) + w * Math.cos(gier)];
};
/** Beide Pfoten halten das Tuch vor der Nase, Ballen zueinander. `luft` und `tut` von 0 bis 1 */
function hält(luft: number, tut: number): Haltung {
  const h = { kopf: [0, 19.6 - tut * 0.5 + luft * 0.9, -4.2 + tut * 0.5 - luft * 0.4], dreh: [0.16 + tut * 0.1 - luft * 0.22, 0, 0] } as const satisfies Partial<Haltung>, auf = luft * 0.2;
  const pfote = (s: number): V3 => amKopf(h, [s * (3.1 + auf), -2.2 - auf * 0.6, 7.4 + auf * 0.4]);
  return { ...schauen, ...h, brust: [0, 11.6, -10.4], pl: pfote(1), pr: pfote(-1), pd: [-1.3, -1.05, -1.3, 1.05], miene: [Math.max(tut, luft * 0.35), 0, 0, tut * 0.7], sonst: still };
}

/** `halt` 0…1: Pfoten am Tuch. `blas` 1 Trööööt, negativ: saugt es an. `staub`: Sekunden seit dem Nieser, sonst null */
export type Schnupfen = { readonly stand: Katzenstand; readonly flocke: boolean; readonly halt: number; readonly blas: number; readonly staub: number | null };
/** Wie sie `t` Sekunden nach Beginn aussieht. `ruhig`: weniger Wackeln */
export function schnupfen(tun: Katzentun, t: number, ruhig = false): Schnupfen {
  const wackeln = ruhig ? 0.25 : 1;
  const bild = (haltung: Haltung, k: Partial<Katzenstand> = {}, m: Partial<Omit<Schnupfen, 'stand'>> = {}): Schnupfen => ({ stand: { haltung, ort: [0, 0], weg: 0, blick: {}, schreck: 0, ...k }, flocke: false, halt: 0, blas: 0, staub: null, ...m });
  const blinzelt = (ab: number): number => smooth(ab, ab + 0.8, t) * (1 - smooth(ab + 1.7, ab + 2.7, t)), lid = (h: Haltung, zu: number): Haltung => ({ ...h, miene: [Math.max(h.miene[0], zu), h.miene[1], h.miene[2], h.miene[3]] });
  switch (tun) {
    case 'schaut': return bild(lid(kitzelt, smooth(0.13, 0, Math.abs(((t + 2) % 4.7) - 0.2))));
    // Erst merkt sie nichts, dann schielt sie auf die Flocke.
    case 'kitzelt': return bild(kitzelt, { schiel: smooth(0.6, 1.4, t) }, { flocke: true });
    case 'holt Luft mit Flocke': case 'holt Luft': {
      const h = übergang(kitzelt, haaa, t / 1.6), mit = +(tun !== 'holt Luft'), zittert = smooth(1, 2.6, t) * Math.sin(t * 26) * 0.02 * wackeln;
      return bild({ ...h, dreh: [h.dreh[0] - smooth(1.6, 3, t) * 0.1, h.dreh[1], h.dreh[2] + zittert] }, { schiel: mit * (1 - smooth(0, 0.4, t)) }, { flocke: !!mit });
    }
    // Hmpf! Die Augen quellen fast heraus, zweimal wäre es beinahe passiert.
    case 'verkneift': {
      const hmpf = (ab: number): number => smooth(ab, ab + 0.12, t) * (1 - smooth(ab + 0.45, ab + 0.7, t)), stoß = hmpf(1.5) + hmpf(2.5), h = übergang({ ...haaa, dreh: [haaa.dreh[0] - 0.1, haaa.dreh[1], haaa.dreh[2]] }, nichtJetzt(), t / 1.4), bebt = smooth(1.2, 2.6, t) * Math.sin(t * 30) * 0.022 * wackeln;
      const [x, y, z] = h.kopf, hoch = stoß * 0.9 * wackeln;
      return bild({ ...h, kopf: [x, y + hoch, z], pl: [h.pl[0], h.pl[1] + hoch, h.pl[2]], dreh: [h.dreh[0], h.dreh[1], h.dreh[2] + bebt] }, { schiel: smooth(0.5, 0.9, t), kneif: Math.min(1, stoß), ellbogen: 0.7 * smooth(0, 1.4, t) });
    }
    case 'niest': {
      const vorbei = smooth(0.9, 1.9, t), nach = Math.exp(-t * 4) * Math.sin(t * 22) * 0.08 * wackeln, h = vorbei > 0 ? übergang(nies, schauen, vorbei) : übergang({ ...haaa, dreh: [haaa.dreh[0] - 0.1, haaa.dreh[1], haaa.dreh[2]] }, nies, t / 0.16);
      return bild({ ...h, dreh: [h.dreh[0] + nach, h.dreh[1], h.dreh[2]] }, { kneif: smooth(0, 0.12, t) * (1 - smooth(0.85, 1, t)) }, { staub: t - NIESWIND });
    }
    // Das Tuch ist gelandet, sie rührt sich nicht.
    case 'lauscht': return bild({ ...hält(0, 0), pl: schauen.pl, pr: schauen.pr, pd: schauen.pd }, { schiel: 0.7 * smooth(0.3, 0.8, t) });
    case 'schnäuzt': {
      const da = smooth(0.2, 1.5, t), luft = smooth(2.1, 2.9, t) * (1 - smooth(2.9, 3.05, t)), tut = smooth(TRÖÖT.ab - 0.1, TRÖÖT.ab + 0.1, t) * (1 - smooth(TRÖÖT.bis - 0.2, TRÖÖT.bis + 0.3, t));
      const h = hält(luft, tut), rüttelt = tut * Math.sin(t * 34) * 0.06 * wackeln, p = da < 1 ? übergang({ ...h, pl: schauen.pl, pr: schauen.pr, pd: schauen.pd }, h, clamp((t - 0.2) / 1.3)) : h;
      return bild({ ...p, dreh: [p.dreh[0], p.dreh[1], p.dreh[2] + rüttelt], miene: [p.miene[0], 0, 0, clamp(p.miene[3] + rüttelt * 5)] }, { schiel: (1 - smooth(1.5, 2.1, t)) * 0.7, kneif: tut, ellbogen: 0.7 * da }, { halt: smooth(0.9, 1.6, t), blas: tut - luft * 0.35 });
    }
    // Die Pfoten sinken, sie atmet auf und blinzelt langsam.
    case 'frei': return bild(lid(übergang(hält(0, 0), { ...schauen, dreh: [-0.04, 0, 0.1], sonst: still }, t / 1.4), blinzelt(1.6)), { ellbogen: 0.7 * (1 - smooth(0, 1.2, t)) });
    // Etwas Leichtes über den Rand: hinschauen, mit einer Pfote anschieben, nachschauen.
    case 'schiebt': {
      const s = smooth(SCHUB.ab, SCHUB.bis, t), hin = smooth(0, 0.7, t) * (1 - smooth(SCHUB.bis + 0.2, SCHUB.bis + 1, t)), hebt = Math.sin(Math.PI * smooth(SCHUB.ab - 0.5, SCHUB.ab, t)) * 1.6;
      return bild({ ...schauen, dreh: [0.06 + hin * 0.34, hin * -0.12, hin * 0.08], pr: [schauen.pr[0], hebt + smooth(SCHUB.ab - 0.5, SCHUB.ab, t) * 1.1, schauen.pr[2] + s * SCHUB.weit], sonst: still });
    }
    // Hopst vor Schreck, ein kleines O im Gesicht. Dann merkt sie: Das war ja bloß die Maus.
    case 'erschrickt': {
      const hops = Math.sin(Math.PI * clamp(t / 0.5)) * 2.4 * (ruhig ? 0.3 : 1), ruhe = smooth(2, 3, t), h = übergang(übergang({ ...schauen, sonst: still }, zurück, t / 0.35), kitzelt, ruhe), auf = ([x, y, z]: V3): V3 => [x, y + hops, z];
      return bild({ ...h, rücken: auf(h.rücken), brust: auf(h.brust), kopf: auf(h.kopf), pl: auf(h.pl), pr: auf(h.pr) }, { schreck: smooth(0.05, 0.3, t) * (1 - ruhe) * (ruhig ? 0.3 : 1) });
    }
  }
}

const getan = (s: string): Katzentun => {
  const t = TUN.find((q) => q === s);
  if (!t) throw new RangeError(`Das tut die Katze nicht: „${s}“`);
  return t;
};
/** Was sie im Film gerade tut und wo. null: Die Regie führt sie nicht. */
export function katzeImFilm(w: World, ruhig = false): (Schnupfen & { readonly at: V3; readonly ry: number; readonly licht: readonly [x: number, z: number] }) | null {
  const l = w.regie.lage('katze');
  return l && { ...schnupfen(getan(l.haltung), w.time - l.seit, ruhig), at: [l.x, l.y, l.z], ry: l.ry, licht: [Math.sin(l.ry), Math.cos(l.ry)] };
}
/** Ihre Nase in Tischkoordinaten: Ziel für das Tuch. Ohne Atem und kleine Regungen; wer dort hängt, hängt am Kopf selbst (`Katze.nase`). */
export const katzennase: Anker = (w) => {
  const k = katzeImFilm(w), p = k ? k : { ...schnupfen('schaut', 0), at: [SÜDRAND.x, SÜDRAND.y, SÜDRAND.z] as V3, ry: SÜDRAND.ry }, [x, y, z] = amKopf(p.stand.haltung, NASE), c = Math.cos(p.ry), s = Math.sin(p.ry);
  return { x: p.at[0] + x * c + z * s, y: p.at[1] + y, z: p.at[2] - x * s + z * c, ry: p.ry };
};
/** Wo das Tuch am Kopf hängt */
export const NASE: V3 = [0, -1.2, 7];
