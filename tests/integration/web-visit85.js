import {exercise} from './web-textbook.js';
import {visit85} from './visit85.cjs';
import {read85} from './aggregate-files85.cjs';
exercise(h=>visit85({...h,async file(ext,save){return read85(ext,await save());}}));
