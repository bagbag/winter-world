import * as THREE from 'three';
import type { Place } from '../../../contract.ts';
import { smooth } from '../../../core/math.ts';
import { winkel } from '../../../folge/erzaehler.ts';
import type { Source } from '../../../view/cabin/types.ts';
import { schau, type Bühne } from '../../../view/mittendrin/quelle.ts';
import { TOWN_X, TOWN_Z, floorAt, heightAt } from '../../../world/layout.ts';
import { places } from '../../../world/places.ts';
import { HINEIN, blende } from './blende.ts';
import { INNEN, K, KRONE, ORT, TISCH, hinaus } from './masse.ts';
import { plan } from './plan.ts';

/*
 * In die Miniatur hinein: Man tippt auf eine Stelle der Anlage und sinkt auf sie zu. Die kleine Stadt wird größer und ist irgendwann die echte, und am Ende steht man
 * frei vor dem Ort. Nur im Klub geht es weiter durch sein offenes Dach bis vor die nächste Anlage. Es gibt nur die eine Welt, also endet das nie.
 * Den Wechsel verbirgt blende.ts.
 */
const KLUB = plan.places![0]!;
/** Bildhöhe in der großen Stadt, bei der die Welle losläuft. Weiter unten sähe man, wie grob die kleinen Häuser sind. */
const WECHSEL = 68;
/** So lange läuft die Welle bis zum Horizont, so lange funkelt es nach dem Tipp, in Sekunden */
const WELLE = 1.8, FUNKEN = 0.9;
/** Bildhöhe, in der sich bei ruhiger Bewegung die Stadt mit dem Klub zeigt */
const ÜBERBLICK = 32;
const { yaw: YAW, pitch: PITCH, height } = KLUB.framing;
/** Bildhöhe vor der Anlage. Hochkant steht man weiter weg, sonst lägen See, Berg und Fabrik außerhalb des Bilds. `halb` ist der Tangens des halben Öffnungswinkels, hochkant ist er größer. */
const höhe = (halb: number): number => (halb > 0.35 ? 6.4 : height);
/** Blickpunkt vor der Anlage, und dieselbe Stelle, wenn die Anlage die Stadt wäre */
const TISCHMITTE = new THREE.Vector3(KLUB.at.x, KLUB.at.y, KLUB.at.z), HINAUS = HINEIN.clone().invert(), STADTMITTE = TISCHMITTE.clone().applyMatrix4(HINAUS);
const klein = hinaus(ORT.x * K, TISCH.z + ORT.z * K), KLEIN = { x: klein.x, y: ORT.y + TISCH.y + 0.06, z: klein.z } as const;
const ORTE = places.filter((p) => p.region === 'region:stadt' && Math.abs(p.at.x) < TOWN_X && Math.abs(p.at.z) < TOWN_Z);

/** Blick, bei dem die Fahrt endet, so wie ihn die freie Kamera dort hält */
type Ende = { readonly ort: Place; readonly at: THREE.Vector3; readonly yaw: number; readonly pitch: number; readonly höhe: number };
const vorDemTisch = (halb: number): Ende => ({ ort: KLUB, at: TISCHMITTE, yaw: YAW, pitch: PITCH, höhe: höhe(halb) });
/** Standpunkt zu einem Blick; `d` ist der Abstand */
const stand = (at: THREE.Vector3, yaw: number, pitch: number, d: number, out = new THREE.Vector3()): THREE.Vector3 =>
  out.set(at.x + Math.sin(yaw) * Math.cos(pitch) * d, at.y + Math.sin(pitch) * d, at.z + Math.cos(yaw) * Math.cos(pitch) * d);
