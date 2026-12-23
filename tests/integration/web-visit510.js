import {runProjectTest} from './web-project-driver.js';
import {switchReplay} from './visit510.cjs';
runProjectTest(h=>switchReplay(h,GEODA_LESSON_CYCLES,
  lessonProgress=>fetch(location.pathname,{method:'POST',body:JSON.stringify({lessonProgress})})));
