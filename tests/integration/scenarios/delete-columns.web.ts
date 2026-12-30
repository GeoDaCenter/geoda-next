import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitDeleteColumns} from './delete-columns.cjs';
exercise((h: LegacyRecord)=>visitDeleteColumns(h));
