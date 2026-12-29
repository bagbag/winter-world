import type { ThingId } from '../../../contract.ts';
import { lerp, smooth } from '../../../core/math.ts';
import type { Tipp } from '../../../sim/griffe.ts';

/*
 * Der Tauchtopf: Wo ein Hölzchen seinen roten Kopf bekommt. Reine Rechnung ohne three, denn Bild, Ton und die Leute lesen dieselben Kurven.
 * Alles gilt vom Fuß des Masts aus, y über dem Boden. Eine Wäscheklammer am Arm hält das Holz und schwenkt es
 * von der Leistenschachtel (α −90°) über den Topf (0°) auf den Schlitten (90°).
 */
/** Rechts neben der Leistenschachtel, auf dem Boden des Werks (`WERK` in plan.ts, das hier mitliest) */
export const MAST = [-237.3, 0.6, 5] as const;
export const ARM = 2.15, HOCH = 6.5;
/** Mitte des Topfs, Halbmesser, Rand und Farbspiegel */
export const TOPF = { x: 0.25, z: 2.2, r: 1, rand: 0.95, spiegel: 0.82 } as const;
/** Kiste neben dem Topf: Hier stehen die Hölzchen aus der Säge an, bis sie an der Reihe sind. */
export const KISTE = { x: -0.85, z: 4, breit: 0.86, hoch: 0.5 } as const;
/** Oberkante der Leistenschachtel */
const SCHACHTEL = 2.8;

/* ------------------------------------------------------------------ Das große Holz */
/** Maße wie im Wald (`streichholz` in trees.ts): unteres Ende, Kopfspitze. Gefasst wird es bei `griff`, auf dem Schlitten liegt es bei `mitte` auf. */
export const HOLZ = { fuß: -0.35, spitze: 7.6, griff: 4.85, mitte: 2.9, dick: 0.46 } as const;
const GRAD = Math.PI / 180, PARK = { a: -45 * GRAD, y: 4.6 } as const;
/** Auf dem Schlitten: Höhe der Holzachse über seiner Mitte und wie steil der Kopf nach hinten ansteigt */
export const LAGE = { y: 0.93, steil: 0.08 } as const;
/** Sekunden: Holz ist gefasst, taucht ein, hängt zum Trocknen; danach beim Verladen: liegt auf, Arm wieder daheim */
export const FASST = 3.8, PLOPP = 7.15, HÄNGT = 9.4, LIEGT = 5.5, DAHEIM = 7.6;
/** Klammerhöhe beim Eintauchen, beim Trocknen, beim Schwenken über alles hinweg und beim Ablegen */
const TIEF = 2.9, TROCKEN = 3.8, ÜBER = 6.1, AUF = LAGE.y + (HOLZ.griff - HOLZ.mitte) * Math.sin(LAGE.steil);

export type Kran = {
  /** Schwenk des Arms und Höhe der Klammer */ readonly a: number; readonly y: number;
  /** Kippung des Holzes: 0 kopfüber, 90° waagerecht */ readonly kipp: number;
  /** Klammer offen 0…1 */ readonly auf: number;
  /** Um so viel steckt das Holz noch tiefer. null: kein Holz an der Klammer */ readonly schub: number | null;
  readonly rot: boolean;
};
/** `t`: Sekunden seit Beginn, `lädt`: Sekunden seit dem Verladen, sonst negativ */
export function kran(t: number, lädt = -1): Kran {
  if (t < 0) return { a: PARK.a, y: PARK.y, kipp: 0, auf: 0.25, schub: null, rot: false };
  if (lädt >= 0) {
    const zurück = smooth(LIEGT + 1, DAHEIM, lädt), kipp = smooth(2.5, 4.4, lädt) * (Math.PI / 2 - LAGE.steil);
    let y = lerp(TROCKEN, ÜBER, smooth(0, 1.2, lädt));
    y = lerp(y, AUF, smooth(2.7, 5.4, lädt));
    return {
      a: lerp(smooth(1.1, 2.6, lädt) * (Math.PI / 2), PARK.a, zurück), y: lerp(y, PARK.y, smooth(LIEGT + 0.3, LIEGT + 1.6, lädt)), kipp: kipp * (1 - smooth(LIEGT + 0.8, DAHEIM, lädt)),
      auf: lädt < LIEGT ? 0 : lerp(smooth(LIEGT, LIEGT + 0.2, lädt), 0.25, zurück), schub: lädt < LIEGT ? 0 : null, rot: true,
    };
  }
  const oben = SCHACHTEL + 0.45, fuß = HOLZ.griff - HOLZ.fuß, schub = -(oben + fuß - (SCHACHTEL - 0.1)) * (1 - smooth(1, FASST - 0.3, t));
  let y = lerp(PARK.y, oben, smooth(0, 1, t));
  y = lerp(y, 5.3, smooth(FASST + 0.1, 5.2, t));
  y = lerp(y, TIEF, smooth(6.6, 7.4, t));
  y += 0.1 * Math.sin((t - 7.4) * 9) * smooth(7.4, 7.6, t) * (1 - smooth(8.1, 8.4, t));
  y = lerp(y, TROCKEN, smooth(8.4, HÄNGT, t));
  return { a: lerp(lerp(PARK.a, -Math.PI / 2, smooth(0, 1, t)), 0, smooth(5.1, 6.5, t)), y, kipp: 0, auf: t < 1 ? lerp(0.25, 1, t) : 1 - smooth(FASST - 0.2, FASST, t), schub: t < 1 ? null : schub, rot: t > PLOPP + 0.15 };
}
/** Ort der Klammer in Tischkoordinaten */
export const klammer = ({ a, y }: Pick<Kran, 'a' | 'y'>): readonly [number, number, number] => [MAST[0] + Math.sin(a) * ARM, MAST[1] + y, MAST[2] + Math.cos(a) * ARM];

