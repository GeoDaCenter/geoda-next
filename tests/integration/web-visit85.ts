import {exercise} from './web-textbook.ts';
import {visit85} from './visit85.cjs';
import {read85} from './aggregate-files85.cjs';
exercise(h=>visit85({...h,async file(ext: string,save: () => unknown){return read85(ext,await save());}}));
