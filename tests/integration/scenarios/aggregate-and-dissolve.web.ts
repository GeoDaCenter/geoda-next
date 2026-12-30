import {exercise} from '../web-textbook.ts';
import {visitAggregateAndDissolve} from './aggregate-and-dissolve.cjs';
import {readAggregateOutput} from '../aggregate-files.cjs';
exercise(h=>visitAggregateAndDissolve({...h,async file(ext: string,save: () => unknown){return readAggregateOutput(ext,await save());}}));
