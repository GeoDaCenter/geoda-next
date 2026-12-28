import type {ModelResult} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit140} from './visit140.cjs';
exercise((h: ModelResult)=>visit140(h));
