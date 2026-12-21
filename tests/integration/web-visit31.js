import {exercise} from './web-textbook.js';
import {visit31} from './visit31.cjs';
exercise(async h=>{
  const q=s=>document.querySelector(s);
  async function click(selector,label){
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
  h.menuItem=async(section,id,label)=>{
    await click('[data-menu="'+section+'"]');
    const selector='[data-command="'+id+'"]';
    await click(selector,label);
  };
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  h.checkFileDialogs=async()=>{
    const input=q('.bar input[type=file]');
    let opened=false,filename='';
    const intercept=e=>{e.preventDefault();opened=true};
    const download=HTMLAnchorElement.prototype.click;
    try{
      input.addEventListener('click',intercept);
      await h.menuItem('File','file-project','Open Project');
      if(!opened||input.accept!=='.gda,.gdan'||input.multiple)throw Error('Wrong project picker');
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
  return visit31(h);
});
