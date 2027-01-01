import '@fontsource/barlow-semi-condensed/latin-400.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/old-standard-tt/latin-400.css';
import '@fontsource/old-standard-tt/latin-400-italic.css';
import '@fontsource/old-standard-tt/latin-700.css';
import '@fontsource/unifrakturcook/latin-700.css';
import './grund.css';
import './ui/pult.css';
import { öffne, sitzung } from './audio/tor.ts';
import { bestelleBoden } from './boden.ts';
import { t } from './sprache/index.ts';
import klein from './ui/startbild.en.ts';
import { Startbild, type Anlass } from './ui/startbild.ts';
import { nimmSpur } from './spur.ts';
import { akten, rückkehr } from './verlust.ts';
import { chosen, speak, vorab, zweisprachig } from './wahl.ts';

/** Einstieg: stellt das Startbild hin und lädt dahinter das große Programm. Alles hier Eingebundene hält es auf und bleibt deshalb klein. */
const root = document.querySelector<HTMLElement>('#pult')!, zurück = rückkehr();
root.classList.add('stellpult');
root.dataset.start = '';
const { motion } = chosen();
if (motion === 'ruhig' || (motion === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches)) document.documentElement.dataset.motion = 'ruhig';

function stelleHin(anlass: Anlass): Startbild {
  const start = new Startbild(anlass, (loud) => void (loud ? öffne() : sitzung('auto')));
  if (zweisprachig)
    start.language = (l) => {
      const fokus = start.el.contains(document.activeElement);
      vorab(l, klein, true);
      start.renew();
      if (fokus) start.el.querySelector<HTMLElement>(`[data-sprache="${l}"]`)?.focus();
      void speak(l);
    };
  start.renew();
  root.replaceChildren(start.el);
  return start;
}

// `?diagnose=niedrig` lädt ganz unten: Wer beim Laden abstürzt, kommt an die Detailstufe nicht heran.
const wert = new URLSearchParams(location.search).get('diagnose'), diagnose = wert !== null, sparsamer = wert === 'niedrig' ? 2 : zurück.sparsamer, spur = diagnose ? await nimmSpur() : null;
if (diagnose) {
  // Zum Abfotografieren: Gerät und die letzten Vorfälle, neueste zuerst. Kurze Merkwörter statt Sätze.
  const d = document.createElement('pre');
  d.id = 'diagnose';
  d.textContent = [`${/OS [\d_]+|Android [\d.]+|Mac OS X [\d_.]+/.exec(navigator.userAgent)?.[0] ?? '?'} ${screen.width}x${screen.height}@${devicePixelRatio} start=${wert === 'niedrig' ? wert : -sparsamer}`, ...(spur ? [['spur', spur.schritt, `${spur.sek}s`, spur.stufe, spur.am].join(' '), spur.grafik] : []), ...akten().map((a) => `${a.am} ${a.was} ${a.sek}s ${a.stufe} x${a.x} z${a.z} #${a.bilder} ${a.schritt ?? ''} ${a.text ?? ''}`)].join('\n');
  document.body.append(d);
}
vorab(chosen().sprache, klein);
// Sofort weiterzuladen hieße, dass es gleich wieder abstürzt und niemand die Spur lesen kann.
if (spur) stelleHin('foto');
else if (zurück.aufgeben) stelleHin('oft');
else {
  const start = stelleHin(zurück.ort ? 'wieder' : 'start');
  const boden = bestelleBoden();
  start.progress(0, 0.35, 3);
  void speak(chosen().sprache);
  // Erst malen, dann laden: Aus dem Zwischenspeicher kommt das Programm sofort und rechnet dann am Stück.
  await new Promise((r) => setTimeout(r, 30));
  const programm = await Promise.all([import('./main.ts'), diagnose ? import('./diagnose.ts') : undefined]).catch((e: unknown) => void (console.error(e), start.scheitert()));
  await programm?.[0].main(start, { ...zurück, sparsamer }, boden, programm[1]?.Messung).catch((e: unknown) => {
    console.error(e);
    const d = document.createElement('div');
    d.id = 'meldung';
    d.textContent = t('Die Anlage braucht einen Browser mit WebGL 2. Bitte aktiviere die Hardwarebeschleunigung oder öffne die Seite in einem anderen Browser.');
    document.body.append(d);
  });
}
