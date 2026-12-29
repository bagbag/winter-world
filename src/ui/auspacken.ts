import { BECHER, DECKE, FARBEN, GLANZ, GLEISE, KARTON, MAUS, svg, TEILE, WAGEN, type Teil } from './bausatz.ts';
import { h } from './dom.ts';

/**
 * Das Dorf packt sich selbst aus. Was auf dem Tisch steht, ist der Fortschritt.
 * Während des Aufbaus rechnet der Hauptfaden oft sekundenlang am Stück. Deshalb bekommt jedes Teil seinen Auftritt im Voraus, und das Warten steckt in den
 * Keyframes: Safari lässt eine Animation mit `delay` stehen, solange der Hauptfaden hängt, eine schon laufende bewegt es weiter. Bewegt werden nur `transform` und `opacity`.
 */
type Auftritt = { readonly el: HTMLElement; readonly bilder: readonly Keyframe[]; readonly dauer: number; readonly schritt?: string; /** performance.now(), ab dem es sich zeigt */ wann: number; lauf?: Animation };

/** Abstand zweier Auftritte in ms, damit auch ein schneller Aufbau zum Zusehen bleibt */
const ABSTAND = 170;
const flug = (x: number, y: number, hoch: number): string => `translate(calc((var(--kx) - var(--x)) * ${x} * var(--e)), calc(((var(--ky) - 12 - var(--y)) * ${y} - ${hoch}) * var(--e)))`;
/** Im Bogen aus dem Karton, beim Landen kurz gestaucht */
const WURF: readonly Keyframe[] = [
  { offset: 0, opacity: 0, transform: `${flug(1, 1, 0)} scale(.12) rotate(-50deg)`, easing: 'cubic-bezier(.2,.7,.5,1)' },
  { offset: 0.1, opacity: 1 },
  { offset: 0.42, transform: `${flug(0.45, 0.4, 26)} scale(.85) rotate(14deg)`, easing: 'cubic-bezier(.5,0,.8,.5)' },
  { offset: 0.7, transform: `${flug(0, 0, 0)} scale(1) rotate(0deg)`, easing: 'ease-out' },
  { offset: 0.78, transform: `${flug(0, 0, 0)} scale(1.13,.8) rotate(0deg)`, easing: 'ease-in-out' },
  { offset: 0.89, transform: `${flug(0, 0, 0)} scale(.95,1.07) rotate(0deg)`, easing: 'ease-in-out' },
  { offset: 1, opacity: 1, transform: `${flug(0, 0, 0)} scale(1) rotate(0deg)` },
];
const steht = (dreh: number, hub: string): string => `${flug(0, 0, 0)} translateY(${hub}) rotate(${dreh}deg)`;
const KOPFÜBER: readonly Keyframe[] = [
  { offset: 0, opacity: 0, transform: `${flug(1, 1, 0)} translateY(-20%) rotate(20deg)`, easing: 'cubic-bezier(.2,.7,.5,1)' },
  { offset: 0.05, opacity: 1 },
  { offset: 0.2, transform: `${flug(0.45, 0.4, 26)} translateY(-60%) rotate(120deg)`, easing: 'cubic-bezier(.5,0,.8,.5)' },
  ...[[0.32, 180], [0.4, 193], [0.48, 170], [0.56, 186], [0.62, 180], [0.74, 180]].map(([offset, dreh]) => ({ offset: offset!, transform: steht(dreh!, '-100%'), easing: 'ease-in-out' })),
  { offset: 0.86, transform: steht(60, '-75%'), easing: 'ease-in' },
  { offset: 0.94, transform: steht(-8, '0%'), easing: 'ease-in-out' },
  { offset: 1, opacity: 1, transform: steht(0, '0%') },
];
const LICHT: readonly Keyframe[] = [0, 1, 0.25, 1, 0.6, 1].map((opacity) => ({ opacity }));
const AUSROLLEN: readonly Keyframe[] = [{ opacity: 0, transform: 'scale(.12,.3)' }, { offset: 0.15, opacity: 1 }, { offset: 0.8, transform: 'scale(1.03,1.02)', easing: 'ease-in-out' }, { opacity: 1, transform: 'none' }];
const LEGEN: readonly Keyframe[] = [{ opacity: 0, transform: 'translateY(-22%) rotate(5deg)', easing: 'ease-in' }, { offset: 0.6, opacity: 1, transform: 'translateY(0) rotate(0deg)' }, { offset: 0.78, transform: 'translateY(-4%) rotate(-1deg)' }, { opacity: 1, transform: 'translateY(0) rotate(0deg)' }];
const ZEIGEN: readonly Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

