import type { XZ } from '../../../core/path.ts';
import type { Scene } from '../../contract.ts';
import { place } from '../../place.ts';
import { C } from '../bauplaetze/kit.ts';
import { imTakt } from '../../../sim/griffe.ts';
import { zirkelstand } from './anschub.ts';
import { STEIGMITTE, bahnsteig } from './bahnsteig.ts';
import { diebank } from './bankbild.ts';
import { BAUMWEG, GUMMI, HOPP, TEICH, ZIRKEL, ZIRKELGRIFF } from './lage.ts';
import { baeume, baeumeNah, baeumeSchrift, masse, masseSchrift, nadel, radiert, radiertNah, radiertSchrift, schritte, teich, teichNah, teichSchrift, weg, zebra, zufahrt, zufahrtSchrift, zwecken } from './zeichnung.ts';
import { bahnwärter, eisläufer, postbote } from './leute.ts';
import { klebebandrad } from './rad.ts';
import { zeichenstift } from './stift.ts';
import { lichtAt, zirkel } from './zirkel.ts';

/** Aufgezeichnete Fußwege, Verlauf wie in den Plänen der Region. Über Gleis und gezeichneter Straße setzen sie aus. */
const WEGE: readonly (readonly XZ[])[] = [
  BAUMWEG,
  [[211, 160.4], [218, 162.5], [231, 166.7], [243.4, 170.7]],
  [[337, 191.3], [332.5, 196], [332.5, 203.6]],
];
/** Nadellaternen neben den Wegen, dazu eine am Radiergummi. Zwei stehen auf dem Bahnsteig, zwei Lichter trägt der Zirkel. */
const LAMPEN: readonly XZ[] = [[287.6, 144.6], [297, 131], [299, 121.6], [217.4, 160], [231.6, 164.6], [246.6, 156.4], [330.8, 199.8], [232.4, 214.6]];

export const scene: Scene = {
  build: (site) => {
    const { g } = site;
    WEGE.forEach((p, i) => weg(g, p, 70 + i * 5));
    zebra(g, 253.5, 156.4, 4.4);
    for (const p of LAMPEN) {
      nadel(g, p);
      site.lamp({ x: p[0], z: p[1], r: 8, color: C.warm, power: 0.75 });
    }
    for (const draw of [baeume, radiert, teich, zwecken, masse, zufahrt]) draw(g);
    for (const p of WEGE) site.near(...p[1]!, (n) => schritte(n, p));
    site.near(293, 130, baeumeNah);
    site.near(GUMMI.x, GUMMI.z, radiertNah);
    site.near(TEICH.x, TEICH.z, teichNah);
    for (const text of [baeumeSchrift, radiertSchrift, teichSchrift, masseSchrift, zufahrtSchrift]) site.schrift(293, 160, text);
    place(site, bahnsteig, [STEIGMITTE.x, 0, STEIGMITTE.z]);

    const tool = place(site, { ...zirkel, lamps: [] }, [ZIRKEL.x, 0, ZIRKEL.z]);
    const lights = zirkel.lamps.map((l) => ({ off: l.x, lamp: site.lamp({ x: ZIRKEL.x, z: ZIRKEL.z, r: l.r, color: l.color, power: l.power }) }));
    const rad = klebebandrad(site), stift = zeichenstift(site), bank = diebank(site), leute = [bahnwärter(), eisläufer(), postbote()];
    return {
      figures: [...rad.figures, ...bank.figures, ...leute.flatMap((l) => l.figures)],
      update: (w, _dt, eye) => {
        rad.update(w, eye.calm);
        stift(w, eye);
        bank.update(w, eye);
        for (const l of leute) l.update(w);
        const { teil, radiert } = zirkelstand(w);
        // Er hüpft an, bevor er losdreht. Beim nächsten Tipp hüpft er mitten in der Drehung.
        tool.pose({ teil, radiert, hopp: Math.sin(((imTakt(w, ZIRKELGRIFF) ?? 0) / HOPP) * Math.PI) * (eye.calm ? 0.4 : 1) });
        for (const { off, lamp } of lights) [lamp.x, lamp.z] = lichtAt(off, teil);
      },
    };
  },
};
