import { clamp, damp } from '../../core/math.ts';
import { paketblick, type Blick } from '../../regions/stadt/werkstatt/paketblick.ts';
import type { Parcel } from '../../sim/parcels.ts';
import { LEGS, legNo } from '../../sim/workshop.ts';
import type { World } from '../../sim/world.ts';
import type { Eye, Source } from '../cabin/types.ts';
import { schau, type Bühne } from './quelle.ts';

/*
 * Als Päckchen durch die Geschenkefabrik. Ein echtes braucht eine Viertelstunde. Darum die schönsten Stücke hintereinander:
 * Hinter jeder Blende geht es im nächsten Päckchen weiter, möglichst mit demselben Spielzeug in derselben Farbe.
 */
type Stück = {
  readonly von: string;
  /** So weit vor dem Ende des Abschnitts darf man frühestens einsteigen, und so weit darf die Station dort schon sein. */
  readonly vor: number; readonly ab: number;
  /** Schluss ist auf diesem Abschnitt, sobald die Station so weit ist, oder wenn er verlassen wird. */
  readonly bis: string; readonly u: number;
  /** … oder nach so viel Weg auf diesem Abschnitt */
  readonly weg: number;
  readonly dauer: number;
};
const an = (von: string, dauer: number, vor = 4, u = 0.9, ab = 0.45, bis = von, weg = Infinity): Stück => ({ von, vor, ab, bis, u, dauer, weg });
/**
 * Kapitel in der Reihenfolge der Fabrik, je Kapitel die schönste Stelle zuerst. Mit Absicht fehlen die Wendelrutsche, sie dreht
 * sich zu schnell, und Kran, Ballon und Nähmaschine, dort sieht man
 * hochkant fast nur Wand. Beim Einpacken wird es dunkel, bevor der Stempel durch die Kamera fährt.
 */
const FAHRT: readonly (readonly Stück[])[] = [
  [an('d1', 9), an('d2', 9)],
  // Durch das Loch im Boden geht es im Dunkeln, und bevor die lange Rutsche auf die Wand zuläuft, ist Schluss.
  [an('d4', 6, 4, 1, 1, 'rutsche1', 2.2)],
  [an('rutsche2', 6, 99, 1, 1, 'rutsche2', 10.5)],
  [an('c6', 8)],
  [an('c7', 17, 9, 0.8, 0.5, 'c8'), an('c8', 9, 6)],
  [an('a1', 11, 8, 0.55, 0.2)],
  [an('a2', 5, 6, 0.22, 0.02)],
  [an('a3', 10)],
  [an('a5', 7, 99, 1, 1)],
];
/** Ruhige Bewegung: nur dort sitzen, wo das Päckchen steht, dazwischen Blenden. */
const RUHIG: readonly (readonly Stück[])[] = [['d1', 'd2'], ['c6'], ['c7', 'c8'], ['a1'], ['a3']].map((k) => k.map((id) => an(id, 7, 0.02)));
const ZU = 0.35, DUNKEL = 0.08, AUF = 0.4;
/** So lange darf es stehen, ohne dass etwas geschieht */
const STAU = 2.2;
/** In einer Schlange ruckt es immer wieder ein Stück vor. Kommt es in so vielen Sekunden kaum weiter, geht es auch weiter zum nächsten Kapitel. */
const SCHLANGE = 4, KAUM = 0.7;
/** Dunkel wird es erst, wenn in einem der nächsten Kapitel ein Päckchen bereit ist. So lange bleibt man höchstens sitzen, wo nichts mehr geschieht. */
const HALT = 2.5;
/** So lange bleibt es höchstens dunkel. Je länger, desto weiter vorn in der Fabrik darf es weitergehen. */
const SUCHE = 0.9, SUCHE_RUHIG = 1.5;
/** War die Fahrt bis zum Ende der Fabrik kürzer, geht es einmal von vorn los. */
const KURZ = 20;
/** So kurz her muss die letzte Bewegung sein */
const REGE = 0.4;
/** Findet sich gar nichts, etwa nachts, ist nach so vielen Sekunden Schluss. */
const GEDULD = 6;
/** So schnell dreht sich der Blick höchstens, in Bogenmaß je Sekunde. Auf Rutschen und in Ecken kehrt die Bahn schlagartig um. */
const DREHUNG = 0.6;

