import { drawing, h, text } from './dom.ts';
import { icon, sign } from './icons.ts';
import type { Ui } from './shell.ts';

/** So lange steht da, was ein Tipp bewirkt hat. */
const ERGEBNIS = 4200;

/**
 * Was man auf einem Platz tun kann: ein Finger zeigt darauf, ein kurzer Satz sagt es. Beides geht nach dem ersten gelungenen Tipp
 * und kommt nach einer langen Pause wieder (`ViewPort.hint`). Der Satz ist ein Knopf: So geht jedes Spiel auch mit Tastatur und Vorleser,
 * und er bleibt für sie da, wenn man ihn nicht sieht. Danach steht dort kurz, was geschehen ist.
 */
export class Rat {
  readonly el: HTMLButtonElement;
  readonly finger = h('div', { class: 'fingerzeig', hidden: true, 'aria-hidden': 'true' }, h('i', {}), drawing(icon('tippen')));
  private readonly ui: Ui;
  private readonly wort = h('span', {});
  private readonly bild = drawing(icon('tippen'));
  private bis = 0;
  private gerufen = false;
  constructor(ui: Ui) {
    this.ui = ui;
    this.el = h('button', { type: 'button', class: 'rat', hidden: true, onclick: () => ui.view.touch() }, this.bild, this.wort);
  }
  /** Sobald der Platz offen ist, bekommt der Knopf den Fokus: Wer mit der Tastatur kam, drückt gleich noch einmal und meint die Sache. */
  ruf(): void {
    this.gerufen = true;
  }
  /** Ein Tipp hat gewirkt. */
  ergebnis(satz: string): void {
    this.bis = performance.now() + ERGEBNIS;
    text(this.wort, satz);
    this.el.dataset.art = 'ergebnis';
    this.finger.hidden = true;
  }
  /** Neuer Platz: Was auf dem vorigen geschah, gilt nicht mehr. */
  neu(): void {
    this.bis = 0;
  }
  /** `verdeckt`: Eine Fläche liegt über dem Platz. */
  tick(now: number, verdeckt: boolean): void {
    const q = verdeckt ? null : this.ui.view.hint(), zeigt = !!q && now > this.bis;
    // Hinter einem Schleier ist er kurz fort. Danach gehört ihm der Fokus wieder.
    this.gerufen ||= !q && this.el === document.activeElement;
    this.el.hidden = !q;
    if (q && this.gerufen) {
      this.gerufen = false;
      this.el.focus({ preventScroll: true });
    }
    if (!q || !zeigt) return void (this.finger.hidden = true);
    text(this.wort, q.text);
    const art = q.taste ? 'taste' : q.due ? 'rat' : 'still';
    if (this.el.dataset.art !== art) {
      this.el.dataset.art = art;
      this.bild.innerHTML = q.taste ? sign('schneemann') : icon('tippen');
    }
    this.finger.hidden = !q.due || !q.at;
  }
  /** Je Bild: Der Finger bleibt auf der Sache, auch wenn sie sich bewegt. */
  frame(): void {
    if (this.finger.hidden) return;
    const at = this.ui.view.hint()?.at;
    if (at) this.finger.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
  }
}