export function ende(ort: Place, halb: number, sieht: Bühne['sieht']): Ende {
  if (ort === KLUB) return vorDemTisch(halb);
  const { x, y, z } = ort.at, { yaw, pitch, height } = ort.framing;
  // In die Fabrik schaut man durch die offene Tischkante, überall sonst zielt die freie Kamera knapp über den Boden.
  const at = new THREE.Vector3(x, ort.id === 'ort:werkstatt' ? y : floorAt(x, z) + 0.9, z), schräg = [0, 0.4, -0.4, 0.8, -0.8].find((s) => sieht(stand(at, yaw + s, pitch, height / (2 * halb)), { x, y: at.y + 1.5, z }));
  return { ort, at, yaw: yaw + (schräg ?? 0), pitch, höhe: height };
}
/** Wegpunkt der Fahrt in der großen Stadt bei der Bildhöhe `h`. Bis `WECHSEL` steht man in Wirklichkeit an derselben Stelle über der Anlage. */
export function weg(e: Ende, h: number, halb: number): { at: THREE.Vector3; auge: THREE.Vector3; yaw: number; pitch: number } {
  const von = höhe(halb) / K, u = Math.log(von / h) / Math.log(von / e.höhe);
  const at = new THREE.Vector3().lerpVectors(e.at, STADTMITTE, (h - e.höhe) / (von - e.höhe)), yaw = e.yaw * u, pitch = PITCH + (e.pitch - PITCH) * u ** 2;
  return { at, auge: stand(at, yaw, pitch, h / (2 * halb)), yaw, pitch };
}
/** Wo der Sehstrahl durch das offene Dach in den Raum tritt, knapp über der Mauerkrone; null: Dort ist Mauer. */
export function durchsDach(von: readonly number[], hin: readonly number[]): { x: number; y: number; z: number } | null {
  const y = ORT.y + KRONE + 0.15, t = (y - von[1]!) / hin[1]!;
  if (von[1]! <= y || hin[1]! >= 0) return null;
  const x = von[0]! + hin[0]! * t, z = von[2]! + hin[2]! * t, c = Math.cos(ORT.ry), s = Math.sin(ORT.ry), dx = x - ORT.x, dz = z - ORT.z;
  return Math.abs(dx * c - dz * s) < INNEN.x && Math.abs(dx * s + dz * c) < INNEN.z ? { x, y, z } : null;
}
/** Wo ein Tipp die Anlage trifft, in Koordinaten der Stadt; null: Er geht am Tisch vorbei. */
function getroffen(von: readonly number[], hin: readonly number[]): THREE.Vector3 | null {
  const p = new THREE.Vector3(...(von as [number, number, number])).applyMatrix4(HINAUS), v = new THREE.Vector3(...(hin as [number, number, number])).transformDirection(HINAUS);
  if (v.y > -0.05) return null;
  p.addScaledVector(v, (50 - p.y) / v.y);
  while (p.y > heightAt(p.x, p.z) + 1.5) p.addScaledVector(v, 1);
  return Math.abs(p.x) > TOWN_X + 5 || Math.abs(p.z) > TOWN_Z + 8 ? null : p;
}
/** Der Ort, den ein Tipp auf die Anlage meint. Der Klub ist klein und fängt deshalb mehr Umgebung. */
export function gemeint(von: readonly number[], hin: readonly number[]): Place | null {
  const p = getroffen(von, hin);
  if (!p) return null;
  const weit = (o: Place): number => Math.hypot(o.at.x - p.x, o.at.z - p.z) * (o === KLUB ? 0.6 : 1);
  return ORTE.reduce((a, b) => (weit(b) < weit(a) ? b : a));
}

