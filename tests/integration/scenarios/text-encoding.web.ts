import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitTextEncoding} from './text-encoding.cjs';
exercise((h: LegacyRecord)=>visitTextEncoding(h));
