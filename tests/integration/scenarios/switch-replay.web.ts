import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {runProjectTest} from '../web-project-driver.ts';
import {switchReplay} from './switch-replay.cjs';
runProjectTest((h: LegacyRecord)=>switchReplay(h as Parameters<typeof switchReplay>[0],GEODA_LESSON_CYCLES,
  lessonProgress=>fetch(location.pathname,{method:'POST',body:JSON.stringify({lessonProgress})})));