/** Antworten auf Tippen */
const RÜTTELT: Record<Teil['art'] | 'maus', Keyframe[]> = {
  wackelt: [0, -5, 4, -3, 2, 0].map((d) => ({ transform: `rotate(${d}deg)` })),
  haus: ['1,1', '1.08,.86', '.95,1.09', '1.02,.97', '1,1'].map((s) => ({ transform: `scale(${s})` })),
  hüpft: [{ transform: 'none' }, { transform: 'scale(1.12,.8)' }, { transform: 'translateY(-85%) rotate(180deg)' }, { transform: 'translateY(0) rotate(360deg)' }, { transform: 'scale(1.1,.86) rotate(360deg)' }, { transform: 'rotate(360deg)' }],
  kopf: [{ transform: 'none' }, { transform: 'translateY(-75%) rotate(40deg)' }, { transform: 'translateY(-90%) rotate(200deg)' }, { transform: 'translateY(0) rotate(360deg)' }],
  maus: [{ transform: 'none' }, { offset: 0.12, transform: 'scale(1.3,.28)' }, { offset: 0.6, transform: 'scale(1.3,.28)' }, { offset: 0.75, transform: 'scale(.9,1.15)' }, { transform: 'none' }],
};

const mit = (e: HTMLElement, bild: string): HTMLElement => {
  e.innerHTML = bild;
  return e;
};
const regt = (bild: string): HTMLElement => mit(h('div', { class: 'regt' }), bild);
const glanz = (bild: string): HTMLElement => mit(h('div', { class: 'glanz' }), bild);
const lage = (e: HTMLElement, breit: readonly [number, number], schmal: readonly [number, number], maß?: readonly [number, number]): HTMLElement => {
  e.style.cssText = `--bx:${breit[0]};--by:${breit[1]};--sx:${schmal[0]};--sy:${schmal[1]};${maß ? `--b:${maß[0]};--h:${maß[1]}` : ''}`;
  return e;
};
const ruhig = (): boolean => document.documentElement.dataset.motion === 'ruhig';

export class Auspacken {
  readonly el = h('div', { class: 'bühne', 'aria-hidden': 'true' });
  /** Der Satz aus der Anleitung, der gerade gilt, und der wievielte es ist */
  schritt = 0;
  readonly schritte: readonly string[];
  private readonly folge: Auftritt[] = [];
  private readonly maus = h('div', { class: 'maus', 'data-art': 'maus' }, regt(MAUS));
  private baum: HTMLElement | null = null;
  private readonly beginn = performance.now();
  private gewechselt = this.beginn;

