// Read the actual secondary map in its own renderer, after the brush propagates.
module.exports=async function linkedMarks(type,expected){
  const selector=type==='attribute'||type==='spatial'?'[data-match-graph="'+type+'"]':
    '[data-linked-lisa] [data-lisa-map="'+type+'"]';
  let slots;
  for(let i=0;i<400;i++){
    const map=document.querySelector(selector);
    if(map){
      slots=Array.from(map.querySelectorAll('[data-marked=true]'),el=>+el.dataset.slot);
      if(slots.join()===expected.join())return slots;
    }
    await new Promise(resolve=>setTimeout(resolve,20));
  }
  throw Error('Unlinked '+type+' map: '+slots+' expected '+expected);
};
