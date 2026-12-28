import '@fontsource/barlow-semi-condensed/latin-400.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/old-standard-tt/latin-400.css';
import '@fontsource/old-standard-tt/latin-400-italic.css';
import '@fontsource/old-standard-tt/latin-700.css';
import '@fontsource/unifrakturcook/latin-700.css';
import './grund.css';
import { Quaternion, Vector3 } from 'three';
import { Sound } from './audio.ts';
import type { PlaceId, Prefs, Store } from './contract.ts';
import { damp } from './core/math.ts';
import { Director, makeShots } from './film.ts';
import { announce } from './regions/all-sounds.ts';
import { network } from './regions/network.ts';
import { Session } from './session.ts';
import { Shown } from './shown.ts';
import { SimPort, type Kept } from './sim/port.ts';
import { read, restore, snapshot, type Saved } from './sim/save.ts';
import { Takt } from './sim/takt.ts';
import { DAY_SECONDS, World } from './sim/world.ts';
import { ENGLISCH_FERTIG, fehlt, sprache, stelle, t, type Sprache } from './sprache/index.ts';
import { mountUi } from './ui/mount.ts';
import { citySetting } from './view/camera/city.ts';
import { FilmGuard } from './view/camera/film-guard.ts';
import { CameraRig } from './view/camera/rig.ts';
import { Engine, type Quality } from './view/engine.ts';
import { plantTrees } from './view/nature.ts';
import { places } from './view/cabin/places.ts';
import { plätze } from './view/mittendrin/index.ts';
import { Stage } from './view/stage.ts';
import { Stufe } from './view/stufe.ts';
import { Vorlauf } from './vorlauf.ts';

const WORLD = 'tischrand.welt';
/** Ohne Speicher (privates Fenster) läuft die Welt trotzdem, sie erinnert sich nur nicht. */
const store: Store = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      // siehe oben
    }
  },
};
function loadWorld(): (Saved & Kept) | null {
  try {
    // Die Oberfläche legt Gruß, Weiche und Zeitungen daneben ab und prüft sie selbst.
    const raw = JSON.parse(store.getItem(WORLD) ?? 'null') as Kept | null, s = read(raw);
    return s && { ...raw!, ...s };
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  const canvas = document.querySelector('canvas')!, root = document.querySelector<HTMLElement>('#pult')!;
  const coarse = matchMedia('(pointer: coarse)').matches, reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const own = new World(network.lines[0]!.trains), shown = new Shown(own), saved = loadWorld();
  if (saved) restore(own, saved);
  // Vor dem ersten Schild. Lädt das Wörterbuch nicht, bleibt alles deutsch.
  await Promise.all([speak(chosen().sprache), document.fonts.load('600 20px "Barlow Semi Condensed"'), document.fonts.load('20px "Old Standard TT"')]).catch(() => undefined);

  const eng = new Engine(canvas), auto = new Stufe(coarse ? 'mittel' : 'hoch');
  let quality = chosen().quality, level: Quality = quality === 'auto' ? auto.level : quality;
  eng.setQuality(level);
  const stage = new Stage(eng, own), sound = new Sound(shown);
  announce(sound, own);
  stage.sky.onBurst = (x, y, z) => sound.burst(x, y, z);

  // Vorlauf: Beim Herantreten ist schon alles unterwegs.
  for (let i = 0; i < 2700; i++) own.step(1 / 30);
  const gone = saved ? away(own, saved) : undefined;
  own.events.takt = new Takt(own);
  if (saved) own.events.takt.load(saved.takt, (Date.now() - saved.at) / 1000);

  const setting = citySetting(shown), rig = new CameraRig(eng.camera, setting), film = new Director(makeShots(), new FilmGuard(setting));
  const { panel } = stage.room, port = new SimPort(shown, {
    touch: (name, p) => sound.touch(name, p.x, p.y, p.z),
    puff: (p) => stage.sky.puff(p.x, p.y, p.z, 0.4, 1, 1.1, 0.5),
    // Kugelgriffe am Schaltpult, wie view/room.ts sie setzt
  }, { panel, levers: Array.from({ length: 5 }, (_, i) => ({ x: panel.x - 1.5, y: panel.y + 1.85, z: panel.z - 6.4 + i * 2.3 })), view: setting.view });
  if (saved) port.restore(saved);
  port.open();
  const view = new Session(canvas, shown, port, rig, film, plantTrees(), { seat: (train, out, sight) => stage.rolling.passenger(train, out, sight) ?? stage.rolling.eye(train, out), front: (train, out) => stage.rolling.eye(train, out), both: (train) => stage.rolling.seats(train) }, sound.folge, () => stage.rolling.beside());
  eng.scene.add(view.hints.group);
  Object.assign(places, plätze({ calm: () => stage.sky.calm, hoch: () => innerWidth / innerHeight < 0.8, puff: (...a) => stage.sky.puff(...a), rider: (id) => void (stage.scenery.rider = id), leute: (f) => void stage.guests.push(...f), schein: (s) => void (stage.cabin.schein = s), winkt: (id) => void (stage.rolling.winkt = id), ballon: () => void (stage.sky.mitflug = true) }));
  view.on((e) => e.kind === 'ansage' && sound.gong());
  port.on((e) => e.kind === 'geschehen' && e.on && e.what.mein === 'ruft' && sound.gong());

  const prefs = (p: Prefs): void => {
    const calm = p.motion === 'ruhig' || (p.motion === 'system' && reduce.matches);
    stage.sky.calm = calm;
    stage.room.calm = calm;
    stage.scenery.calm = calm;
    view.setup(p, calm);
    // Nur eine neue Wahl zählt, sonst nähme jede andere Einstellung die automatisch gesenkte Stufe zurück.
    if (p.quality === quality) return;
    quality = p.quality;
    const want = quality === 'auto' ? auto.reset() : quality;
    if (want !== level) eng.setQuality((level = want));
  };
  const language = async (l: Prefs['sprache']): Promise<boolean> => {
    const before = sprache(), ok = await speak(l);
    if (sprache() !== before) ui.renew();
    return ok;
  };
  const ui = mountUi({ root, world: port, view, sound, store, prefs, ...(gone && { away: gone }), ...(zweisprachig && { language }), credits: async () => (await import('./credits/index.ts')).credits });
  // Der Gruß aus dem Link gilt nur für diesen Besuch.
  const greeting = new URLSearchParams(location.search).get('gruss');
  if (greeting) port.greet(greeting, false);

  addEventListener('resize', () => {
    eng.resize();
    view.resize();
  });
  const save = () => store.setItem(WORLD, JSON.stringify({ ...snapshot(own), ...port.kept() }));
  setInterval(save, 15000);
  addEventListener('pagehide', save);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    save();
    setTimeout(() => location.reload(), 600);
  });

  /* ---------------------------------------------------------------- Bild */
  let last = performance.now(), aperture = 0, rest = 0;
  const stood = new Vector3(), turned = new Quaternion();
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const raw = Math.max(0, now - last) / 1000, dt = Math.min(0.1, raw), world = view.frozen ? 0 : dt;
    last = now;
    if (world) {
      port.tick();
      shown.advance(world);
    }
    // Wer noch im Päckchen sitzt oder am Zaun steht, meldet sich in jedem Bild neu.
    stage.scenery.rider = stage.rolling.winkt = null;
    stage.sky.mitflug = false;
    stage.guests.length = 0;
    const f = view.update(dt), w = shown.world;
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
    stage.update(w, world, f.look, f.cut);
    eng.render();
    view.drawn();
    const m = view.mode();
    sound.update(eng.camera, f.look, m.kind === 'mitfahren' && m.on.startsWith('ort:') ? (m.on as PlaceId) : null);
    ui.frame();
    ui.veil(f.veil);

    // Der Wechsel der Detailstufe kostet ein langes Bild. Hinauf geht es deshalb nur im Schnitt oder wenn die Kamera ruht.
    const c = eng.camera;
    rest = c.position.distanceToSquared(stood) < 1e-6 && Math.abs(c.quaternion.dot(turned)) > 1 - 1e-9 ? rest + dt : 0;
    stood.copy(c.position);
    turned.copy(c.quaternion);
    if (quality === 'auto' && document.visibilityState === 'visible' && auto.frame(raw, f.cut || rest > 1)) eng.setQuality((level = auto.level));
  };
  requestAnimationFrame(loop);
  if (import.meta.env.DEV) {
    const follow = (name: string) => {
      const w = shown.world, p = w.people.list.find((q) => q.name === name) ?? w.workshop.elves.find((q) => q.name === name);
      if (p) view.order({ kind: 'begleiten', who: port.idOf(p) });
    };
    Object.assign(window, { ww: { fehlt, language, get w() { return shown.world; }, shown, Vorlauf, eng, stage, rig, film, ui, port, view, sound, free: () => view.order({ kind: 'frei' }), follow } });
  }
}

