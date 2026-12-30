import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitPrimTree} from './prim-tree.cjs';

exercise((h: LegacyRecord)=>visitPrimTree({...h,async open(command: string,title: string){
  const click=async (selector: string)=>{
    for(let i=0;i<120;i++){
      const element=document.querySelector<HTMLElement>(selector);
      if(element?.getClientRects().length&&!(element as HTMLButtonElement).disabled){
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
