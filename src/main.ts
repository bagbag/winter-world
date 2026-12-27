import '@fontsource/barlow-semi-condensed/latin-400.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/old-standard-tt/latin-400.css';
import '@fontsource/old-standard-tt/latin-400-italic.css';
import '@fontsource/old-standard-tt/latin-700.css';
import '@fontsource/unifrakturcook/latin-700.css';
import './ui/style.css';
import * as THREE from 'three';
import { Sound } from './audio.ts';
import { damp, smooth } from './core/math.ts';
import { pose } from './core/path.ts';
import { Director, makeShots } from './film.ts';
import type { EventName } from './sim/events.ts';
import type { WeatherKind } from './sim/weather.ts';
import { DAY_SECONDS, World, type Saved } from './sim/world.ts';
import { DOORS } from './ui/advent.ts';
import { UI, type Settings } from './ui/ui.ts';
import { CameraRig } from './view/camera.ts';
import { Engine, type Quality } from './view/engine.ts';
import { Stage } from './view/stage.ts';
import { gruss } from './regions/stadt/bahnhof/gruss.ts';
import { HALF_Z, PEAK, SNOWMAN, TREE, TWEEZERS, heightAt, houses } from './world/layout.ts';

const KEY = 'tischrand';
const load = <T>(k: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(`${KEY}.${k}`) ?? 'null') as T | null;
  } catch {
    return null;
  }
};
const store = (k: string, v: unknown): void => {
  try {
    localStorage.setItem(`${KEY}.${k}`, JSON.stringify(v));
  } catch {
    // Ohne Speicher (privates Fenster) läuft die Welt trotzdem, sie erinnert sich nur nicht.
  }
};

type Follow = { name: string; note: () => string; at: (o: { x: number; y: number; z: number }) => void; train: number; dist: number; /** Aufgeschnittene Räume sieht man nur von vorn. */ front?: boolean };