/** Augen im Karton: Sie folgen ihm genau, nur ihr Abstand davon und der Blick folgen weich. */
function sitz() {
  const blick: Blick = { at: [0, 0, 0], to: [0, 0, 0] }, sanft = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, dreh: 0 };
  let frisch = true;
  return {
    neu: () => void (frisch = true),
    folge(w: World, p: Parcel, out: Eye, dt: number): void {
      const [x, y, z] = w.workshop.position(p);
      if (!paketblick(w, p, blick)) return;
      schau(out, ...blick.at, ...blick.to);
      const ziel = { x: out.x - x, y: out.y - y, z: out.z - z };
      if (frisch) Object.assign(sanft, ziel, { heading: out.heading, pitch: out.pitch, dreh: 0 });
      frisch = false;
      for (const k of ['x', 'y', 'z'] as const) sanft[k] = damp(sanft[k], ziel[k], 3, dt);
      sanft.pitch = damp(sanft.pitch, out.pitch, 2, dt);
      const rest = Math.atan2(Math.sin(out.heading - sanft.heading), Math.cos(out.heading - sanft.heading));
      sanft.dreh = damp(sanft.dreh, clamp(rest * 1.6, -DREHUNG, DREHUNG), 4, dt);
      sanft.heading += sanft.dreh * dt;
      Object.assign(out, { x: x + sanft.x, y: y + sanft.y, z: z + sanft.z, heading: sanft.heading, pitch: sanft.pitch });
    },
  };
}
const LOOK = { side: 0.9, up: 0.4, down: 0.35 }, AFTER = { x: -88, y: 3.5, z: 68, yaw: 0, pitch: 0.2, dist: 34 };

/** Wer am Wunschrad ein Geschenk bestellt hat, begleitet genau dieses. Alle anderen bekommen die schönsten Stücke. */
export function imPaket(b: Bühne): Source {
  let quelle: Source | null = null;
  return (w, out) => {
    const { gift } = w.workshop.wunsch;
    return (quelle ??= gift?.state === 'werk' && !b.calm() ? imEigenen(b, gift.id) : querdurch(b))(w, out);
  };
}

/** Auf diesen Strecken sitzt man im eigenen Geschenk, bis die Station so weit ist. Sonst schaut man ihm von vorn zu. */
const INNEN: Readonly<Record<string, { readonly u?: number }>> = { d1: {}, d2: {}, c6: {}, c7: { u: 0.8 }, c8: {}, a1: { u: 0.55 }, a3: {}, a5: {} };
/** Von hier schaut man zu, knapp hinter den Pfosten der offenen Vorderseite. Davor zöge jeder von ihnen durchs Bild. */
const VORN = 74.35;
/** So lange schaut man mindestens zu. */
const ZUSCHAUEN = 3.5;
/** Rührt es sich so lange nicht, etwa nachts, ist Schluss. */
const RUHT = 14;
function imEigenen(b: Bühne, id: number): Source {
  const platz = sitz(), kamera = { x: 0, y: 0 };
  let innen: boolean | null = null, seit = 0, zu = 0, zuletzt = -1, stand = 0, rege = 0;
  return (w, out) => {
    const p = w.parcels.list.find((q) => q.id === id), leg = p && LEGS[p.leg];
    if (!p || !leg || p.state !== 'werk' || leg.id === 'aufzug') return null;
    const dt = zuletzt < 0 ? 0 : clamp(w.time - zuletzt, 0, 0.1), jetzt = p.leg * 1000 + p.d + p.u;
    zuletzt = w.time;
    if (jetzt !== stand) rege = w.time;
    stand = jetzt;
    if (w.time - rege > RUHT) return null;
    const i = INNEN[leg.id], drin = !!i && p.u < (i.u ?? 2), start = innen === null;
    if (!zu && !start && drin !== innen && (innen || w.time - seit > ZUSCHAUEN)) zu = w.time;
    const [x, y, z] = w.workshop.position(p);
    if (start || (zu && w.time - zu > ZU + DUNKEL)) {
      innen = drin;
      seit = w.time;
      zu = 0;
      platz.neu();
      Object.assign(kamera, { x, y });
    }
    if (innen) {
      platz.folge(w, p, out, dt);
      b.rider(p.id);
    } else {
      kamera.x = damp(kamera.x, x, 2.5, dt);
      kamera.y = damp(kamera.y, y, 2.5, dt);
      schau(out, kamera.x, kamera.y + 1, VORN, kamera.x, kamera.y + 0.55, z);
    }
    out.veil = zu ? clamp((w.time - zu) / ZU) : 1 - clamp((w.time - seit - DUNKEL) / AUF);
    out.look = LOOK;
    out.after = AFTER;
    return out;
  };
}

