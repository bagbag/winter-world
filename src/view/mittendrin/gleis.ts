import * as THREE from 'three';
import type { Spot } from '../../contract.ts';
import type { InteriorPlan } from '../../regions/contract.ts';
import { angleDamp, clamp, smooth } from '../../core/math.ts';
import { pose } from '../../core/path.ts';
import type { Train } from '../../sim/rail.ts';
import type { World } from '../../sim/world.ts';
import { RAILS, heightAt } from '../../world/layout.ts';
import type { Eye, Source } from '../cabin/types.ts';
import type { Folk } from '../folk/folk.ts';
import { schau, type Bühne } from './quelle.ts';
import { STELLEN, ZAUN, type Stelle } from './zaun.ts';

/*
 * Auf den Zug warten: hinter dem Zaun, neben einem Kind und seinem Großvater. Der Zug kommt von fern, rauscht vorbei, der Lokführer winkt.
 * Der Platz liegt mit Absicht hinter dem Zaun: Kinder sollen hier nicht lernen, dass man sich an Gleise stellt.
 */
/** Abstand zur Gleismitte und Augenhöhe: über die oberste Latte hinweg, die Latte bleibt im Bild. */
const NEBEN = ZAUN + 1.25, HOCH = 0.8;
/** So weit weg muss die Zugspitze beim Hinstellen sein, bei stehendem Zug weniger: Man sieht ihn dann anfahren. */
const VORLAUF = 32, VORLAUF_STEHT = 12, WEIT = 250;
/** So weit kommt er höchstens, während die Kamera erst zum Zaun fliegt. */
const ANFLUG = 40;
/** Ist er noch weiter weg oder hält er noch, läuft die Welt hinter dem Schleier vor: Nach ein paar Sekunden ist er da. */
const BALD = 58;
/** Ist er vorbei, bleibt man noch am Zaun stehen: Die beiden drehen sich um und winken. In Sekunden */
const ABSCHIED = 5.5;
/** Dabei geht man quer einen Schritt auf sie zu. Hochkant stehen sie schon groß im Bild. */
const SCHRITT = 0.8;
/** Dabei fällt Laternenlicht auf ihre Gesichter: Die Sonne steht meist hinter ihnen. */
const LICHT: InteriorPlan = {
  box: { x0: -0.9, x1: 0.9, y0: 0.02, y1: 1.7, z0: -0.9, z1: 0.9 },
  // Eine Lampe brennt nur im Dunkeln, das hier soll auch mittags leuchten.
  lights: [{ kind: 'ofen', at: [0, 1.2, 0.85], power: 1, color: 0xffd9ae }],
};
/** So lange winken sie nach einem Tipp. */
const GRUSS = 2.6;
/** Blick gegen das Gleis gedreht: erst dem Zug entgegen, dann zu ihm hin, nie schneller als `DREH` je Sekunde. Hochkant weniger weit, sonst rückt das Kind aus dem Bild. */
const FERN = 0.14, NAH = 0.86, NAH_HOCH = 0.6, RUHE = 0.45, DREH = 0.3, ZU_IHNEN = 0.52, ZU_IHNEN_HOCH = 0.38;

/** Weg der Zugspitze bis zur Stelle, sonst Infinity */
function bis(w: World, t: Train, [e, s]: Stelle): number {
  if (t.edge === e && s >= t.s) return s - t.s;
  return w.rail.nextEdge(t, t.edge) === e ? RAILS[t.edge].len - t.s + s : Infinity;
}
const nächste = (w: World, t: Train, extra = 0): Stelle | null =>
  STELLEN.map((q) => [q, bis(w, t, q)] as const).filter(([, d]) => d >= (t.v < 0.5 ? VORLAUF_STEHT : VORLAUF) + extra && d < WEIT).sort((x, y) => x[1] - y[1])[0]?.[0] ?? null;
