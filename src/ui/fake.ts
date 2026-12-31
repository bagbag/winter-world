/**
 * Erfundene Welt für die Entwicklung der Oberfläche (ui.html). Gehört nicht in die App und wird nirgends sonst eingebunden.
 * Sie spielt jede Antwortart, jeden Aufenthalt und jede Betriebsart des Vertrags einmal durch.
 */
import type {
  Answer, Ask, Atlas, BoardEntry, Clock, DoorView, Framing, Glimpse, Happening, Hit, Insets, Look, Mode, OnScreen, Order, Pace, Paper, PersonId, PersonView, Place, PlaceId, PlaceView, PlanStop,
  FilmEpisode, FolgeState, Ref, Region, Seat, Sign, SoundPort, StoryView, Target, Thing, ThingId, TrainDot, VehicleId, VehicleView, ViewEvent, ViewPort, Volume, WeatherName, WorldEvent, WorldPort, XZ, ZoomStage,
} from '../contract.ts';
import { DOORS, doorOpen } from '../advent.ts';

const spot = (x: number, z: number) => ({ x, y: 0, z });
const framing = (height: number): Framing => ({ yaw: 0, pitch: 0.55, height });

/* ------------------------------------------------------------------ Lage */
const REGIONS: Region[] = ([
  ['stadt', 'Stadt', 'stadt', 0, 0, 240, 150], ['harzmeer', 'Harzmeer', 'schiff', 30, 155, 320, 154], ['wollweiden', 'Wollweiden', 'windmühle', -256, 151, 232, 162],
  ['streichholzwald', 'Streichholzwald', 'streichholz', -251, -4, 242, 132], ['bücherkuppen', 'Bücherkuppen', 'buch', -246, -155, 252, 154], ['gipsgebirge', 'Gipsgebirge', 'berg', 44, -157, 312, 150],
  ['glutwinkel', 'Glutwinkel', 'flamme', 290, -157, 164, 150], ['klemmenau', 'Klemmenau', 'blitz', 251, -2, 242, 144], ['vorläufig', 'Vorläufig', 'zwinge', 286, 155, 172, 154],
] as [string, string, Sign, number, number, number, number][]).map(([id, name, sign, x, z, w, d]) => ({
  id: `region:${id}`, name, sign, at: spot(x, z), framing: framing(140),
  outline: [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]],
}));
const PLACES: Place[] = ([
  ['markt', 'stadt', 'Weihnachtsmarkt', 'Acht Buden, ein Karussell und der Geruch von gebrannten Mandeln.', 'stand', -12, 5, 1],
  ['bahnhof', 'stadt', 'Bahnhof', 'Zwei Uhren, zwei Meinungen. Vorsteher Pfeiffer glaubt beiden.', 'bahnhof', -12, 43, 1],
  ['kirche', 'stadt', 'Kirche', 'Um sechs wird geläutet. Meistens pünktlich.', 'kirche', -22, -20, 1],
  ['werkstatt', 'stadt', 'Geschenkewerkstatt', 'Vom Klötzchen zum Päckchen in vierzehn Sekunden.', 'geschenk', -88, 66, 1],
  ['pinzette', 'stadt', 'Das Große Ding', 'Niemand weiß, wer es verloren hat. Seither gibt es Führungen.', 'pinzette', -37, 70, 2],
  ['sternwarte', 'stadt', 'Sternwarte Tellerrand', 'Beobachtet das Große Auge. Das Fernrohr zeigt gerade auf dich.', 'stern', 85, -45, 1],
  ['see', 'stadt', 'Der See', 'Oben wird gelaufen, unten geleuchtet.', 'eis', 78, 34, 1],
  ['bäckerei', 'stadt', 'Bäckerei Krume', 'Licht seit halb vier, Brötchen seit sechs.', 'brot', 2, 22, 2],
  ['hausEilig', 'stadt', 'Haus Eilig', 'Der Koffer steht immer gepackt im Flur.', 'haus', 14, 14, 3],
  ['schneemann', 'stadt', 'Der Schneemann', 'Er wird größer. Die Kinder haben Pläne.', 'schneemann', 6, 70, 2],
  ['hafen', 'harzmeer', 'Hafen Unterkante', 'Früher hörte hier die Welt auf. Heute legt man an.', 'schiff', 0, 92, 1],
  ['leuchtturm', 'harzmeer', 'Leuchtturm Docht', 'Drei Garnrollen und eine Kerze. Von Weitem sehr ernst.', 'leuchtturm', 120, 195, 1],
  ['zollstock', 'harzmeer', 'Zollstockbrücke', 'Zwei Meter lang, wenn man ihr glaubt.', 'brücke', 30, 150, 1],
  ['luftblase', 'harzmeer', 'Imbiss Zur Luftblase', 'Fischbrötchen mit Blick auf nichts Bestimmtes.', 'stand', 48, 108, 2],
  ['mühlen', 'wollweiden', 'Ritsch, Ratsch und Rutsch', 'Drei Mühlen. Sie streiten bei jedem Wind.', 'windmühle', -175, 128, 1],
  ['spinnerei', 'wollweiden', 'Spinnerei', 'Hier wird aus Schafen Faden.', 'garn', -235, 125, 1],
  ['knäuelberge', 'wollweiden', 'Knäuelberge', 'Wer oben ist, sucht den Anfang.', 'garn', -320, 190, 1],
  ['mehlsteg', 'wollweiden', 'Mehlsteg', 'Der Kahn legt ab, wenn der letzte Sack weiß ist.', 'boot', -146, 158, 2],
  ['sägewerk', 'streichholzwald', 'Sägewerk Span', 'Vorne Zweig, hinten Streichholz, dazwischen Lärm.', 'säge', -245, 5, 1],
  ['feuerwache', 'streichholzwald', 'Feuerwache Schwefelhöhe', 'Ein Turm, eine Glocke, ein Eimer.', 'glocke', -285, -30, 1],
  ['kalterofen', 'streichholzwald', 'Gasthof Zum Kalten Ofen', 'Eistee, kalte Suppe, warme Decken.', 'haus', -215, 32, 1],
  ['kragenknopf', 'streichholzwald', 'Umladehalle Kragenknopf', 'Ein Hemdknopf als Dach. Er hält.', 'knopf', -134, 15, 1],
  ['druckerei', 'bücherkuppen', 'Druckerei des Tischrand-Boten', 'Ab drei Uhr nachts wird hier behauptet.', 'buch', -230, -165, 1],
  ['rampe', 'bücherkuppen', 'Fliegerrampe', 'Papierflieger starten in alle Richtungen, auch in die richtige.', 'brief', -245, -205, 1],
  ['bibliothek', 'bücherkuppen', 'Bibliothek Stille Auflage', 'Pst.', 'buch', -300, -145, 1],
  ['buchtunnel', 'bücherkuppen', 'Buchtunnel', 'Die Lok steht auf Seite 87.', 'zug', -165, -150, 2],
  ['salzstollen', 'gipsgebirge', 'Salzstollen', 'Der Förderturm streut.', 'berg', 90, -140, 1],
  ['wetteramt', 'gipsgebirge', 'Wetteramt', 'Hier wird gemessen, was du eingestellt hast.', 'wetter', 20, -205, 1],
  ['oberputz', 'gipsgebirge', 'Bahnhof Oberputz', 'Höchster Halt am Großen Ring.', 'bahnhof', 60, -165, 2],
  ['ofen', 'glutwinkel', 'Der Große Ofen', 'Ein Teelicht, so groß wie ein Haus.', 'flamme', 300, -165, 1],
  ['bläserei', 'glutwinkel', 'Glasbläserei', 'Jede hundertste Kugel hat eine Schneeflocke.', 'kugel', 262, -140, 1],
  ['umspannwerk', 'klemmenau', 'Umspannwerk', 'Es summt in B-Dur.', 'blitz', 240, -20, 1],
  ['katzenwarte', 'klemmenau', 'Katzenwarte', 'Fernrohr, Fahne, eine Dose Fisch.', 'uhr', 345, 15, 1],
  ['rathaus', 'vorläufig', 'Rathaus-Fassade', 'Vorn Prunk, hinten Pappe.', 'haus', 270, 130, 1],
  ['schraubzwinge', 'vorläufig', 'Die Schraubzwinge', 'Hält alles zusammen. Gilt als Wahrzeichen.', 'zwinge', 340, 200, 1],
] as [string, string, string, string, Sign, number, number, 1 | 2 | 3][]).map(([id, region, name, text, sign, x, z, rank]) => ({
  id: `ort:${id}`, region: `region:${region}`, name, text, sign, at: spot(x, z), framing: framing(rank === 3 ? 18 : 40), rank,
}));
const power = [{ id: 'an', name: 'an' }, { id: 'aus', name: 'aus' }];
const THINGS: Thing[] = [
  ...(['Nordstadt', 'Weststadt', 'Marktviertel', 'Ostufer', 'Bergdorf'] as const).map((name, i): Thing => ({ kind: 'hebel', id: `ding:hebel-${i}`, place: 'ort:katzenwarte', name, verb: `Strom ${name} schalten`, sign: 'hebel', at: spot(378, 20 + i * 5), brass: true, positions: power })),
  { kind: 'weiche', id: 'ding:weiche-bahnhof', place: 'ort:bahnhof', name: 'Weiche am Bahnhof', verb: 'Weiche stellen', sign: 'weiche', at: spot(38, 46), brass: true, positions: [{ id: 'auto', name: 'nach Fahrplan' }, { id: 'see', name: 'See und Tunnel' }, { id: 'stadt', name: 'Stadtbogen' }] },
  { kind: 'weiche', id: 'ding:weiche-knopf', place: 'ort:kragenknopf', name: 'Weiche Kragenknopf', verb: 'Weiche stellen', sign: 'weiche', at: spot(-150, -2), brass: true, positions: [{ id: 'links', name: 'links herum' }, { id: 'rechts', name: 'rechts herum' }] },
  { kind: 'griff', id: 'ding:glocke', place: 'ort:kirche', name: 'Kirchenglocke', verb: 'Glocke läuten', sign: 'glocke', at: spot(-22, -16), brass: true },
  { kind: 'griff', id: 'ding:schranke', place: 'ort:bahnhof', name: 'Schranke', verb: 'Schranke schließen', sign: 'kurbel', at: spot(30, 48), brass: true },
  { kind: 'griff', id: 'ding:laterne', place: 'ort:markt', name: 'Laterne am Markt', verb: 'Laterne schalten', sign: 'laterne', at: spot(-4, 12), brass: true },
  { kind: 'griff', id: 'ding:briefkasten', place: 'ort:markt', name: 'Wunschbriefkasten', verb: 'Gruß schreiben', sign: 'brief', at: spot(-20, 10), brass: true },
  { kind: 'griff', id: 'ding:zwerg', place: 'ort:schneemann', name: 'Gartenzwerg', verb: 'Den Zwerg erschrecken', sign: 'zwerg', at: spot(20, 66), brass: false },
  ...(['Für', 'dich,', 'weil', 'du', 'hinschaust,', 'auch', 'wenn', 'hier', 'einmal', 'gar', 'nichts', 'passiert.', 'Bin', 'gleich', 'zurück.'] as const).map((_, i): Thing => ({ kind: 'schild', id: `ding:faden-${i}`, place: 'ort:pinzette', name: 'Ein Papierschild', verb: 'Schild lesen', sign: 'schild', at: spot(-300 + i * 42, (i % 3) * 120 - 120), brass: false })),
];
const WORDS = 'Für dich, weil du hinschaust, auch wenn hier einmal gar nichts passiert. Bin gleich zurück.'.split(' ');


