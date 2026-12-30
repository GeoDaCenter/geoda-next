import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitResultColumn} from './result-column.cjs';
exercise((h: LegacyRecord)=>visitResultColumn(h));