function querdurch(b: Bühne): Source {
  const platz = sitz(), plan = b.calm() ? RUHIG : FAHRT;
  /** Stand jedes Päckchens und wann er sich zuletzt geändert hat */
  const rege = new Map<number, { weg: number; seit: number }>();
  let kapitel = 0, stück: Stück | null = null, id = -1, art: Parcel['kind'] | null = null, farbe = 0, seit = 0, zu = 0, dunkel = -1, lahm = 0, start = -1, nochmal = false, zuletzt = 0;
  let marke = { stand: 0, zeit: 0, steckt: false };

  const beobachte = (w: World): void => {
    for (const p of w.parcels.list) {
      if (p.state !== 'werk') continue;
      const weg = p.leg * 1000 + p.d + p.u, r = rege.get(p.id);
      if (!r) rege.set(p.id, { weg, seit: -Infinity });
      else if (Math.abs(r.weg - weg) > 1e-5) Object.assign(r, { weg, seit: w.time });
    }
  };
  const still = (w: World, p: Parcel): number => w.time - (rege.get(p.id)?.seit ?? -Infinity);
  const passt = (w: World, p: Parcel, s: Stück): boolean => p.state === 'werk' && p.leg === legNo(s.von) && p.d >= LEGS[p.leg]!.track.len - s.vor && p.u <= s.ab && still(w, p) < REGE;
  /** Am liebsten dasselbe Päckchen, dann dasselbe Spielzeug, dann eine ähnliche Farbe. Wer weiter vorn ist, wartet kürzer. Vor allem anderen kommt das selbst bestellte Geschenk. */
  const fremd = (w: World, p: Parcel): number => (p.id === w.workshop.wunsch.gift?.id ? -9 : p.id === id ? 0 : (p.kind === art ? 1 : 2) + Math.abs(((p.hue - farbe + 1.5) % 1) - 0.5) + (LEGS[p.leg]!.track.len - p.d) * 0.15);
  const finde = (w: World, k: number): readonly [Parcel, Stück] | null => {
    for (const s of plan[k] ?? []) {
      const p = w.parcels.list.filter((q) => passt(w, q, s)).sort((x, y) => fremd(w, x) - fremd(w, y))[0];
      if (p) return [p, s];
    }
    return null;
  };
  /** Sucht in den nächsten `weit` Kapiteln. */
  const suche = (w: World, weit: number): Parcel | null => {
    for (let k = kapitel; k < Math.min(plan.length, kapitel + weit); k++) {
      const f = finde(w, k);
      if (!f) continue;
      const [p, s] = f;
      if (!art) farbe = p.hue;
      art ??= p.kind;
      kapitel = k;
      stück = s;
      id = p.id;
      seit = w.time;
      zu = lahm = 0;
      dunkel = -1;
      platz.neu();
      marke = { stand: stand(p), zeit: w.time, steckt: false };
      return p;
    }
    return null;
  };
  const bereit = (w: World): boolean => kapitel + 1 >= plan.length || !!finde(w, kapitel + 1) || !!finde(w, kapitel + 2);
  const stand = (p: Parcel): number => p.leg * 1000 + p.d + p.u * 3;
  const steckt = (w: World, p: Parcel): boolean => {
    if (w.time - marke.zeit > SCHLANGE) marke = { stand: stand(p), zeit: w.time, steckt: stand(p) - marke.stand < KAUM };
    return marke.steckt;
  };
  /** Gleich ginge etwas durch die Kamera, oder die Station ist fertig: sofort Schluss. */
  const amEnde = (p: Parcel, s: Stück): boolean => {
    const ende = legNo(s.bis);
    return p.state !== 'werk' || p.leg > ende || (p.leg === ende && (p.u >= s.u || p.d >= s.weg));
  };
  const vorbei = (w: World, p: Parcel, s: Stück): boolean => {
    if (amEnde(p, s)) return true;
    if (!(w.time - seit > s.dauer || still(w, p) > STAU || steckt(w, p))) return false;
    lahm ||= w.time;
    return bereit(w) || w.time - lahm > HALT;
  };

  return (w: World, out: Eye) => {
    const dt = clamp(w.time - zuletzt, 0, 0.1);
    zuletzt = w.time;
    if (start < 0) start = w.time;
    beobachte(w);
    let p = w.parcels.list.find((q) => q.id === id) ?? null;
    if (stück && (!p || (zu && w.time - zu > ZU + DUNKEL))) {
      stück = null;
      kapitel++;
    }
    if (!stück) {
      if (dunkel < 0) dunkel = w.time;
      const lang = (w.time - dunkel) / (b.calm() ? SUCHE_RUHIG : SUCHE);
      p = suche(w, lang < 0.3 ? 2 : lang < 0.7 ? 4 : plan.length);
      if (!p && lang >= 1) kapitel = plan.length;
      if (kapitel >= plan.length) {
        if (id < 0 ? w.time - start > GEDULD : nochmal || w.time - start > KURZ) return null;
        nochmal = id >= 0;
        kapitel = 0;
        // Es ist schon dunkel: gleich weit suchen
        dunkel = w.time - SUCHE / 2;
      }
    }
    if (stück && p) {
      if (!zu && vorbei(w, p, stück)) zu = w.time;
      platz.folge(w, p, out, dt);
      b.rider(p.id);
      out.veil = zu ? clamp((w.time - zu) / ZU) : 1 - clamp((w.time - seit - DUNKEL) / AUF);
    } else {
      // Noch nichts gefunden: Der Platz bleibt, wo er war, anfangs vor der Fabrik.
      if (id < 0) schau(out, -88, 4, 90, -88, 4, 70);
      out.veil = 1;
    }
    out.look = LOOK;
    out.after = AFTER;
    return out;
  };
}
