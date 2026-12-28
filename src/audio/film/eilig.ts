import { zählung } from '../../regions/wollweiden/schafweide/zaehlen.ts';
import { mausAmPult } from '../../sim/maus.ts';
import type { Parcel } from '../../sim/parcels.ts';
import { zugImFenster } from '../../sim/stories/zug.ts';
import { LEGS, legNo } from '../../sim/workshop.ts';
import type { World } from '../../sim/world.ts';
import type { FilmTon } from './filmton.ts';
import type { Folgenton, Szene } from './szenen.ts';
import { LIED_KLÄNGE } from './platte.ts';
import { UHREN_KLÄNGE } from './uhren.ts';
import { ZEICHEN_KLÄNGE, instrumente } from './weise.ts';

/** Hintergrund, der nie hervortritt. Was hier fehlt, schweigt: die Schläge der Katze, die Herde, die sonst mitzählte, und alles Neue. */
const umgebung = (k: number) => (id: string): number =>
  k * (/^(fluss|wald)/.test(id) ? 0.5 : /^(zug|ring)/.test(id) ? 0.15 : /^(auto|übergang|trafo|markt\/|bahnsteig|gasthof|schule|gärten|berg)/.test(id) ? 0.3 : 0);
const fabrik = (k: number) => (id: string): number => (id === 'werkstatt' ? k : 0);

/* Augenblicke, die mehrere Einstellungen teilen */
const seufzt = (f: FilmTon, w: World): void => {
  if (w.people.eilig.pose === 'seufz') f.einmal('seufzer', () => f.seinLaut('seufzer', 0.5));
};
const marktHell = (w: World): boolean => !w.power.failed[2];
/** Klick, ein Hebel liegt um. Erst wenn es am Markt dunkel wird, sackt alles ab, und die Platte läuft hörbar aus. Beides kann vor oder nach dem Schnitt geschehen. */
const klickt = (f: FilmTon, w: World): void => {
  if (w.power.failed.some(Boolean)) f.einmalImKapitel('klick', () => f.nah(['relais', 0, 0.42, 0.85], ['holz', 0.03, 0.2, 0.7]));
  if (!marktHell(w)) f.einmalImKapitel('dunkel', () => {
    f.nah(['wumms', 0, 0.2, 0.6]);
    f.karussell.stelle({ laut: 0.42, an: marktHell });
  });
};
const stillesKarussell: Szene = { karussell: { laut: 0.42, an: marktHell }, chor: { laut: 0.42, an: (w) => !marktHell(w) && w.market.music === 'chor' }, weiter: klickt };
/** Volta legt den großen Hebel um: ein sattes Klack. */
const voltasHebel = (f: FilmTon, w: World): void => {
  if (marktHell(w)) f.einmalImKapitel('hebel', () => f.nah(['relais', 0, 0.45, 0.62], ['holz', 0.02, 0.4, 0.55], ['wumms', 0.03, 0.18, 0.9]));
};
/** Der Zug fährt an: Die Kupplungen rucken der Reihe nach. */
const ruckt = (f: FilmTon): void => {
  if (f.rollt) f.einmal('ruck', () => f.nah(['schiene', 0, 0.5, 0.7], ['schiene', 0.2, 0.42, 0.76], ['schiene', 0.38, 0.34, 0.82], ['schiene', 0.54, 0.26, 0.88]));
};
const zuSpät = { zug: (_: boolean, f: FilmTon) => (f.war('seufzer') ? 0.4 : 0.9), vögel: true, weiter: seufzt } satisfies Szene;

const amBahnhof: Szene = { welt: umgebung(0.3), zug: () => 0.75, weise: { fassung: 'eilig', laut: 0.8 } };

/** Das Päckchen, um das es geht: sein Zug, sonst irgendeins an dieser Stelle */
const päckchen = (w: World, leg: string): Parcel | undefined => {
  const da = w.parcels.list.filter((p) => p.state === 'werk' && p.leg === legNo(leg));
  return da.find((p) => p.house === w.people.eilig.home?.id) ?? da.find((p) => p.kind === 'bahn') ?? da[0];
};
/** Purzelnde Tonleiter in F-Dur über drei Oktaven, zwei Töne je Stufe */
const stufe = (n: number): number => 53 + 12 * Math.floor(n / 7) + [0, 2, 4, 5, 7, 9, 11][n % 7]!;
export const RUTSCHE = Array.from({ length: 40 }, (_, i) => stufe(20 - (i >> 1) + (i % 2 ? 1 : 0)));

