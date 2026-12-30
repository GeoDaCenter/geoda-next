import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visit140} from './analysis-windows.cjs';
exercise((h: LegacyRecord)=>visit140(h));
