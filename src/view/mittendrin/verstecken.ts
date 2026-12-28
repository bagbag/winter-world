import { verstecken } from '../../regions/klemmenau/katzenwarte/versteck.ts';
import { KATZENPLATZ } from '../../regions/klemmenau/katzenwarte/lage.ts';
import { spielt, such } from '../../sim/versteck.ts';
import { heightAt } from '../../world/layout.ts';
import type { Source } from '../cabin/types.ts';
import { aufBoden, daneben, schau, type Bühne } from './quelle.ts';

/*
 * Die Katze suchen: Man steht klein auf der Katzenwarte und schaut zum Tischrand. Irgendwo dort steckt sie immer.
 * Regeln in sim/versteck.ts, ihre Haltung in regions/klemmenau/katzenwarte/versteck.ts.
 */
/** Abstand zum Rand, seitlicher Versatz, Augenhöhe. Hochkant steht man weiter weg, dann passt der halbe Rand ins Bild. */
const QUER = { weg: 28, neben: 4.4, hoch: 2.6, weite: 15 } as const, HOCHKANT = { weg: 36, neben: 4.4, hoch: 3, weite: 6.5 } as const;
/** So weit darf ein Tipp danebengehen, rad. Kleine Finger zielen großzügig. */
const NACHSICHT = 0.085;

export function anDerKatzenwarte(b: Bühne): Source {
  return (w, out) => {
    const { weg, neben, hoch, weite } = b.hoch() ? HOCHKANT : QUER, [kx, ky, kz] = KATZENPLATZ.at, x = kx - weg, z = kz + neben;
    spielt(w, weite);
    schau(out, x, Math.max(0, heightAt(x, z)) + hoch, z, kx, ky + (b.hoch() ? 12.5 : 14.5), kz + neben * 0.35);
    out.look = { side: 0.8, up: 0.5, down: 0.25 };
    out.veil = 0;
    out.after = { x: kx - 20, y: 2, z: kz, yaw: -Math.PI / 2, pitch: 0.24, dist: 34 };
    out.rat = 'Wo ist die Katze? Tipp dorthin.';
    out.tipp = (s) => {
      const katze = verstecken(w);
      if (!katze) return null;
      const nah = katze.da.reduce((a, q) => Math.min(a, daneben(s, q.x, q.y, q.z, q.r)), Infinity), was = such(w, nah < NACHSICHT), kopf = katze.da[0]!;
      if (was === 'gefunden') b.klang('katze-da', kopf);
      else if (was === 'gestreichelt') b.klang('katze-schmust', kopf);
      else if (was === 'daneben') {
        // Wo man hintippt, stäubt es ein wenig. Dann meldet sie sich von dort, wo sie wirklich ist.
        const at = aufBoden(s, 0, weg - 6) ?? { x: s.von[0] + s.hin[0] * 14, y: s.von[1] + s.hin[1] * 14, z: s.von[2] + s.hin[2] * 14 };
        for (let i = 0; i < 6; i++) b.puff(at.x, at.y + 0.2 + 0.3 * Math.cos(i * 2.4), at.z + 0.35 * Math.sin(i * 2.4), 0.24 + 0.1 * (i % 3), 1, 0.9, 0.5 * Math.cos(i * 2.4), 0, 0.8 * Math.sin(i * 2.4), 0.5);
        b.klang('katze-ruft', kopf);
      }
      return { ok: true, when: 'sofort', text: was === 'gefunden' ? 'Gefunden!' : was === 'gestreichelt' ? 'Sie schnurrt.' : 'Hier nicht. Aber sie miaut.' };
    };
    return out;
  };
}
