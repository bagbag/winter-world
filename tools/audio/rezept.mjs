/**
 * Welche Stelle welcher Aufnahme zu welchem Klang wird. Die Namen der Aufnahmen stehen in quellen.json, bei Archiven folgt der Pfad.
 *
 * art       schlag: einzelne Fassungen · schleife: nahtlos · ton: Instrument, je Aufnahme eine MIDI-Nummer · stück: Musik
 * aus       schlag [Aufnahme, [[Beginn, Dauer], …] oder { von, bis, n, len, abst, band }: die n stärksten Anschläge]
 *           schleife und stück [Aufnahme, von, bis] · ton [Aufnahme, MIDI-Nummer]. Zeiten in Sekunden
 * hp, lp    Hoch- und Tiefpass in Hz · rausch  Rauschen um höchstens so viele dB senken
 * an, ab    ein- und ausblenden; ab bei schlag als Anteil der Dauer, bei stück in Sekunden · blende  Überblendung der Schleife in Sekunden
 * ebnen     Pegel über so viele Sekunden ausgleichen (true: 1,2), staerke 0 … 1 · eff  mittlerer Pegel
 */
const S42 = 'schnee42_corsica_s-walking_in_snow~Corsica_S-Walking_in_Snow~Corsica_S-Walking_on_snow_covered_gravel_and_ice_', S4 = 'schnee4_qubodup-snow_steps_dry_0~qubodup-snow_steps_dry~snow_step_dry-0', CC = 'cc100_100-CC0-SFX_0~', CB = 'cc100b_sfx_100_v2~sfx100v2_', MH = 'metallholz_100-CC0-wood-metal-SFX~', K = 'rpg50_RPGsounds_Kenney~OGG~', ZI = 'zisch_steam_hisses~steam~hisses~-~Marker~#';
const alle = (p, l, o) => l.map((n) => [p + n, ...(o ? [o] : [])]);
const T = (p, s, l) => l.map(([n, m]) => [p + n + s, m]);
export const REZEPT = {
  // --- Bahn
  auspuff: { art: 'schlag', hp: 55, ab: .25, aus: [['lok_abfahrt', [[18.22, .75], [19.52, .75], [20.62, .7], [21.62, .7], [22.52, .65], [23.3, .6], [23.92, .55], [24.6, .55], [25.25, .5]]]] },
  lokzisch: { art: 'schleife', hp: 120, ebnen: true, aus: [['lok_dampf', 6, 18]] },
  kessel: { art: 'schleife', hp: 45, lp: 2600, ebnen: true, aus: [['lok_s06', 6, 18]] },
  luftpumpe: { art: 'schlag', hp: 80, rausch: 10, ab: .08, aus: [['lok_pumpe', { von: 2, bis: 12, n: 4, len: .62, abst: .6 }]] },
  dampfpfeife: { art: 'schlag', hp: 220, rausch: 16, ab: .4, aus: [['lok_abfahrt', [[9.72, 1.5]]]] },
  zisch: { art: 'schlag', hp: 200, rausch: 10, ab: .7, aus: alle(ZI, [1, 2, 4]) },
  horn: { art: 'schlag', hp: 120, rausch: 16, ab: 1, aus: [['diesel_horn', [[.28, 1.9]]]] },
  trillerpfeife: { art: 'schlag', hp: 700, rausch: 16, ab: .4, aus: [['pfeife_schaffner', [[.18, 1.5]]]] },
  diesel: { art: 'schleife', hp: 35, ebnen: true, aus: [['diesel_leer', 18, 32]] },
  elok: { art: 'schleife', hp: 60, ebnen: true, aus: [['elok', 14, 27]] },
  motor: { art: 'schleife', hp: 50, ebnen: true, aus: [['elok2', 46, 55]] },
  rollen: { art: 'schleife', hp: 45, lp: 5000, ebnen: true, aus: [['lok_fahrt', 94, 110]] },
  schiene: { art: 'schlag', hp: 90, ab: .06, aus: [['schienenstoss', { von: 1.8, bis: 7.6, n: 5, len: .24, abst: .42, band: [600, 5000] }], ['schienenstoss2', { von: 1.8, bis: 7.6, n: 4, len: .24, abst: .45, band: [600, 5000] }]] },
  bremse: { art: 'schleife', hp: 500, ebnen: true, aus: [['bremse', 14, 23]] },
  gong: { art: 'schlag', hp: 350, rausch: 14, ab: .3, aus: [['signalglocke', [[1.98, .68], [2.69, .85], [3.57, 1.4]]]] },
  weiche: { art: 'schlag', hp: 70, rausch: 12, ab: .25, aus: [['stellwerk', { von: 60, bis: 84, n: 4, len: .7, abst: .9 }]] },
  // --- Straße
  auto: { art: 'schleife', hp: 40, ebnen: true, aus: [['kaefer', 44.5, 53.5]] },
  traktor: { art: 'schleife', hp: 35, ebnen: true, aus: [['traktor', 19.5, 26.5]] },
  // --- Menschen und Markt
  menge: { art: 'schleife', hp: 110, lp: 7000, ebnen: true, blende: 2.5, aus: [['karussell_siegburg', 44, 64], ['markt_siegburg', 4, 22]] },
  halle: { art: 'schleife', hp: 110, lp: 6000, ebnen: true, blende: 2.5, aus: [['halle', 21, 37]] },
  knirsch: { art: 'schlag', hp: 110, ab: .1, aus: [...alle(S42, ['02', '05', '08', '11', '14', '17', '20', '23'], { len: .42 }), ...alle(S4, [1, 2, 3, 4], { len: .36 })] },
  pflaster: { art: 'schlag', hp: 70, ab: .06, aus: alle(K + 'footstep0', [0, 1, 2, 3, 4, 5, 6, 7]) },
  kufe: { art: 'schlag', hp: 750, rausch: 14, an: .05, ab: .16, aus: [['eislauf', [[5.02, .36], [5.3, .36], [24.55, .4], [25.45, .45], [43.1, .4], [55.35, .4]]]] },
  becher: { art: 'schlag', hp: 250, ab: .1, aus: [...alle(CC + 'dishes_0', [1, 2, 3, 4], { len: .34 }), ...alle(CB + 'glass_0', [1, 3], { len: .34 })] },
  papier: { art: 'schlag', hp: 150, ab: .15, aus: [...alle('papier_sounds_6~WAV~Paper~Sound~-~', [1, 2, 3], { len: .9 }), ...alle(K + 'bookFlip', [1, 2])] },
  schneeball: { art: 'schlag', hp: 60, ab: .12, aus: [['schritte__kdd_DifferentSteps_0~mud02', { len: .3 }], ...alle(S4, [2, 3], { len: .3 })] },
  // --- Glocken
  kirchenglocke: { art: 'schlag', hp: 110, rausch: 12, an: .001, ab: 4, aus: [['glocke_bettel', [[5.33, 11]]]] },
  schelle: { art: 'schlag', hp: 900, rausch: 10, ab: .35, aus: [['v_Sleighbells_Hit_rr1_Mid', { len: .8 }], ['v_Sleighbells_Hit_rr2_Mid', { len: .8 }], ['v_sleighbell2_hit_2', { len: .8 }], ['v_sleighbell2_hit_loud', { len: .8 }]] },
  schellen: { art: 'schleife', hp: 900, ebnen: .8, aus: [['schellen', .2, 6.6]] },
  // --- Werkzeug und Technik
  holz: { art: 'schlag', hp: 70, ab: .1, aus: alle(MH + 'wood_hit_0', [1, 2, 3, 4, 5, 6], { len: .4 }) },
  zahn: { art: 'schlag', hp: 200, ab: .03, aus: [[CB + 'switch_01', { len: .12 }], [CB + 'switch_02', { len: .12 }], [K + 'metalLatch', { len: .14 }], [K + 'metalClick', { len: .12 }]] },
  relais: { art: 'schlag', hp: 90, ab: .06, aus: [[CC + 'switch_01', { len: .22 }], [CC + 'switch_02', { len: .4 }], [CB + 'lock_open_01', { len: .6 }]] },
  schütz: { art: 'schlag', hp: 35, ab: .15, aus: [[MH + 'metal_slam_01'], [CC + 'slam_04'], [CC + 'slam_07']] },
  knarren: { art: 'schlag', hp: 90, ab: .1, aus: [...alle(K + 'creak', [1, 2, 3]), ...alle(MH + 'wood_squeak_0', [1, 2])] },
  wumms: { art: 'schlag', hp: 30, ab: .15, aus: [[CC + 'slam_02'], [MH + 'wood_slam_02'], [MH + 'wood_slam_01']] },
  // --- Natur
  bach: { art: 'schleife', hp: 90, ebnen: true, aus: [['bach_eis', 22, 38]] },
  waldwind: { art: 'schleife', hp: 120, ebnen: 2, blende: 3, lp: 5000, aus: [['wind_baum', 30, 48]] },
  eisriss: { art: 'schlag', hp: 450, rausch: 12, ab: .25, aus: [['eis_riss', [[17.95, .7], [19.75, .7], [24.85, .75], [29.55, .65], [31, .6]]]] },
  schnurren: { art: 'schleife', hp: 25, blende: .12, aus: [['miau2_cat_purrsleepy_loop']] },
  miau: { art: 'schlag', hp: 150, rausch: 12, ab: .15, aus: [['miau2_cat_softmew', { len: 2.4 }], ['miau_Meow']] },
  möwe: { art: 'schlag', hp: 500, rausch: 12, ab: .15, aus: alle('moewe_Seagull_Ambient_', [1, 2, 3, 4, 5, 6]) },
  meer: { art: 'schleife', hp: 50, blende: 3, aus: [['meer1', 4, 31]] },
  wind: { art: 'schleife', hp: 70, lp: 6000, ebnen: 2.5, blende: 3, aus: [['wind_schnee', 5, 34]] },
  sturm: { art: 'schleife', hp: 80, lp: 7000, ebnen: 2.5, blende: 3, aus: [['wind_sturm', 40, 59]] },
  eule: { art: 'schlag', hp: 350, rausch: 16, ab: .5, aus: [['eule1', [[9, 2], [15.2, 2.2], [39.5, 2], [45.6, 2.4]]]] },
  meise: { art: 'schlag', hp: 1900, rausch: 16, ab: .15, aus: [['meise_steg', [[37.65, 1.5], [43.4, 1.9], [49.4, 1.6]]]] },
  baum: { art: 'schlag', hp: 180, rausch: 12, an: .08, ab: .3, aus: [['baum_knarrt', [[12.4, 2.2], [17.1, 2], [42.7, 1.8], [46.5, 1.5]]]] },
  bratfett: { art: 'schleife', hp: 320, ebnen: true, aus: [['fritten', 6, 18]] },
  feuer: { art: 'schleife', hp: 70, ebnen: true, aus: [['feuer_kamin', 20, 36]] },
  knistern: { art: 'schlag', hp: 500, ab: .03, aus: [['feuer_kamin', { von: 5, bis: 80, n: 9, len: .09, abst: .5, band: [1500, 9000] }]] },
  mäh: { art: 'schlag', hp: 350, rausch: 12, ab: .15, aus: [['schafbaa_sheep_baa'], ['schafe1', [[29.3, 1.5], [51.4, 1.5]]]] },
  schafglocken: { art: 'schleife', hp: 700, rausch: 8, ebnen: 2, blende: 2, aus: [['schafglocken', 14, 34]] },
  mühle: { art: 'schleife', hp: 60, ebnen: 2.5, aus: [['muehle1', 12, 30]] },
  gattersäge: { art: 'schleife', hp: 60, ebnen: 2.5, aus: [['saegemuehle', 8, 26]] },
  seilbahn: { art: 'schleife', hp: 60, lp: 6000, ebnen: true, aus: [['seilbahn1', 5, 16]] },
  trafo: { art: 'schleife', hp: 60, ebnen: true, aus: [['trafo2', 12, 22]] },
  wal: { art: 'schlag', hp: 90, rausch: 12, an: .1, ab: .6, aus: [['wal', [[1.2, 2.3], [4.8, 1.6], [6.8, 2.2], [11.2, 2.2], [17.2, 2.8], [21.6, 3.2], [28.3, 1.7], [32.3, 2.5]]]] },
  wuff: { art: 'schlag', hp: 180, rausch: 14, ab: .1, aus: [['hund_hof', { von: 0, bis: 60, n: 6, len: .3, abst: .5 }]] },
  ballon: { art: 'schleife', hp: 45, ebnen: true, aus: [['ballon1', 80, 93]] },
  nebelhorn: { art: 'schlag', hp: 70, rausch: 12, ab: .3, aus: [['nebelhorn', [[5.85, 4.8]]]] },
  boot: { art: 'schleife', hp: 50, ebnen: true, aus: [['bootmotor', 20, 31]] },
  mahlwerk: { art: 'schleife', hp: 70, ebnen: 2, aus: [['muehlrad', 40, 54]] },
  webstuhl: { art: 'schleife', hp: 60, ebnen: 2, aus: [['webstuhl', 30, 42]] },
  tiegel: { art: 'schleife', hp: 60, blende: .8, aus: [['tiegel', 10.3, 31]] },
  handsäge: { art: 'schlag', hp: 180, rausch: 10, an: .02, ab: .12, aus: [['handsaege', [[21.45, 2.7], [27.3, 2.7], [32.6, 2.7]]]] },
  klopfen: { art: 'schlag', hp: 90, rausch: 8, ab: .1, aus: [['schnitzen', { von: 0, bis: 48, n: 8, len: .24, abst: .4 }]] },
  presse: { art: 'schlag', hp: 50, rausch: 8, ab: .2, aus: [['exzenter', { von: .5, bis: 16, n: 4, len: .75, abst: .9 }]] },
  werkstatt: { art: 'schleife', hp: 60, ebnen: true, aus: [['exzenter', 32, 44]] },
  schmieden: { art: 'schlag', hp: 150, rausch: 10, ab: .5, aus: [['schmied', [[9.7, 5.6], [24.8, 4.3], [29.6, 5.4]]]] },
  hammerwerk: { art: 'schlag', hp: 45, rausch: 10, ab: .4, aus: [['hammerwerk', { von: 5.5, bis: 12.5, n: 5, len: 1, abst: .9 }]] },
  glasofen: { art: 'schleife', hp: 45, ebnen: true, aus: [['glasblasen', 8, 20]] },
  türglocke: { art: 'schlag', hp: 250, rausch: 14, ab: 1, aus: [['tuerglocke', [[.3, 3.2]]]] },
  uhr: { art: 'schlag', hp: 300, rausch: 14, ab: .12, aus: [['uhr', { von: 26, bis: 29.5, n: 2, len: .32, abst: .6, band: [1500, 9000] }]] },
  // --- Feuerwerk
  // Erst drei tiefe, dann vier helle Knalle, siehe src/audio/feuerwerk.ts. Die Aufnahmen kommen aus der Hörprobe der Seite (MP3). Steigen endet mit dem Pfeifen, damit davor und danach nichts klappert.
  feuerwerk: { art: 'schlag', hp: 28, ab: .6, aus: [['rakete_tief', [[60.0, 2], [50.485, 1.55], [12.775, 1.5]]], ['rakete_echo', [[28.88, 1.85], [31.79, 1.5]]], ['rakete_moerser', [[2.48, 1.3]]], ['feuerwerk3', [[68.055, 1.9]]]] },
  rakete: { art: 'schlag', hp: 600, rausch: 10, an: .06, ab: .2, aus: [['rakete_pfeift', [[2.75, 1.95]]], ['rakete_pfeifknister', [[14.98, 1.35], [19.74, 1.1]]], ['rakete_heuler', [[2.75, 1.2]]], ['rakete_klein', [[0, 1.2]]]] },
  prasseln: { art: 'schlag', hp: 900, an: .05, ab: .5, aus: [['rakete_knister', [[6.42, 1.1], [30.22, 1.35], [16.4, .85]]], ['rakete_ploppknister', [[1.27, 1]]]] },
  funkenregen: { art: 'schlag', hp: 280, an: .25, ab: .55, aus: [['funkenregen', [[5.5, 6]]], ['rakete_echo', [[44.13, 2.2]]]] },
  fontäne: { art: 'schlag', hp: 400, an: .3, ab: .3, aus: [['wunderkerze', [[6, 4.4]]]] },
  verpufft: { art: 'schlag', hp: 150, an: .02, ab: .5, aus: [['rakete_verpufft', [[5.92, .95]]]] },
  staunen: { art: 'schlag', hp: 120, an: .05, ab: .25, aus: [['gruppe_ooh', [[.12, 2.1], [3.6, 2.1]]]] },
  gelächter: { art: 'schlag', hp: 200, an: .1, ab: .35, aus: [['kinderlachen', [[1, 2.9]]]] },
  jubel: { art: 'schlag', hp: 150, an: .5, ab: .5, aus: [['applaus_draussen', [[1, 6.5]]], ['kinderjubel', [[.05, 2.4]]]] },
  // --- Musik
  klavier_stille: { art: 'stück', ebnen: 9, staerke: .65, stereo: true, titel: 'Stille Nacht, heilige Nacht', ab: 2, aus: [['km_stille', 1, 131]] },
  klavier_schlitten: { art: 'stück', ebnen: 9, staerke: .65, stereo: true, titel: 'Jingle Bells, ganz ruhig', ab: 2, aus: [['km_jingle', .3, 139]] },
  divertimento: { art: 'stück', stereo: true, titel: 'Divertimento KV 131', ab: 1.2, aus: [['km_mozart', 0, 59.7]] },
  chor_ros: { art: 'stück', titel: 'Es ist ein Ros entsprungen', ab: .6, aus: [['chor_ros', .5, 126.5]] },
  platte_volkslied: { art: 'stück', rausch: 10, titel: 'Polyphon-Platte: Deutsches Volkslied', ab: .5, aus: [['poly_volkslied', .7, 34.2]] },
  platte_rose: { art: 'stück', rausch: 10, titel: 'Polyphon-Platte: Des Sommers letzte Rose', ab: .5, aus: [['poly_sommer', 1, 37.1]] },
  platte_haus: { art: 'stück', rausch: 10, titel: 'Polyphon-Platte: So leb denn wohl, du stilles Haus', ab: .5, aus: [['poly_silcher', .5, 33.4]] },
  // --- Instrumente
  trompete: { art: 'ton', hp: 120, eff: .16, len: 3.6, aus: T('tp_Sum_SHTrumpet_sus_', '_v1_rr1', [['A2', 57], ['C3', 60], ['Ds3', 63], ['G3', 67], ['As3', 70], ['D4', 74], ['F4', 77], ['A4', 81]]) },
  waldhorn: { art: 'ton', hp: 60, eff: .16, len: 3.6, aus: T('hn_MOHorn_sus_', '_v2_1', [['As1', 46], ['D2', 50], ['F2', 53], ['A2', 57], ['C3', 60]]) },
  tuba: { art: 'ton', hp: 35, eff: .18, len: 3, aus: T('tu_Tuba3_sus_', '_v1_rr1_Mid', [['Ds1', 39], ['F1', 41], ['As1', 46], ['D2', 50], ['F2', 53], ['As2', 58]]) },
  fagott: { art: 'ton', hp: 50, eff: .16, len: 3, aus: T('fg_PSBassoon_', '_v2_1', [['F1', 41], ['As1', 46], ['C2', 48], ['G2', 55], ['C3', 60], ['Ds3', 63], ['Gs3', 68], ['C4', 72]]) },
  piccolo: { art: 'ton', hp: 400, rausch: 8, eff: .14, len: 2.6, aus: T('pc_piccolo_', '_sustain1', [['G4', 79], ['C5', 84], ['G5', 91], ['C6', 96]]) },
  orgel: { art: 'ton', hp: 70, eff: .14, len: 4.6, aus: T('orgel_', '', [['A2', 45], ['C3', 48], ['Ds3', 51], ['Fs3', 54], ['A3', 57], ['C4', 60], ['Ds4', 63], ['Fs4', 66], ['A4', 69], ['C5', 72]]) },
  pedal: { art: 'ton', hp: 28, eff: .18, len: 4.6, aus: T('pedal_', '', [['C1', 24], ['Ds1', 27], ['Fs1', 30], ['A1', 33], ['C2', 36], ['Ds2', 39]]) },
  harfe: { art: 'ton', hp: 45, len: 3.2, aus: T('hf_EWHarp_Normal_', '_v2_RR1', [['E1', 40], ['Gs1', 44], ['C2', 48], ['E2', 52], ['Gs2', 56], ['C3', 60], ['E3', 64], ['Gs3', 68], ['C4', 72], ['E4', 76], ['Gs4', 80]]) },
  psalter: { art: 'ton', hp: 120, len: 2.6, aus: [...T('ps_BowedPsaltery_', '_Main_Pluck_rr1', [['D4', 62], ['As3', 70], ['C4', 72], ['Fs4', 78], ['As4', 82], ['D5', 86]]), ['ps_BowedPsaltery_Gs4_Main_Pluck_rr3', 68], ['ps_BowedPsaltery_E4_Main_Pluck_rr2', 76]] },
  klangstab: { art: 'ton', hp: 150, rausch: 10, len: 3.4, aus: T('hc_sus_', '_r01_main', [['C3', 60], ['E3', 64], ['Gs3', 68], ['C4', 72], ['E4', 76], ['Gs4', 80], ['C5', 84], ['E5', 88], ['C6', 96]]) },
  flöte: { art: 'ton', hp: 300, eff: .16, len: 2.6, aus: T('fl_SopRecorder_Sus_', '_rr1_Main', [['C4', 72], ['D4', 74], ['E4', 76], ['Fs4', 78], ['Gs4', 80], ['As4', 82], ['C5', 84]]) },
};
