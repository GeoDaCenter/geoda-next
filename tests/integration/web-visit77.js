import {exercise} from './web-textbook.js';
import {visit77} from './visit77.cjs';
exercise(h=>visit77({...h,async grid(){
  document.querySelector('[data-menu="Tools"]').click();
  for(let i=0;i<250;i++){
    const node=document.querySelector('[data-command="shape"]');
    if(node){node.click();document.querySelector('[data-command="table-grid"]').click();return;}
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Unable to open Tools > Shape > Create Grid');
}}));
