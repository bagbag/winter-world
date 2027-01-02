import type { Own, Prefs, Thing, Volume } from '../contract.ts';
import { creditsSheet } from './credits.ts';
import { t as zeige } from '../sprache/index.ts';
import { ändere, AUFLÖSUNGEN, gleicheTeile } from '../stufen.ts';
import { attr, drawing, h, text } from './dom.ts';
import { icon, type IconName } from './icons.ts';
import type { Panel, Ui } from './shell.ts';
import { kofi, languages, setPic, tile } from './strip.ts';
import { meinAngebot } from './vollbild.ts';

const KEYS: [string, string][] = [
  ['Leertaste', 'Tour an und aus'], ['Pfeile, W A S D', 'schieben'], ['Pfeil rechts', 'in der Tour: nächster Ort'], ['Q, E', 'drehen'], ['Bild auf, Bild ab', 'kippen'], ['Plus, Minus', 'näher, weiter'], ['1 bis 9', 'Gegend besuchen'], ['0', 'ganzer Tisch'],
  ['K, N, U, P', 'Karte, Notizheft, Uhr, Pult'], ['J', 'Spielen: hinein und mitfahren'], ['/', 'jemanden suchen'], ['F, M', 'Foto, Ton'], ['V', 'Vollbild'], ['G', 'Griffe zeigen'], ['H', 'alles ausblenden'], ['Rücktaste', 'voriger Blick'], ['Esc', 'eine Ebene zurück'],
];

const GRUSS = 'Frohe Weihnachten!';
/** Der vorgegebene Gruß steht in der gewählten Sprache im Feld, ein eigener so, wie er geschrieben wurde. */
const feld = (gruß: string): string => (gruß === GRUSS ? zeige(GRUSS) : gruß);
const eigen = (v: string): string => (!v || v === zeige(GRUSS) ? GRUSS : v);

/** Schaltpult: Strom, Klang, Gruß und Darstellung */
export class DeskPanel implements Panel {
  readonly el: HTMLElement;
  private ui: Ui;
  private levers: { t: Thing; b: HTMLButtonElement }[];
  private sound: HTMLButtonElement;
  private vol: Record<keyof Volume, { i: HTMLInputElement; o: HTMLElement }>;
  private greet: HTMLInputElement;
  private sync: (() => void)[] = [];

