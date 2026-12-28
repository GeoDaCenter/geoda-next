import type {ModelResult} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit121} from './visit121.cjs';
exercise((h: ModelResult)=>visit121(h));
