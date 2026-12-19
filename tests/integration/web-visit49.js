import {exercise} from './web-textbook.js';
import {visit49} from './visit49.cjs';

exercise(h=>visit49({...h,async open(command,title){
  const click=async selector=>{
    for(let i=0;i<120;i++){
      const element=document.querySelector(selector);
      if(element?.getClientRects().length&&!element.disabled){
        element.click();
        return;
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Unreachable command '+selector);
  };
  await click('[data-menu="'+title+'"]');
  await click('[data-command="map-tree"]');
  await click('[data-command="'+command+'"]');
}}));
