import type { Plot } from '../contract.ts';
import { klein, mittel, plot, withRing } from '../plot.ts';

/** Grundstücke der Region: um die gebauten Modelle gelegt, geprüft gegen Nachbarn, Ring und Landstraßen. */
export const plots: readonly Plot[] = [
  withRing(plot('buecherkuppen/papiermuehle', 'Papiermühle', 'Bücherkuppen', { ...mittel, triangles: 88_000, near: 66_000 }, [[-292, -256, -183, -149], [-256, -236, -164, -149], [-263, -235.5, -198, -168], [-176.5, -153.5, -163, -146.5]])),
  plot('buecherkuppen/druckerei', 'Druckerei des Tischrand-Boten', 'Bücherkuppen', mittel, [[-235, -212, -171, -157]]),
  plot('buecherkuppen/bibliothek', 'Bibliothek Stille Auflage', 'Bücherkuppen', { ...mittel, near: 62_000 }, [[-291, -271, -148.5, -132], [-312, -291, -148.5, -127.5]]),
  // Hinten links bleibt frei: Dort fährt der Ring am umgeknickten Eck vorbei.
  plot('buecherkuppen/aufklappbuch', 'Aufgeschlagenes Buch', 'Bücherkuppen', mittel, [[-315.5, -231, -106.5, -77.5], [-300.4, -236, -115.6, -106.5]]),
  plot('buecherkuppen/buchstabenweide', 'Buchstabenweide', 'Bücherkuppen', mittel, [[-207, -183, -172, -154.5], [-207, -194, -154.5, -150.5], [-207, -200, -150.5, -148.5], [-207, -203.5, -148.5, -146.6]]),
  // Westlich der Landstraße, der Osten bleibt der Haltestelle.
  plot('buecherkuppen/stempelstelle', 'Stempelstelle', 'Bücherkuppen', klein, [[-214.5, -203, -97, -92], [-214.5, -199.8, -92, -84.5]]),
];
