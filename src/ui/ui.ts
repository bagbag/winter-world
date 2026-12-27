import type { Edition } from '../sim/chronicle.ts';
import type { WeatherKind } from '../sim/weather.ts';
import { DOORS, doorOpen } from './advent.ts';

export type Settings = { quality: 'auto' | 'niedrig' | 'mittel' | 'hoch'; route: 'auto' | 'see' | 'stadt'; greeting: string; calm: boolean; doors: number[] };
export type Actions = {
  start: (sound: boolean) => void; film: () => void; hour: (h: number) => void; pace: () => void; weather: (k: WeatherKind | 'auto') => void; surprise: () => void;
  door: (n: number) => void; paper: () => Edition; sound: () => void; photo: (on: boolean) => void; aperture: (v: number) => void; shoot: () => void; settings: (s: Settings) => void; release: () => void; ride: () => void; hide: (on: boolean) => void;
};
const I = {
  film: '<path d="M4 6h11v12H4zM15 10l5-3v10l-5-3"/>',
  wolke: '<path d="M7 15a4 4 0 1 1 .8-7.9A5 5 0 0 1 17 8.500a3.300 3.300 0 0 1 0 6.500zM8 19v.01M12 18v.01M16 19v.01"/>',
  kalender: '<path d="M4 6h16v14H4zM4 10h16M8 3.500V7M16 3.500V7M9 14h.01M12 14h.01M15 14h.01M9 17h.01M12 17h.01"/>',
  zeitung: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12h7M7 15h4"/>',
  ton: '<path d="M4 10v4h3.500L12 18V6L7.500 10zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  stumm: '<path d="M4 10v4h3.500L12 18V6L7.500 10zM16 10l4 4M20 10l-4 4"/>',
  foto: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.400"/>',
  mehr: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
};
const svg = (k: keyof typeof I) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const WEATHER: [WeatherKind | 'auto', string][] = [['auto', 'wechselhaft'], ['klar', 'klar'], ['wolken', 'bedeckt'], ['schnee', 'Schneefall'], ['sturm', 'Schneesturm'], ['nebel', 'Nebel']];

export class UI {
  private a: Actions;
  private s: Settings;
  private hideAt = 0;
  private cardTimer = 0;
  private dragging = false;
  private sticky = false;
  hidden = false;
  /** Hat die laufende Berührung nur die Bedienung geweckt? */
  woke = false;
  photo = false;
  /** Startbild verlassen */
  private gone = false;

