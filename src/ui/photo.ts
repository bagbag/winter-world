import { attr, drawing, h } from './dom.ts';
import { icon } from './icons.ts';
import type { Ui } from './shell.ts';
import { tile } from './strip.ts';

/** Ersetzt die Leiste, solange fotografiert wird. */
export class PhotoBar {
  readonly el: HTMLElement;
  readonly cross = h('i', { class: 'schärfepunkt', hidden: true, 'aria-hidden': 'true' });
  private ui: Ui;
  private blur: HTMLInputElement;
  private still: HTMLButtonElement;
  private release: HTMLButtonElement;
  /** Nur wer von der Spieltafel kommt, kann von hier zum nächsten Spiel. */
  private weiter: readonly HTMLButtonElement[];
  private busy = false;
  private at = { x: 0.5, y: 0.5 };

  constructor(ui: Ui) {
    this.ui = ui;
    this.blur = h('input', { type: 'range', min: 0, max: 4, step: 0.1, value: 1.4, 'aria-label': 'Unschärfe' });
    this.blur.addEventListener('input', () => this.send());
    this.still = tile('einfrieren', 'Stillhalten', () => {
      const m = ui.view.mode();
      if (m.kind === 'foto') ui.view.order({ ...m, frozen: !m.frozen });
    });
    this.release = h('button', { type: 'button', class: 'taste auslöser', onclick: () => void this.shoot() }, h('i', { class: 'schlitz' }), drawing(icon('auslöser')), h('span', { class: 'wort' }, 'Auslösen'));
    this.weiter = [tile('nächstes', 'Nächstes', () => ui.weiter(), 'weiter'), tile('spielen', 'Alle Spiele', () => ui.open('spiel'))];
    this.el = h('div', { class: 'leiste fotoleiste', role: 'group', 'aria-label': 'Fotoapparat', hidden: true },
      h('label', { class: 'taste blende' }, h('i', { class: 'schlitz' }), h('span', { class: 'bilderpaar' }, drawing(icon('scharf')), this.blur, drawing(icon('weich'))), h('span', { class: 'wort' }, 'Unschärfe')),
      this.still, this.release, ...this.weiter, tile('fertig', 'Fertig', () => ui.view.order({ kind: 'fotoende' })));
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
    if (m.kind === 'foto') return attr(this.still, 'aria-pressed', String(m.frozen));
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
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      this.el.classList.remove('blitz');
      void this.el.offsetWidth;
      this.el.classList.add('blitz');
      this.ui.say({ icon: 'foto', text: 'Bild gespeichert.', sec: 3 });
    } catch {
      this.ui.say({ text: 'Das Bild ist nichts geworden. Versuch es noch einmal.' });
    } finally {
      this.busy = false;
    }
  }
}