  /** `dunkel`: Alles steht schon, nur das Licht ist weg. */
  constructor(dunkel: boolean) {
    const platz = h('div', { class: 'platz' }), lichter: Auftritt[] = [];
    const dazu = (el: HTMLElement, bilder: readonly Keyframe[], dauer: number, schritt?: string): void => {
      platz.append(el);
      this.folge.push({ el, bilder, dauer, wann: Infinity, ...(schritt && { schritt }) });
    };
    platz.innerHTML = FARBEN;
    dazu(mit(h('div', { class: 'stück decke' }), DECKE), AUSROLLEN, 1100, 'Schnee ausrollen. Bitte nicht essen, es ist Watte.');
    GLEISE.forEach((g, i) => {
      const e = mit(h('div', { class: 'stück gleis' }), g.bild);
      e.style.cssText = `--gx:${g.sx < 0 ? -1 : 0};--gy:${g.sy < 0 ? -1 : 0}`;
      dazu(e, LEGEN, 600, i ? undefined : 'Schienen legen. Rund ist immer richtig.');
    });
    TEILE.forEach((t, i) => {
      if (i === 5) dazu(this.zug(), ZEIGEN, 500, 'Zug aufs Gleis. Er fährt schon, er wollte nicht warten.');
      const innen = regt(svg(...t.maß, t.bild)), e = lage(h('div', { class: 'stück steht', 'data-art': t.art }, innen), t.breit, t.schmal, t.maß);
      if (t.licht && t.art === 'wackelt') this.baum = e;
      if (t.licht) {
        const el = mit(h('div', { class: 'stück schein' }), svg(...t.maß, t.licht));
        innen.append(el);
        lichter.push({ el, bilder: LICHT, dauer: 700, wann: Infinity, ...(!lichter.length && { schritt: 'Lichter an, eins nach dem anderen.' }) });
      }
      dazu(e, t.kopfüber ? KOPFÜBER : WURF, t.kopfüber ? 2600 : 1000, t.schritt);
    });
    this.folge.push(...lichter);
    this.schritte = ['Karton hinstellen und warten, bis er wackelt.', ...this.folge.flatMap((a) => a.schritt ?? []), 'Nur noch der Stern. Die Maus gibt ihn nicht her.'];
    const becher = lage(h('div', { class: 'stück steht da becher', 'data-art': 'wackelt' }, h('i', { class: 'dampf' }), h('i', { class: 'dampf zwei' }), regt(BECHER)), [186, 106], [107, 124], [26, 22]);
    this.maus.firstElementChild!.prepend(glanz(GLANZ[0]));
    this.maus.firstElementChild!.append(glanz(GLANZ[1]));
    platz.append(
      lage(h('div', { class: 'stück steht da karton-hinten', 'data-art': 'wackelt' }, regt(KARTON.hinten)), [20, 97], [16, 114], [38, 34]), this.maus,
      lage(h('div', { class: 'stück steht da karton-vorn', 'data-art': 'wackelt' }, regt(KARTON.vorn)), [20, 104], [16, 120], [38, 34]), becher,
    );
    this.el.append(platz);
    this.el.addEventListener('pointerdown', (e) => this.rüttle(e.target as Element));
    if (!dunkel) return;
    for (const a of this.folge.splice(0, this.folge.length - lichter.length)) a.el.classList.add('da');
  }
  /** Der Zug fährt zweimal: hinter dem Dorf und davor. Zu sehen ist er immer nur einmal. */
  private zug(): HTMLElement {
    const seite = (s: string): HTMLElement => h('div', { class: s }, ...WAGEN.map((w, i) => {
      const innen = regt(w), x = h('div', { class: 'wagen', 'data-art': 'haus' }, h('div', { class: 'auf' }, h('div', { class: 'dreh' }, innen)));
      if (!i) innen.append(h('i', { class: 'dampf' }), h('i', { class: 'dampf zwei' }));
      x.style.setProperty('--i', String(i));
      return x;
    }));
    return h('div', { class: 'stück zug' }, seite('fern'), seite('nah'));
  }

  /** Plant alles bis `soon` ein: was bis `done` gehört, gleich, den Rest über `sec` Sekunden und darüber hinaus immer langsamer. So geht es weiter, auch wenn es viel länger dauert. */
  plan(done: number, soon: number, sec: number): void {
    const jetzt = performance.now(), n = this.folge.length;
    let vor = this.beginn + 900 - ABSTAND;
    for (const [i, a] of this.folge.entries()) {
      if (a.wann > jetzt) {
        const f = ((i + 1) / n - done) / (soon - done || 1), t = Math.max(f <= 0 ? jetzt : f <= 1 ? jetzt + (1000 * sec * f) / (1 - 0.95 * f) : Infinity, vor + ABSTAND);
        // Nur vorziehen, nie aufschieben: Der Aufbau meldet sich oft, und Geplantes käme sonst nie dran.
        if (t < a.wann - 30) this.setze(a, t);
      }
      vor = a.wann;
    }
    this.lies(jetzt);
  }
  /** Es kommt nichts mehr dazu. */
  halt(): void {
    const jetzt = performance.now();
    for (const a of this.folge) if (a.wann > jetzt) {
      a.lauf?.cancel();
      a.wann = Infinity;
    }
  }
  /** Blättert die Anleitung weiter, frühestens wenn der Satz zu lesen war. */
  lies(jetzt = performance.now()): void {
    if (jetzt - this.gewechselt < 1900) return;
    const da = this.folge.filter((a) => a.schritt && a.wann <= jetzt).length, alles = this.folge.at(-1)!.wann + 1500 < jetzt;
    if (da + Number(alles) === this.schritt) return;
    this.schritt = da + Number(alles);
    this.gewechselt = jetzt;
  }
  private setze(a: Auftritt, wann: number, tempo = 1): void {
    a.lauf?.cancel();
    a.wann = wann;
    const warten = Math.max(0, wann - performance.now()), still = ruhig(), bilder = still ? ZEIGEN : a.bilder, dauer = still ? 200 : a.dauer / tempo, ganz = warten + dauer;
    // Ohne eigenen Platz verteilen sich die Bilder gleichmäßig.
    const rahmen = bilder.map((b, i) => ({ ...b, offset: (warten + ((b.offset as number | undefined) ?? i / (bilder.length - 1)) * dauer) / ganz }));
    const { offset: _, easing: __, ...anfang } = rahmen[0]!;
    const lauf = a.el.animate(warten ? [{ ...anfang, offset: 0 }, ...rahmen] : rahmen, { duration: ganz, fill: 'both' });
    a.lauf = lauf;
    lauf.onfinish = () => {
      a.el.classList.add('da');
      lauf.cancel();
    };
  }