  constructor(a: Actions, s: Settings) {
    this.a = a;
    this.s = s;
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div id="blende"></div>
      <div id="kopf" aria-live="polite"></div>
      <section id="start"><h1>Der Tisch am Rand der Welt</h1><p>Eine Modellbau-Anlage, die weiterlebt, auch wenn niemand hinsieht. Schau dich um. Ziehen verschiebt, das Rad holt heran, und fast jeder hier hat einen Namen.</p>
        <button data-a="laut">Herantreten</button><button data-a="leise">Ohne Ton herantreten</button></section>
      <nav id="leiste" aria-label="Bedienung" hidden>
        <div id="zeit"><div id="uhr"></div><input id="stunde" type="range" min="0" max="23.95" step="0.05" aria-label="Uhrzeit" /></div>
        <button data-a="tempo" aria-label="Zeitlauf ändern" title="Zeitlauf">1×</button><i></i>
        <button data-a="film" title="Filmkamera (Leertaste)" aria-label="Filmkamera">${svg('film')}</button>
        <button data-a="kalender" title="Adventskalender" aria-label="Adventskalender">${svg('kalender')}</button>
        <button data-a="zeitung" title="Tischrand-Bote" aria-label="Zeitung">${svg('zeitung')}</button>
        <button data-a="foto" title="Fotomodus" aria-label="Fotomodus">${svg('foto')}</button>
        <button data-a="ton" title="Ton" aria-label="Ton">${svg('stumm')}</button>
        <button data-a="mehr" title="Wetter und Einstellungen" aria-label="Wetter und Einstellungen">${svg('mehr')}</button><i></i>
        <button class="rot" data-a="rot" title="Irgendetwas passiert" aria-label="Überraschung auslösen"></button>
      </nav>
      <button id="zurueck" data-a="zeigen" hidden>Bedienung zeigen</button>
      <div id="foto" hidden><label>Unschärfe <input id="blendenwert" type="range" min="0" max="4" step="0.05" value="1.4" /></label><button class="haupt" data-a="ausloesen">Bild speichern</button><button data-a="fotoende">Fertig</button></div>
      <dialog id="kalender" aria-label="Adventskalender"><div class="tafel"><button class="zu" aria-label="Schließen">×</button><h2>Vierundzwanzig kleine Umwege</h2><ol></ol></div></dialog>
      <dialog id="zeitung" aria-label="Zeitung"><article></article></dialog>
      <dialog id="mehr" aria-label="Wetter und Einstellungen"><div class="tafel"><button class="zu" aria-label="Schließen">×</button><h2>Am Schaltpult</h2>
        <label>Wetter <select id="wetter">${WEATHER.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
        <label>Weiche am Bahnhof <select id="weiche"><option value="auto">nach Fahrplan</option><option value="see">See und Tunnel</option><option value="stadt">Stadtbogen</option></select></label>
        <label>Gruß am Bahnhof <input id="gruss" type="text" maxlength="36" autocomplete="off" /></label>
        <div class="zeile"><span>Gruß verschicken</span><button data-a="teilen">Link kopieren</button></div>
        <label>Detailstufe <select id="stufe"><option value="auto">automatisch</option><option value="hoch">hoch</option><option value="mittel">mittel</option><option value="niedrig">niedrig</option></select></label>
        <label>Ruhige Darstellung <input id="ruhig" type="checkbox" /></label>
        <div class="zeile"><span>Bedienung</span><button data-a="verstecken">ausblenden</button></div>
        <p>Ziehen verschiebt, rechte Maustaste oder zwei Finger drehen, Rad oder Kneifen zoomt. Antippen stellt vor, wen oder was du siehst. Tasten: Leertaste Film, H Bedienung, Q und E drehen, Pfeile schieben.</p></div></dialog>`,
    );
    document.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.matches('dialog .zu')) t.closest('dialog')!.close();
      if (t instanceof HTMLDialogElement) t.close();
      const k = t.closest<HTMLElement>('[data-a]')?.dataset.a;
      if (k) this.act(k);
    });
    const h = el<HTMLInputElement>('stunde');
    h.addEventListener('input', () => a.hour(h.valueAsNumber));
    h.addEventListener('pointerdown', () => (this.dragging = true));
    window.addEventListener('pointerup', () => (this.dragging = false));
    el<HTMLInputElement>('blendenwert').addEventListener('input', (e) => a.aperture((e.target as HTMLInputElement).valueAsNumber));
    el<HTMLSelectElement>('wetter').addEventListener('change', (e) => a.weather((e.target as HTMLSelectElement).value as WeatherKind));
    const sync = () => {
      s.route = el<HTMLSelectElement>('weiche').value as Settings['route'];
      s.quality = el<HTMLSelectElement>('stufe').value as Settings['quality'];
      s.greeting = el<HTMLInputElement>('gruss').value.trim();
      s.calm = el<HTMLInputElement>('ruhig').checked;
      a.settings(s);
    };
    el<HTMLSelectElement>('weiche').value = s.route;
    el<HTMLSelectElement>('stufe').value = s.quality;
    el<HTMLInputElement>('gruss').value = s.greeting;
    el<HTMLInputElement>('ruhig').checked = s.calm;
    for (const id of ['weiche', 'stufe', 'gruss', 'ruhig']) el(id).addEventListener('input', sync);
    window.addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]') || (e.target as HTMLElement).closest('input,select')) return;
      if (e.key === 'h' || e.key === 'H') this.act(this.hidden ? 'zeigen' : 'verstecken');
      else if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) {
        e.preventDefault();
        this.act('film');
      } else if (e.key === 'Escape') this.act(this.hidden ? 'zeigen' : this.photo ? 'fotoende' : 'los');
    });
    window.addEventListener('pointerdown', () => (this.woke = document.body.classList.contains('still')), { capture: true });
    for (const n of ['pointermove', 'pointerdown', 'keydown']) window.addEventListener(n, () => this.wake(), { passive: true });
  }

  private act(k: string): void {
    const a = this.a;
    if (!this.gone && k !== 'laut' && k !== 'leise') return;
    if (k === 'laut' || k === 'leise') {
      el('start').classList.add('weg');
      setTimeout(() => el('start').remove(), 1000);
      el('start').inert = true;
      this.gone = true;
      el('leiste').hidden = false;
      a.start(k === 'laut');
    } else if (k === 'film') a.film();
    else if (k === 'tempo') a.pace();
    else if (k === 'ton') a.sound();
    else if (k === 'rot') a.surprise();
    else if (k === 'kalender') this.calendar();
    else if (k === 'zeitung') this.paper(a.paper());
    else if (k === 'mehr') el<HTMLDialogElement>('mehr').showModal();
    else if (k === 'los') a.release();
    else if (k === 'mitfahren') a.ride();
    else if (k === 'ausloesen') a.shoot();
    else if (k === 'foto' || k === 'fotoende') {
      this.photo = k === 'foto';
      el('foto').hidden = !this.photo;
      el('leiste').hidden = this.photo;
      if (this.photo) this.card('Fotomodus', 'Antippen legt die Schärfe fest.', 5);
      a.photo(this.photo);
    } else if (k === 'verstecken' || k === 'zeigen') {
      this.hidden = k === 'verstecken';
      el<HTMLDialogElement>('mehr').close();
      el('leiste').hidden = this.hidden || this.photo;
      el('kopf').hidden = this.hidden;
      el('zurueck').hidden = !this.hidden;
      a.hide(this.hidden);
    } else if (k === 'teilen') {
      const u = new URL(location.href);
      u.search = '';
      u.searchParams.set('gruss', this.s.greeting || 'Frohe Weihnachten!');
      const b = document.querySelector<HTMLElement>('[data-a=teilen]')!;
      navigator.clipboard.writeText(u.href).then(() => (b.textContent = 'kopiert'), () => (b.textContent = 'nicht erlaubt'));
      setTimeout(() => (b.textContent = 'Link kopieren'), 2200);
    }
  }
  wake(): void {
    this.hideAt = performance.now() + 4200;
    document.body.classList.remove('still');
  }
  frame(film: boolean, veil: number): void {
    const open = document.querySelector('dialog[open]');
    document.body.classList.toggle('still', film && this.gone && !open && !this.photo && performance.now() > this.hideAt && !el('leiste').contains(document.activeElement?.matches(':focus-visible') ? document.activeElement : null));
    el('blende').style.opacity = String(veil);
  }
  clock(day: number, hour: number, pace: string, weather: string): void {
    const h = Math.floor(hour), m = Math.floor((hour % 1) * 60);
    el('uhr').innerHTML = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}<small>Tag ${day}, ${weather}</small>`;
    if (!this.dragging) el<HTMLInputElement>('stunde').value = String(hour);
    document.querySelector('[data-a=tempo]')!.textContent = pace;
  }
  state(film: boolean, sound: boolean, unread: boolean): void {
    document.querySelector('[data-a=film]')!.setAttribute('aria-pressed', String(film));
    const t = document.querySelector('[data-a=ton]')!;
    if (t.getAttribute('aria-pressed') !== String(sound)) {
      t.setAttribute('aria-pressed', String(sound));
      t.innerHTML = svg(sound ? 'ton' : 'stumm');
    }
    document.querySelector('[data-a=zeitung]')!.setAttribute('aria-pressed', String(unread));
  }
  weather(k: WeatherKind | 'auto'): void {
    el<HTMLSelectElement>('wetter').value = k;
  }

  /** Karte am oberen Rand; mit `sec` = 0 bleibt sie stehen. */
  card(title: string, text: string, sec = 6, buttons: [string, string][] = []): void {
    clearTimeout(this.cardTimer);
    const k = el('kopf');
    k.replaceChildren();
    const d = document.createElement('div');
    d.className = 'karte';
    const t = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
    b.textContent = title;
    s.textContent = text;
    t.append(b, s);
    d.append(t);
    for (const [a, l] of buttons) {
      const n = document.createElement('button');
      n.dataset.a = a;
      n.textContent = l;
      d.append(n);
    }
    k.append(d);
    this.sticky = sec === 0;
    if (sec) this.cardTimer = window.setTimeout(() => k.replaceChildren(), sec * 1000);
  }
  /** Text einer stehenden Karte erneuern */
  note(text: string): void {
    const s = el('kopf').querySelector('span');
    if (this.sticky && s && s.textContent !== text) s.textContent = text;
  }
  clearCard(): void {
    clearTimeout(this.cardTimer);
    this.sticky = false;
    el('kopf').replaceChildren();
  }

  private calendar(): void {
    const d = el<HTMLDialogElement>('kalender'), ol = d.querySelector('ol')!;
    ol.replaceChildren(
      ...DOORS.map((q, i) => {
        const n = i + 1, li = document.createElement('li'), b = document.createElement('button'), num = document.createElement('b');
        const been = this.s.doors.includes(n), open = doorOpen(n);
        num.textContent = String(n);
        b.append(num);
        if (been) b.append(q.title);
        b.classList.toggle('offen', been);
        b.disabled = !open;
        b.setAttribute('aria-label', been ? `Tür ${n}: ${q.title}` : open ? `Tür ${n} öffnen` : `Tür ${n}, öffnet am ${n}. Dezember`);
        b.title = open ? '' : `öffnet am ${n}. Dezember`;
        b.addEventListener('click', () => {
          d.close();
          if (!been) this.s.doors.push(n);
          this.a.settings(this.s);
          this.a.door(n);
        });
        li.append(b);
        return li;
      }),
    );
    d.showModal();
  }
  private paper(e: Edition): void {
    const d = el<HTMLDialogElement>('zeitung'), a = d.querySelector('article')!;
    a.innerHTML = '<button class="zu" aria-label="Schließen">×</button><header><h2>Tischrand-Bote</h2><p><span></span><span></span><span></span></p></header><h3></h3><div class="spalten"></div>';
    const [x, y, z] = a.querySelectorAll('header span');
    x!.textContent = `Tag ${e.day}`;
    y!.textContent = e.forecast;
    z!.textContent = e.sky;
    a.querySelector('h3')!.textContent = e.lead.text;
    const c = a.querySelector('.spalten')!;
    for (const i of e.items) {
      const p = document.createElement('p');
      p.textContent = i.text;
      c.append(p);
    }
    const ad = document.createElement('p');
    ad.className = 'anzeige';
    ad.textContent = e.ad;
    c.append(ad);
    d.showModal();
  }
}
