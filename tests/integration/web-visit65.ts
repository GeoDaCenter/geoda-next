import type {ModelResult} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit65} from './visit65.cjs';
exercise((h: ModelResult)=>visit65({...h,openLocal:(_: unknown,load: (...args: any[]) => any)=>load()}));
