import {exercise} from '../web-textbook.ts';
import {visitDbfMerge} from './dbf-merge.cjs';
exercise(h=>visitDbfMerge({...h,file:(run: () => unknown)=>run()}));
