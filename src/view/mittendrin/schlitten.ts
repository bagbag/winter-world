import { clamp, lerp, smooth, TAU } from '../../core/math.ts';
import { lage, type Fahrt, type Lage } from '../../sim/weihnachtsmann.ts';
import type { Eye, Source } from '../cabin/types.ts';
import type { Bühne } from './quelle.ts';

/*
 * Mit dem Weihnachtsmann fliegen: Man steht hinten rechts auf den Kufen und schaut über seine Schulter auf die Hirsche und die Welt.
 * Der Platz hängt fest am Schlitten, der Blick folgt dem Kurs weicher. Der Horizont bleibt gerade.
 */
/** Augen im Schlitten: nach rechts, hinauf, nach hinten */
const AUGE = { rechts: 0.52, y: 1.95, hinten: 1.8 } as const, HOCHKANT = { rechts: 0.4, y: 2, hinten: 2.35 } as const;
/** Wo man in der Halle steht und ihm beim Winken zusieht */
const STEHT = { x: 9.3, y: 1.35, z: 54.5, heading: 0.06, pitch: -0.02 } as const;
/** Einsteigen, sobald er auch aufspringt */
const EIN = [3.1, 5] as const, AUS = [3.6, 2] as const;

/** Wohin man schaut, wenn etwas geschieht: beim Laden nach links zum Stapel, am Schornstein nach rechts hinunter */
const BLICK = { laden: [0.85, -0.16], kamin: [-0.4, -0.5] } as const;

/** So lange liest man, was der Tipp bewirkt hat */
const SATZ = 4.5;

const dreh = (d: number): number => d - Math.round(d / TAU) * TAU;
/** Kurs, gemittelt über `weite` Sekunden davor und danach */
function kurs(f: Fahrt, t: number, weite: number): number {
  const jetzt = lage(f, t).kurs;
  let s = 0;
  for (let i = -6; i <= 6; i++) s += dreh(lage(f, clamp(t + (i / 6) * weite, 0, f.dauer - 0.01)).kurs - jetzt);
  return jetzt + s / 13;
}
const sitz = (l: Lage, out: Eye, auge: { readonly rechts: number; readonly y: number; readonly hinten: number }): void => {
  const c = Math.cos(l.kurs), s = Math.sin(l.kurs);
  Object.assign(out, { x: l.x - c * auge.rechts - s * auge.hinten, y: l.y + auge.y + Math.sin(l.neigung) * auge.hinten, z: l.z + s * auge.rechts - c * auge.hinten });
};

export function imSchlitten(b: Bühne): Source {
  let an = false, rat = '', seit = -Infinity;
  return (w, out) => {
    const m = w.weihnachtsmann;
    out.seated = true;
    out.look = { side: Math.PI, up: 0.7, down: 0.9 };
    out.after = { x: 10.2, y: 1, z: 58, yaw: 0.25, pitch: 0.3, dist: 17 };
    Object.assign(out, STEHT, { veil: 1 });
    // Kommt er gerade heim, fliegt er danach gleich noch einmal.
    if (!an && m.jetzt?.art === 'heim') {
      b.eile(() => !m.fahrt);
      return out;
    }
    // Solange noch die Welt des Films zu sehen ist, lehnt sie ab.
    an ||= b.bitte({ kind: 'schlitten', was: 'einsteigen' }).ok;
    const { fahrt: f, jetzt: j, t } = m;
    if (!f || !j) return an ? null : out;
    const l = m.lage, drin = j.art === 'halle' ? smooth(EIN[0], EIN[1], j.u) : j.art === 'heim' ? smooth(AUS[1], AUS[0], j.rest) : 1;
    out.veil = 0;
    // Es liegt auf dem Schornstein und wartet auf einen Tipp, egal wohin.
    const p = m.wartet;
    if (p) {
      const [x, y, z] = m.paket(p).at;
      // Zwei gleiche Sätze nacheinander hielte die Oberfläche für schon befolgt.
      out.rat = rat = m.fahrt!.ladung.indexOf(p) % 2 ? 'Und dieses? Tipp darauf.' : 'Tipp auf das Päckchen.';
      out.ziel = { x, y: y + 0.3, z };
      out.tipp = () => {
        const a = b.bitte({ kind: 'schlitten', was: 'loslassen' });
        if (a.ok) {
          seit = w.time;
          b.klang('glöckchen', { x, y, z });
          b.puff(x, y + 0.2, z, 0.3, 1, 0.9, 0.5);
        }
        return a;
      };
    } else if (w.time - seit < SATZ) {
      // Nur solange es etwas zu tippen gibt, steht da, was der Tipp bewirkt hat.
      out.rat = rat;
      out.tipp = () => null;
    }
    if (!drin) return out;
    sitz(l, out, b.hoch() ? HOCHKANT : AUGE);
    const vorn = b.hoch() ? -0.24 : -0.2, mitte = b.hoch() ? 0.13 : 0, [zur, tief] = j.art === 'laden' || j.art === 'kamin' ? BLICK[j.art] : [0, vorn], hin = smooth(0.4, 2.2, j.u) * smooth(0, 1.8, j.rest);
    const blick = lerp(vorn, tief + (j.eng ? 0.1 : 0), hin), richtung = mitte * (j.art === 'laden' ? 1 - hin : 1) + zur * hin + kurs(f, t, b.calm() ? 2.5 : 1.5);
    if (b.calm()) {
      // Statt der Bewegung ein kurzer Schleier
      if (drin < 0.5) Object.assign(out, STEHT);
      else Object.assign(out, { heading: richtung, pitch: blick });
      out.veil = 1 - smooth(0, 0.35, Math.abs(drin - 0.5));
      return out;
    }
    Object.assign(out, { x: lerp(STEHT.x, out.x, drin), y: lerp(STEHT.y, out.y, drin) + Math.sin(drin * Math.PI) * 0.15, z: lerp(STEHT.z, out.z, drin), heading: lerp(STEHT.heading, richtung, drin), pitch: lerp(STEHT.pitch, blick, drin) });
    return out;
  };
}
