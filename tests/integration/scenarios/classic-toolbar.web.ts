import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {exercise} from '../web-textbook.ts';
import {visitClassicToolbar} from './classic-toolbar.cjs';

type MenuTestHarness = LegacyRecord & {
  menuItem?: (section: string, id: string, label: string) => Promise<void>;
  checkFileDialogs?: () => Promise<void>;
  sampleReady?: () => Promise<void>;
  checkTable?: () => Promise<void>;
};

exercise(async (h: MenuTestHarness)=>{
  const q=(s: string)=>document.querySelector<HTMLElement>(s)!;
  async function click(selector: string,label?: string){
    for(let i=0;i<300;i++){
      if(q(selector)?.getClientRects().length){
        if(label&&q(selector).textContent!==label)throw Error('Expected '+label);
        q(selector).click();
        return;
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Missing menu item '+selector);
  }
  h.menuItem=async(section: string,id: string,label: string)=>{
    await click('[data-menu="'+section+'"]');
    const selector='[data-command="'+id+'"]';
    await click(selector,label);
  };
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  h.checkFileDialogs=async()=>{
    const input=q('.bar input[type=file]')!;
    let opened=false,filename='';
    const intercept=(e: Event)=>{e.preventDefault();opened=true};
    const download=HTMLAnchorElement.prototype.click;
    try{
      input.addEventListener('click',intercept);
      await h.menuItem!('File','file-project','Open Project');
      if(!opened||(input as HTMLInputElement).accept!=='.gda,.gdan'||(input as HTMLInputElement).multiple)throw Error('Wrong project picker');
      HTMLAnchorElement.prototype.click=function(){filename=this.download};
      await click('[data-tool=SAVE]');
      for(let i=0;i<600&&!filename;i++)await new Promise(r=>setTimeout(r,20));
      if(!filename.endsWith('.gda'))throw Error('Save project did not create a download');
    }finally{
      input.removeEventListener('click',intercept);
      HTMLAnchorElement.prototype.click=download;
    }
  };
  h.sampleReady=async()=>{
    for(let i=0;i<400;i++){
      if(q('.metrics strong')?.innerText.includes('/ 77 selected')){
        if(q('.table-host')?.offsetWidth)throw Error('Table should be closed');
        return;
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Chicago sample did not load');
  };
  h.checkTable=async()=>{
    await frame();
    await click('.table-close');
    await frame();
    if(q('.table-host').offsetWidth)throw Error('Table failed to close');
    await click('[data-tool=TABLE]');
    await frame();
    if(!q('.table-host').offsetWidth)throw Error('Table failed to reopen');
  };
  return visitClassicToolbar(h);
});
