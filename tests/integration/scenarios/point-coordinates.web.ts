import {exercise} from '../web-textbook.ts';
import {visitPointCoordinates} from './point-coordinates.cjs';
exercise(h=>visitPointCoordinates({...h,file:(_: unknown,run: () => unknown)=>run(),async command(id: string){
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
