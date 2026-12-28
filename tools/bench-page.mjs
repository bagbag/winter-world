/**
 * Öffnet die Anlage zum Messen und hält ihre eigene Bildschleife an. Danach rechnet und zeichnet nur, wer `bench` ruft:
 * Gleiche Schrittfolge ergibt gleiche Welt, und kein fremdes Bild zählt mit. Braucht die Entwicklungsfassung (window.ww).
 */
import { findChromium } from './chromium.mjs';

export const launch = () =>
  // channel: volles Chromium ohne Fenster. Die abgespeckte Fassung rechnet Grafik ohne Grafikkarte.
  findChromium().launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });

/** Feste Stufe, sonst regelt die Seite unter Last herunter und jede Zeile misst etwas anderes. Sie muss vor dem Aufbau feststehen. */
export async function newPage(browser, level) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 });
  await context.addInitScript((quality) => localStorage.setItem('tischrand.wahl', JSON.stringify({ quality })), level);
  const page = await context.newPage();
  // Ohne Verbindung zum Entwicklungsserver lädt die Seite nicht neu, wenn jemand Dateien ändert.
  await page.routeWebSocket(/.*/, () => {});
  return page;
}

export async function openBench(browser, url, level) {
  const page = await newPage(browser, level), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => real((t) => window.benchHeld || f(t));
    // Beim Fertigwerden der Seite sofort anhalten: Kein Lauf soll davon abhängen, wie viele Bilder vorher liefen.
    let ww;
    Object.defineProperty(window, 'ww', { configurable: true, get: () => ww, set: (v) => ((ww = v), (window.benchHeld = true)) });
  });
  await page.goto(url);
  await page.waitForFunction(() => window.ww, null, { timeout: 60_000, polling: 50 }).catch(() => {
    throw new Error(`Die Seite meldet kein window.ww. ${errors.join(' | ')}`);
  });
  const gpu = await page.evaluate(() => {
    const { w, eng, stage, rig, view, port, free } = window.ww, gl = eng.gl.getContext(), px = new Uint8Array(4), { info } = eng.gl;
    /** Ein Bild wie in main.ts, ohne Klang und Oberfläche. `draw: false` rechnet nur Welt und Bühne. */
    const frame = (dt, draw = true) => {
      const t0 = performance.now();
      port.tick();
      w.advance(dt);
      const f = view.update(dt);
      eng.focus = f.focus;
      eng.aperture = f.aperture;
      eng.sharp = 0.4;
      eng.blur = 0.006;
      w.viewer.look(eng.camera.position, f.look, !f.film);
      stage.sky.setScale(eng.height / (2 * Math.tan((eng.camera.fov * Math.PI) / 360)));
      eng.begin();
      stage.update(w, dt, f.look);
      if (!draw) return null;
      eng.render();
      const t1 = performance.now();
      // Wartet, bis die Grafik fertig ist. Erst damit zählt ihre Zeit mit.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { all: performance.now() - t0, cpu: t1 - t0, calls: info.render.calls, triangles: info.render.triangles };
    };
    const jump = ([x, z, yaw, pitch, dist]) => {
      free();
      rig.onInput();
      rig.jump({ x, z, yaw, pitch, dist }, true);
    };
    /** Klares Wetter ohne Reste vom Vorlauf, dann drei Sekunden Weltzeit, bis Lichter und Karten eingeschwungen sind. */
    const settle = (hour, view) => {
      w.hour = hour;
      w.weather.auto = false;
      w.weather.set('klar', 1e9);
      Object.assign(w.weather, { snowfall: 0, wind: 0.15, cloud: 0, mist: 0, cover: 0.45 });
      jump(view);
      for (let i = 0; i < 90; i++) frame(1 / 30, false);
    };
    /** Alle Nahdetails sofort fertig bauen, für Messungen im Beharrungszustand */
    const complete = () => {
      while (stage.tiles.work(stage.view, 50) > 0);
      for (const t of stage.tiles.list) t.here = 1;
    };
    window.bench = { frame, jump, settle, complete };
    const x = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  });
  if (/swiftshader|llvmpipe|software/i.test(gpu)) throw new Error(`Keine echte Grafikkarte: ${gpu}`);
  return { page, gpu, errors };
}