/** Weg dieses Zugs bis zum nächsten Ausguck; Infinity: Er kommt so bald nicht vorbei. */
export function bisAusguck(w: World, id: number): number {
  const t = w.rail.trains[id], q = t && nächste(w, t, ANFLUG);
  return q ? bis(w, t, q) : Infinity;
}
/** Wo man auf diesen Zug warten würde, und von welcher Seite man dort über den Zaun aufs Gleis sieht */
export function ausguck(w: World, id: number): (Spot & { readonly yaw: number }) | null {
  const t = w.rail.trains[id], q = t && nächste(w, t, ANFLUG);
  if (!q) return null;
  const { x, z } = RAILS[q[0]].at(q[1], pose(), NEBEN), mitte = RAILS[q[0]].at(q[1], pose());
  return { x, y: heightAt(x, z), z, yaw: Math.atan2(x - mitte.x, z - mitte.z) };
}

/** Wer schon am Zaun steht: Weg entlang des Gleises, Abstand zum Zaun */
const gäste = (): { readonly s: number; readonly q: number; readonly figur: Folk }[] => [
  { s: -1.95, q: 0.32, figur: { x: 0, y: 0, z: 0, heading: 0, phase: 0.3, size: 0.72, coat: 0.0, hat: 0.13, name: 'Kind am Zaun', kind: 'kind', pose: 'steh', hold: '', carry: false, alpha: 1 } },
  { s: -2.85, q: 0.36, figur: { x: 0, y: 0, z: 0, heading: 0, phase: 1.9, size: 1, coat: 0.6, hat: 0.08, name: 'Großvater am Zaun', kind: 'mensch', pose: 'steh', hold: '', carry: false, alpha: 1 } },
];