/** Rundweg durch Stützpunkte */
function ring(p: readonly XZ[], per = 14): XZ[] {
  const out: XZ[] = [], n = p.length, at = (i: number) => p[(i + n) % n]!;
  for (let i = 0; i < n; i++)
    for (let k = 0; k < per; k++) {
      const t = k / per, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  return [...out, out[0]!];
}
const RING = ring([[-134, 15], [-160, 70], [-215, 115], [-120, 155], [10, 150], [150, 158], [265, 150], [318, 80], [300, 0], [322, -80], [285, -150], [180, -172], [60, -150], [-70, -160], [-230, -150], [-268, -80], [-240, -15], [-180, -20]]);
const CITY = ring([[-105, 46], [-12, 48], [60, 48], [104, 30], [104, -30], [60, -61], [-30, -62], [-104, -40]]);
const BOW = ring([[36, 48], [50, 28], [49, -20], [25, -60], [30, -61.5], [52, -20], [54, 28]], 8).slice(0, 26);
const oval = (x: number, z: number, a: number, b: number): XZ[] => Array.from({ length: 25 }, (_, i) => [x + Math.cos((i / 24) * Math.PI * 2) * a, z + Math.sin((i / 24) * Math.PI * 2) * b]);
const SEA: XZ[] = [[-128, 84], [-40, 80], [60, 84], [188, 88], [186, 130], [190, 230], [60, 232], [-126, 230], [-132, 170], [-122, 130], [-128, 84]];

/* ----------------------------------------------------------------- Leute */
type Being = { id: PersonId; number: number; name: string; role: string; look: Look; region: string; place: PlaceId; at: XZ; now: string[]; says: string | null; plan: PlanStop[]; ties: { who: PersonId; text: string }[]; story: StoryView['id'] | null; inside?: 'haus' | 'zug' };
const COATS = ['#8c2f2b', '#2f5a46', '#3d5a80', '#b0772c', '#6b4a7a', '#7c5a3c', '#466a6e', '#a8503c'], HATS = ['#c8453a', '#e0a63c', '#3f7d5f', '#4d77a8', '#d9d2c0', '#7d4a86', '#54616b'];
const PEOPLE: Being[] = ([
  ['eilig', 'Herr Eilig', 'Vertreter für Taschenuhren', 'stadt', 'bahnhof', 'rennt zum Zug „Winterexpress“|sieht dem Zug nach|vergleicht seine Uhr mit dem Fahrplan'],
  ['krume', 'Bäcker Krume', 'Bäcker', 'stadt', 'bäckerei', 'fegt zum dritten Mal dieselbe Stufe|wartet auf Mehl'],
  ['volta', 'Elektrikerin Volta', 'bringt das Licht zurück', 'stadt', 'markt', 'trinkt Tee, bis etwas ausfällt'],
  ['pfeiffer', 'Bahnhofsvorsteher Pfeiffer', 'Bahnhofsvorsteher', 'stadt', 'bahnhof', 'vergleicht zwei Uhren|pfeift'],
  ['oda', 'Fremdenführerin Oda', 'zeigt das Große Ding', 'stadt', 'pinzette', 'erklärt fünf Touristen die Pinzette'],
  ['ilse', 'Paketbotin Ilse', 'Paketdienst', 'stadt', 'markt', 'trägt ein Päckchen aus|holt das letzte Brötchen'],
  ['ansgar', 'Eisangler Ansgar', 'angelt', 'stadt', 'see', 'angelt. Beißt es, wäre er überrascht'],
  ['fuchs', 'Der Fuchs', 'Stammgast am Bratwurststand', 'stadt', 'markt', 'schläft|schaut nach der Bratwurst'],
  ['lupe', 'Astronomin Lupe', 'Sternwarte Tellerrand', 'stadt', 'sternwarte', 'schaut dich an|zeichnet dich, zum neunten Mal'],
  ['tann', 'Förster Tann', 'zählt Bäume', 'stadt', 'schneemann', 'zählt Bäume. Es sind wieder andere'],
  ['zimt', 'Tourist Zimt', 'auf Besuch', 'stadt', 'pinzette', 'fotografiert die falsche Seite'],
  ['mats', 'Mats', 'baut am Schneemann', 'stadt', 'schneemann', 'rollt eine viel zu große Kugel'],
  ['leni', 'Leni', 'baut am Schneemann', 'stadt', 'schneemann', 'sucht eine Nase'],
  ['liese', 'Laternenliese', 'führt den Laternenzug', 'stadt', 'kirche', 'zündet die erste Laterne an'],
  ['quast', 'Leuchtturmwärter Quast', 'grüßt jedes Schiff. Es gibt zwei', 'harzmeer', 'leuchtturm', 'putzt die Scheibe|grüßt ein Schiff'],
  ['swantje', 'Fährfrau Swantje', 'fährt eine Nussschale', 'harzmeer', 'hafen', 'rudert Mehl herüber|legt an, ohne hinzusehen'],
  ['poller', 'Hafenmeister Poller', 'weist Boote ein', 'harzmeer', 'hafen', 'weist das einzige Boot ein'],
  ['wanda', 'Müllerin Wanda', 'redet mit dem Wind', 'wollweiden', 'mühlen', 'schimpft mit dem Wind|trägt Säcke zum Steg'],
  ['zwirn', 'Schäfer Zwirn', 'hütet 14 Bommeln', 'wollweiden', 'knäuelberge', 'zählt Schafe und gähnt'],
  ['masche', 'Mutter Masche', 'strickt', 'wollweiden', 'spinnerei', 'strickt. Der Schal misst zwölf Schafe'],
  ['bommel', 'Schaf Nummer Neun', 'weidet', 'wollweiden', 'knäuelberge', 'kaut auf einem roten Faden'],
  ['erna', 'Sägemeisterin Erna Span', 'Sägewerk', 'streichholzwald', 'sägewerk', 'hält jedes Brett für zu kurz'],
  ['löschke', 'Brandwart Löschke', 'hat noch nie gelöscht', 'streichholzwald', 'feuerwache', 'bewacht seinen Eimer|dreht eine Runde mit Eimer'],
  ['kühl', 'Wirtin Kühl', 'serviert kalt', 'streichholzwald', 'kalterofen', 'reicht kalte Suppe und eine Decke'],
  ['stapel', 'Umlademeister Stapel', 'stapelt nach Farben', 'streichholzwald', 'kragenknopf', 'stapelt nach Farben, nicht nach Zielen'],
  ['agathe', 'Redakteurin Agathe Letter', 'Tischrand-Bote', 'bücherkuppen', 'druckerei', 'druckt, was gut klingt'],
  ['bütten', 'Papiermüller Bütten', 'schöpft Papier', 'bücherkuppen', 'druckerei', 'verabschiedet sich von einem Blatt'],
  ['fußnote', 'Bruder Fußnote', 'berichtigt', 'bücherkuppen', 'bibliothek', 'berichtigt einen Satz. Seinen'],
  ['falz', 'Fliegerkind Falz', 'faltet Nachrichten', 'bücherkuppen', 'rampe', 'zielt auf das richtige Dach|trifft das falsche'],
  ['siebeck', 'Wetterwartin Siebeck', 'Wetteramt', 'gipsgebirge', 'wetteramt', 'misst nach. Es stimmt wieder nicht'],
  ['salome', 'Steigerin Salome', 'Salzstollen', 'gipsgebirge', 'salzstollen', 'legt das Ohr an die Wand'],
  ['haken', 'Bergbahner Haken', 'Reißverschlussbahn', 'gipsgebirge', 'oberputz', 'bringt Suppe nach oben'],
  ['perle', 'Glasbläserin Perle', 'bläst Kugeln', 'glutwinkel', 'bläserei', 'bläst eine Kugel mit Schneeflocke'],
  ['rußmann', 'Heizer Rußmann', 'spricht leise mit der Flamme', 'glutwinkel', 'ofen', 'flüstert, damit die Flamme nicht erschrickt'],
  ['ohmke', 'Ingenieurin Ohmke', 'Umspannwerk', 'klemmenau', 'umspannwerk', 'leistet Widerstand'],
  ['schnurr', 'Katzenwart Schnurr', 'zuständig für Abwehr', 'klemmenau', 'katzenwarte', 'öffnet eine Dose Fisch'],
  ['prinzessin', 'Die Katze', 'groß', 'klemmenau', 'katzenwarte', 'schaut zum Schaltpult'],
  ['skizze', 'Bürgermeisterin Skizze', 'weiht alles ein', 'vorläufig', 'rathaus', 'weiht einen Strich ein'],
  ['zirkel', 'Landvermesser Zirkel', 'misst nach', 'vorläufig', 'rathaus', 'kommt schon wieder auf dieselbe Länge'],
  ['tender', 'Lokführerin Tender', 'fährt den Tellerrand-Express', 'streichholzwald', 'kragenknopf', 'fährt und kennt alle, je zwölf Sekunden lang'],
  ['kringel', 'Rummeldirektor Kringel', 'Riesenrad', 'vorläufig', 'schraubzwinge', 'verspricht dem Ort, er sei sein liebster'],
  ['wichtel', 'Wichtel Hobel', 'Geschenkewerkstatt', 'stadt', 'werkstatt', 'klebt eine Schleife an eine Schleife'],
] as [string, string, string, string, string, string][]).map(([id, name, role, region, place, now], i) => {
  const p = PLACES.find((q) => q.id === `ort:${place}`)!, a = i * 2.4;
  const form = ({ fuchs: 'fuchs', prinzessin: 'katze', bommel: 'schaf', mats: 'kind', leni: 'kind', falz: 'kind', wichtel: 'wichtel' } as Record<string, Look['form']>)[id] ?? 'mensch';
  return {
    id: `person:${id}`, number: 27 + i * 13, name, role, region, place: p.id, at: [p.at.x + Math.cos(a) * 7, p.at.z + Math.sin(a) * 5] as XZ, now: now.split('|'), says: null, plan: [], ties: [], story: null,
    look: { form, coat: id === 'bommel' ? '#e9e2d2' : id === 'prinzessin' ? '#6c625c' : COATS[i % COATS.length]!, hat: HATS[(i * 3) % HATS.length]! },
  };
});
const who = (id: string) => PEOPLE.find((p) => p.id === `person:${id}`)!;
const eilig = who('eilig');
Object.assign(eilig, {
  story: 'geschichte:zug', says: 'Der Fernzug gilt als unpünktlich. Ich nenne das Seelenverwandtschaft.',
  ties: [{ who: 'person:pfeiffer', text: 'pfeift ihm immer zu früh' }, { who: 'person:oda', text: 'hält ihm einen Platz frei' }],
  plan: [{ hour: 7.2, text: 'Koffer packen', place: 'ort:hausEilig', state: 'vorbei' }, { hour: 8.7, text: 'Zug, verpasst', place: 'ort:bahnhof', state: 'geplatzt' }, { hour: 9.1, text: 'Zug, diesmal wirklich', place: 'ort:bahnhof', state: 'jetzt' }, { hour: null, text: 'nach dem Zug: Heimweg', place: 'ort:hausEilig', state: 'geplant' }],
} satisfies Partial<Being>);
Object.assign(who('krume'), { inside: 'haus', story: 'geschichte:mehl', says: 'Das Mehl ist heute besonders freundlich gemahlen.', ties: [{ who: 'person:wanda', text: 'antwortet im Mehlstaub' }], plan: [{ hour: 3.4, text: 'Licht machen', place: 'ort:bäckerei', state: 'vorbei' }, { hour: 6.4, text: 'Ofen und Besen', place: 'ort:bäckerei', state: 'jetzt' }, { hour: 15, text: 'an der Kaimauer warten', place: 'ort:hafen', state: 'geplant' }] } satisfies Partial<Being>);
Object.assign(who('wanda'), { story: 'geschichte:mehl', ties: [{ who: 'person:krume', text: 'legt Zettel in leere Säcke' }] } satisfies Partial<Being>);
Object.assign(who('tender'), { inside: 'zug' } satisfies Partial<Being>);
Object.assign(who('löschke'), { story: 'geschichte:drache', says: 'Es war groß. Größer als groß.', ties: [{ who: 'person:fuchs', text: 'kennt er noch nicht' }] } satisfies Partial<Being>);
Object.assign(who('fuchs'), { story: 'geschichte:drache' } satisfies Partial<Being>);

const VEHICLES: { id: VehicleId; name: string; sign: Sign; now: string; rideable: boolean; line: XZ[]; v: number; s: number }[] = [
  { id: 'fahrzeug:express', name: 'Tellerrand-Express', sign: 'zug', now: 'unterwegs zur Zollstockbrücke', rideable: true, line: RING, v: 10, s: 700 },
  { id: 'fahrzeug:samstag', name: 'Langer Samstag', sign: 'zug', now: 'bringt Holz, Papier und Band', rideable: true, line: RING, v: 8, s: 1500 },
  { id: 'fahrzeug:winterexpress', name: 'Winterexpress', sign: 'zug', now: 'hält gleich am Bahnhof', rideable: true, line: CITY, v: 7, s: 60 },
  { id: 'fahrzeug:flocke', name: 'Winterdienst Flocke', sign: 'auto', now: 'streut Salz aus Oberputz', rideable: false, line: BOW, v: 3, s: 40 },
  { id: 'fahrzeug:nussschale', name: 'Die Nussschale', sign: 'boot', now: 'rudert zum Leuchtturm', rideable: true, line: oval(40, 175, 80, 26), v: 4, s: 10 },
];
const lengths = new Map(VEHICLES.map((v) => [v.line, v.line.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - v.line[i]![0], p[1] - v.line[i]![1]), 0)]));
function along(line: XZ[], s: number): XZ {
  let left = ((s % lengths.get(line)!) + lengths.get(line)!) % lengths.get(line)!;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= d) return [a[0] + ((b[0] - a[0]) * left) / d, a[1] + ((b[1] - a[1]) * left) / d];
    left -= d;
  }
  return line[0]!;
}

