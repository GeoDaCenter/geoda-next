import type {ModelResult} from '../../apps/shared/types.ts';
import {exercise} from './web-textbook.ts';
import {visit97} from './visit97.cjs';
exercise((h: ModelResult)=>visit97({...h,file:(_: unknown,run: (...args: any[]) => any)=>run(),async command(id: string){
  async function click(sel: string){
    for(let i=0;i<300;i++){
      const el=document.querySelector<HTMLElement>(sel);
      if(el?.getClientRects().length&&!(el as HTMLButtonElement).disabled){el.click();return;}
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Missing '+sel);
  }
  const map=id.startsWith('map-'),file=id==='table-export';
  await click('[data-menu="'+(file?'File':map?'Map':'Tools')+'"]');
  if(!file)await click('[data-command="'+(map?'map-centers':'shape')+'"]');
  await click('[data-command="'+id+'"]');
}}));
