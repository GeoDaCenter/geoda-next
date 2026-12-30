import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {driveDatabaseLayers} from '../database-layers-ui.cjs';
import {visitDatabaseLayers} from './database-layers.cjs';
exercise((h: LegacyRecord)=>visitDatabaseLayers({...h,merge:()=>driveDatabaseLayers('merge')}));