/* ------------------------------------------------------------------ Kopfsprung */
/** Für jeden gesägten Stamm springt ein Hölzchen aus der Kiste kopfüber in die Farbe und von dort auf den Stapel der fertigen. Mitte des obersten Platzes dort, in Tischkoordinaten */
export const STAPEL = [-238.4, 12.9] as const;
export const SPRINGER = { lang: 1.24, dick: 0.25, taucht: 1.5, kommt: 2.2, fort: 3.7, da: 4.8 } as const;
export type Sprung = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number; /** 0 Kopf oben, π Kopf unten, liegt bei π/2 */ readonly rx: number; readonly rot: boolean };
/** `t`: Sekunden seit dem Absprung; y über dem Boden. `ruhig`: Es taucht nur ein und wieder auf. null: Dann ist nichts zu sehen. */
export function sprung(t: number, ruhig: boolean): Sprung | null {
  const { taucht, kommt, fort, da } = SPRINGER, k = [MAST[0] + KISTE.x, 0.9, MAST[2] + KISTE.z] as const, p = [MAST[0] + TOPF.x - 0.32, TOPF.spiegel + 0.2, MAST[2] + TOPF.z + 0.25] as const, s = [STAPEL[0], 1.27, STAPEL[1]] as const;
  if (t < 0 || (ruhig && (t < taucht || t > da))) return null;
  const hin = Math.atan2(p[0] - k[0], p[2] - k[2]), her = Math.atan2(s[0] - p[0], s[2] - p[2]), rot = t > (taucht + kommt) / 2;
  if (t < taucht && !ruhig) {
    // Erst hibbeln, dann ab
    const u = Math.max(0, (t - 0.7) / (taucht - 0.7)), hopst = t < 0.7 ? 0.12 * Math.abs(Math.sin(t * 9)) : 0;
    return { x: lerp(k[0], p[0], u), z: lerp(k[2], p[2], u), y: lerp(k[1], p[1], u) + hopst + 7 * u * (1 - u), ry: hin, rx: Math.PI * smooth(0.1, 0.85, u), rot };
  }
  const zeigt = smooth(kommt, kommt + 0.45, t) * (ruhig ? 1 - smooth(fort, da - 0.2, t) : 1), wippt = 0.05 * Math.sin((t - kommt) * 7) * zeigt, y = p[1] - 0.12 + 1.15 * zeigt + wippt;
  if (t < fort || ruhig) return { x: p[0], y, z: p[2], ry: lerp(hin, her, smooth(taucht, fort, t)), rx: Math.PI, rot };
  const u = Math.min(1, (t - fort) / (da - fort));
  return { x: lerp(p[0], s[0], u), z: lerp(p[2], s[2], u), y: lerp(y, s[1], u) + 9 * u * (1 - u), ry: lerp(her, 0, smooth(0.5, 1, u)), rx: Math.PI * (1 + 1.5 * smooth(0.05, 0.95, u)), rot };
}