export function amGleis(id: number, b: Bühne): Source {
  const rahmen = new THREE.Matrix4(), o = pose(), a = pose(), leute = gäste();
  let stelle: Stelle | null = null, vorbei = false, fort = 0, weg = 0, dreh = FERN, zuletzt = -1, offen = false, gewinkt = -Infinity;
  return (w: World, out: Eye) => {
    const t = w.rail.trains[id];
    if (!t) return null;
    stelle ??= nächste(w, t);
    if (!stelle) return null;
    const [e, s] = stelle, bahn = RAILS[e];
    if (t.edge === e && t.s > s) vorbei = true;
    // Jemand hat die Weiche umgestellt: Hier kommt er nicht mehr vorbei.
    if (!vorbei && bis(w, t, stelle) === Infinity) return null;
    const voraus = vorbei ? -(t.edge === e ? t.s - s : bahn.len - s + t.s) : bis(w, t, stelle);
    if (voraus < -t.len) fort ||= w.time;
    if (fort && w.time - fort > ABSCHIED) return null;
    const dt = zuletzt < 0 ? 0 : clamp(w.time - zuletzt, 0, 0.1), calm = b.calm();
    zuletzt = w.time;
    bahn.at(s - (fort && !calm && !b.hoch() ? SCHRITT * smooth(0.3, 2, w.time - fort) : 0), o, NEBEN);
    const x = o.x, z = o.z, y = heightAt(x, z) + HOCH;
    // Abstand zum nächsten Teil des Zugs: null, solange er neben einem fährt
    const fern = Math.max(voraus, -t.len - voraus, 0), wucht = calm || fort ? 0 : (1 - smooth(1, 15, fern)) * Math.min(1, t.v / 5);
    const beben = wucht * (0.007 * Math.sin(w.time * 41) + 0.005 * Math.sin(w.time * 67 + 1));
    if (!fort && fern < 16 && t.v > 1) wirbel(w, t, x, z, b);

    // Die Lok steht schräg voraus unter diesem Winkel. Der Blick geht ihr früh und weich nach und bleibt dann bei den Wagen.
    const hoch = b.hoch(), soll = fort ? (b.hoch() ? ZU_IHNEN_HOCH : calm ? RUHE : ZU_IHNEN) : clamp(Math.atan2(NEBEN, Math.max(0.1, voraus - 3)), FERN, hoch ? NAH_HOCH : NAH);
    dreh = calm ? RUHE : dreh + clamp((soll - dreh) * 2.2, -DREH, DREH) * dt;
    const vor = Math.atan2(-o.dx, -o.dz) - dreh;
    schau(out, x, y + beben, z, x + Math.sin(vor) * 9, y + (hoch ? 0.3 : 0.45), z + Math.cos(vor) * 9);
    out.look = { side: 1.5, up: 0.5, down: 0.35 };
    offen ||= voraus < BALD && t.state !== 'hält';
    if (!offen) b.eile(() => bis(w, t, stelle!) < BALD && t.state !== 'hält');
    out.veil = offen ? 0 : 1;

    const da = !fort && voraus < 20 && voraus > -t.len, grüßt = !!fort || w.time - gewinkt < GRUSS;
    for (const g of leute) {
      const f = g.figur;
      bahn.at(s + g.s, a, ZAUN + g.q);
      Object.assign(f, { x: a.x, y: heightAt(a.x, a.z), z: a.z, heading: fort ? angleDamp(f.heading, Math.atan2(x - a.x, z - a.z), 4, dt) : Math.atan2(-a.dx, -a.dz) - clamp(da ? soll + 0.25 : 0.5, 0.4, 1.35), pose: da || grüßt ? 'wink' : 'steh', mood: da || grüßt ? 'lacht' : 'froh' });
    }
    b.leute(leute.map((g) => g.figur));
    if (fort) {
      const [{ figur: k }, { figur: g }] = leute as [(typeof leute)[0], (typeof leute)[0]], mx = (k.x + g.x) / 2, mz = (k.z + g.z) / 2;
      b.schein({ plan: LICHT, frame: rahmen.makeRotationY(Math.atan2(x - mx, z - mz)).setPosition(mx, k.y, mz) });
    }
    if (!fort && voraus < 24 && voraus > -5) b.winkt(id);
    if (fort) out.abschied = true;
    else if (offen) {
      const lok = w.rail.point(t, 2, a);
      out.rat = 'Da kommt der Zug! Tipp und wink.';
      if (voraus < 45 && voraus > 1) out.ziel = { x: lok.x, y: 1.4, z: lok.z };
      out.tipp = () => {
        gewinkt = w.time;
        const antwort = b.bitte({ kind: 'grüßen', who: `fahrzeug:zug-${id}` });
        if (antwort.ok) b.stimme(leute[0]!.figur, 'gruß');
        return antwort.ok ? { ...antwort, text: 'Alle winken, und der Zug antwortet.' } : antwort;
      };
    }
    // Von oben auf den Ausguck, dem Zug nach. Ihn selbst anzusteuern geht nicht: Er kann schon im Berg sein.
    bahn.at(s + 9, a);
    out.after = { x: a.x, y: 1, z: a.z, yaw: Math.atan2(-a.dx * 0.8 - a.dz * 0.6, -a.dz * 0.8 + a.dx * 0.6), pitch: 0.62, dist: 27, still: true };
    return out;
  };
  /** Schnee, den die Räder aufwirbeln, je halbe Einheit Weg ein Bausch auf jeder Seite */
  function wirbel(w: World, t: Train, x: number, z: number, { puff, calm }: Bühne): void {
    const n = Math.floor((t.s + 1000) / 0.5);
    if (n === weg) return;
    weg = n;
    for (let k = 0; k < t.cars.length; k++) {
      const c = t.cars[k]!, p = w.rail.point(t, c.back + c.len * (0.15 + ((n * 0.37 + k * 0.61) % 1) * 0.7), a);
      if (Math.hypot(p.x - x, p.z - z) > 13) continue;
      for (const q of [-1, 1]) {
        const r = ((n * 0.713 + k * 0.29 + q * 0.17) % 1 + 1) % 1, zug = t.v * (0.35 + 0.25 * r);
        puff(p.x - p.dz * q * 0.8, 0.12, p.z + p.dx * q * 0.8, 0.13 + 0.15 * r, 1, 0.8 + 0.8 * r, 0.4 + 0.7 * r, p.dx * zug - p.dz * q * 0.7, p.dz * zug + p.dx * q * 0.7, calm() ? 0 : 0.45);
      }
    }
  }
}
