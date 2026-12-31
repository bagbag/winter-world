/** Einstieg für ui.html: die Oberfläche über einem Standbild. Nur Entwicklung, index.html bindet das nicht ein. */
import '@fontsource/barlow-semi-condensed/latin-400.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/old-standard-tt/latin-400.css';
import '@fontsource/old-standard-tt/latin-400-italic.css';
import '@fontsource/old-standard-tt/latin-700.css';
import '@fontsource/unifrakturcook/latin-700.css';
import day from './dev/tag.jpg';
import dark from './dev/nacht.jpg';
import type { Own, Store } from '../contract.ts';
import { FakeSound, FakeView, FakeWorld } from './fake.ts';
import { mountUi } from './mount.ts';
import { Startbild } from './startbild.ts';
import { stelle } from '../sprache/index.ts';
import { AUFLÖSUNGEN, gemeint } from '../stufen.ts';

const q = new URLSearchParams(location.search), stage = document.querySelector<HTMLElement>('#welt')!, plate = document.querySelector<HTMLElement>('#platte')!;
for (const [cls, src] of [['tag', day], ['nacht', dark]] as const) plate.append(Object.assign(new Image(), { className: cls, src, alt: '' }));
// Eigener Schlüsselraum: Die laufende App unter derselben Adresse behält ihre Einstellungen.
const store: Store = { getItem: (k) => sessionStorage.getItem(`attrappe.${k}`), setItem: (k, v) => sessionStorage.setItem(`attrappe.${k}`, v) };
const world = new FakeWorld(), view = new FakeView(world, stage, plate), sound = new FakeSound();
if (q.has('nacht')) world.hour = 18.2;
// ?folgen=5: wie die Wahl aussieht, wenn es mehrere gibt
for (let i = 2; i <= Number(q.get('folgen')); i++) {
  const [first] = view.folgen, { picture } = first!.chapters[(i - 2) % 7]!;
  view.folgen.push({ id: `probe${i}`, picture, title: `Probefolge ${i}`, chapters: first!.chapters.slice(0, 4).map((c, n) => ({ ...c, id: `probe${i}/${n + 1}` })) });
}
if (q.get('sprache') === 'en') stelle('en', (await import('../sprache/en.ts')).texte);
const grafik = { level: gemeint({ quality: 'mittel', own: null }, 'mittel'), ratio: ({ pixel }: Own) => AUFLÖSUNGEN.indexOf(pixel) };
const ui = mountUi({ start: new Startbild('start', () => {}), root: document.querySelector<HTMLElement>('#pult')!, world, view, sound, grafik, store, prefs: (p) => void (grafik.level = gemeint(p, 'mittel')), language: async () => true, credits: async () => (await import('../credits/index.ts')).credits });
const flip = document.querySelector<HTMLButtonElement>('#umschalter')!;
flip.hidden = q.has('ohne');
flip.addEventListener('click', () => (world.hour = world.clock().night > 0.5 ? 11 : 18.2));

let last = performance.now();
const loop = (now: number) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  world.step(dt);
  view.frame(dt);
  ui.frame();
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
ui.veil(0);
Object.assign(window, { attrappe: { world, view, sound, ui, store } });
