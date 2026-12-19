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
  await click('[data-menu=File]');
  await click('[data-command=file-samples]');
  await click('[data-command=sample-chicago]');
  for(let i=0;i<400;i++){
    if(q('.metrics strong')?.innerText.includes('/ 77 selected'))return visit31(h);
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error('Chicago sample did not load');
});
