import {exercise} from '../web-textbook.ts';
import {visitTabularImport} from './tabular-import.cjs';
exercise(h=>visitTabularImport({...h,openLocal:(_: unknown,load: () => unknown)=>load()}));
