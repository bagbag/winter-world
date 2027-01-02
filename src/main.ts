import { Quaternion, Vector3 } from 'three';
import { Sound } from './audio.ts';
import type { Order, Own, PlaceId, Prefs, VehicleId } from './contract.ts';
import { damp } from './core/math.ts';
import type { Messung } from './diagnose.ts';
import { Director, makeShots } from './film.ts';
import { announce } from './regions/all-sounds.ts';
import { network } from './regions/network.ts';
import { mitKnopf } from './view/cabin/halteknopf.ts';
import { Session } from './session.ts';
import { Shown } from './shown.ts';
import { SimPort, type Kept } from './sim/port.ts';
import { read, restore, snapshot, type Saved } from './sim/save.ts';
import { Takt } from './sim/takt.ts';
import { merkeSpur } from './spur.ts';
import { DAY_SECONDS, World } from './sim/world.ts';
import { fehlt, sprache } from './sprache/index.ts';
import { einig, gemeint, gleicheWahl, type Wahl } from './stufen.ts';
import { mountUi } from './ui/mount.ts';
import { Startbild } from './ui/startbild.ts';
import { wache, type Ort, type Rückkehr, type Schritt } from './verlust.ts';
import { citySetting } from './view/camera/city.ts';
import { FilmGuard } from './view/camera/film-guard.ts';
import { CameraRig } from './view/camera/rig.ts';
import { Engine } from './view/engine.ts';
import { fahrgäste } from './view/cabin/fahrgast.ts';
import { places } from './view/cabin/places.ts';
import { plätze } from './view/mittendrin/index.ts';
import type { Boden } from './view/table/boden.ts';
import { lichtteil } from './view/lichtbahn.ts';
import { holePaket } from './view/maskendateien.ts';
import { ladeSchriften } from './view/schriften.ts';
import type { Bühne } from './view/mittendrin/quelle.ts';
import { Stage } from './view/stage.ts';
import { Stufe } from './view/stufe.ts';
import { Vorlauf } from './vorlauf.ts';
import { chosen, speak, store, zweisprachig } from './wahl.ts';

const WORLD = 'tischrand.welt';
function loadWorld(): (Saved & Kept) | null {
  try {
    // Die Oberfläche legt Gruß, Weiche und Zeitungen daneben ab und prüft sie selbst.
    const raw = JSON.parse(store.getItem(WORLD) ?? 'null') as Kept | null, s = read(raw);
    return s && { ...raw!, ...s };
  } catch {
    return null;
  }
}

/** Lässt den Browser malen und Berührungen annehmen, bevor die nächste lange Rechnung beginnt. */
const pause = (ms = 0): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** Dasselbe für viele kleine Schritte: hält nur an, wenn der letzte Halt schon einen Augenblick her ist. */
let halt = 0;
const atem = async (): Promise<void> => {
  if (performance.now() - halt < 30) return;
  await pause();
  halt = performance.now();
};

