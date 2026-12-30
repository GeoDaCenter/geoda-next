import {exercise} from '../web-textbook.ts';
import {visit85} from './aggregate-and-dissolve.cjs';
import {read85} from '../aggregate-files.cjs';
exercise(h=>visit85({...h,async file(ext: string,save: () => unknown){return read85(ext,await save());}}));