/* ------------------------------------------------------------------ Das Probeholz */
export const TAUCHTOPF: ThingId = 'ding:tauchtopf';
export const SEKUNDEN = 9;
/** Hier hängt es, neben dem großen Holz. Sein Ende ist in Ruhe `ruhe` hoch. */
export const PROBE = { x: 0.68, z: 2.45, ast: 2.62, ruhe: 1.2, lang: 1.05 } as const;
/** Kopfgröße nach jedem Tipp einer Runde und so lange dauert er */
export const DICK = [0.16, 0.26, 0.42] as const;
const DAUER = [1.1, 1.3, 3] as const;
/** Beim dritten Mal steckt der Kopf fest: Dann hebt es den Topf hoch, bis er loslässt. Danach richtet sich der Klang. */
export const STECKT = 0.5, LÖST = 1.9;
export type Tauchgang = { readonly start: number; readonly stufe: 0 | 1 | 2; readonly nr: number };
/** Drei Tipps sind eine Runde. Wer schneller tippt, als das Hölzchen taucht, stellt höchstens den nächsten Tauchgang an; was darüber hinausgeht, macht nur Blubb. */
export function tauchgänge(tipps: readonly Tipp[]): readonly Tauchgang[] {
  const out: Tauchgang[] = [];
  for (const { zeit, nr } of tipps) {
    const v = out.at(-1), frei = v ? v.start + DAUER[v.stufe]! : -Infinity;
    if (frei > zeit + 1) continue;
    out.push({ start: Math.max(zeit, frei), stufe: (v ? (v.stufe + 1) % 3 : 0) as 0 | 1 | 2, nr });
  }
  return out;
}
export type Probe = {
  /** Unterkante des Hölzchens über seiner Ruhe, negativ: tiefer */ readonly hub: number;
  readonly kopf: number;
  /** So hoch hängt der Topf am Hölzchen, und wie schief */ readonly topf: number; readonly schief: number;
  /** Wie weit sich der Ast biegt */ readonly biegt: number;
  readonly pendelt: number;
  /** Tauchgang, der gerade läuft oder zuletzt lief */ readonly gang: Tauchgang | null; readonly seit: number;
};
/** So weit geht es je Stufe hinunter. Der dickste Kopf passt nur zur Hälfte hinein und schwillt vor aller Augen an. */
const HINAB = [0.88, 0.88, 0.55] as const;
export function probe(tipps: readonly Tipp[], jetzt: number, ruhig = false): Probe {
  const alle = tauchgänge(tipps), i = alle.findLastIndex((g) => g.start <= jetzt), g = alle[i];
  if (!g) return { hub: 0, kopf: 0, topf: 0, schief: 0, biegt: 0, pendelt: 0, gang: null, seit: Infinity };
  const t = jetzt - g.start, zuvor = i > 0 ? DICK[alle[i - 1]!.stufe]! : 0, letzter = jetzt - tipps.at(-1)!.zeit;
  // Tippt niemand mehr, tropft die Farbe wieder ab, und das nächste Mal fängt mit blankem Holz an.
  const bleibt = 1 - smooth(SEKUNDEN - 2.6, SEKUNDEN - 0.3, letzter);
  const tief = HINAB[g.stufe]!, raus = g.stufe === 2 ? LÖST : 0.55, kopf = lerp(zuvor, DICK[g.stufe]!, smooth(0.25, 0.42, t)) * bleibt;
  const steckt = g.stufe === 2 ? smooth(STECKT, STECKT + 0.9, t) * (1 - smooth(LÖST, LÖST + 0.22, t)) : 0, zug = g.stufe === 2 && t < LÖST ? smooth(STECKT - 0.1, STECKT + 0.3, t) : 0;
  const heraus = t < raus ? 0 : 1 - Math.exp(-6 * (t - raus)) * Math.cos((g.stufe === 2 ? 9 : 5) * (t - raus)), hoch = steckt * (ruhig ? 0.12 : 0.62);
  return {
    hub: t < raus ? -tief * smooth(0, 0.26, t) + hoch : -tief * (1 - heraus) + (g.stufe === 2 && !ruhig ? 0.62 * (1 - smooth(LÖST, LÖST + 0.5, t)) : 0),
    kopf, topf: hoch + (t > LÖST + 0.22 && g.stufe === 2 && !ruhig ? 0.07 * Math.abs(Math.sin((t - LÖST - 0.22) * 9)) * Math.exp(-4 * (t - LÖST - 0.22)) : 0),
    schief: (ruhig ? 0.3 : 1) * steckt * (0.1 + 0.05 * Math.sin(t * 13)), biegt: zug + (g.stufe === 2 ? 0.45 : g.stufe * 0.12) * bleibt * smooth(raus, raus + 0.3, t),
    pendelt: ruhig ? 0 : Math.sin((t - raus) * 5) * 0.16 * Math.exp(-0.7 * Math.max(0, t - raus)) * smooth(raus, raus + 0.2, t), gang: g, seit: t,
  };
}
/** Wann die Farbe spritzt: Sekunden seit Beginn eines Tauchgangs, und wie viel */
export const SPRITZT = (stufe: 0 | 1 | 2): readonly [ab: number, wucht: number] => (stufe === 2 ? [LÖST, 1] : stufe === 1 ? [0.24, 0.6] : [0.24, 0.3]);
/** So lange fliegt ein Klecks bis zur nächsten Nase */
export const FLUG = 0.5;
/** 0…1 wie hoch die Farbkrone gerade steht, `t` Sekunden seit dem Platsch */
export const krone = (t: number): number => (t < 0 ? 0 : smooth(0, 0.1, t) * (1 - smooth(0.16, 0.55, t)));
