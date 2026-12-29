import * as THREE from 'three';
import { TAU, clamp, lerp, smooth } from '../../../core/math.ts';
import type { World } from '../../../sim/world.ts';
import { glow } from '../../../view/cabin/coach.ts';
import type { Eye, Source } from '../../../view/cabin/types.ts';
import type { Folk } from '../../../view/folk/folk.ts';
import { schau, type Bühne } from '../../../view/mittendrin/quelle.ts';
import type { InteriorPlan } from '../../contract.ts';
import { stürmt } from './bank.ts';
import { KABINENZ, RAD, RADBLICK, kabine } from './lage.ts';

/** In welchem Becher der Betrachter sitzt und wann er es zuletzt sagte. Das Kind darin rückt zur Seite. */
const besuch = { becher: -1, um: Number.NaN, gruß: -Infinity, kind: null as Folk | null };
export const besetzt = (w: World, i: number): boolean => besuch.becher === i && Math.abs(w.time - besuch.um) < 0.2;
/** Meldet das Kind, das neben dem Betrachter sitzt. */
export const nebenan = (kind: Folk | null): void => void (besuch.kind = kind);
const GRUSS = 4;
/** Sekunden seit dem Tipp des Betrachters, höchstens `GRUSS` */
export const jubelt = (w: World): number => { const t = w.time - besuch.gruß; return t >= 0 && t < GRUSS ? t : GRUSS; };
export const JUBELT = GRUSS;
/** Bewohner springen nur in gerade Becher. In den ungeraden sitzen Kinder, dort ist neben einem noch Platz. */
const KINDERBECHER = [1, 3, 5, 7, 9] as const;
/** So weit rückt das Kind zur Seite, und dort sitzt man selbst, die Augen unter der Aufhängung und vor dem Bügel. */
export const RÜCKT = 0.4;
/** Je höher es geht, desto weiter beugt man sich vor: Der Rand bleibt am unteren Bildrand, obwohl der Blick sinkt. */
const AUGE = { x: -0.36, unten: { y: -0.8, z: 0.08 }, oben: { y: -0.69, z: 0.35 }, /** Hochkant reicht das Bild weiter hinunter, also sitzt man höher. */ hochkant: 0.12 } as const;
/** So viele Sekunden vor dem Einsteigen sieht man den Becher kommen, so lange dauert der Lidschlag. */
const KOMMT = 4.2, LID = 0.45;
/** Man sitzt mit Blick auf die Häuser und den Leimsee. Oben geht er zum Rathaus hinüber. Er wandert mit dem Becher zur Seite, damit der Rand hinauf wie hinunter gleich tief im Bild liegt. */
const UNTEN = { x: RAD.x - 7, y: 2, z: 178 } as const, OBEN = { x: 276, y: 0, z: 176 } as const;
/** Nach dem Tipp schaut man kurz hinüber, bis das Kind am Bildrand auftaucht. Hochkant ist das Bild schmaler: Da schaut man ihm ins Gesicht und rückt dafür von ihm ab. */
const HIN = { quer: { dreh: 1.25, neige: 0.12, anteil: 0.6, ab: 0 }, hoch: { dreh: 1.65, neige: -0.42, anteil: 1, ab: 0.24 } } as const;
/** Hinter der Schlange, über die Köpfe hinweg. Weiter rechts stünde das Schild davor. */
const DAVOR = { x: RAD.x - 2, y: 2.3, z: RAD.z + 7.2 } as const;
const TSCHÜSS = 6;
/** Tags hell durch die offenen Seiten, abends das Licht unter dem Papierdach */
const LICHT: InteriorPlan = {
  box: { x0: -1, x1: 1, y0: -2.3, y1: -0.4, z0: -1, z1: 1 },
  lights: [{ kind: 'fenster', at: [0, -0.8, 0.95], size: [1.8, 0.8], ry: Math.PI, power: 0.5 }, { kind: 'fenster', at: [-0.95, -0.8, 0], size: [1.8, 0.8], ry: Math.PI / 2, power: 0.35 }, { kind: 'lampe', at: [0, -0.6, 0.2], power: 0.2, on: glow, color: 0xffdcb6 }],
};

