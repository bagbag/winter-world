import type { Texte } from '../../sprache/index.ts';

/** Buchtitel und alle anderen Prägungen (`druck` in schrift.ts) dürfen nur Zeichen enthalten, die dort gezeichnet sind: keinen Apostroph, keine Klammern. */
export default {
  /* ------------------------------------------------- Titel, Papiermühle und Fall */
  'Geduld, Band 2 von 1': 'Patience, Volume 2 of 1',
  'Bäume leicht gemacht': 'Trees Made Easy',
  'Nebel, reich bebildert': 'Fog, Fully Illustrated',
  'Kurz und bündig: 900 Seiten': 'In a Nutshell: 900 Pages',
  'Schnee von gestern, Ausgabe von heute': 'Old Snow, Brand New Edition',
  'Das Buch darüber': 'The Book Above',
  'Das Buch darunter': 'The Book Below',
  'Wie man Enten siezt': 'How to Address a Duck',
  'Löffel und ihre Feinde': 'Spoons and Their Enemies',
  'Leitern, von unten betrachtet': 'Ladders, Seen from Below',
  'Kekse: Theorie und Krümel': 'Biscuits: Theory and Crumbs',
  'Band 4': 'Volume 4',
  'Wo ist Band 4?': 'Where Is Volume 4?',
  'Moos, schnell erzählt': 'Moss, at a Gallop',
  'Suppen, die es fast gab': 'Soups That Nearly Were',
  'Rückwärts einparken mit Pferd': 'Parking a Horse Backwards',
  'Gähnen für Fortgeschrittene': 'Advanced Yawning',
  'Berühmte Umwege': 'Detours I Have Loved',
  'Der dritte Knopf von oben': 'The Third Button Down',
  'Bitte nicht wackeln': 'Please Do Not Wobble',
  'Winterschlaf für Eilige': 'Hibernation in a Hurry',
  'Regen zum Mitnehmen': 'Rain to Take Away',

  /* ------------------------------------------------- Titel, Hochstapel */
  // Liegt ganz oben auf dem Turm.
  'Luft nach oben': 'Plenty of Headroom',
  'Hochstapeln für Bescheidene': 'Tall Tales for Short Ladders',
  'Wolken, alphabetisch': 'Clouds from A to Z',
  'Fallschirme aus Versehen': 'Parachuting by Mistake',
  'Höhenangst, Band 1: Der Teppich': 'Fear of Heights 1: The Rug',
  'Wind, bitte wenden': 'Wind, Please Turn Over',
  'Das dünnste Buch der Welt': 'The Thinnest Book of All',
  'Treppen, die nur abwärts führen': 'Stairs That Only Go Down',
  'Aussicht mit Nachsicht': 'A View to Put Up With',
  'Verlaufen in zwölf Lektionen': 'Lost in Twelve Easy Lessons',

  /* ------------------------------------------------- Titel, Druckerei */
  'Druckfehler und wie man sie fidnet': 'Misprints and How to Fnid Them',
  'Schlagzeilen ohne Schläge': 'Headlines Without Headaches',
  'Die Gurke in der Diplomatie': 'The Diplomatic Cucumber',
  'Gerüchte, zweite, größere Auflage': 'Rumours: Second, Bigger Edition',
  'Was noch zu sagen wäre, Band 11': 'One Last Thing, Volume 11',
  'Socken, paarweise betrachtet': 'Socks: Where Is the Other One?',
  'Pinguine im Außendienst': 'Penguins on Business',
  'Kleingedrucktes in Großdruck': 'Small Print in Large Print',
  'Gestern war morgen noch übermorgen': 'Yesterday, Tomorrow Was Further Off',
  'Interviews mit Türen': 'Interviews with Doors',
  'Tee ziehen lassen: ein Thriller': 'Waiting for Tea: A Thriller',
  'Wetter, das keiner bestellt hat': 'Weather Nobody Ordered',
  'Vom Umgang mit Henkeln': 'Getting a Grip on Handles',
  'Die halbe Wahrheit, Teil 1': 'Half the Truth, Part 1',

  /* ------------------------------------------------- Titel, Bibliothek */
  'Schweigen, ungekürzt': 'Silence, Unabridged',
  'Register der fehlenden Seiten': 'Index of Missing Pages',
  'Fußnoten ohne Text': 'Footnotes to Nothing',
  'Falten, nicht werfen': 'Fold, Do Not Throw',
  'Inhaltsverzeichnis, Band 3': 'Contents Page, Volume 3',
  'Das große Buch der kleinen Pausen': 'The Big Book of Small Sit-Downs',
  'Handbuch der Fußmatten': 'Handbook of Footstools',
  'Stühle: ein Sitzbericht': 'Chairs: One Long Sit',
  'Flüstern in fünf Lautstärken': 'Whispering at Five Volumes',
  'Knoten lösen in 900 Schritten': 'Undo a Knot in 900 Steps',
  'Der Staub und seine Freunde': 'Dust and All His Friends',
  'Leise umblättern, laut erklärt': 'Quiet Page-Turning, Out Loud',
  'Eselsohren richtig pflegen': 'Care of the Dog-Ear',
  'Lexikon von A bis C': 'Everything from A to C',
  'Ungelesenes, neu geordnet': 'Unread Books, Rearranged',
  'Ende gut, Anfang fehlt': 'Ends Well, Start Missing',

  /* ------------------------------------------------- Agathe fragt (ablauf.ts) */
  'schreibt mit. Fast wörtlich': 'taking notes. Nearly word for word',
  'fragt nach. Es klang zu gut': 'asking again. It sounded too good',
  'notiert, was stimmt. Es ist wenig': 'writing down the true bits. There aren’t many',
  'wartet auf jemanden mit einer Meinung': 'waiting for someone with an opinion',

  // Bauart des Hauses, keine Schrift
  'wohn': null,
} satisfies Texte;
