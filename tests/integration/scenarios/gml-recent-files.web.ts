import {exercise} from '../web-textbook.ts';
import {visitGmlRecentFiles} from './gml-recent-files.cjs';
exercise(h=>visitGmlRecentFiles({...h,file:(_: unknown,run: () => unknown)=>run()}));