async function main(): Promise<void> {
  const canvas = document.querySelector('canvas')!;
  const q = new URLSearchParams(location.search);
  const touch = matchMedia('(pointer: coarse)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const S: Settings = { quality: 'auto', route: 'auto', greeting: '', calm: reduce.matches, doors: [], ...load<Settings>('wahl') };
  if (reduce.matches) S.calm = true;
  const greet = q.get('gruss');
  if (greet) S.greeting = greet.slice(0, 36);

  const w = new World();
  const saved = load<Saved>('welt');
  if (saved?.v === 1) w.restore(saved);
  await Promise.all([document.fonts.load('600 20px "Barlow Semi Condensed"'), document.fonts.load('20px "Old Standard TT"')]).catch(() => undefined);

  const eng = new Engine(canvas);
  eng.setQuality(S.quality === 'auto' ? (touch ? 'mittel' : 'hoch') : S.quality);
  const stage = new Stage(eng, w);
  const rig = new CameraRig(eng.camera, canvas);
  const film = new Director(makeShots());
  const sound = new Sound(w);
  stage.sky.onBurst = (x, y, z) => sound.burst(x, y, z);

  // Vorlauf: Beim Herantreten ist schon alles unterwegs.
  for (let i = 0; i < 2700; i++) w.step(1 / 30);
  if (saved?.v === 1) away(w, saved);

  let mode: 'film' | 'frei' = 'film', follow: Follow | null = null, ride = false, photo = false, aperture = 1.4, photoFocus = 0;
  let warp: number | null = null, idle = 0, started = false, pace = 1, pending: (() => void) | null = null;
  const at = { x: 0, y: 0, z: 0 };

  const toFree = () => {
    if (mode === 'frei') return;
    mode = 'frei';
    const d = new THREE.Vector3();
    eng.camera.getWorldDirection(d);
    rig.adopt(eng.camera.position, eng.camera.position.clone().addScaledVector(d, Math.min(200, eng.focus)));
  };
  const release = () => {
    if (follow) ui.clearCard();
    follow = null;
    ride = false;
    rig.locked = false;
  };
  const start = (f: Follow) => {
    toFree();
    follow = f;
    ride = false;
    rig.locked = true;
    rig.jump(f.front ? { dist: f.dist, yaw: 0, pitch: 0.1 } : { dist: f.dist, pitch: Math.max(0.42, Math.min(0.85, rig.goal.pitch)) });
    ui.card(f.name, f.note(), 0, [...(f.train >= 0 ? ([['mitfahren', 'Vorn mitfahren']] as [string, string][]) : []), ['los', 'Loslassen']]);
  };
  const person = (name: string): Follow | null => {
    const p = w.people.list.find((k) => k.name === name);
    return p ? { name: p.name, note: () => p.note || 'ist einfach da', at: (o) => Object.assign(o, { x: p.x, y: p.y + 0.8, z: p.z }), train: -1, dist: 15 } : elf(name);
  };
  const elf = (name: string): Follow | null => {
    const e = w.workshop.elves.find((k) => k.name === name);
    return e ? { name: e.name, note: () => e.note || e.job, at: (o) => Object.assign(o, { x: e.x, y: e.y + 0.6, z: e.z }), train: -1, dist: 9, front: true } : null;
  };

  const ui = new UI(
    {
      start: (s) => {
        started = true;
        if (s) void sound.toggle(true);
      },
      film: () => {
        release();
        if (mode === 'film') toFree();
        else {
          mode = 'film';
          film.cut();
        }
      },
      hour: (h) => {
        warp = null;
        w.hour = h;
      },
      pace: () => (pace = pace === 1 ? 6 : pace === 6 ? 0 : 1),
      weather: (k) => {
        w.weather.auto = k === 'auto';
        if (k !== 'auto') w.weather.set(k, 1e9);
        else w.weather.set(w.weather.kind, 20);
      },
      surprise: () => surprise(),
      door: (n) => door(n),
      paper: () => {
        const e = w.chronicle.print();
        w.chronicle.unread = false;
        return e;
      },
      sound: () => void sound.toggle(),
      photo: (on) => {
        photo = on;
        photoFocus = 0;
        if (on) toFree();
      },
      aperture: (v) => (aperture = v),
      shoot: () => (shoot = true),
      settings: (s) => {
        store('wahl', s);
        apply(s);
      },
      release: () => release(),
      ride: () => {
        ride = !ride;
        rideYaw = 0;
        document.querySelector('[data-a=mitfahren]')!.textContent = ride ? 'Aussteigen' : 'Vorn mitfahren';
      },
      hide: () => undefined,
    },
    S,
  );
  let shoot = false, rideYaw = 0;
  let level: Quality = eng.quality;
  const apply = (s: Settings) => {
    w.rail.route = s.route;
    gruss.text = s.greeting || 'Frohe Weihnachten!';
    stage.sky.calm = film.still = s.calm;
    const want: Quality = s.quality === 'auto' ? (touch ? 'mittel' : 'hoch') : s.quality;
    if (want !== level) eng.setQuality((level = want));
  };
  w.rail.route = S.route;
  stage.sky.calm = film.still = S.calm;
  if (S.greeting) gruss.text = S.greeting;
  reduce.addEventListener('change', () => (stage.sky.calm = film.still = S.calm = reduce.matches));

  const surprise = () => {
    const night = w.daylight < 0.1;
    const list: [EventName, string, string][] = [['katze', 'Klick.', 'Hat da etwas geschnurrt?'], ['schneesturm', 'Klick.', 'Oh. Das war der Sturm.'], ['nebel', 'Klick.', 'Wo ist die Stadt hin?'], ['laternen', 'Klick.', 'Irgendwo werden Laternen angezündet.'], ['stromausfall', 'Klick.', 'Das war wohl der falsche Knopf.'],
      ...(night ? ([['polarlicht', 'Klick.', 'Schau mal nach oben.'], ['feuerwerk', 'Klick.', 'Über dem Markt tut sich etwas.'], ['schlitten', 'Klick.', 'Hörst du die Glöckchen?'], ['sternschnuppe', 'Klick.', 'Schnell, wünsch dir was!']] as [EventName, string, string][]) : [])];
    const order = list.map((l) => [Math.random(), l] as const).sort((a, b) => a[0] - b[0]);
    for (const [, [n, a, b]] of order)
      if (w.events.trigger(n)) {
        if (n === 'nebel' || n === 'schneesturm') ui.weather('auto'), (w.weather.auto = true);
        if (!follow) ui.card(a, b, 5);
        return;
      }
  };

  const door = (n: number) => {
    const d = DOORS[n - 1]!;
    release();
    ui.card(`${n}. ${d.title}`, d.text, 11);
    const go = () => {
      if (d.weather) {
        w.weather.set(d.weather, 100);
        if (d.weather === 'klar') w.weather.cloud = Math.min(w.weather.cloud, 0.2);
        w.weather.auto = true;
        ui.weather('auto');
      }
      if (d.grace) w.people.grace = true;
      if (d.event) w.events.trigger(d.event);
      if (d.shot) {
        mode = 'film';
        film.cut(d.shot);
      } else if (d.view) {
        toFree();
        const [x, z, yaw, pitch, dist] = d.view;
        rig.jump({ x, z, yaw, pitch, dist }, S.calm);
      } else if (d.person) {
        const f = person(d.person);
        if (f) {
          start(f);
          ui.card(`${n}. ${d.title}`, d.text, 0, [['los', 'Loslassen']]);
          noteFrom = w.time + 9;
        }
      }
      idle = -40;
    };
    if (d.hour === undefined || Math.abs(d.hour - w.hour) < 0.3) go();
    else {
      warp = d.hour;
      pending = go;
      if (d.view) {
        toFree();
        const [x, z, yaw, pitch, dist] = d.view;
        rig.jump({ x, z, yaw, pitch, dist: Math.max(dist, 60) }, S.calm);
      }
    }
  };
  let noteFrom = 0;

  /* ------------------------------------------------------------- Antippen */
  const v = new THREE.Vector3(), o = pose();
  const marks: [string, string, number, number, number][] = [
    ['Das Große Ding', 'Seit Menschengedenken im Feld. Touristisch gut erschlossen.', TWEEZERS[0], 4, TWEEZERS[1]],
    ['Der Große Baum', 'Elf Einheiten hoch, davon eine Stern.', TREE[0], 6, TREE[1]],
    ['Sternwarte Tellerrand', 'Beobachtet das Große Auge. Vormittags wird geschlafen, bitte nicht zu nah heranschauen.', PEAK.x + 2.4, PEAK.y + 3, PEAK.z - 1.4],
    ['Eisloch', 'Darunter ist es tief. Nachts, sagt Ansgar, leuchtet da was.', 61.6, 0, 39.5],
    ['Burgruine', 'Das Feuer brennt immer. Wer es schürt, ist ungeklärt.', -80, 10, -33],
    ['Fuchsbau', 'Riecht schwach nach Bratwurst.', -71, 2, -26.5],
    ['Schaltpult', 'Fünf Hebel, fünf Viertel. Pfotenabdrücke auf der Abdeckung.', stage.room.panel.x, stage.room.panel.y, stage.room.panel.z],
    ['Keks', 'Angebissen. Größe etwa ein Marktplatz.', -46, -5, 79],
    ['Farbdöschen', 'Lackrot und Tannengrün. Der Deckel sitzt nicht richtig.', 50, -4, 79],
    ['Die Kapelle', 'Kleinste Glocke der Platte, größtes Selbstbewusstsein.', 66.8, 13.5, -25],
    ['Geschenkefabrik', 'Eigenes Aggregat. Ein Stromausfall ist hier nur ein Gerücht.', -81, 16.2, 75],
  ];
  rig.onTap = (px, py) => {
    if (photo) {
      const g = rig.ground(px, py);
      if (g) photoFocus = eng.camera.position.distanceTo(g);
      return;
    }
    if (!started || ui.woke) return;
    let best = Infinity, hit: (() => void) | null = null;
    const test = (x: number, y: number, z: number, bias: number, fn: () => void) => {
      v.set(x, y, z).project(eng.camera);
      if (v.z > 1) return;
      const d = Math.hypot(((v.x + 1) / 2) * innerWidth - px, ((1 - v.y) / 2) * innerHeight - py);
      const depth = eng.camera.position.distanceTo(v.set(x, y, z));
      const reach = Math.max(touch ? 26 : 16, (bias * innerHeight) / depth);
      if (d < reach && d / reach + depth * 0.0004 < best) {
        best = d / reach + depth * 0.0004;
        hit = fn;
      }
    };
    for (const p of w.people.list) if (p.visible) test(p.x, p.y + 0.6, p.z, 1.3, () => start(person(p.name)!));
    // Wichtel nur von vorn, sonst träfe man sie durch den Berg.
    if (eng.camera.position.z > HALF_Z) for (const e of w.workshop.elves) if (e.visible) test(e.x, e.y + 0.5, e.z, 1, () => start(elf(e.name)!));
    for (const c of w.traffic.cars) {
      w.traffic.pose(c, o);
      test(o.x, 0.8, o.z, 2.2, () => start({ name: c.name, note: () => c.note, at: (k) => { w.traffic.pose(c, o); Object.assign(k, { x: o.x, y: 0.9, z: o.z }); }, train: -1, dist: 20 }));
    }
    w.rail.trains.forEach((t, i) => t.cars.forEach((_, k) => {
      w.rail.carPose(t, k, o);
      test(o.x, 1.2, o.z, 3, () => start({ name: t.name, note: () => t.note, at: (q2) => { w.rail.carPose(t, Math.min(1, t.cars.length - 1), o); Object.assign(q2, { x: o.x, y: 1.2, z: o.z }); }, train: i, dist: 30 }));
    }));
    test(SNOWMAN[0], 1.4, SNOWMAN[1], 2, () => ui.card('Der Schneemann', `Zurzeit ${(1 + w.people.snowman * 5.2).toFixed(1).replace('.', ',')} Einheiten hoch. Die Kinder haben Pläne.`, 7));
    for (const [n, t, x, y, z] of marks) test(x, y, z, 3.4, () => ui.card(n, t, 7));
    for (const h of houses) test(h.x, h.y + 2.4, h.z, 4.5, () => ui.card(h.name, houseText(w, h.id), 6));
    if (hit) (hit as () => void)();
    else if (follow) release();
  };
  rig.onInput = () => {
    idle = 0;
    if (started && mode === 'film') toFree();
  };

  addEventListener('resize', () => eng.resize());
  const save = () => store('welt', w.save());
  setInterval(save, 15000);
  addEventListener('pagehide', save);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    save();
    setTimeout(() => location.reload(), 600);
  });

  /* ---------------------------------------------------------------- Bild */
  let last = performance.now(), frames = 0, slow = 0, tick = 0, ap = 1, veil = 1, tunnel = 0;
  canvas.addEventListener('pointermove', (e) => {
    if (ride && e.buttons) rideYaw = Math.max(-2, Math.min(2, rideYaw - e.movementX * 0.004));
  });
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const raw = Math.max(0, now - last) / 1000, dt = Math.min(0.1, raw);
    last = now;
    if (warp !== null) {
      // Zeit läuft vor bis zur gewünschten Stunde
      const left = (((warp - w.hour) % 24) + 24) % 24;
      w.dayRate = (Math.max(1.2, Math.min(7, left * 2.2)) * DAY_SECONDS) / 24;
      if (left < 0.12 || left > 23.7) {
        w.hour = warp;
        warp = null;
        pending?.();
        pending = null;
      }
    } else w.dayRate = pace;
    w.advance(dt);

    let focus: number, want: number;
    if (mode === 'film') {
      const f = film.update(dt, w, eng.camera);
      focus = f.focus;
      // In der Weite ist alles scharf, erst aus der Nähe tritt der Hintergrund zurück.
      want = f.aperture * smooth(110, 30, focus);
      veil = film.veil;
      v.copy(f.look);
    } else {
      veil = damp(veil, 0, 5, dt);
      if (follow) {
        follow.at(at);
        ui.note(w.time > noteFrom ? follow.note() : (document.querySelector('#kopf span')?.textContent ?? ''));
      }
      rig.update(dt, follow ? at : null, S.calm);
      v.set(rig.now.x, rig.now.y, rig.now.z);
      focus = eng.camera.position.distanceTo(v);
      want = 0.5 * smooth(70, 20, focus);
      if (ride && follow && follow.train >= 0) {
        const t = w.rail.trains[follow.train]!;
        w.rail.point(t, -0.3, o);
        const x = o.x, z = o.z;
        w.rail.carPose(t, 0, o);
        const a = Math.atan2(o.dx, o.dz) + rideYaw;
        eng.camera.position.set(x - o.dz * 0.05, 2.15, z + o.dx * 0.05);
        eng.camera.lookAt(x + Math.sin(a) * 12, 1.7, z + Math.cos(a) * 12);
        focus = 16;
        want = 0;
        v.set(x, 1, z);
      }
      if (started && !photo && !follow) idle += dt;
      if (idle > 75 && !S.calm && !document.querySelector('dialog[open]')) {
        mode = 'film';
        film.cut();
        idle = 0;
      }
    }
    // Im Tunnel ist es dunkel
    const c = eng.camera.position;
    tunnel = damp(tunnel, ride && heightAt(c.x, c.z) > 5 ? 0.97 : 0, 7, dt);
    if (photo) {
      want = aperture;
      if (photoFocus) focus = photoFocus;
    }
    ap = damp(ap, want, 4, dt);
    eng.focus = damp(eng.focus, focus, mode === 'film' ? 30 : 8, dt);
    eng.aperture = ap;
    // Im Fotomodus bestimmt der Regler die Unschärfe allein, sonst bleibt sie dezent.
    eng.sharp = photo ? 0.04 : 0.4;
    eng.blur = photo ? 0.0125 : 0.006;
    const narrow = innerWidth / innerHeight;
    const fov = ride ? 62 : narrow < 0.8 ? 46 : 32;
    const near = ride ? 0.15 : Math.max(0.3, Math.min(6, focus * 0.06));
    if (Math.abs(eng.camera.fov - fov) > 0.1 || Math.abs(eng.camera.near - near) > near * 0.04) {
      eng.camera.fov = fov;
      eng.camera.near = near;
      eng.camera.updateProjectionMatrix();
    }
    eng.camera.updateMatrixWorld();
    w.viewer.look(c, v, mode === 'frei');
    stage.sky.setScale(eng.height / (2 * Math.tan((fov * Math.PI) / 360)));
    eng.begin();
    stage.update(w, dt, v);
    eng.render();
    if (shoot) {
      shoot = false;
      canvas.toBlob((b) => {
        if (!b) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = `tischrand-tag-${w.day}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      });
    }
    sound.update(eng.camera);
    ui.frame(mode === 'film', Math.max(veil, tunnel));

    if ((tick += dt) > 0.25) {
      tick = 0;
      ui.clock(w.day, w.hour, pace === 1 ? '1×' : pace ? '6×' : 'Ⅱ', { klar: 'klar', wolken: 'bedeckt', schnee: 'Schneefall', sturm: 'Schneesturm', nebel: 'Nebel' }[w.weather.kind as WeatherKind]);
      ui.state(mode === 'film', sound.on, w.chronicle.unread);
    }
    // Automatische Detailstufe: nur nach unten, nach anhaltend zähen Bildern
    if (S.quality === 'auto' && document.visibilityState === 'visible' && raw < 0.5) {
      frames++;
      if (raw > 1 / 38) slow++;
      if (frames >= 150) {
        if (slow > 75 && level !== 'niedrig') eng.setQuality((level = level === 'hoch' ? 'mittel' : 'niedrig'));
        frames = slow = 0;
      }
    }
  };
  requestAnimationFrame(loop);
  if (import.meta.env.DEV) Object.assign(window, { ww: { w, eng, stage, rig, film, ui, free: () => { started = true; toFree(); }, follow: (n: string) => start(person(n)!) } });
}

/** Was in der Abwesenheit geschah: hochgerechnet, höchstens eine Woche. */
function away(w: World, s: Saved): void {
  const sec = Math.min((Date.now() - s.at) / 1000, 7 * 86400);
  if (sec < 90) return;
  const hours = (sec / DAY_SECONDS) * 24, missed = Math.floor(sec / 150);
  w.day += Math.floor((w.hour + hours) / 24);
  w.hour = (w.hour + hours) % 24;
  w.people.misses += missed;
  w.people.snowman = Math.min(1, w.people.snowman + (sec / DAY_SECONDS) * 0.05);
  const span = sec > 172800 ? `${Math.round(sec / 86400)} Tage` : sec > 5400 ? `${Math.round(sec / 3600)} Stunden` : `${Math.round(sec / 60)} Minuten`;
  w.chronicle.log('rückkehr', `Das Große Auge ist zurück! ${span} war es fort. Herr Eilig verpasste derweil ${missed} Züge.`, 12);
  w.chronicle.unread = true;
}

function houseText(w: World, id: number): string {
  const h = houses[id]!;
  const who = w.people.list.filter((p) => p.home === h), home = who.filter((p) => p.inside);
  const gift = h.role === 'chalet' ? 'Päckchen kommen hier mit der Gondel.' : w.parcels.delivered.has(id) ? 'Das Päckchen ist da, der Baum leuchtet.' : 'Wartet noch auf ein Päckchen.';
  if (w.power.failed[h.quarter]) return 'Alles dunkel. Jemand sucht Streichhölzer.';
  if (!who.length) return gift;
  return `${home.length ? `${home[0]!.name} ist ${home[0]!.awake ? 'daheim' : 'im Bett'}.` : 'Gerade niemand da.'} ${gift}`;
}

main().catch((e: unknown) => {
  console.error(e);
  const d = document.createElement('div');
  d.id = 'meldung';
  d.textContent = 'Die Anlage braucht einen Browser mit WebGL 2. Bitte aktiviere die Hardwarebeschleunigung oder öffne die Seite in einem anderen Browser.';
  document.body.append(d);
});
