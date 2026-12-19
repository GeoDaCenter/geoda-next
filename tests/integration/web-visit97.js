import {exercise} from './web-textbook.js';
import {visit97} from './visit97.cjs';
exercise(h=>visit97({...h,file:(_,run)=>run(),async command(id){
  async function click(sel){
    for(let i=0;i<300;i++){
      const el=document.querySelector(sel);
      if(el?.getClientRects().length&&!el.disabled){el.click();return;}
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Missing '+sel);
  }
  const map=id.startsWith('map-'),file=id==='table-export';
  await click('[data-menu="'+(file?'File':map?'Map':'Tools')+'"]');
  if(!file)await click('[data-command="'+(map?'map-centers':'shape')+'"]');
  await click('[data-command="'+id+'"]');
}}));
