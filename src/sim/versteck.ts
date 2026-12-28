import { clamp, smooth } from '../core/math.ts';
import { perWorld } from '../core/per-world.ts';
import type { World } from './world.ts';

/*
 * Verstecken mit der Katze. Gespielt wird nur, solange jemand auf dem Platz an der Katzenwarte sitzt: Der Platz meldet sich in jedem Bild (`spielt`).
 * Es gibt nur eine Katze. Während des Spiels tritt sie nirgends sonst auf, und wenn sie am Pult zu Besuch ist, beginnt kein Spiel (view/mittendrin/index.ts).
 * Nichts davon wird gespeichert. Wo sie wie aussieht, steht in regions/klemmenau/katzenwarte/versteck.ts.
 */
/** Was von ihr zuerst hervorschaut */
export type Schaut = 'ohren' | 'schwanz' | 'pfote' | 'augen';
/** `ort`: −1 links … 1 rechts, von ihr aus gesehen */
type Runde = { readonly schaut: Schaut; readonly ort: number };
/** Die ersten Runden steigern sich: Ohren genau in der Mitte, dann immer woanders etwas anderes. */
const ANFANG: readonly Runde[] = [{ schaut: 'ohren', ort: 0 }, { schaut: 'schwanz', ort: -0.8 }, { schaut: 'pfote', ort: 0.7 }, { schaut: 'augen', ort: -0.35 }];
const ORTE = [-1, -0.5, 0, 0.5, 1] as const, ARTEN: readonly Schaut[] = ['ohren', 'schwanz', 'pfote', 'augen'];
/** Wie weit sie sich anfangs zeigt, je Runde. Wer jünger ist und nur die erste spielt, findet sie sofort. */
const OFFEN = [0.7, 0.45, 0.35, 0.3, 0.15] as const;
/** Nach so vielen Sekunden zeigt sie sich von selbst ganz, jedes Danebentippen spart ein gutes Stück davon. */
const GEDULD = 26, HILFT = 0.24;
/** Sekunden, die sie sich freut, höchstens mit Streicheln, und bis sie nach dem Abtauchen woanders ist */
const FREUT = 6.4, HÖCHSTENS = 15, STREICHELT = 2.6;
export const TAUCHT = 0.9, UNTERWEGS = 0.9;

export type Spiel = Runde & {
  /** Runde ab 0 */ readonly nr: number;
  /** Seit wann sie hier steckt; davor ist sie noch unterwegs */ readonly seit: number;
  readonly daneben: number; readonly irrt: number;
  /** Wann sie gefunden wurde und wann sie wieder abtaucht */ readonly fund: number | null; readonly bis: number;
  /** Letztes Streicheln */ readonly gestreichelt: number;
  /** So weit liegen die Verstecke auseinander. Hochkant sieht man weniger, dann rücken sie zusammen. */ readonly weite: number;
};
const buch = perWorld('versteck', (_w, rng) => ({ spiel: null as Spiel | null, da: -Infinity, rng }));

/** Das laufende Spiel; null: Niemand spielt. */
export function versteckspiel(w: World): Spiel | null {
  const b = buch(w);
  return b.spiel && w.time - b.da < 0.5 ? b.spiel : null;
}
/** Jemand sitzt auf dem Platz. Beginnt das Spiel, hält es in Gang und schickt sie nach der Freude ins nächste Versteck. */
export function spielt(w: World, weite: number): Spiel {
  const b = buch(w), läuft = versteckspiel(w);
  if (!läuft) w.events.auftritt = null;
  let s = läuft ?? versteckt(ANFANG[0]!, 0, w.time - UNTERWEGS);
  if (s.fund !== null && w.time >= s.bis + TAUCHT) {
    const nr = s.nr + 1, frei = ORTE.filter((o) => Math.abs(o - s.ort) > 0.4);
    s = versteckt(ANFANG[nr] ?? { schaut: b.rng.pick(ARTEN), ort: b.rng.pick(frei) }, nr, w.time);
  }
  b.da = w.time;
  return (b.spiel = { ...s, weite });
}
const versteckt = (r: Runde, nr: number, seit: number): Omit<Spiel, 'weite'> => ({ ...r, nr, seit, daneben: 0, irrt: -Infinity, fund: null, bis: Infinity, gestreichelt: -Infinity });

/** Ein Tipp beim Suchen. `trifft`: auf das, was von ihr zu sehen ist */
export function such(w: World, trifft: boolean): 'gefunden' | 'daneben' | 'gestreichelt' | null {
  const b = buch(w), s = versteckspiel(w);
  if (!s) return null;
  const t = w.time;
  if (s.fund !== null) {
    if (!trifft || t > s.bis) return null;
    b.spiel = { ...s, gestreichelt: t, bis: Math.min(s.fund + HÖCHSTENS, Math.max(s.bis, t + STREICHELT)) };
    w.emit('katze-gestreichelt', s.nr);
    return 'gestreichelt';
  }
  if (t < s.seit + UNTERWEGS * 0.6) return null;
  b.spiel = trifft ? { ...s, fund: t, bis: t + FREUT } : { ...s, daneben: s.daneben + 1, irrt: t };
  w.emit(trifft ? 'katze-gefunden' : 'katze-daneben', s.nr);
  return trifft ? 'gefunden' : 'daneben';
}
/** Wie weit sie sich hervorwagt, 0…1. Wächst mit der Zeit und mit jedem Danebentippen, stets weich. */
export function wagt(w: World, s: Spiel): number {
  const t = w.time - s.seit, hilfe = s.daneben ? (s.daneben - 1 + smooth(0, 0.8, w.time - s.irrt)) * HILFT : 0;
  return clamp((OFFEN[s.nr] ?? OFFEN.at(-1)!) + t / GEDULD + hilfe);
}
