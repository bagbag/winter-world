import { perWorld } from '../core/per-world.ts';
import type { Spot, VehicleId } from '../contract.ts';
import type { House } from '../world/layout.ts';
import type { Person } from './people.ts';
import type { World } from './world.ts';

/*
 * Wie Häuser und Fahrzeuge auf einen Tipp antworten. Gemerkt wird nur, wann und wie oft getippt wurde; das Bild leitet daraus alles ab.
 * Ohne Tipp geschieht hier nichts, auch kein Zufall. Gespeichert wird nichts.
 */

/** auf: Jemand steht in der Tür. schläft: Licht, Vorhang zu. Alles andere tut das Haus selbst, wenn niemand da ist. */
export type Hausart = 'auf' | 'schläft' | 'lawine' | 'katzen' | 'vorhang' | 'rauch' | 'niest';
export type Klopfen = { readonly art: Hausart; /** `w.time` */ readonly zeit: number; /** Wie oft es bei offener Tür geklopft hat, ab 1 */ readonly mal: number; readonly wer: readonly Person[]; readonly wo?: Spot | undefined };
/** So lange dauert eine Antwort. */
const DAUER = 5.2;
/** Häuser mit eigener Hülle haben keine Fenster und oft keinen Schornstein, die wir bedienen können. Auch der Klub hat keinen. */
const LEER: readonly Hausart[] = ['lawine', 'katzen', 'niest', 'vorhang', 'rauch'], LEER_EIGEN: readonly Hausart[] = ['lawine', 'niest'];

const häuser = perWorld('klopfen', () => new Map<number, Klopfen & { readonly leer: number }>());
/** Was dieses Haus gerade antwortet; null: Es ruht. */
export function klopfen(w: World, h: House): (Klopfen & { readonly seit: number }) | null {
  const k = häuser(w).get(h.id);
  return k && w.time - k.zeit < DAUER ? { ...k, seit: w.time - k.zeit } : null;
}
/** `wo` ist die getroffene Stelle, wenn man sie kennt. */
export function klopft(w: World, h: House, wo?: Spot): Klopfen {
  const alt = häuser(w).get(h.id), läuft = klopfen(w, h);
  const daheim = w.people.list.filter((p) => p.home === h && p.inside), wach = daheim.filter((p) => p.awake);
  let leer = alt?.leer ?? 0, art: Hausart = wach.length ? 'auf' : 'schläft';
  if (!daheim.length) {
    // Jedes Haus fängt woanders an, und jeder Tipp bringt das Nächste. Ohne Strom bleiben die Fenster schwarz.
    const alle = h.shell ? LEER_EIGEN : h.role === 'club' ? LEER.filter((a) => a !== 'rauch') : LEER, geht = w.power.failed[h.quarter] ? alle.filter((a) => a !== 'katzen' && a !== 'vorhang') : alle;
    art = geht[(h.id + leer++) % geht.length]!;
  }
  // Die Tür ist schon offen: Sie schlägt nicht erst wieder zu.
  const offen = läuft && läuft.art === art && (art === 'auf' || art === 'schläft');
  const neu = { art, zeit: offen ? w.time - Math.min(läuft.seit, 1) : w.time, mal: offen ? läuft.mal + 1 : 1, wer: wach.slice(0, offen ? 2 : 1), wo, leer };
  häuser(w).set(h.id, neu);
  return neu;
}

const fahrzeuge = perWorld('hupen', () => new Map<VehicleId, number>());
/** Sekunden, seit dieses Fahrzeug gehupt hat; sonst unendlich */
export const gehupt = (w: World, id: string): number => w.time - (fahrzeuge(w).get(id as VehicleId) ?? -Infinity);
export function hupt(w: World, id: VehicleId): void {
  fahrzeuge(w).set(id, w.time);
}