/** Eine Runde im Klebebandrad. Das Rad hält dafür nicht an: Unten steigt man ein, eine Runde später ebendort wieder aus. */
export function radfahrt({ calm, hoch, schein, klang, stimme, eile }: Pick<Bühne, 'calm' | 'hoch' | 'schein' | 'klang' | 'stimme' | 'eile'>): Source {
  const frame = new THREE.Matrix4();
  /** `los`: Stand des Rads beim Einsteigen. Steht es, dauert die Runde eben länger. */
  let i = -1, los = 0, offen = false, aus = -1;
  return (w, out) => {
    if (i < 0) {
      // Auf den Bechern sind Deckel. Die Tafel sagt es, hierher kommt nur, wer nach dem Neuladen wieder einsteigen will.
      if (stürmt(w)) return null;
      const bis = (k: number): number => (1 - kabine(w.rad, k).a) * RAD.umlauf;
      // Nach einem Sturm geht erst noch der Deckel auf, und das Kind steigt ein.
      i = KINDERBECHER.filter((k) => bis(k) > KOMMT + 0.5).reduce((a, b) => (bis(b) < bis(a) ? b : a));
      los = w.rad + bis(i);
    }
    const u = w.rad - los, { a, x, y } = kabine(w.rad, i);
    out.after = { x: RADBLICK.x, y: 1, z: RADBLICK.z, yaw: RADBLICK.yaw, pitch: RADBLICK.pitch, dist: hoch() ? 69 : 103, still: true };
    if (aus < 0 && u >= RAD.umlauf) aus = w.time;
    if (aus >= 0) return tschüss(w.time - aus, x, y, out);
    if (u < 0) {
      offen ||= u > -KOMMT;
      if (!offen) eile(() => w.rad - los > -KOMMT);
      schau(out, DAVOR.x, DAVOR.y, DAVOR.z, x, y - 1.3, KABINENZ);
      return Object.assign(out, { veil: offen && u < -LID ? 0 : 1, look: { side: 1.2, up: 0.6, down: 0.3 } });
    }
    Object.assign(besuch, { becher: i, um: w.time });
    const h = (1 - Math.cos(a * TAU)) / 2, t = jubelt(w), zu = !calm() && besuch.kind ? smooth(0, 1.4, t) * (1 - smooth(GRUSS - 1.4, GRUSS, t)) : 0, hin = hoch() ? HIN.hoch : HIN.quer;
    // Zum Kind hinüber lehnt man sich zurück.
    const vor = h * (1 - zu), ax = x + AUGE.x - hin.ab * zu, ay = y + lerp(AUGE.unten.y, AUGE.oben.y, vor) + (hoch() ? AUGE.hochkant : 0), az = KABINENZ + lerp(AUGE.unten.z, AUGE.oben.z, vor);
    schau(out, ax, ay, az, x - RAD.x + lerp(UNTEN.x, OBEN.x, h), lerp(UNTEN.y, OBEN.y, h), lerp(UNTEN.z, OBEN.z, h));
    out.heading += (hin.dreh - out.heading) * zu;
    out.pitch += (hin.neige - out.pitch) * zu * hin.anteil;
    schein({ plan: LICHT, frame: frame.makeTranslation(x, y, KABINENZ) });
    out.rat = 'Tipp, dann jubeln alle.';
    out.tipp = () => {
      besuch.gruß = w.time;
      klang('glöckchen', out);
      if (besuch.kind) stimme(besuch.kind, 'staunen');
      return { ok: true, when: 'sofort', text: besuch.kind ? 'Juhu! Alle Becher schaukeln.' : 'Kling! Alle Becher schaukeln.' };
    };
    return Object.assign(out, { seated: true, veil: u > RAD.umlauf - LID ? 1 : 0, look: { side: 2.4, up: 0.3, down: 0.6 } });
  };
  /** Man steht wieder unten. Der Becher steigt mit dem Kind weiter, und es winkt. */
  function tschüss(u: number, x: number, y: number, out: Eye): Eye | null {
    if (u > TSCHÜSS) return null;
    schau(out, DAVOR.x, DAVOR.y, DAVOR.z, x, y - 1.1, KABINENZ);
    return Object.assign(out, { veil: clamp(1 - (u - LID) / 0.3), abschied: true, seated: false, look: { side: 1.4, up: 0.6, down: 0.3 } });
  }
}
const her = (w: World, i: number): number => (besuch.becher === i ? w.time - besuch.um : Infinity);
/** Das Kind im Becher von eben winkt dem Betrachter nach. */
export const nachwinken = (w: World, i: number): boolean => her(w, i) >= 0.2 && her(w, i) < TSCHÜSS + 1;
/** Neben dem Betrachter bleibt ein Kind sitzen, und auch danach noch, bis sein Becher wieder unten ist. */
export const begleitet = (w: World, i: number): boolean => her(w, i) >= 0 && her(w, i) < RAD.umlauf - 0.5;
