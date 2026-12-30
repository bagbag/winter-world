import { shots as altstadt } from './altstadt/film.ts';
import { shots as bahnhof } from './bahnhof/film.ts';
import { shots as bauhof } from './bauhof/film.ts';
import { shots as bergdorf } from './bergdorf/film.ts';
import { shots as burgruine } from './burgruine/film.ts';
import { shots as modellbauklub } from './modellbauklub/film.ts';
import { shots as postSchule } from './post-schule/film.ts';
import { shots as schrebergaerten } from './schrebergaerten/film.ts';
import { shots as see } from './see/film.ts';
import { shots as seilbahnPiste } from './seilbahn-piste/film.ts';
import { shots as sternwarte } from './sternwarte/film.ts';
import { shots as tischrand } from './tischrand/film.ts';
import { shots as weihnachtsmarkt } from './weihnachtsmarkt/film.ts';
import { shots as werkstatt } from './werkstatt/film.ts';
import { shots as westwald } from './westwald/film.ts';
import type { Shot } from '../shots.ts';

export const shots: readonly Shot[] = [
  ...altstadt, ...bahnhof, ...bauhof, ...bergdorf, ...burgruine, ...modellbauklub, ...postSchule, ...schrebergaerten, ...see,
  ...seilbahnPiste, ...sternwarte, ...tischrand, ...weihnachtsmarkt, ...werkstatt, ...westwald,
];