/** Baut alles auf und treibt es an. Das Startbild steht schon und wartet darauf. `diagnose` kommt nur mit `?diagnose`. */
export async function main(start: Startbild, { ort, sparsamer }: Rückkehr, boden: Promise<Boden | null>, diagnose?: typeof Messung): Promise<void> {
  const canvas = document.querySelector('canvas')!, root = document.querySelector<HTMLElement>('#pult')!;
  const coarse = matchMedia('(pointer: coarse)').matches, reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // Während der Messung merkt sich die Seite nichts: weder gezeigte Hinweise noch eine Detailstufe.
  const merker = diagnose ? { getItem: (k: string) => store.getItem(k), setItem: () => {} } : store;
  const auto = new Stufe(coarse ? 'mittel' : 'hoch', (o) => eng.ratio(o), merker, sparsamer);
  let wahl: Wahl = chosen(), level: Own = gemeint(wahl, auto.level, sparsamer), gelesen = false;
  let aus = false, messung: Messung | null = null, wo = (): Ort | null => null, save = (): void => {};
  const stufe = (): string => einig(level) ?? Object.values(level).join('/');
  // Vor der ersten Pause: Ein Verlust während des Aufbaus käme sonst unbemerkt.
  const wächter = wache(canvas, () => wo(), () => {
    aus = true;
    save();
    const bescheid = new Startbild('wieder', () => {});
    bescheid.renew();
    root.append(bescheid.el);
    // Verdeckt die übrige Bedienung, sie führt jetzt nirgends hin.
    root.dataset.start = '';
  }, () => stufe());
  start.progress(0.35, 0.55, 5);
  await pause();
  const own = new World(network.lines[0]!.trains), shown = new Shown(own), saved = loadWorld();
  if (saved) restore(own, saved);
  // Vor dem ersten Schild. Lädt das Wörterbuch nicht, bleibt alles deutsch.
  await Promise.all([speak(chosen().sprache), ladeSchriften()]).catch(() => undefined);

  if (diagnose) await merkeSpur({ schritt: 'aufbau-0', stufe: stufe(), grafik: '' });
  const eng = new Engine(canvas), grafik = diagnose ? eng.grafik : '';
  // Vor der nächsten Pause: Auch während des Aufbaus zieht jemand das Fenster größer.
  addEventListener('resize', () => eng.resize());
  eng.setLevel(level);
  let halte = 0;
  /** Mit `?diagnose` erst weiter, wenn die Grafikkarte alles Vorige fertig hat und der Schritt auf der Platte steht. Sonst zeigte die Spur nach einem Absturz auf den falschen. */
  const schritt = async (s: Schritt): Promise<void> => {
    if (diagnose) await eng.fertig();
    if (aus) return;
    wächter.schritt(s);
    if (diagnose) await merkeSpur({ schritt: s, stufe: stufe(), grafik });
  };
  const stage = await Stage.build(eng, own, boden, async () => (await schritt(`aufbau-${++halte}`), pause()), atem), sound = new Sound(shown);
  announce(sound, own);
  stage.feuerwerk.onRakete = (...a) => sound.rakete(...a);
  stage.feuerwerk.onKnall = (x, y, z) => sound.burst(x, y, z);

  await schritt('vorlauf');
  // Vorlauf: Beim Herantreten ist schon alles unterwegs. Nur der Weihnachtsmann, der dabei um 18 Uhr aufbräche, wartet noch auf Zuschauer.
  start.progress(0.55, 0.6, 1);
  const vorlauf = async (schritte: number): Promise<void> => {
    for (let i = 0; i < schritte; i++) {
      await atem();
      own.weihnachtsmann.bleib();
      own.step(1 / 30);
    }
  };
  await vorlauf(2700);
  const gone = saved ? away(own, saved) : undefined;
  // Die Uhr ist gesprungen. Nach zehn Sekunden steht jeder, wo er um diese Zeit hingehört, und die ersten Kinder reiten. Sonst suchte sich der Rundgang ein Bild mit Leuten von vorhin.
  if (gone) await vorlauf(300);
  own.events.takt = new Takt(own);
  if (saved) own.events.takt.load(saved.takt, (Date.now() - saved.at) / 1000);

  const setting = citySetting(shown), rig = new CameraRig(eng.camera, setting), film = new Director(makeShots(), new FilmGuard(setting));
  const { panel } = stage.room, port = new SimPort(shown, {
    touch: (name, p) => sound.touch(name, p.x, p.y, p.z),
    puff: (p) => stage.sky.puff(p.x, p.y, p.z, 0.4, 1, 1.1, 0.5),
    rüttelt: (p) => stage.rüttelt(p),
    stimme: (p, mood) => sound.voice(p, mood),
    // Kugelgriffe am Schaltpult, wie view/room.ts sie setzt
  }, { panel, levers: Array.from({ length: 5 }, (_, i) => ({ x: panel.x - 1.5, y: panel.y + 1.85, z: panel.z - 6.4 + i * 2.3 })), view: setting.view });
  if (saved) port.restore(saved);
  port.open();
  const bühne: Bühne = { calm: () => stage.sky.calm, hoch: () => innerWidth / innerHeight < 0.8, puff: (...a) => stage.sky.puff(...a), leute: (f) => void stage.guests.push(...f), schein: (s) => void (stage.cabin.schein = s), winkt: (id) => void (stage.rolling.winkt = id), ballon: (landung) => void (landung ? (stage.sky.landung = landung) : (stage.sky.mitflug = true)), bitte: (a) => port.ask(a), funken: (p, n, um) => stage.sky.funken(p.x, p.y, p.z, n, um), klang: (name, p) => sound.touch(name, p.x, p.y, p.z), stimme: (f, mood) => sound.voice(f, mood), wer: (p) => port.idOf(p), sieht: (a, b) => !setting.sight.crowded(a.x, a.y, a.z, 0.4) && setting.sight.clear(a.x, a.y, a.z, b.x, b.y, b.z, undefined, 0.88), eile: (bis) => shown.eile(35, bis) };
  const mitfahrt = fahrgäste(bühne);
  const view = new Session(canvas, shown, port, rig, film, stage.schüttelbar, {
    seat: (train, out, sight) => mitfahrt(shown.world, train, out, () => mitKnopf(shown.world, train, stage.rolling.passenger(train, out, sight), (p) => bühne.klang('halteknopf', p), () => bühne.bitte({ kind: 'grüßen', who: train as VehicleId })) ?? stage.rolling.eye(train, out)),
    front: (train, out) => mitfahrt(shown.world, train, out, () => stage.rolling.eye(train, out)), both: (train) => stage.rolling.seats(train) }, sound.folge, () => stage.rolling.beside(), { jetzt: (at) => eng.distances(at) });
  eng.scene.add(view.hints.group);
  eng.warmAlso(view.hints.group);
  Object.assign(places, plätze(bühne));
  view.on((e) => {
    if (e.kind === 'ansage') sound.gong();
    const c = eng.camera.position;
    if (e.kind === 'scharf' || e.kind === 'ausgelöst') sound.touch(e.kind, c.x, c.y, c.z);
  });
  port.on((e) => e.kind === 'geschehen' && e.on && e.what.mein === 'ruft' && sound.gong());

  // Auch was im Hintergrund vorbereitet wird, ohne dass das Bild darauf wartet, bremst: Diese Bilder zählen nicht für die Automatik.
  let lädt = false;
  const holt = (): void => {
    const was = eng.geholt;
    lädt = true;
    void was.then(() => (was === eng.geholt ? (lädt = false) : holt()));
  };
  const prefs = (p: Prefs): void => {
    const calm = p.motion === 'ruhig' || (p.motion === 'system' && reduce.matches);
    stage.sky.calm = calm;
    stage.room.calm = calm;
    stage.scenery.calm = calm;
    // Mitten in der Messung flöge sonst die Tour los, denn berühren soll das Gerät dabei niemand.
    view.setup(diagnose ? { ...p, autoFilm: false } : p, calm);
    // Nur eine neue Wahl zählt, sonst nähme jede andere Einstellung die automatisch gesenkte Stufe zurück.
    // Der erste Ruf bringt dieselbe Wahl noch einmal aus dem Speicher. Danach ist ein neues `own` immer angetippt, auch mit alten Werten: So holt man sich nach einem Bildverlust „Voll“ zurück.
    const alt = gelesen ? p.quality === wahl.quality && p.own === wahl.own : gleicheWahl(p, wahl);
    gelesen = true;
    wahl = p;
    if (alt) return;
    eng.setLevel((level = gemeint(wahl, wahl.quality === 'auto' ? auto.reset() : auto.level)));
    holt();
  };
  const language = async (l: Prefs['sprache']): Promise<boolean> => {
    const before = sprache(), ok = await speak(l);
    if (sprache() !== before) ui.renew();
    return ok;
  };
  const ui = mountUi({ start, root, world: port, view, sound, grafik: eng, store: merker, prefs, ...(gone && { away: gone }), ...(zweisprachig && { language }), credits: async () => (await import('./credits/index.ts')).credits });
  // Was erst auf einen Klick gebraucht wird, holt die Seite gleich nach dem Start: Nach einer neuen Fassung liegen die Dateien der alten nicht mehr auf dem Server.
  setTimeout(() => void Promise.allSettled([import('./sprache/en.ts'), import('./credits/index.ts')]), 3000);
  // Der Gruß aus dem Link gilt nur für diesen Besuch.
  const greeting = new URLSearchParams(location.search).get('gruss');
  if (greeting) port.greet(greeting, false);

  addEventListener('resize', () => view.resize());
  save = () => messung || store.setItem(WORLD, JSON.stringify({ ...snapshot(own), ...port.kept() }));
  setInterval(save, 15000);
  addEventListener('pagehide', save);

  /* ---------------------------------------------------------------- Bild */
  await schritt('übersetzen');
  // Hier vergeht beim ersten Besuch die meiste Zeit. Gezeichnet wird erst danach, siehe `Engine.warm`.
  for (let r = 0; !aus && (r = eng.ready) < 1; await pause(80)) start.progress(0.6 + 0.35 * r, 0.95, 12);
  start.progress(0.95, 1, 2);
  await schritt('karten');
  if (aus) return;
  // Der Schlusspunkt läuft, während hier gerechnet wird. Gemalt sein muss sein Anfang, sonst beginnt er erst danach.
  start.gleich();
  await pause(30);
  // Karten und Fernschatten zuerst: Ohne sie lehnt die Grafikkarte die Probedreiecke ab.
  stage.update(own, 0, view.update(0).look, true);
  await schritt(`probe-${(halte = 0)}`);
  await eng.prime(async () => (await schritt(`probe-${++halte}`), atem()));
  await schritt('erstes-bild');
  if (aus) return;
  holt();
  let last = performance.now(), js = 0, aperture = 0, rest = 0, probed = last, gezeichnet: Promise<void> | null = null;
  const stood = new Vector3(), turned = new Quaternion();
  const loop = (now: number) => {
    if (aus) return;
    requestAnimationFrame(loop);
    const ab = performance.now(), raw = Math.max(0, now - last) / 1000, dt = Math.min(0.1, raw), world = view.frozen ? 0 : dt;
    last = now;
    messung?.beginn(now);
    if (world) {
      port.tick();
      shown.advance(world);
    }
    messung?.marke('welt');
    // Wer noch in der Kirche sitzt oder am Zaun steht, meldet sich in jedem Bild neu.
    stage.rolling.winkt = null;
    stage.sky.mitflug = false;
    stage.sky.landung = null;
    stage.guests.length = 0;
    const f = view.update(dt), w = shown.world, c = eng.camera;
    // Der Wechsel der Detailstufe kostet ein langes Bild. Hinauf geht es deshalb nur im Schnitt oder wenn die Kamera ruht. Vor dem Zeichnen, sonst blitzt die geleerte Leinwand auf.
    rest = c.position.distanceToSquared(stood) < 1e-6 && Math.abs(c.quaternion.dot(turned)) > 1 - 1e-9 ? rest + dt : 0;
    stood.copy(c.position);
    turned.copy(c.quaternion);
    if (wahl.quality === 'auto' && !messung && !eng.wechselt && !lädt && document.visibilityState === 'visible' && auto.frame({ raw, js, still: f.cut || rest > 1, lädt: stage.tiles.pending > 0 })) {
      eng.setLevel((level = gemeint(wahl, auto.level)));
      holt();
    }
    aperture = damp(aperture, f.aperture, 4, dt);
    eng.focus = damp(eng.focus, f.focus, f.film ? 30 : 8, dt);
    eng.aperture = aperture < 0.002 ? 0 : aperture;
    // Im Fotomodus bestimmt der Regler die Unschärfe allein, sonst bleibt sie dezent.
    eng.sharp = f.photo ? 0.04 : 0.4;
    eng.blur = f.photo ? 0.0125 : 0.006;
    // In einer fremden Welt soll niemand winken: Ihr Ablauf darf nicht am Blick hängen.
    if (w === own) w.viewer.look(eng.camera.position, f.look, !f.film);
    stage.sky.setScale(eng.height / (2 * Math.tan((eng.camera.fov * Math.PI) / 360)));
    eng.begin();
    messung?.marke('rest');
    stage.update(w, world, f.look, f.cut);
    messung?.marke('bühne');
    eng.render();
    // Für die Spur endet das Laden erst, wenn auch die Grafikkarte mit dem ersten Bild fertig ist.
    if (diagnose) gezeichnet ??= schritt('startbild');
    messung?.marke('zeichnen');
    view.drawn();
    const m = view.mode();
    sound.update(eng.camera, f.look, m.kind === 'mitfahren' && m.on.startsWith('ort:') ? (m.on as PlaceId) : null);
    ui.frame();
    ui.veil(f.veil);
    wächter.bild();
    if (now - probed > 4000) {
      probed = now;
      void eng.probe().then((q) => q && !aus && wächter.auffällig(q), () => {});
    }
    // Entstand ein Shader erst im Bild, fehlt er in `Engine.warm`.
    if (import.meta.env.DEV && eng.gl.info.programs!.length > eng.bekannt) {
      const neu = eng.gl.info.programs!.slice(eng.bekannt).map((p) => (p as unknown as { type: string }).type);
      eng.bekannt += neu.length;
      console.warn('Engine.warm:', ...neu);
    }
    messung?.marke('rest');
    js = (performance.now() - ab) / 1000;
  };
  // Kommt erst an die Reihe, wenn alle Nahdetails da sind, siehe `Tiles.work`.
  stage.tiles.lade(holePaket, lichtteil());
  requestAnimationFrame(loop);
  let begonnen = false;
  start.begun = () => {
    begonnen = true;
    if (ort) zurück(ort);
    if (!diagnose) return;
    void gezeichnet?.then(() => merkeSpur(null));
    save();
    // Wer nach einem Verlust selbst neu gewählt hat, spart nicht mehr.
    const von = wahl.quality === 'auto', gespart = von ? sparsamer > 0 : JSON.stringify(gemeint(wahl, auto.level)) !== JSON.stringify(level);
    messung = new diagnose({ own, eng, stage, view, rig, vorlauf, wahl: { auto: von, gespart }, fertig: () => void (aus = true) });
  };
  const zurück = (o: Ort): void => {
    if (o.order) view.order(o.order);
    else {
      view.order({ kind: 'frei' });
      rig.jump(o.view, true);
    }
    // Hörbar wird er mit der nächsten Berührung, vorher erlaubt es kein Browser.
    if (o.loud) void sound.toggle(true);
  };
  wo = () => {
    if (!begonnen) return null;
    const m = view.mode(), order: Order | null = m.kind === 'folge' ? { kind: 'folge', chapter: m.chapter } : m.kind === 'begleiten' || m.kind === 'mitfahren' || m.kind === 'film' ? m : null;
    return { order, view: { ...rig.now }, loud: sound.on };
  };
  if (import.meta.env.DEV) {
    const follow = (name: string) => {
      const w = shown.world, p = w.people.list.find((q) => q.name === name) ?? w.workshop.elves.find((q) => q.name === name);
      if (p) view.order({ kind: 'begleiten', who: port.idOf(p) });
    };
    Object.assign(window, { ww: { fehlt, language, get w() { return shown.world; }, shown, Vorlauf, eng, stage, rig, film, ui, port, view, sound, free: () => view.order({ kind: 'frei' }), follow } });
  }
}