/** Nur in der Entwicklungsfassung: `?sprache=en` (oder `de`) zeigt den Umschalter schon, bevor alles übersetzt ist. */
const ansicht = import.meta.env.DEV ? new URLSearchParams(location.search).get('sprache') : null;
const zweisprachig = ENGLISCH_FERTIG || ansicht !== null;

/** Detailstufe und Sprache gelten vor dem ersten Bild, also ehe die Oberfläche steht. */
function chosen(): Pick<Prefs, 'quality' | 'sprache'> {
  let p: Partial<Prefs> | null = null;
  try {
    p = JSON.parse(store.getItem('tischrand.wahl') ?? 'null') as Partial<Prefs> | null;
  } catch {
    // Unlesbares gilt als nichts gewählt.
  }
  const { quality: q } = p ?? {}, s = !zweisprachig ? null : ansicht || p?.sprache;
  return { quality: q === 'niedrig' || q === 'mittel' || q === 'hoch' ? q : 'auto', sprache: s === 'de' || s === 'en' ? s : 'auto' };
}

const SEITE = { titel: 'Der Tisch am Rand der Welt', leinwand: 'Weihnachtliche Modellbau-Anlage' };
let asked = 0;
/** Stellt die Anzeigesprache um. Wer zweimal schnell wählt, bekommt die letzte Wahl. false: Das Wörterbuch war nicht zu laden. */
async function speak(l: Prefs['sprache']): Promise<boolean> {
  const mine = ++asked, want: Sprache = l !== 'auto' ? l : !zweisprachig ? 'de' : navigator.languages.find((q) => /^(de|en)\b/i.test(q))?.toLowerCase().startsWith('de') ? 'de' : 'en';
  try {
    const { texte } = want === 'en' ? await import('./sprache/en.ts') : { texte: {} };
    if (mine !== asked) return true;
    if (want !== sprache()) stelle(want, texte);
  } catch {
    return false;
  }
  document.documentElement.lang = want;
  document.title = t(SEITE.titel);
  document.querySelector('canvas')!.setAttribute('aria-label', t(SEITE.leinwand));
  return true;
}

/** Was in der Abwesenheit geschah: hochgerechnet, höchstens eine Woche. Liefert den Satz für die Startkarte. */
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

main().catch((e: unknown) => {
  console.error(e);
  const d = document.createElement('div');
  d.id = 'meldung';
  d.textContent = t('Die Anlage braucht einen Browser mit WebGL 2. Bitte aktiviere die Hardwarebeschleunigung oder öffne die Seite in einem anderen Browser.');
  document.body.append(d);
});
