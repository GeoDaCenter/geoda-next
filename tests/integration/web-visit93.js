import {exercise} from './web-textbook.js';
import {visit93} from './visit93.cjs';
exercise(h=>visit93({...h,async open(command){
  async function click(sel){
    for(let i=0;i<300;i++){
      const el=document.querySelector(sel);
      if(el?.getClientRects().length&&!el.disabled){el.click();return;}
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Missing '+sel);
  }
  await click('[data-menu="Map"]');
  await click('[data-command="map-'+command.split('-')[1]+'"]');
  await click('[data-command="'+command+'"]');
}}));