export function hinein(b: Pick<Bühne, 'calm' | 'bitte' | 'sieht' | 'klang'>): Source {
  let seit = -1, los = -1, finger = new THREE.Vector3(), ziel = vorDemTisch(0), war: 'klein' | 'oben' | 'groß' = 'klein';
  return (w, out) => {
    const halb = Math.tan((winkel(innerWidth / innerHeight) * Math.PI) / 360), ruhig = b.calm(), von = höhe(halb) / K, tisch = vorDemTisch(halb);
    if (seit < 0) ziel = tisch;
    const zeig = (at: THREE.Vector3, auge: THREE.Vector3, yaw: number, pitch: number): void => {
      schau(out, auge.x, auge.y, auge.z, auge.x - Math.sin(yaw), auge.y - Math.tan(pitch), auge.z - Math.cos(yaw));
      out.frei = { x: at.x, y: at.y, z: at.z };
    };
    const endlich = (e: Ende): void => zeig(e.at, stand(e.at, e.yaw, e.pitch, e.höhe / (2 * halb)), e.yaw, e.pitch);
    out.after = { x: ziel.at.x, y: ziel.at.y, z: ziel.at.z, yaw: ziel.yaw, pitch: ziel.pitch, dist: ziel.höhe / (2 * halb) };
    if (seit >= 0) {
      const t = w.time - seit, halt = ruhig && ziel.ort === KLUB ? 2.6 : 0, dauer = ruhig ? halt + 1.6 : 3 + 1.5 * Math.log(von / ziel.höhe);
      if (t < dauer) {
        const h = von * (ziel.höhe / von) ** smooth(0, 1, (t / dauer) ** 0.8), jetzt = t < halt ? 'oben' : ruhig || h < WECHSEL ? 'groß' : 'klein';
        // Im Bild des Wechsels noch die alte Seite, sie bleibt als Standbild stehen.
        // Ruhige Bewegung: Nichts sinkt, das Ziel erscheint an Ort und Stelle. Vor der nächsten Anlage zeigt sich erst die Stadt mit dem Klub, sonst sähe man keinen Unterschied.
        Object.assign(blende, { bereit: true, nimm: jetzt !== war, x: finger.x, y: ziel.ort === KLUB ? 2.5 : ziel.at.y + 1.6, z: finger.z, maß: h, fern: ruhig ? 0 : smooth(war === 'klein' ? von : 8, WECHSEL, h) });
        if (blende.nimm && !ruhig) {
          los = w.time;
          b.klang('bau-eis', finger);
        }
        if (jetzt === war && jetzt !== 'klein') {
          if (ruhig) blende.stark = 1 - smooth(0.05, 1.5, jetzt === 'groß' ? t - halt : t);
          else if (w.time - los < WELLE) blende.welle = (w.time - los) / WELLE * 1.12;
        } else if (!ruhig && t < FUNKEN) blende.funken = Math.max(0.01, t / FUNKEN);
        if (ruhig && war !== 'oben') endlich(war === 'groß' ? ziel : tisch);
        else {
          const q = weg(ziel, ruhig ? ÜBERBLICK : h, halb), auf = war === 'klein';
          if (auf) q.at.applyMatrix4(HINEIN), q.auge.applyMatrix4(HINEIN);
          zeig(q.at, q.auge, q.yaw + (auf ? ORT.ry : 0), q.pitch);
        }
        war = jetzt;
        return out;
      }
      if (ziel.ort !== KLUB) {
        out.frei = { ...ziel.at, ort: ziel.ort.id };
        if (ziel.ort.id === 'ort:kirche') b.bitte({ kind: 'berühren', thing: 'ding:kirchenglocke' });
        return null;
      }
      seit = -1;
      war = 'klein';
    }
    endlich(tisch);
    out.look = { side: 0.7, up: 0.5, down: 0.3 };
    out.rat = 'Tipp auf die kleine Stadt.';
    out.ziel = KLEIN;
    out.tipp = ({ von: auge, hin }) => {
      const dach = durchsDach(auge, hin), ort = dach && b.sieht({ x: auge[0], y: auge[1], z: auge[2] }, dach) ? gemeint(auge, hin) : null;
      if (!ort) return null;
      ziel = ende(ort, halb, b.sieht);
      seit = w.time;
      finger = getroffen(auge, hin)!;
      b.klang('glöckchen', finger.clone().applyMatrix4(HINEIN));
      return { ok: true, when: 'sofort', text: ort === KLUB ? 'Und darin steht noch eine Anlage.' : 'Hinein in die große Welt.' };
    };
    return out;
  };
}
