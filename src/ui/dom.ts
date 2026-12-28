import { t } from '../sprache/index.ts';

type Child = Node | string | null | false;
type Props = Record<string, string | number | boolean | null | ((e: never) => void)>;

/** Attribute, die jemand liest oder hört */
const LESBAR = new Set(['aria-label', 'aria-valuetext', 'title', 'placeholder']);

/**
 * Baut ein Element. `on…` wird Ereignis, alles andere Attribut; `false` und `null` entfallen.
 * Text kommt deutsch herein und erscheint in der gewählten Sprache. Fremdes (Urheber, Lizenztexte) als `document.createTextNode`.
 */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (typeof v === 'function') e.addEventListener(k.slice(2), v as EventListener);
    else if (v !== false && v !== null) e.setAttribute(k, v === true ? '' : LESBAR.has(k) ? t(String(v)) : String(v));
  }
  for (const c of kids) if (c) e.append(typeof c === 'string' ? t(c) : c);
  return e;
}
/** Nur schreiben, was sich ändert: spart Layout und lässt Vorleser in Ruhe. */
export function text(e: HTMLElement, v: string): void {
  const s = t(v);
  if (e.textContent !== s) e.textContent = s;
}
export function attr(e: Element, name: string, v: string | null): void {
  const s = v !== null && LESBAR.has(name) ? t(v) : v;
  if (s === null) e.removeAttribute(name);
  else if (e.getAttribute(name) !== s) e.setAttribute(name, s);
}
/** Zeichnungen stammen aus icons.ts; Texte der Welt laufen nie hier durch. */
export function drawing(svg: string, cls = 'bild'): HTMLElement {
  const s = h('span', { class: cls, 'aria-hidden': 'true' });
  s.innerHTML = svg;
  return s;
}

/**
 * Liste mit Schlüsseln. Bestehende Knoten bleiben dieselben, sonst ginge ein Klick verloren,
 * dessen Taste zwischen Drücken und Loslassen neu gebaut wird.
 */
export class Rows<T> {
  private at: HTMLElement;
  private key: (t: T) => string;
  private make: (t: T) => HTMLElement;
  private patch: (e: HTMLElement, t: T) => void;
  private have = new Map<string, HTMLElement>();
  constructor(at: HTMLElement, key: (t: T) => string, make: (t: T) => HTMLElement, patch: (e: HTMLElement, t: T) => void = () => {}) {
    this.at = at;
    this.key = key;
    this.make = make;
    this.patch = patch;
  }
  set(items: readonly T[]): void {
    const next = new Map<string, HTMLElement>();
    for (const t of items) {
      const k = this.key(t);
      if (next.has(k)) continue;
      const e = this.have.get(k) ?? this.make(t);
      this.patch(e, t);
      next.set(k, e);
    }
    // Solange jemand hier drückt oder den Fokus hält, wird nur ergänzt und nicht umsortiert.
    const held = this.at.contains(document.activeElement) || this.at.matches(':active');
    for (const [k, e] of this.have) {
      if (next.has(k)) continue;
      if (held && e.contains(document.activeElement)) next.set(k, e);
      else e.remove();
    }
    const wanted = [...next.values()];
    if (!held) wanted.forEach((e, i) => this.at.children[i] !== e && this.at.insertBefore(e, this.at.children[i] ?? null));
    else for (const e of wanted) if (e.parentNode !== this.at) this.at.append(e);
    this.have = next;
  }
}