  constructor(ui: Ui) {
    this.ui = ui;
    const { world, view, memory } = ui;
    this.levers = world.atlas.things.filter((t) => t.kind === 'hebel').map((t) => ({
      t, b: h('button', { type: 'button', class: 'hebel', role: 'switch', onclick: () => view.activate(t.id) }, h('i', { class: 'schlitz' }), h('span', { class: 'schaft', 'aria-hidden': 'true' }, h('i', {})), h('span', { class: 'wort' }, t.name)),
    }));
    this.sound = tile('stumm', 'Ton', () => ui.setSound(!ui.sound.on), 'tonschalter');
    const fader = (k: keyof Volume, name: string, pic: IconName) => {
      const i = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(memory.prefs.volume[k] * 100), id: `laut-${k}` }), o = h('output', { for: `laut-${k}` });
      i.addEventListener('input', () => {
        memory.setVolume({ [k]: i.valueAsNumber / 100 });
        ui.prefs({});
        // Wer am Regler zieht, will etwas hören.
        if (!ui.sound.on && i.valueAsNumber > 0) ui.setSound(true);
        this.tick();
      });
      return { i, o, row: h('label', { class: 'regler', for: `laut-${k}` }, drawing(icon(pic)), h('span', {}, name), i, o) };
    };
    const f = { gesamt: fader('gesamt', 'Gesamt', 'ton'), musik: fader('musik', 'Musik', 'musik'), umgebung: fader('umgebung', 'Umgebung', 'umgebung') };
    this.vol = f;

    this.greet = h('input', { type: 'text', maxlength: 36, autocomplete: 'off', id: 'gruß', value: feld(world.greeting()), placeholder: GRUSS });
    const hang = h('button', { type: 'button', class: 'blech' }, 'Aufhängen'), link = h('button', { type: 'button', class: 'blech' }, drawing(icon('teilen')), h('span', {}, 'Link kopieren'));
    const write = () => {
      const a = world.ask({ kind: 'gruß', text: eigen(this.greet.value.trim()) });
      ui.say({ text: a.text ?? (a.ok ? 'Hängt am Bahnhof.' : 'Das Schild klemmt gerade.') });
    };
    hang.addEventListener('click', write);
    this.greet.addEventListener('keydown', (e) => e.key === 'Enter' && write());
    link.addEventListener('click', async () => {
      const u = new URL(location.href);
      u.search = '';
      u.hash = '';
      u.searchParams.set('gruss', eigen(this.greet.value.trim()));
      let ok = false;
      try {
        await navigator.clipboard.writeText(u.href);
        ok = true;
      } catch {
        // Zwischenablage verweigert: Der Link steht dann zum Markieren bereit.
      }
      out.hidden = ok;
      out.value = u.href;
      ui.say({ text: ok ? 'Link kopiert. Wer ihn öffnet, liest deinen Gruß am Bahnhof.' : 'Der Browser gibt die Zwischenablage nicht her. Der Link steht jetzt zum Markieren im Pult.' });
      if (!ok) out.select();
    });
    const out = h('input', { type: 'text', readonly: true, hidden: true, 'aria-label': 'Link mit Gruß' });

    const kipp = (k: 'captions' | 'beacon' | 'autoFilm' | 'keys' | 'names', name: string) => {
      const b = h('button', { type: 'button', class: 'kipp', role: 'switch', onclick: () => ui.prefs({ [k]: !memory.prefs[k] }) }, h('span', {}, name), h('i', { 'aria-hidden': 'true' }));
      this.sync.push(() => attr(b, 'aria-checked', String(memory.prefs[k])));
      return b;
    };
    const group = <V>(name: string, all: readonly (readonly [V, string])[], pressed: (v: V) => boolean, choose: (v: V) => void, offered: (v: V) => boolean = () => true) => {
      const l = all.map(([v, t]) => {
        const b = h('button', { type: 'button', class: 'blech', onclick: () => pressed(v) || choose(v) }, t);
        this.sync.push(() => {
          attr(b, 'aria-pressed', String(pressed(v)));
          b.hidden = !offered(v);
        });
        return b;
      });
      const row = h('div', { class: 'wahl', role: 'group', 'aria-label': name }, h('span', {}, name), h('div', {}, ...l));
      // Eine einzige Möglichkeit ist keine Wahl.
      this.sync.push(() => (row.hidden = l.filter((b) => !b.hidden).length < 2));
      return row;
    };
    const choice = <K extends 'motion' | 'quality' | 'blur'>(k: K, name: string, all: [Prefs[K], string][], offered?: (v: Prefs[K]) => boolean) =>
      group(name, all, (v) => memory.prefs[k] === v, (v) => ui.prefs({ [k]: v }), offered);
    const { grafik } = ui, own = (k: keyof Own, v: Own[keyof Own]) => ui.prefs(ändere(grafik.level, k, v as never, (o) => grafik.ratio(o)));
    const part = (k: 'shadow' | 'effects', name: string, words: readonly [string, string, string]) =>
      group(name, [['niedrig', words[0]], ['mittel', words[1]], ['hoch', words[2]]] as const, (v) => grafik.level[k] === v, (v) => own(k, v));
    const parts = group('Kleinteile', [['niedrig', 'Wenige'], ['hoch', 'Alle']] as const, (v) => gleicheTeile(grafik.level.parts, v), (v) => own('parts', v));
    // Auf vielen Bildschirmen ergeben mehrere Stufen dasselbe Bild. Dann steht nur die höchste davon da.
    const sharp = (pixel: Own['pixel']) => grafik.ratio({ ...grafik.level, pixel, dichte: undefined });
    const tip = h('p', { class: 'leise' });
    const pixels = group('Auflösung', [['niedrig', 'Niedrig'], ['mittel', 'Mittel'], ['hoch', 'Hoch'], ['voll', 'Voll']] as const, (v) => sharp(v) === grafik.ratio(grafik.level), (v) => own('pixel', v),
      (v) => v === 'voll' || sharp(v) < sharp(AUFLÖSUNGEN[AUFLÖSUNGEN.indexOf(v) + 1]!));
    this.sync.push(() => {
      const jetzt = grafik.ratio(grafik.level), { dichte } = grafik.level;
      // Zwischen zwei Knöpfen leuchtet keiner.
      text(tip, dichte ? `Automatisch nimmt gerade ${Math.round((100 * jetzt) / sharp('voll'))} % der vollen Auflösung.` : 'Ruckelt es, versuche zuerst eine niedrigere Auflösung.');
      tip.hidden = pixels.hidden && !dichte;
      // Der Platz bleibt: Sonst rückten die Knöpfe unter dem Finger hoch, der gerade „Niedrig“ tippt.
      tip.style.visibility = !dichte && jetzt === sharp('niedrig') ? 'hidden' : '';
    });
    const fine = h('details', {}, h('summary', {}, 'Genauer einstellen'), tip, pixels,
      part('shadow', 'Schatten', ['Niedrig', 'Mittel', 'Hoch']), parts, part('effects', 'Effekte', ['Wenige', 'Mehr', 'Alle']));
    const speech = !!ui.language && h('div', { class: 'wahl', role: 'group', 'aria-label': 'Sprache' }, h('span', {}, document.createTextNode('Sprache · Language')),
      h('div', {}, ...languages(ui.language, ['auto', 'de', 'en']).map(({ v, b }) => (this.sync.push(() => attr(b, 'aria-pressed', String(memory.prefs.sprache === v))), b))));
    const empty = h('button', { type: 'button', class: 'blech' }, drawing(icon('leeren')), h('span', {}, 'Heft leeren'));
    const yes = h('button', { type: 'button', class: 'blech' }, 'Ja, leeren'), no = h('button', { type: 'button', class: 'blech' }, 'Behalten');
    const sure = h('div', { class: 'frage', hidden: true }, h('span', {}, 'Funde, Bekannte und offene Türen vergessen?'), yes, no);
    const ask = (on: boolean) => {
      sure.hidden = !on;
      empty.hidden = on;
      (on ? no : empty).focus();
    };
    empty.addEventListener('click', () => ask(true));
    no.addEventListener('click', () => ask(false));
    yes.addEventListener('click', () => {
      memory.clearBook();
      ask(false);
      ui.say({ text: 'Das Heft ist leer. Es füllt sich beim Zuschauen.' });
    });

    this.el = h('div', { class: 'schaltpult' },
      ...(this.levers.length ? [h('h3', { id: 'strom' }, 'Strom'), h('div', { class: 'reihe hebelreihe', role: 'group', 'aria-labelledby': 'strom' }, ...this.levers.map((l) => l.b))] : []),
      h('div', { class: 'reihe drei' }, tile('messing', 'Griffe zeigen', () => ui.reveal(), 'ohne'), tile('foto', 'Foto', () => ui.photo(), 'ohne'), tile('heft', 'Heft', () => ui.open('heft'), 'nurschmal')),
      h('div', { class: 'blick' }, tile('ausblenden', 'Alles ausblenden', () => ui.hide(), 'ohne'), kipp('names', 'Namen zeigen')),
      h('h3', {}, 'Klang'), h('div', { class: 'klang' }, this.sound, h('div', {}, f.gesamt.row, f.musik.row, f.umgebung.row)),
      h('h3', {}, h('label', { for: 'gruß' }, 'Gruß am Bahnhof')), h('div', { class: 'gruß' }, this.greet, hang, link, out),
      h('h3', {}, 'Darstellung'), meinAngebot() === 'symbol' && h('p', {}, 'Ganzes Bild ohne Leisten: „Teilen“ (oft im Seitenmenü), dann „Zu Home-Bildschirm hinzufügen“. Dort beginnt das Heft neu.'), speech, choice('motion', 'Bewegung', [['system', 'Wie das Gerät'], ['ruhig', 'Ruhig'], ['voll', 'Voll']]), choice('quality', 'Detailstufe', [['auto', 'Automatisch'], ['niedrig', 'Niedrig'], ['mittel', 'Mittel'], ['hoch', 'Hoch'], ['eigene', 'Eigene']], (v) => v !== 'eigene' || !!memory.prefs.own), fine, choice('blur', 'Unschärfe', [['dezent', 'Dezent'], ['aus', 'Aus']]),
      kipp('captions', 'Bildunterschrift im Film'), kipp('beacon', 'Hinweislampe am Rand'), kipp('autoFilm', 'Tour beginnt von selbst nach einer Weile'), kipp('keys', 'Kurztasten'),
      h('div', { class: 'gruß' }, empty, sure),
      kofi('Auf Ko-fi unterstützen'),
      h('details', {}, h('summary', {}, 'Hilfe und Kurztasten'),
        h('p', {}, 'Ziehen verschiebt den Tisch, Rad oder zwei Finger holen heran, rechte Maustaste oder zwei Finger drehen. Tipp irgendwohin, es antwortet. Begleiten und Hinreisen sind Knöpfe auf der Fahrkarte.'),
        h('dl', {}, ...KEYS.filter(([k]) => k !== 'V' || ui.vollbild).flatMap(([k, t]) => [h('dt', {}, k), h('dd', {}, t)]))),
      creditsSheet(ui.credits));
  }
  opened(): void {
    if (document.activeElement !== this.greet) this.greet.value = feld(this.ui.world.greeting());
    this.tick();
  }
  tick(): void {
    const { world, sound, memory } = this.ui;
    for (const { t, b } of this.levers) {
      const on = world.position(t.id) !== 'aus';
      attr(b, 'aria-checked', String(on));
      attr(b, 'aria-label', `Strom ${t.name}`);
    }
    attr(this.sound, 'aria-pressed', String(sound.on));
    setPic(this.sound, sound.on ? 'ton' : 'stumm');
    for (const k of ['gesamt', 'musik', 'umgebung'] as const) {
      const v = Math.round(memory.prefs.volume[k] * 100);
      text(this.vol[k].o, String(v));
      this.vol[k].i.style.setProperty('--voll', `${v}%`);
    }
    for (const s of this.sync) s();
  }
}
