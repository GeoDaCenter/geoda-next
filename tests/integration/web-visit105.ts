import type {ModelResult} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit105} from './visit105.cjs';
exercise((h: ModelResult)=>visit105({...h,file:(run: (...args: any[]) => any)=>run()}));
