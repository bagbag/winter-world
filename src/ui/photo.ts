import { t } from '../sprache/index.ts';
import { attr, drawing, h, text } from './dom.ts';
import { icon } from './icons.ts';
import type { Ui } from './shell.ts';
import { setPic, tile } from './strip.ts';

/** Ersetzt die Leiste, solange fotografiert wird. */
export class PhotoBar {
  readonly el: HTMLElement;
  readonly cross = h('i', { class: 'schärfepunkt', hidden: true, 'aria-hidden': 'true' });
  private ui: Ui;
  /** Der Abzug: Das eigene Foto rutscht kurz ins Bild. Ein Tipp legt es früher weg. */
  readonly print: HTMLButtonElement;
  private picture = h('img', { alt: t('Dein Foto') });
  private printEnd = 0;
  private blur: HTMLInputElement;
  private word = h('span', { class: 'wort' });
  private still: HTMLButtonElement;
  private release: HTMLButtonElement;
  /** Nur wer von der Spieltafel kommt, kann von hier zum nächsten Spiel. */
  private weiter: readonly HTMLButtonElement[];
  private busy = false;
  private at = { x: 0.5, y: 0.5 };

  constructor(ui: Ui) {
    this.ui = ui;
    this.blur = h('input', { type: 'range', min: 0, max: 4, step: 0.1, value: 1.4, 'aria-label': 'Unschärfe' });
    this.blur.addEventListener('input', () => {
      this.sagt();
      this.send();
    });
    this.sagt();
    this.print = h('button', { type: 'button', class: 'abzug', hidden: true, title: 'Foto weglegen', onclick: () => this.weg() }, this.picture);
    this.still = tile('steht', 'Alle anhalten', () => {
      const m = ui.view.mode();
      if (m.kind !== 'foto') return;
      ui.view.order({ ...m, frozen: !m.frozen });
      ui.say({ icon: m.frozen ? 'läuft' : 'steht', text: m.frozen ? 'Alle bewegen sich wieder.' : 'Alle halten still. Jetzt kannst du in Ruhe knipsen.', sec: 4 });
      this.tick();
    });
    this.release = h('button', { type: 'button', class: 'taste auslöser', onclick: () => void this.shoot() }, h('i', { class: 'schlitz' }), drawing(icon('auslöser')), h('span', { class: 'wort' }, 'Auslösen'));
    this.weiter = [tile('nächstes', 'Nächstes', () => ui.weiter(), 'weiter'), tile('spielen', 'Alle Spiele', () => ui.open('spiel'))];
    this.el = h('div', { class: 'leiste fotoleiste', role: 'group', 'aria-label': 'Fotoapparat', hidden: true },
      h('label', { class: 'taste blende' }, h('i', { class: 'schlitz' }), h('span', { class: 'bilderpaar' }, drawing(icon('scharf')), this.blur, drawing(icon('weich'))), this.word),
      this.still, this.release, ...this.weiter, tile('fertig', 'Fertig', () => ui.view.order({ kind: 'fotoende' })));
  }
  /** Der Regler sagt selbst, was er gerade macht. */
  private sagt(): void {
    const v = this.blur.valueAsNumber, w = v < 0.3 ? 'Alles scharf' : v < 2.4 ? 'Rundherum weich' : 'Rundherum ganz weich';
    text(this.word, w);
    attr(this.blur, 'aria-valuetext', w);
  }
  private weg(): void {
    if (this.print.hidden) return;
    if (this.print.contains(document.activeElement)) this.release.focus({ preventScroll: true });
    this.print.hidden = true;
    URL.revokeObjectURL(this.picture.src);
  }
  private send(motiv = false): void {
    const m = this.ui.view.mode();
    this.ui.view.order({ kind: 'foto', frozen: m.kind === 'foto' && m.frozen, aperture: this.blur.valueAsNumber, ...(motiv && { motiv }) });
  }
  /** `motiv`: Wer von der Spieltafel kommt, bekommt etwas Schönes vor die Linse. */
  start(motiv = false): void {
    this.at = { x: 0.5, y: 0.5 };
    this.send(motiv);
    if (!motiv) return this.ui.say({ icon: 'tippen', text: 'Tippe auf das, was scharf sein soll.', sec: 5 });
    this.release.classList.add('ruft');
    this.release.focus({ preventScroll: true });
    this.ui.say({ icon: 'foto', text: 'Drück auf „Auslösen“!', stays: true });
  }
  tick(): void {
    const m = this.ui.view.mode();
    for (const b of this.weiter) b.hidden = this.ui.spielt !== 'foto';
    if (m.kind === 'foto') {
      text(this.still.querySelector('.wort')!, m.frozen ? 'Weiter geht’s' : 'Alle anhalten');
      setPic(this.still, m.frozen ? 'läuft' : 'steht');
      if (performance.now() > this.printEnd && !this.print.matches(':focus-visible')) this.weg();
      return;
    }
    this.weg();
    this.cross.hidden = true;
    this.release.classList.remove('ruft');
  }
  /** Schärfepunkt mit den Pfeiltasten */
  move(dx: number, dy: number): void {
    const c = (v: number) => Math.min(0.95, Math.max(0.05, v));
    this.at = { x: c(this.at.x + dx * 0.04), y: c(this.at.y + dy * 0.04) };
    this.ui.view.focusAt(this.at.x * innerWidth, this.at.y * innerHeight);
  }
  /** Darauf ist jetzt scharf gestellt. */
  zeige(x: number, y: number): void {
    this.at = { x: x / innerWidth, y: y / innerHeight };
    this.cross.hidden = false;
    this.cross.style.transform = `translate(${x}px, ${y}px)`;
  }
  async shoot(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    this.release.classList.remove('ruft');
    try {
      const blob = await this.ui.view.shoot(), url = URL.createObjectURL(blob);
      h('a', { href: url, download: `tischrand-tag-${this.ui.world.clock().day}.png` }).click();
      this.weg();
      this.picture.src = url;
      this.print.hidden = false;
      this.printEnd = performance.now() + 5000;
      this.el.classList.remove('blitz');
      void this.el.offsetWidth;
      this.el.classList.add('blitz');
      this.ui.say({ icon: 'foto', text: 'Dein Foto ist gespeichert.', sec: 5 });
    } catch {
      this.ui.say({ text: 'Das Bild ist nichts geworden. Versuch es noch einmal.' });
    } finally {
      this.busy = false;
    }
  }
}
