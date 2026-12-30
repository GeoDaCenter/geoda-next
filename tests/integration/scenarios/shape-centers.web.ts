import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitShapeCenters} from './shape-centers.cjs';
exercise((h: LegacyRecord)=>visitShapeCenters({...h,async open(command: string){
  async function click(sel: string){
    for(let i=0;i<300;i++){
      const el=document.querySelector<HTMLElement>(sel);
      if(el?.getClientRects().length&&!(el as HTMLButtonElement).disabled){el.click();return;}
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Missing '+sel);
  }
  await click('[data-menu="Map"]');
  await click('[data-command="map-'+command.split('-')[1]+'"]');
  await click('[data-command="'+command+'"]');
}}));