/** Die Tonleiter purzelt mit dem Päckchen über alle Schnitte hinweg bis unten. */
const rutsche = (weiter: boolean): Szene => ({
  welt: fabrik(0.15),
  weiter: (f, w) => {
    const p = päckchen(w, 'wendel');
    if (p) {
      f.einmalImKapitel('rutscht', () => {});
      const stufe = Math.floor((p.d / LEGS[p.leg]!.track.len) * RUTSCHE.length) + 1;
      f.stufen(stufe, (n) => n <= RUTSCHE.length && f.ton(RUTSCHE[n - 1]!), weiter ? stufe : undefined);
    } else if (f.warImKapitel('rutscht')) f.einmalImKapitel('unten', () => [53, 65].forEach((m) => f.ton(m)));
  },
});

const mäh = (f: FilmTon, n: number): void => f.nah(['mäh', 0, 0.3 - n * 0.012, [1.12, 0.94, 1.22, 0.88, 1.05][n % 5]! * (1 - n * 0.012), 3800]);
/** Ein Mäh je Perle. `weiter`: Was vor dem Schnitt gezählt wurde, klingt nicht noch einmal. */
const zählt = (weiter: boolean): Szene => ({
  welt: umgebung(0.6),
  weiter: (f, w) => {
    const { perlen } = zählung(w);
    f.stufen(perlen, (n) => mäh(f, n), weiter ? perlen : undefined);
  },
});
const schnarcht = (f: FilmTon, n: number): void => f.seinLaut('schnarchen', n % 2 ? 0.45 : 0.52);

/** Abstand zweier Räderschläge des kleinen Zugs in Sekunden */
const RÄDCHEN = 0.14;
/** Bis das Gleis im Schaufenster liegt und er losfährt, und eine Runde (view/houses/uhrenladen.ts), in Sekunden */
const ANFAHRT = 1.25, RUNDE = 7.88;