const ATLAS: Atlas = {
  half: [380, 240], view: { min: 6, max: 480 }, regions: REGIONS, places: PLACES, things: THINGS, tracks: [RING, CITY, BOW], roads: [], lifts: [{ kind: 'seil', line: [[52, 4], [66, -25]] }], stops: [], water: [SEA, oval(78, 34, 22, 14)],
  finds: [
    { ref: 'ort:pinzette', name: 'Große Pinzette', sign: 'pinzette', text: 'Bitte abholen. Bitte mit Kran.' }, { ref: 'ort:schneemann', name: 'Schneemann', sign: 'schneemann', text: 'Trägt jetzt einen richtigen Schal und wirkt gefasster.' },
    { ref: 'ort:leuchtturm', name: 'Leuchtturm', sign: 'leuchtturm', text: 'War vermutlich schon länger da.' }, { ref: 'person:fuchs', name: 'Fuchsspur', sign: 'wurst', text: 'Führt vom Bau zum Bratwurststand. Zurück führt sie langsamer.' },
    { ref: 'ding:zwerg', name: 'Gartenzwerg', sign: 'zwerg', text: 'Stand gestern noch woanders. Niemand hat ihn gehen sehen.' }, { ref: 'ort:kragenknopf', name: 'Hemdknopf', sign: 'knopf', text: 'Vier Löcher, ein Dach.' },
    { ref: 'ort:luftblase', name: 'Luftblase', sign: 'kugel', text: 'Nachts steht Licht darin.' },
  ],
  thread: WORDS.map((word, i) => ({ thing: `ding:faden-${i}`, word })),
};
const STORIES: StoryView[] = [
  { id: 'geschichte:zug', title: 'Der falsche richtige Zug', who: ['person:eilig', 'person:pfeiffer', 'fahrzeug:express'], open: 'Und wenn einmal ein Zug auf ihn wartet?', beats: [{ day: 5, hour: 9.1, text: 'Herr Eilig verpasst den Winterexpress. Zum siebten Mal in dieser Woche.', at: 'ort:bahnhof' }, { day: 6, hour: 17.4, text: 'Er wechselt die Strecke. Der Fernzug gilt als unpünktlich. Er nennt das Seelenverwandtschaft.', at: 'ort:kragenknopf' }] },
  { id: 'geschichte:mehl', title: 'Die Post im Mehlsack', who: ['person:krume', 'person:wanda', 'person:swantje'], open: 'Was steht wohl auf dem fünften Zettel?', beats: [{ day: 4, hour: 15.2, text: 'Bäcker Krume reklamiert: Das Mehl sei zu freundlich gemahlen.', at: 'ort:hafen' }, { day: 6, hour: 12, text: 'Zwischen Mühle und Bäckerei herrscht reger Betrieb. Es geht wohl um Mehl.', at: 'ort:mehlsteg' }] },
  { id: 'geschichte:drache', title: 'Das Gerücht vom Drachen', who: ['person:löschke', 'person:fuchs'], open: 'Wer sagt es Löschke?', beats: [{ day: 6, hour: 23.8, text: 'Am Bratwurststand fehlt eine Wurst. Pfotenspuren führen zum Wald.', at: 'ort:markt' }] },
];
const PAPERS: Paper[] = [7, 6, 5].map((day, i) => ({
  day, sky: ['Zunehmender Deckenmond', 'Halber Deckenmond', 'Dünner Deckenmond'][i]!, forecast: ['Schnee. Danach vermutlich Schnee.', 'Klar und knackig kalt.', 'Nebel. Bitte langsam staunen.'][i]!, forecastWeather: (['schnee', 'klar', 'nebel'] as const)[i]!,
  lead: { text: ['Es gibt einen Leuchtturm. Er war vermutlich schon länger da.', 'Drache im Streichholzwald! Löschke hat auf diesen Tag gewartet.', 'Neubaugebiet in Vorläufig: sehr flach.'][i]!, at: (['ort:leuchtturm', 'person:löschke', 'ort:rathaus'] as const)[i]!, story: null },
  items: [
    { text: 'Herr Eilig wechselt die Strecke. Der Fernzug gilt als unpünktlich. Er nennt das Seelenverwandtschaft.', at: 'person:eilig', story: 'geschichte:zug' }, { text: 'Zwischen Mühle und Bäckerei herrscht reger Betrieb. Es geht wohl um Mehl.', at: 'ort:mehlsteg', story: 'geschichte:mehl' },
    { text: 'Der Schal von Mutter Masche misst jetzt zwölf Schafe.', at: 'person:masche', story: null }, { text: '31 von 44 Häusern haben ihr Päckchen. Neun sind unterwegs.', at: 'ort:werkstatt', story: null }, { text: 'Das Große Auge blieb gestern lange am Markt. Man winkte.', at: null, story: null },
  ],
  ad: ['Wer hat die große Pinzette verloren? Bitte abholen. Bitte mit Kran.', 'Zu verschenken: ein Handschuh, links. Suche: ein Handschuh, links.', 'Eisangler gibt Kurse in Geduld. Dauer: unbestimmt.'][i]!,
}));
const HAPPENINGS: Happening[] = [
  { id: 'umzug', text: 'Laternenumzug', at: 'ort:kirche', region: 'region:stadt', weight: 6 }, { id: 'katze', text: 'Die Katze sitzt am Schaltpult', at: 'person:prinzessin', region: 'region:klemmenau', weight: 9 },
  { id: 'polarlicht', text: 'Polarlicht über dem Gipsgebirge', at: 'ort:wetteramt', region: 'region:gipsgebirge', weight: 8 }, { id: 'schlitten', text: 'Etwas mit Glöckchen fliegt vorbei', at: 'ort:rampe', region: 'region:stadt', weight: 9 },
];

