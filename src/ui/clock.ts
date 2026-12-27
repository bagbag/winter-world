import { attr, drawing, h, text } from './dom.ts';
import { icon } from './icons.ts';
import { clockText, WEATHER, type Panel, type Ui } from './shell.ts';
import { tile } from './strip.ts';

/** Alles, was den Himmel betrifft: Stunde, Gang der Uhr, Wetter. */
export class ClockPanel implements Panel {
  readonly el: HTMLElement;
  private ui: Ui;
  private big = h('b', { class: 'ziffern groß' });
  private day = h('span', { class: 'leise' });
  private range: HTMLInputElement;
  private pace: Record<'läuft' | 'eilt' | 'steht', HTMLButtonElement>;
  private sky: HTMLButtonElement[];
  private held = 0;

  constructor(ui: Ui) {
    this.ui = ui;
    const { world } = ui;
    const go = (hour: number) => {
      world.ask({ kind: 'stunde', hour });
      this.tick();
    };
    this.range = h('input', { type: 'range', class: 'tageslauf', min: 0, max: 23.9, step: 0.1, 'aria-label': 'Uhrzeit' });
    this.range.addEventListener('input', () => {
      this.held = performance.now();
      go(this.range.valueAsNumber);
    });
    const ask = (pace: 'läuft' | 'eilt' | 'steht') => () => {
      world.ask({ kind: 'gang', pace });
      this.tick();
    };
    this.pace = { läuft: tile('läuft', 'Läuft', ask('läuft')), eilt: tile('eilt', 'Eilt', ask('eilt')), steht: tile('steht', 'Steht', ask('steht')) };
    this.sky = WEATHER.map(([k, name, pic]) => tile(pic, name, () => {
      const a = world.ask({ kind: 'wetter', weather: k });
      if (!a.ok || a.text) ui.say({ text: a.text ?? '' });
      this.tick();
    }));
    this.el = h('div', { class: 'uhrwerk' },
      h('div', { class: 'stand' }, this.big, this.day), this.range,
      h('div', { class: 'reihe vier' }, ...([['morgen', 'Morgen', 7.5], ['klar', 'Mittag', 12], ['abend', 'Abend', 17.5], ['nacht', 'Nacht', 22.5]] as const).map(([p, n, t]) => tile(p, n, () => go(t), 'ohne'))),
      h('h3', { id: 'gang' }, 'Die Uhr'), h('div', { class: 'reihe drei', role: 'group', 'aria-labelledby': 'gang' }, ...Object.values(this.pace)),
      h('h3', { id: 'wetter' }, 'Das Wetter'), h('div', { class: 'reihe drei', role: 'group', 'aria-labelledby': 'wetter' }, ...this.sky));
  }
  opened(): void {
    this.tick();
  }
  tick(): void {
    const c = this.ui.world.clock();
    text(this.big, clockText(c.hour));
    text(this.day, `Tag ${c.day}`);
    attr(this.range, 'aria-valuetext', `${clockText(c.hour)} Uhr`);
    if (performance.now() - this.held > 400 && !this.range.matches(':active')) this.range.value = String(c.hour);
    for (const [k, b] of Object.entries(this.pace)) attr(b, 'aria-pressed', String(k === c.pace));
    // „Wechselhaft“ ist die Regel, das Wetter selbst nur ihr Augenblick.
    this.sky.forEach((b, i) => attr(b, 'aria-pressed', String(WEATHER[i]![0] === (c.weatherAuto ? 'auto' : c.weather))));
  }
}
export const heading = (title: string, pic: Parameters<typeof icon>[0]) => h('h2', { tabindex: '-1' }, drawing(icon(pic)), title);