const szenen: Folgenton['szenen'] = {
  /* 1 Der Schuh */
  '1.1': { welt: umgebung(1), uhren: 'verschieden' },
  '1.2': { welt: umgebung(0.5), zug: () => 0.35, weise: { fassung: 'eilig', warte: 1.3 }, beginn: (f) => f.pfiff() },
  '1.3': amBahnhof,
  '1.3a': amBahnhof,
  // Stille. Auch der Zug hält den Atem an, bis er rollt: Dann ruft das Kind.
  '1.4': {
    zug: (rollt) => (rollt ? 1.5 : 0.12), schnitt: true,
    weiter: ruckt,
  },
  '1.5': zuSpät,

  /* 2 Der Brief */
  '2.1': { welt: umgebung(0.5), weise: { fassung: 'gemütlich', warte: 0.3 } },
  // Die Weise tritt zurück, damit man den Brief fallen hört.
  '2.2': {
    welt: umgebung(0.3), weise: { fassung: 'gemütlich', laut: 0.3 },
    weiter: (f, w) => {
      const e = w.people.eilig;
      if (e.pose === 'arbeit') f.einmal('klappe', () => f.nah(['knarren', 0.1, 0.16, 1.7], ['papier', 0.75, 0.34], ['papier', 1.35, 0.24, 1.2]));
      if (e.hold !== 'wunschbrief') f.einmal('plumps', () => f.nah(['becher', 0, 0.2, 0.6], ['wumms', 0.22, 0.34, 1.15], ['papier', 0.24, 0.12, 0.8]));
    },
  },
  '2.2a': { welt: umgebung(0.3), zug: () => 1, einfahrt: true, weise: { fassung: 'gemütlich', laut: 0.3 }, beginn: (f) => f.einmalImKapitel('pfiff', () => f.pfiff()) },
  '2.3': { welt: umgebung(0.4), zug: () => 0.35, weise: { fassung: 'eiliger', warte: 0.4 }, beginn: (f) => f.einmalImKapitel('pfiff', () => f.pfiff()) },
  // Die Weise rennt noch, da rollt der Zug schon.
  '2.3a': { welt: umgebung(0.3), zug: (rollt) => (rollt ? 1.3 : 0.6), weise: { fassung: 'eiliger', laut: 0.8 }, weiter: ruckt },
  '2.4': zuSpät,

  /* 3 Das rote Geschenk */
  '3.1': { welt: fabrik(0.25), beginn: (f) => (f.nah(['papier', 0.1, 0.75], ['papier', 0.75, 0.55, 0.9], ['papier', 1.2, 0.65, 1.1]), f.weise.zeichen(2)) },
  '3.2': {
    welt: fabrik(0.15), beginn: (f) => f.summe(0.2),
    weiter: (f) => f.stufen(Math.floor(f.dauert / 1.55) + 1, (n) => f.laut('pinsel', n % 2 ? 0.13 : 0.1, { tempo: n % 3 ? 1 : 1.12 })),
  },
  '3.3': rutsche(false),
  '3.3a': rutsche(true),
  '3.3b': rutsche(true),
  '3.4': {
    welt: fabrik(0.12),
    weiter: (f, w) => {
      const p = päckchen(w, 'a3');
      if (!p || p.u <= 0) return;
      f.einmal('band', () => f.laut('quietschen', 0.24));
      // Zu groß: Sie platzt auf, dann ist es still, bis der zweite Versuch beginnt.
      if (!p.oops) return;
      if (p.u > 0.42) f.einmal('plopp', () => f.laut('plopp', 0.4));
      if (p.u > 0.6) f.einmal('zweites', () => f.laut('quietschen', 0.14, { tempo: 1.25 }));
    },
  },
  '3.5': { welt: fabrik(1) },

  /* 4 Viel zu früh */
  '4.1': { welt: umgebung(0.5), weise: { fassung: 'zufrieden', warte: 0.3 } },
  '4.2': zählt(false),
  '4.2a': zählt(true),
  '4.3': { welt: umgebung(0.3), zug: () => 0.9, einfahrt: true },
  '4.3a': {
    // Zwei Schnarcher, dann ruft das Kind. Er holt keine Luft, und der Zug brummt leiser.
    zug: (_, f) => (f.dauert > 3.5 && f.dauert < 7.5 ? 0.25 : 0.4),
    weiter: (f, w) => {
      if (w.people.eilig.pose !== 'schlaf') return;
      const t = f.dauert;
      if (t < 3) f.stufen(t > 1.8 ? 2 : 1, (n) => schnarcht(f, n));
      else if (t > 7.5) f.einmal('weiter', () => schnarcht(f, 1));
    },
  },
  '4.4': {
    zug: (rollt) => (rollt ? 1.2 : 0.7),
    weiter: (f, w) => {
      ruckt(f);
      if (w.people.eilig.pose === 'gähn') f.einmal('gähnen', () => f.seinLaut('gähnen', 0.42));
    },
  },
  '4.4a': zuSpät,
  '4.5': { welt: umgebung(0.5), beginn: (f) => (f.laut('schnarchen', 0.26, { nach: 0.6, tempo: 0.86 }), f.nah(['mäh', 3.7, 0.2, 1.08, 3800])) },

  /* 5 Pfoten */
  '5.1': { welt: umgebung(0.8), karussell: { laut: 0.62, an: marktHell } },
  '5.2': { welt: umgebung(0.3), karussell: { laut: 0.2, an: marktHell }, schnurren: 0.62, beginn: (f) => f.karussell.stocke() },
  '5.2a': {
    karussell: { laut: 0.12, an: marktHell }, schnurren: 0.2,
    // Sie klettert herauf und fiept, sobald sie oben ist.
    weiter: (f, w) => {
      if (mausAmPult(w).lage === 'da') f.einmal('da', () => (f.nah(['holz', 0.35, 0.16, 2.3], ['holz', 0.62, 0.13, 2.5]), f.laut('fiepen', 0.13, { nach: 1.3 })));
    },
  },
  '5.3': {
    karussell: { laut: 0.16, an: marktHell }, schnurren: 0.1,
    weiter: (f, w) => {
      klickt(f, w);
      // Nur wer die Maus gesehen hat, hört sie davonhuschen.
      if (f.warImKapitel('5.2a') && mausAmPult(w).lage === 'huscht') f.einmal('huscht', () => f.nah(...Array.from({ length: 7 }, (_, i) => ['holz', i * 0.1, 0.24 - i * 0.026, 2.4 + (i % 2) * 0.2] as const)));
    },
  },
  '5.4': stillesKarussell,
  '5.5': stillesKarussell,

  /* 6 Der Zug wartet */
  '6.1': { weise: { fassung: 'dunkel', laut: 0.75, warte: 2.2 } },
  '6.2': { zug: () => 1, weise: { fassung: 'dunkel', laut: 0.35 } },
  '6.3': {
    zug: () => 0.45, weise: { fassung: 'dunkel', laut: 0.8 },
    weiter: (f, w) => {
      const { lage } = w.people.eile;
      if (lage === 'erwischt' || lage === 'fort') f.einmal('geschafft', () => (f.weise.schliesse('ganz'), (f.weise.lautstärke = 1)));
      else if (lage === 'verpasst') f.einmal('verpasst', () => f.weise.aus());
    },
  },
  '6.3a': { weiter: voltasHebel },
  '6.3b': { welt: umgebung(0.5), karussell: { laut: 0.36, an: marktHell }, weiter: voltasHebel },
  '6.4a': { drinnen: true, zug: () => 0.9, beginn: (f) => f.einmalImKapitel('pfiff', () => f.pfiff(true)) },
  '6.4': { zug: () => 0.9, beginn: (f) => f.einmalImKapitel('pfiff', () => f.pfiff()) },

  /* 7 Der kleine Zug */
  '7.1': {
    welt: umgebung(0.7), beginn: (f) => f.weise.zeichen(1.2),
    weiter: (f, w) => w.parcels.list.some((p) => p.state === 'haustür' && p.house === w.people.eilig.home?.id) && f.einmal('klingelt', () => f.nah(['türglocke', 0, 0.42])),
  },
  '7.2': { welt: umgebung(0.3), beginn: (f) => f.weise.schliesse('satt') },
  '7.4': { welt: umgebung(0.6), uhren: 'gleich', weiter: (f, w) => void f.seitDem('zug', zugImFenster(w)) },
  '7.5': {
    welt: umgebung(0.3),
    weiter: (f, w) => {
      f.stufen(Math.floor(f.dauert / RÄDCHEN) + 1, (n) => n % 4 < 2 && f.nah(['schiene', 0, 0.19, 2.4, 5200]));
      // Jedes Mal, wenn er links hereinkommt, meldet er sich.
      const runde = Math.floor((f.seitDem('zug', zugImFenster(w)) - ANFAHRT) / RUNDE) + 1;
      if (runde > 0) f.einmal(`tuut${runde}`, () => f.tuut());
    },
  },
  '7.6a': { schnurren: 0.45, weiter: (f) => f.stufen(Math.floor(f.dauert / 2.3) + 1, () => f.laut('schnarchen', 0.09, { nach: 0.3, tempo: 1.7 })) },
  '7.6': { beginn: (f) => f.lied.spiele(0.8) },
};
const SCHRITTE = ['knirsch', 'pflaster'] as const, ZUG = ['horn', 'schiene', 'rollen', 'diesel'] as const;
const vorrat: Folgenton['vorrat'] = {
  '1': [...UHREN_KLÄNGE, ...instrumente('eilig'), ...SCHRITTE, ...ZUG],
  '2': [...instrumente('gemütlich'), ...instrumente('eiliger'), ...SCHRITTE, ...ZUG, 'papier', 'knarren', 'becher', 'wumms'],
  '3': [...ZEICHEN_KLÄNGE, 'papier', 'werkstatt', 'motor'],
  '4': [...instrumente('zufrieden'), ...SCHRITTE, ...ZUG, 'mäh'],
  '5': ['platte_volkslied', 'chor_ros', 'schnurren', 'holz', 'relais', 'wumms'],
  '6': ['platte_volkslied', 'relais', 'holz', 'wumms', ...instrumente('dunkel'), ...instrumente('ganz'), ...SCHRITTE, ...ZUG],
  '7': [...ZEICHEN_KLÄNGE, ...instrumente('satt'), ...UHREN_KLÄNGE, ...LIED_KLÄNGE, ...SCHRITTE, 'türglocke', 'schnurren', 'schiene', 'horn'],
};

/** Die Nacht, in der der Zug wartete */
export const eilig: Folgenton = { szenen, vorrat };
