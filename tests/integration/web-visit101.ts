import type {ModelResult} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit101} from './visit101.cjs';
exercise((h: ModelResult)=>visit101({...h,file:(_: unknown,run: (...args: any[]) => any)=>run()}));