export class FakeWorld implements WorldPort {
  readonly atlas = ATLAS;
  time = 0;
  day = 7;
  hour = 9.1;
  pace: Pace = 'läuft';
  weather: WeatherName = 'klar';
  weatherAuto = true;
  private active: Happening[] = [HAPPENINGS[0]!];
  private positions = new Map<ThingId, string>(THINGS.flatMap((t) => (t.positions ? [[t.id, t.positions[0]!.id] as const] : [])));
  private hello = 'Frohe Weihnachten!';
  private knocked = new Map<PlaceId, number>();
  private listeners = new Set<(e: WorldEvent) => void>();
  private surprise = 1;

  step(dt: number): void {
    this.time += dt;
    if (this.pace !== 'steht') this.hour += (dt * (this.pace === 'eilt' ? 6 : 1)) / 27.5;
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day++;
    }
    for (const v of VEHICLES) v.s += v.v * dt;
  }
  emit(e: WorldEvent): void {
    for (const l of this.listeners) l(e);
  }
  /** Für Tests: Ereignis von Hand beginnen oder beenden */
  happen(id: string, on: boolean): void {
    const what = HAPPENINGS.find((q) => q.id === id)!;
    this.active = this.active.filter((q) => q.id !== id);
    if (on) this.active.push(what);
    this.emit({ kind: 'geschehen', what, on });
  }
  /** Herr Eilig: draußen, im Zug, daheim */
  whereIs(where: 'draußen' | 'zug' | 'haus'): void {
    eilig.inside = where === 'draußen' ? undefined : where;
  }
  clock(): Clock {
    const n = Math.min(1, Math.max(0, Math.abs(this.hour - 12.5) - 4) / 2);
    return { day: this.day, hour: this.hour, pace: this.pace, weather: this.weather, weatherAuto: this.weatherAuto, night: n };
  }
  person(id: PersonId): PersonView | null {
    const p = PEOPLE.find((q) => q.id === id);
    if (!p) return null;
    const home = PLACES.find((q) => q.id === (p === eilig ? 'ort:hausEilig' : p.place))!;
    return {
      id: p.id, number: p.number, name: p.name, look: p.look, role: p.role, says: p.says, plan: p.plan, ties: p.ties, story: p.story,
      now: p.inside === 'haus' ? 'ist daheim und wärmt sich auf' : p.inside === 'zug' ? 'sitzt im zweiten Wagen und wundert sich' : p.now[Math.floor(this.time / 9 + p.number) % p.now.length]!,
      where: p.inside === 'haus' ? { kind: 'haus', place: home.id, awake: true } : p.inside === 'zug' ? { kind: 'fahrzeug', vehicle: p === eilig ? 'fahrzeug:winterexpress' : 'fahrzeug:express', text: 'im zweiten Wagen' } : { kind: 'draußen', place: p.place },
    };
  }
  vehicle(id: VehicleId): VehicleView | null {
    const v = VEHICLES.find((q) => q.id === id);
    return v ? { id: v.id, name: v.name, sign: v.sign, now: v.now, rideable: v.rideable, aboard: PEOPLE.filter((p) => { const w = this.person(p.id)!.where; return w.kind === 'fahrzeug' && w.vehicle === id; }).map((p) => p.id) } : null;
  }
  place(id: PlaceId): PlaceView | null {
    if (!PLACES.some((p) => p.id === id)) return null;
    const here = PEOPLE.filter((p) => { const w = this.person(p.id)!.where; return w.kind !== 'fahrzeug' && w.place === id; }).map((p) => p.id);
    return { id, now: this.knocked.has(id) && this.time - this.knocked.get(id)! < 8 ? 'Es wurde geklopft. Jemand kommt.' : here.length ? 'Hier ist gerade etwas los.' : 'Gerade niemand da. An der Tür hängt ein Zettel.', here };
  }
  position(id: ThingId): string | null {
    return this.positions.get(id) ?? null;
  }
  locate(ref: Ref): XZ | null {
    const v = VEHICLES.find((q) => q.id === ref);
    if (v) return along(v.line, v.s);
    const p = PEOPLE.find((q) => q.id === ref);
    if (p) {
      const w = this.person(p.id)!.where;
      return w.kind === 'draußen' ? [p.at[0] + Math.sin(this.time * 0.3 + p.number) * 3, p.at[1] + Math.cos(this.time * 0.23 + p.number) * 2] : this.locate(w.kind === 'haus' ? w.place : w.vehicle);
    }
    const q = [...REGIONS, ...PLACES, ...THINGS].find((k) => k.id === ref);
    return q ? [q.at.x, q.at.z] : null;
  }
  trains(): readonly TrainDot[] {
    return VEHICLES.filter((v) => v.sign === 'zug').map((v) => ({ id: v.id, name: v.name, line: [0, 9, 18, 27].map((d) => along(v.line, v.s - d)) }));
  }
  happenings(): readonly Happening[] {
    return this.active;
  }
  stories(): readonly StoryView[] {
    return STORIES;
  }
  papers(): readonly Paper[] {
    return PAPERS;
  }
  doors(): readonly DoorView[] {
    return DOORS.map((d, i) => ({ n: i + 1, title: d.title, text: d.text, sign: d.sign, available: doorOpen(i + 1) }));
  }
  greeting(): string {
    return this.hello;
  }
  busy(region: string): Glimpse {
    const p = PEOPLE.find((q) => !q.inside && PLACES.find((o) => o.id === q.place)?.region === region);
    return p ? { who: p.id, text: this.person(p.id)!.now } : { who: null, text: 'Gerade ist es ruhig.' };
  }
  find(text: string, limit: number): readonly Hit[] {
    const all: Hit[] = [
      ...PEOPLE.map((p) => ({ ref: p.id, name: p.name, now: this.person(p.id)!.now, picture: p.look })), ...VEHICLES.map((v) => ({ ref: v.id, name: v.name, now: v.now, picture: v.sign })), ...PLACES.map((p) => ({ ref: p.id, name: p.name, now: p.text, picture: p.sign })),
    ];
    const q = text.trim().toLocaleLowerCase('de');
    if (!q) return all.filter((h, i) => h.ref.startsWith('person:') && !PEOPLE[i]!.inside).filter((_, i) => i % 5 === 0).slice(0, limit);
    const rank = (h: Hit) => { const n = h.name.toLocaleLowerCase('de'); return n.startsWith(q) || n.includes(` ${q}`) ? 0 : n.includes(q) ? 1 : 2; };
    return all.filter((h) => `${h.name} ${h.now}`.toLocaleLowerCase('de').includes(q)).sort((a, b) => rank(a) - rank(b)).slice(0, limit);
  }
  ask(a: Ask): Answer {
    if (a.kind === 'stunde') this.hour = a.hour;
    else if (a.kind === 'gang') this.pace = a.pace;
    else if (a.kind === 'wetter') {
      this.weatherAuto = a.weather === 'auto';
      if (a.weather !== 'auto') this.weather = a.weather;
    } else if (a.kind === 'gruß') this.hello = a.text;
    else if (a.kind === 'werfen') return { ok: true, when: 'sofort' };
    else if (a.kind === 'klopfen') {
      const last = this.knocked.get(a.place);
      if (last !== undefined && this.time - last < 20) return { ok: false, text: 'Hier wurde eben erst geklopft. Gib ihnen einen Moment.' };
      this.knocked.set(a.place, this.time);
    } else if (a.kind === 'überraschung') {
      const next = HAPPENINGS[this.surprise++ % HAPPENINGS.length]!;
      this.active = [];
      setTimeout(() => this.happen(next.id, true), 700);
      return { ok: true, when: 'gleich', text: 'Klick.' };
    } else if (a.kind === 'berühren') {
      const t = THINGS.find((q) => q.id === a.thing)!;
      if (t.id === 'ding:schranke') return { ok: false, text: 'Die Schranke bleibt oben. Auf den Gleisen steht noch jemand.' };
      const l = t.positions;
      const next = a.position ?? (l ? l[(l.findIndex((q) => q.id === this.positions.get(t.id)) + 1) % l.length]!.id : null);
      const done = () => {
        if (next) this.positions.set(t.id, next);
        this.emit({ kind: 'griff', thing: t.id, position: next });
      };
      if (t.id === 'ding:weiche-bahnhof') {
        setTimeout(done, 2500);
        return { ok: true, when: 'gleich', text: 'Die Weiche ist besetzt. Sie stellt sich gleich.' };
      }
      done();
    }
    return { ok: true, when: 'sofort' };
  }
  on(l: (e: WorldEvent) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

/** Kamera aus Pappe: verschiebt und vergrößert ein Standbild. */
export class FakeView implements ViewPort {
  where(): ReturnType<ViewPort['where']> {
    const { x, z } = this.at, home = [...PLACES].sort((a, b) => Math.hypot(a.at.x - x, a.at.z - z) - Math.hypot(b.at.x - x, b.at.z - z))[0]!.region;
    return { at: [x, z], from: [x, z + 40], region: this.st === 'tisch' ? null : home };
  }
  films(region: string): boolean {
    return region === 'region:stadt';
  }
  readonly log: string[] = [];
  private w: FakeWorld;
  private el: HTMLElement;
  private plate: HTMLElement;
  private ringEl: HTMLElement;
  private m: Mode = { kind: 'film' };
  private before: Mode = { kind: 'film' };
  private sel: Ref | null = null;
  private lit: Target | null = null;
  private at = { x: 0, z: 0, h: 200 };
  private to = { x: 0, z: 0, h: 200 };
  private past: { name: string; x: number; z: number; h: number }[] = [];
  private st: ZoomStage = 'region';
  private filmT = 0;
  private filmN = 0;
  private quiet = 0;
  private held = false;
  private listeners = new Set<(e: ViewEvent) => void>();
  /** wie lange ohne Eingabe, bis der Film übernimmt */
  idle = 75;
  frei: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

  constructor(w: FakeWorld, el: HTMLElement, plate: HTMLElement) {
    this.w = w;
    this.el = el;
    this.plate = plate;
    this.ringEl = document.createElement('i');
    this.ringEl.className = 'attrappe-ring';
    el.append(this.ringEl);
    let down: { x: number; y: number; t: number; moved: boolean } | null = null;
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      down = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false };
    });
    el.addEventListener('pointermove', (e) => {
      if (!down) return;
      if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7) return;
      down.moved = true;
      this.free();
      this.to.x -= e.movementX / this.px();
      this.to.z -= e.movementY / this.px();
    });
    el.addEventListener('pointerup', (e) => {
      if (down && !down.moved) this.tap(e.clientX, e.clientY);
      down = null;
    });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.free();
      this.to.h = Math.min(480, Math.max(8, this.to.h * Math.exp(e.deltaY * 0.002)));
    }, { passive: false });
  }
  private free(): void {
    this.quiet = 0;
    if (this.m.kind === 'film') this.set({ kind: 'frei' });
  }
  /** Bildpunkte je Einheit, wie die echte Kamera; das Standbild folgt nur ein Stück. */
  private px = () => innerHeight / this.at.h;
  private emit(e: ViewEvent): void {
    this.log.push(e.kind === 'art' ? `art:${e.mode.kind}` : e.kind === 'gewählt' ? `gewählt:${e.ref}` : e.kind);
    for (const l of this.listeners) l(e);
  }
  private set(m: Mode): void {
    this.m = m;
    this.quiet = 0;
    this.emit({ kind: 'art', mode: m });
  }
  private select(ref: Ref | null): void {
    if (this.sel === ref) return;
    this.sel = ref;
    const here = ref && this.onScreen(ref);
    const also = here ? PEOPLE.filter((p) => { const s = p.id !== ref && !p.inside && this.onScreen(p.id); return s && !s.edge && Math.hypot(s.x - here.x, s.y - here.y) < 44; }).slice(0, 3).map((p) => p.id) : [];
    this.emit({ kind: 'gewählt', ref, also });
  }
  private tap(x: number, y: number): void {
    if (this.m.kind === 'foto') return this.focusAt(x, y);
    let best: Ref | null = null, d = 40;
    for (const r of [...PEOPLE.filter((p) => !p.inside), ...VEHICLES, ...THINGS, ...PLACES].map((q) => q.id)) {
      const s = this.onScreen(r);
      if (!s || s.edge) continue;
      const n = Math.hypot(s.x - x, s.y - y) + (r.startsWith('ort:') ? 12 : 0);
      if (n < d) {
        d = n;
        best = r;
      }
    }
    this.activate(best ?? 'boden');
  }
  /* Folge: ein Drehbuch aus drei Sätzen je Kapitel */
  folgen: FilmEpisode[] = [{ id: 'eilig', picture: 'zug', title: 'Die Nacht, in der der Zug wartete', chapters: ([['schuh', 'Der Schuh'], ['brief', 'Der Brief'], ['schleife', 'Das rote Geschenk'], ['schlafmütze', 'Viel zu früh'], ['pfote', 'Pfoten'], ['zug', 'Der Zug wartet'], ['fenster', 'Der kleine Zug']] as const).map(([picture, title], i) => ({ id: `eilig/${i + 1}`, picture, title })) }];
  episodes = () => this.folgen;
  private held0: FolgeState = 'läuft';
  private rest: { t: number; run: () => void }[] = [];
  private story(chapter: string, jump: boolean): void {
    const at = (state: FolgeState) => this.set({ kind: 'folge', chapter, state }), { chapters } = this.folgen.find((f) => f.chapters.some((k) => k.id === chapter))!, i = chapters.findIndex((k) => k.id === chapter), next = chapters[i + 1];
    const say = (text: string | null) => () => this.emit({ kind: 'vorlesen', text }), lead = jump && i > 0 ? 'Herr Eilig verpasst immer den Zug.' : null;
    at('lädt');
    this.emit({ kind: 'kapitel', chapter, lead });
    this.rest = [
      ...(jump ? [{ t: 0.4, run: () => at('einstieg') }] : []), { t: jump ? 3.5 : 0.4, run: () => { at('läuft'); say('Hier wohnt Herr Eilig. Siehst du die Katze?')(); } },
      { t: 6, run: say('Weit weg zählt der Schäfer seine Schafe. Eins, zwei, drei …') }, { t: 6, run: say(null) },
      { t: 4, run: () => { this.emit({ kind: 'kapitel-gesehen', chapter }); if (next) this.story(next.id, false); else at('schluss'); } },
    ];
  }
  mode = () => this.m;
  get tour(): boolean {
    return this.m.kind === 'film';
  }
  change(): Order | null {
    return this.m.kind === 'mitfahren' && this.m.on.startsWith('fahrzeug:') ? { ...this.m, seat: this.m.seat ? 'vorn' : 'drüben' } : null;
  }
  stage = () => this.st;
  previous = () => this.past.at(-1)?.name ?? null;
  order(o: Order): void {
    this.log.push(`order:${o.kind}`);
    const follow = this.m.kind === 'begleiten' || this.m.kind === 'mitfahren';
    if (o.kind === 'folge') this.story(o.chapter, true);
    else if (o.kind === 'folge-halt') {
      if (this.m.kind !== 'folge' || this.m.state === 'schluss') return;
      if (o.on && this.m.state !== 'hält') this.held0 = this.m.state;
      this.set({ ...this.m, state: o.on ? 'hält' : this.held0 });
    } else if (o.kind === 'folge-ende') {
      this.rest = [];
      this.set({ kind: 'frei' });
    } else if (o.kind === 'film' || o.kind === 'weiter') {
      this.select(null);
      this.set({ kind: 'film' });
    }
    else if (o.kind === 'frei') this.set({ kind: 'frei' });
    else if (o.kind === 'abwählen') {
      if (follow) this.set({ kind: 'frei' });
      this.select(null);
    } else if (o.kind === 'begleiten') {
      this.select(o.who);
      this.set({ kind: 'begleiten', who: o.who });
      this.to.h = 40;
    } else if (o.kind === 'mitfahren') {
      this.select(o.who ?? o.train ?? o.on);
      this.set({ ...o });
      this.to.h = 14;
    } else if (o.kind === 'foto') {
      if (this.m.kind !== 'foto') this.before = this.m.kind === 'film' ? { kind: 'frei' } : this.m;
      this.set({ kind: 'foto', frozen: o.frozen, aperture: o.aperture });
    } else if (o.kind === 'fotoende') this.set(this.before);
    else if (o.kind === 'zurück') {
      const p = this.past.pop();
      if (p) {
        this.set({ kind: 'frei' });
        this.to = { x: p.x, z: p.z, h: p.h };
      }
    } else if (o.kind === 'tür') {
      this.select(null);
      this.set({ kind: 'frei' });
      this.go('ort:markt');
      const h = DOORS[o.n - 1]!.hour;
      if (h !== undefined) this.w.hour = h;
    } else if (o.kind === 'reisen') this.go(o.to);
  }
  private go(to: Ref | 'tisch'): void {
    const near = [...PLACES].sort((a, b) => Math.hypot(a.at.x - this.at.x, a.at.z - this.at.z) - Math.hypot(b.at.x - this.at.x, b.at.z - this.at.z))[0]!;
    this.past.push({ name: near.name, ...this.to });
    if (this.past.length > 10) this.past.shift();
    if (this.m.kind !== 'frei') this.set({ kind: 'frei' });
    if (to === 'tisch') this.to = { x: 0, z: 0, h: 480 };
    else {
      const [x, z] = this.w.locate(to)!;
      this.to = { x, z, h: to.startsWith('region:') ? 150 : to.startsWith('ort:') ? 45 : 36 };
      if (!to.startsWith('region:')) this.select(to);
    }
  }
  activate(t: Target): void {
    this.log.push(`activate:${t}`);
    this.quiet = 0;
    if (t === 'boden') {
      if (this.st === 'tisch' || this.st === 'region') {
        if (this.m.kind === 'frei' || this.m.kind === 'film') this.select(null);
      } else this.emit({ kind: 'antwort', thing: null, answer: this.w.ask({ kind: 'werfen', at: spot(this.at.x, this.at.z), on: null }) });
    } else if (t === 'baum') this.emit({ kind: 'antwort', thing: null, answer: this.w.ask({ kind: 'baum', at: spot(this.at.x, this.at.z) }) });
    else if (t.startsWith('ding:')) this.emit({ kind: 'antwort', thing: t, answer: this.w.ask({ kind: 'berühren', thing: t as ThingId }) });
    else if (t.startsWith('region:')) this.go(t);
    else if (t.startsWith('ort:')) {
      this.select(t);
      this.emit({ kind: 'antwort', thing: t, answer: this.w.ask({ kind: 'klopfen', place: t as PlaceId }) });
    } else {
      this.select(t);
      if (t.startsWith('person:') || t.startsWith('fahrzeug:')) this.emit({ kind: 'antwort', thing: t, answer: this.w.ask({ kind: 'grüßen', who: t as PersonId | VehicleId }) });
    }
    if (typeof t === 'string' && t.includes(':')) this.emit({ kind: 'gesehen', ref: t as Ref });
  }
  highlight(t: Target | null): void {
    this.lit = t;
  }
  revealThings(sec: number): void {
    this.log.push('griffe');
    this.el.querySelectorAll('.attrappe-griff').forEach((e) => e.remove());
    for (const t of THINGS.filter((q) => q.brass)) {
      const s = this.onScreen(t.id);
      if (!s || s.edge) continue;
      const e = document.createElement('i');
      e.className = 'attrappe-ring attrappe-griff';
      e.style.transform = `translate(${s.x}px, ${s.y}px)`;
      this.el.append(e);
      setTimeout(() => e.remove(), sec * 1000);
    }
  }
  private getippt = false;
  hint(): { readonly text: string; readonly due: boolean; readonly at: { x: number; y: number } } | null {
    return this.m.kind === 'mitfahren' && this.m.on.startsWith('ort:') ? { text: 'Tipp auf die Kerzen.', due: !this.getippt, at: { x: innerWidth / 2, y: innerHeight / 2 } } : null;
  }
  touch(): void {
    this.getippt = true;
    this.emit({ kind: 'antwort', thing: null, answer: { ok: true, when: 'sofort', text: 'Die Orgel spielt, die Kerzen leuchten.' } });
  }
  seat(ref: Ref): Seat | null {
    const h = this.w.clock().hour;
    return ref === 'ort:kirche' ? { verb: 'Hineinsetzen', order: { kind: 'mitfahren', on: ref, who: null }, ...((h < 8.8 || h > 20) && { later: { hour: 9 } }) } : null;
  }
  readonly zeigtVor = null;
  readonly zeigtWeiter = false;
  board(): readonly BoardEntry[] {
    const h = this.w.clock().hour, on: PlaceId = 'ort:kirche';
    const platz = (picture: BoardEntry['picture'], name: string, verb: string, von = 0, bis = 24, ab = von): BoardEntry => ({ picture, name, verb, group: 'mitfahren', order: { kind: 'mitfahren', on, who: null }, ...((h < von || h > bis) && { later: { hour: ab } }) });
    const besuch = (e: BoardEntry): BoardEntry => ({ ...e, group: 'besuchen' });
    const tun = (picture: BoardEntry['picture'], verb: string): BoardEntry => ({ picture, name: verb, verb, group: 'tun', order: { kind: 'mitfahren', on, who: null } });
    return [
      platz('zug', 'Zug', 'Mit einsteigen'), platz('schlitten', 'Mit dem Weihnachtsmann fliegen', 'Mitfliegen'), besuch(platz('kleinewelt', 'Kleine Welt', 'Hineinsinken')), platz('ballon', 'Ballon', 'Mitfliegen', 8.1, 16.8), besuch(platz('kirche', 'Kirche', 'Hineinsetzen', 8.8, 20, 9)), besuch(platz('feuer', 'Lagerfeuer', 'Dazusetzen', 16.6, 22.4, 17)),
      platz('zipper', 'Reißverschlussbahn', 'Mit einsteigen', 6.5, 17.6, 7), { ...platz('gondel', 'Gondel', 'Mit einsteigen'), later: { why: 'Kein Strom. Elektrikerin Volta repariert schon.' } }, platz('riesenrad', 'Riesenrad', 'Mit einsteigen'), platz('paket', 'Päckchenreise', 'Mitreisen', 7, 21, 9),
      platz('bus', 'Postbus', 'Mit einsteigen'), besuch(platz('gleis', 'Zug schauen', 'Auf den Zug warten')), besuch(platz('schafe', 'Hüpfende Schafe', 'Ein Schaf anstupsen')), besuch(platz('maus', 'Große Maus', 'Maus kitzeln')),
      besuch(platz('glaskugel', 'Glaskugel pusten', 'Die Kugel aufpusten')), besuch(platz('papierdrache', 'Drache im Buch', 'Drachen kitzeln')),
      tun('geschenk', 'Geschenk aussuchen'), tun('schneeball', 'Schneemann bauen'), tun('baum', 'Baum schütteln'), tun('weiche', 'Wohin fährt der Zug?'), tun('fernrohr', 'Durchs Fernrohr schauen'),
      tun('begleiten', 'Hallo sagen'), tun('katze', 'Katze suchen'),
      { ...tun('tischgang', 'Katze geht über den Tisch'), group: 'staunen', order: { kind: 'überraschung', was: 'tischgang' } },
      { ...tun('polarlicht', 'Polarlicht'), group: 'staunen', order: { kind: 'überraschung', was: 'polarlicht' }, läuft: true },
    ];
  }
  async inSight(max: number): Promise<readonly { target: Target; label: string }[]> {
    const vis = <T extends { id: Ref }>(l: T[]) => l.filter((q) => { const s = this.onScreen(q.id); return s && !s.edge; });
    return [
      ...vis(THINGS.filter((t) => t.kind !== 'schild')).slice(0, 5).map((t) => ({ target: t.id as Target, label: t.verb })), ...vis(PEOPLE.filter((p) => !p.inside)).slice(0, 4).map((p) => ({ target: p.id as Target, label: `${p.name}, ${this.w.person(p.id)!.now}` })), ...vis(PLACES).slice(0, 3).map((p) => ({ target: p.id as Target, label: p.name })),
    ].slice(0, max - 2).concat([{ target: 'boden', label: 'Schneeball werfen' }, { target: 'baum', label: 'Baum schütteln' }]);
  }
  onScreen(ref: Ref): OnScreen | null {
    const p = this.w.locate(ref);
    if (!p) return null;
    const x = innerWidth / 2 + (p[0] - this.at.x) * this.px(), y = innerHeight / 2 + (p[1] - this.at.z) * this.px();
    const edge = x < 0 || y < 0 || x > innerWidth || y > innerHeight;
    return { x: Math.min(innerWidth, Math.max(0, x)), y: Math.min(innerHeight, Math.max(0, y)), edge };
  }
  focusAt(x: number, y: number): void {
    this.log.push(`schärfe:${Math.round(x)},${Math.round(y)}`);
    this.emit({ kind: 'scharf', x, y });
  }
  insets(i: Insets): void {
    this.frei = i;
  }
  busy(on: boolean): void {
    this.held = on;
    this.quiet = 0;
  }
  async shoot(): Promise<Blob> {
    const c = document.createElement('canvas'), img = this.plate.querySelector<HTMLImageElement>(this.w.clock().night > 0.5 ? '.nacht' : '.tag')!;
    c.width = 1440;
    c.height = 810;
    c.getContext('2d')!.drawImage(img, 0, 0);
    return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('kein Bild'))), 'image/png'));
  }
  on(l: (e: ViewEvent) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  frame(dt: number): void {
    if (this.m.kind === 'folge' && this.m.state !== 'hält' && this.rest[0] && (this.rest[0].t -= dt) < 0) this.rest.shift()!.run();
    if (this.m.kind === 'begleiten' || this.m.kind === 'mitfahren') {
      const p = this.w.locate(this.m.kind === 'begleiten' ? this.m.who : this.m.on);
      if (p) [this.to.x, this.to.z] = p;
    }
    if (this.m.kind === 'film' && (this.filmT -= dt) < 0) {
      this.filmT = 9;
      const list: Ref[] = ['person:eilig', 'ort:markt', 'fahrzeug:express', 'person:quast'], about = list[this.filmN++ % list.length]!;
      const [x, z] = this.w.locate(about)!;
      this.to = { x, z, h: 90 };
      this.emit({ kind: 'einstellung', about, text: null });
    }
    this.quiet += dt;
    if (this.m.kind === 'frei' && !this.held && this.quiet > this.idle) this.order({ kind: 'film' });
    const k = 1 - Math.exp(-dt * 5);
    for (const q of ['x', 'z', 'h'] as const) this.at[q] += (this.to[q] - this.at[q]) * k;
    const s: ZoomStage = this.at.h > 240 ? 'tisch' : this.at.h > 64 ? 'region' : this.at.h > 16 ? 'straße' : 'nah';
    if (s !== this.st) this.emit({ kind: 'stufe', stage: (this.st = s) });
    // Das Bild zeigt nur die Stadt; es steht für jede Gegend und wandert deshalb gedämpft.
    const z = Math.min(1.7, Math.max(1, 200 / this.at.h)), lim = (z - 1) / 2;
    const c = (v: number) => Math.min(lim, Math.max(-lim, v));
    this.plate.style.transform = `translate(${c(-this.at.x / 500) * 100}vw, ${c(-this.at.z / 320) * 100}vh) scale(${z})`;
    this.plate.style.setProperty('--nacht', String(this.w.clock().night));
    const target = this.lit && this.lit.includes(':') ? (this.lit as Ref) : this.sel, o = target ? this.onScreen(target) : null;
    this.ringEl.hidden = !o || o.edge;
    if (o) this.ringEl.style.transform = `translate(${o.x}px, ${o.y}px)`;
  }
}

export class FakeSound implements SoundPort {
  on = false;
  level: Volume = { gesamt: 1, musik: 1, umgebung: 1 };
  async toggle(on: boolean): Promise<void> {
    this.on = on;
  }
  volume(v: Volume): void {
    this.level = v;
  }
}
