import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitGridExtent} from './grid-extent.cjs';
exercise((h: LegacyRecord)=>visitGridExtent({...h,async grid(){
  document.querySelector<HTMLElement>('[data-menu="Tools"]')!.click()!;
  for(let i=0;i<250;i++){
    const node=document.querySelector<HTMLElement>('[data-command="shape"]');
    if(node){node.click();document.querySelector<HTMLElement>('[data-command="table-grid"]')!.click()!;return;}
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Unable to open Tools > Shape > Create Grid');
}}));
