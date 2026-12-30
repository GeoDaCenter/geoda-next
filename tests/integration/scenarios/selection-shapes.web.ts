import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitSelectionShapes} from './selection-shapes.cjs';
exercise((h: LegacyRecord)=>visitSelectionShapes(h));
