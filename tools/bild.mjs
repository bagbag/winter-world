#!/usr/bin/env node
// Bilder aus einem warmen Browser: Die Welt wird je Adresse nur einmal geladen, danach fährt nur noch die Kamera.
//
//   npm run -s bild -- <ordner> <stunde> <hoch|mittel|niedrig> name:x,z,abstand,neigung,drehung ... [Schalter]
//     --url http://localhost:5203   Entwicklungsserver, Vorgabe 5199
//     --wetter schnee               klar, wolken, schnee, sturm, nebel
//     --warten 60                   so viele Sekunden Weltzeit nach dem Stellen der Uhr, Vorgabe 2
//     --gross 390x844               Bildgröße, Vorgabe 1200x720
//     --bedienung                   Oberfläche mit aufs Bild
//     --y 8                         Höhe des Blickpunkts, Vorgabe 0.5
//     --vorher "ww.free()"          eigener Schritt im Browser vor jedem Bild, sein Ergebnis wird ausgegeben; danach lädt die Seite neu
//     --folge 12x0.25               je Ansicht 12 Bilder im Abstand von 0,25 s Weltzeit
//   npm run -s bild -- --stand | --ende
//
// Der Dienst startet beim ersten Aufruf von selbst und endet nach 20 Minuten Ruhe. Ruhende Seiten zeichnen nicht.
// Ändert sich der Quelltext, meldet Vite das, und die Seite lädt vor dem nächsten Bild neu.
import { spawn } from 'node:child_process';
import { mkdirSync, openSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 5209, AT = `http://127.0.0.1:${PORT}`, SELF = fileURLToPath(import.meta.url), VERSION = String(statSync(SELF).mtimeMs);
const PAGES = 5, TOGETHER = 3, REST = 20 * 60_000, IDLE = 4 * 60_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Läuft in der Seite, vor deren eigenem Code: Bilder entstehen nur auf Zuruf, mit eigener Uhr. */
const hold = (quality) => {
  localStorage.clear();
  localStorage.setItem('tischrand.wahl', JSON.stringify({ quality }));
  const real = requestAnimationFrame.bind(window);
  let queue = [], clock = performance.now();
  window.requestAnimationFrame = (f) => (queue.push(f), queue.length);
  window.__bilder = async (n, ms) => {
    for (let i = 0; i < n; i++) {
      await new Promise(real);
      const now = queue;
      queue = [];
      clock += ms;
      for (const f of now) f(clock);
    }
    await new Promise(real);
  };
};
/** Läuft in der Seite: Uhr, Wetter und Kamera stellen, Nahdetails fertig bauen */
const aim = async ({ hour, weather, wait, view: [x, z, dist, pitch, yaw], y }) => {
  const { w, rig, stage, free } = window.ww;
  w.weather.auto = false;
  w.weather.set(weather, 1e9);
  w.hour = hour;
  for (let i = 0; i < wait * 30; i++) w.step(1 / 30);
  free();
  rig.onInput();
  rig.jump({ x, y, z, yaw, pitch, dist }, true);
  const t = performance.now();
  while (stage.tiles.pending && performance.now() - t < 15000) stage.tiles.work({ look: { x, z } }, 100);
  // Neue Kacheln blenden 1,2 s ein.
  await window.__bilder(28, 50);
  return stage.tiles.pending;
};

async function serve() {
  const { launch } = await import('./bench-page.mjs');
  const browser = await launch(), pages = new Map();
  let running = 0, used = Date.now();
  const waiting = [];
  const turn = async (job) => {
    if (running >= TOGETHER) await new Promise((r) => waiting.push(r));
    else running++;
    try {
      return await job();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  };
  const open = async (q) => {
    const key = [q.url, q.quality, q.size].join(' ');
    let e = pages.get(key);
    if (!e) {
      if (pages.size >= PAGES) {
        const old = [...pages].filter(([, p]) => !p.busy).sort((a, b) => a[1].used - b[1].used)[0];
        if (old) pages.delete(old[0]), await old[1].context.close();
      }
      e = { stale: true, busy: 0, used: 0, line: Promise.resolve(), errors: [] };
      pages.set(key, e);
      e.ready = (async () => {
        const [width, height] = q.size.split('x').map(Number);
        e.context = await browser.newContext({ viewport: { width, height } });
        e.page = await e.context.newPage();
        e.page.on('pageerror', (x) => e.errors.push(x.message));
        await e.page.addInitScript(hold, q.quality);
        await e.page.routeWebSocket(/.*/, (ws) => {
          const server = ws.connectToServer();
          server.onMessage((m) => {
            if (/"type":"(update|full-reload)"/.test(String(m))) e.stale = true;
            else ws.send(m);
          });
        });
      })();
    }
    return e;
  };
  const shoot = async (q) => {
    const e = await open(q);
    e.busy++;
    const before = e.line;
    let done;
    e.line = new Promise((r) => (done = r));
    try {
      await e.ready;
      await before;
      return await turn(async () => {
        const start = Date.now(), out = [];
        for (const s of q.views) {
          if (e.stale) {
            e.stale = false;
            e.errors.length = 0;
            try {
              await e.page.goto(q.url, { waitUntil: 'commit' });
              await e.page.waitForFunction(() => window.ww || document.querySelector('vite-error-overlay'), null, { timeout: 90_000, polling: 100 });
              if (!(await e.page.evaluate(() => !!window.ww))) throw new Error('Vite meldet einen Fehler im Quelltext');
              await e.page.addStyleTag({ content: 'html.bild body *:not(canvas):not(:has(canvas)){visibility:hidden!important}' });
            } catch (x) {
              e.stale = true;
              throw x;
            }
            out.push(`geladen ${Date.now() - start} ms`);
          }
          await e.page.evaluate((b) => document.documentElement.classList.toggle('bild', !b), q.ui);
          const left = await e.page.evaluate(aim, { ...q, view: s.view });
          if (left) out.push(`Achtung: ${left} Nahdetails fehlen noch`);
          if (q.before) {
            e.stale = true;
            const said = await e.page.evaluate(q.before);
            if (said !== undefined) out.push(`${s.name}: ${JSON.stringify(said)}`);
            await e.page.evaluate(() => window.__bilder(28, 50));
          }
          const [n, gap] = q.series;
          for (let i = 0; i < n; i++) {
            if (i) await e.page.evaluate((g) => window.__bilder(Math.max(1, Math.round(g * 30)), (g * 1000) / Math.max(1, Math.round(g * 30))), gap);
            const path = join(q.out, `${s.name}${n > 1 ? `-${String(i).padStart(2, '0')}` : ''}.jpg`);
            await e.page.screenshot({ path, type: 'jpeg', quality: 88 });
          }
          out.push(`${s.name} ${Date.now() - start} ms`);
        }
        return [...out, ...e.errors.splice(0).map((m) => `FEHLER ${m}`)];
      });
    } finally {
      e.busy--;
      e.used = used = Date.now();
      done();
    }
  };
  const end = async () => {
    await browser.close().catch(() => undefined);
    process.exit(0);
  };
  createServer(async (req, res) => {
    if (req.url === '/stand') return void res.end(JSON.stringify({ version: VERSION, running, waiting: waiting.length, pages: [...pages].map(([k, p]) => `${k}${p.stale ? ' (lädt neu)' : ''}`) }));
    if (req.url === '/ende') return res.end('beendet'), void end();
    let body = '';
    for await (const c of req) body += c;
    try {
      const q = JSON.parse(body);
      if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+\//.test(q.url)) throw new Error('nur Seiten dieses Rechners');
      res.end((await shoot(q)).join('\n'));
    } catch (x) {
      res.statusCode = 500;
      res.end(`ABBRUCH ${String(x.message).slice(0, 400)}`);
    }
  }).on('error', (x) => process.exit(x.code === 'EADDRINUSE' ? 0 : 1)).listen(PORT, '127.0.0.1'); // Ein anderer war schneller.
  browser.on('disconnected', () => process.exit(1));
  setInterval(() => {
    if (!running && Date.now() - used > REST) return void end();
    // Eine geladene Welt belegt rund ein Gigabyte.
    for (const [k, p] of pages) if (!p.busy && Date.now() - p.used > IDLE) pages.delete(k), void p.context.close();
  }, 30_000);
}

const stand = () => fetch(`${AT}/stand`).then((r) => r.json(), () => null);
async function client(args) {
  if (args[0] === '--stand') return console.log((await stand()) ?? 'läuft nicht');
  if (args[0] === '--ende') return console.log(await fetch(`${AT}/ende`).then((r) => r.text(), () => 'lief nicht'));
  const flag = (name, or) => {
    const i = args.indexOf(`--${name}`);
    return i < 0 ? or : args.splice(i, 2)[1];
  };
  const ui = args.includes('--bedienung');
  if (ui) args.splice(args.indexOf('--bedienung'), 1);
  const url = new URL(flag('url', 'http://localhost:5199/')).href, weather = flag('wetter', 'klar'), wait = +flag('warten', 2), size = flag('gross', '1200x720');
  const y = +flag('y', 0.5), before = flag('vorher', null), series = flag('folge', '1x0').split('x').map(Number), [out, hour, quality, ...rest] = args;
  const views = rest.map((r) => ({ name: r.split(':')[0], view: (r.split(':')[1] ?? '').split(',').map(Number) }));
  const wrong = !out || !Number.isFinite(+hour) || !['hoch', 'mittel', 'niedrig'].includes(quality) || !views.length || views.some((v) => v.view.length !== 5 || v.view.some(Number.isNaN));
  if (wrong) return console.error('Aufruf: npm run -s bild -- <ordner> <stunde> <hoch|mittel|niedrig> name:x,z,abstand,neigung,drehung ...'), void (process.exitCode = 2);
  mkdirSync(out, { recursive: true });
  let s = await stand();
  // Ein Dienst aus einer älteren Fassung dieser Datei macht Platz, sobald er nichts zu tun hat.
  if (s && s.version !== VERSION && !s.running) await fetch(`${AT}/ende`).catch(() => null), await sleep(500), s = null;
  if (!s) {
    const log = openSync('/tmp/weihnachtswelt-bild.log', 'a');
    spawn('nice', ['-n', '15', process.execPath, SELF, '--dienst'], { detached: true, stdio: ['ignore', log, log] }).unref();
    for (let i = 0; i < 100 && !(await stand()); i++) await sleep(200);
  }
  const r = await fetch(AT, { method: 'POST', body: JSON.stringify({ out: resolve(out), hour: +hour, quality, views, url, weather, wait, size, y, before, series, ui }) });
  console.log(await r.text());
  if (!r.ok) process.exitCode = 1;
}
if (process.argv[2] === '--dienst') await serve();
else await client(process.argv.slice(2));