/** Was in der Abwesenheit geschah: hochgerechnet, höchstens eine Woche. Liefert den Satz für das Startbild. */
function away(w: World, s: Saved): string | undefined {
  const real = (Date.now() - s.at) / 1000, sec = Math.min(real, 7 * 86400);
  if (sec < 90) return undefined;
  const hours = (sec / DAY_SECONDS) * 24, missed = Math.floor(sec / 150);
  w.day += Math.floor((w.hour + hours) / 24);
  w.hour = (w.hour + hours) % 24;
  w.people.misses += missed;
  w.people.snowman = Math.min(1, w.people.snowman + (sec / DAY_SECONDS) * 0.05);
  const span = sec > 172800 ? `${Math.round(sec / 86400)} Tage` : sec > 5400 ? `${Math.round(sec / 3600)} Stunden` : `${Math.round(sec / 60)} Minuten`;
  const late = missed === 0 ? '' : missed === 1 ? ' Herr Eilig verpasste derweil einen Zug.' : ` Herr Eilig verpasste derweil ${missed} Züge.`;
  w.chronicle.log('rückkehr', late ? `Das Große Auge ist zurück! ${span} war es fort.${late}` : `Das Große Auge ist zurück! ${span} war es fort.`, 12);
  // Was inzwischen weiterging, soll noch in diese Zeitung.
  w.stories.away(hours / 24);
  w.chronicle.print();
  return `Du warst ${real > 172800 ? `${Math.round(real / 86400)} Tage` : span} fort.${late}`;
}