  /** Der Schlusspunkt: Was noch fehlt, kommt in einem Schwung, und die Maus springt mit dem Stern auf den Baum. Danach `dann`, nach knapp einer Sekunde. */
  schluss(dann: () => void): void {
    const jetzt = performance.now(), rest = this.folge.filter((a) => a.wann > jetzt);
    rest.forEach((a, i) => this.setze(a, jetzt + (a.el === this.baum ? 0 : (i * 380) / rest.length), 1.6));
    const von = getComputedStyle(this.maus).transform, still = ruhig();
    this.el.classList.add('oben');
    if (!still) {
      const nach = getComputedStyle(this.maus).transform, [a, b] = [new DOMMatrix(von), new DOMMatrix(nach)], e = a.e + (b.e - a.e) * 0.55, f = Math.min(a.f, b.f) - 60;
      this.maus.animate([
        { transform: von, easing: 'ease-out' }, { offset: 0.14, transform: `${von} scale(1.2,.7)`, easing: 'cubic-bezier(.2,.6,.5,1)' },
        { offset: 0.6, transform: `matrix(${b.a},0,0,${b.d * 1.12},${e},${f})`, easing: 'cubic-bezier(.5,0,.8,.5)' },
        { offset: 0.88, transform: `matrix(${b.a * 1.15},0,0,${b.d * 0.8},${b.e},${b.f})`, easing: 'ease-out' }, { transform: nach }], 760);
    }
    setTimeout(dann, still ? 250 : 950);
  }

  /** Alles antwortet auf einen Tipp. Hängt der Hauptfaden, sammeln sich Tipps; jedes Ding antwortet dann einmal. */
  private rüttle(ziel: Element): void {
    const e = ziel.closest<HTMLElement>('[data-art]'), innen = e?.querySelector<HTMLElement>('.regt');
    if (!e || !innen || innen.getAnimations().length) return;
    const art = e.dataset.art as keyof typeof RÜTTELT, schein = e.querySelector('.schein'), stern = art === 'maus' && this.el.classList.contains('oben');
    if (ruhig()) return void (schein ?? innen).animate([{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], 500);
    if (stern) for (const g of innen.querySelectorAll('.glanz')) g.animate([1, 0, 1, 0, 1].map((opacity) => ({ opacity })), 900);
    innen.animate(RÜTTELT[art], { duration: art === 'maus' && !stern ? 1400 : art === 'hüpft' || art === 'kopf' ? 900 : 600, easing: 'ease-in-out' });
    schein?.animate([1, 0, 1, 0, 1, 0].map((opacity) => ({ opacity })), 900);
    if (art === 'wackelt' && e.classList.contains('steht') && !e.matches('.becher, .karton-vorn, .karton-hinten'))
      for (let i = 0; i < 6; i++) {
        const s = h('i', { class: 'flocke' }), x = Math.random() * 1.1 - 0.55;
        e.append(s);
        s.animate([{ opacity: 1, transform: `translate(calc(var(--b) * ${x * 0.5} * var(--e)), calc(var(--h) * ${-0.35 - Math.random() * 0.4} * var(--e)))`, easing: 'ease-in' }, { offset: 0.85, opacity: 1 }, { opacity: 0, transform: `translate(calc(var(--b) * ${x} * var(--e)), 0)` }], 500 + Math.random() * 450).onfinish = () => s.remove();
      }
  }
}
