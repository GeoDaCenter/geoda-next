import type {ModelResult} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit85} from './visit85.cjs';
import {read85} from './aggregate-files85.cjs';
exercise((h: ModelResult)=>visit85({...h,async file(ext: ModelResult,save: (...args: any[]) => any){return read85(ext,await save());}}));
