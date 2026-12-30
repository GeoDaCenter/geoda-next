import {exercise} from '../web-textbook.ts';

type SelectionTestHarness = {
  mapFrame: () => Promise<{
    r: DOMRect;
    box: DOMRect;
    img: {pixels: Uint8Array; width: number; height: number};
  }>;
  load: (sample: string, rowCount: number) => Promise<void>;
  selected: (count: number) => Promise<string[]>;
};


// The real Chicago sample exceeds the 1,000-row threshold for batched points.
// Verify the selected GPU colors independently of legend rendering.
exercise(async (h: SelectionTestHarness)=>{
  await h.load('Carjackings',1412);
  const items=Array.from(document.querySelectorAll<HTMLElement>('.map-window .gda-legend [data-legend-item]'));
  const item=items.at(-1);
  if(!item||items.length!==5)throw Error('Expected five classes');
  const ties=items.map(b=>Number(b.querySelector<HTMLElement>('[data-ties]')?.dataset.ties||0));
  if(ties.join()!=='0,0,46,12,0'||items.some(b=>/tied|并列/.test(b.textContent+b.title)))
    throw Error('Keep rank ties in the metadata only');
  const {count,color}=item.dataset;
  item.click();
  await h.selected(Number(count));
  const {img,box,r}=await h.mapFrame();
  const expected=parseInt(color!.slice(1),16),dpi=devicePixelRatio;
  let matches=0,orange=0;
  for(let y=Math.max(0,Math.ceil((r.top-box.top)*dpi));y<Math.min(img.height,(r.bottom-box.top)*dpi);y++){
    for(let x=Math.max(0,Math.ceil((r.left-box.left)*dpi));x<Math.min(img.width,(r.right-box.left)*dpi);x++){
      const i=4*(y*img.width+x);
      const rgb=(img.pixels[i]<<16)|(img.pixels[i+1]<<8)|img.pixels[i+2];
      if(rgb===expected)matches++;
      if(rgb===0xff6313)orange++;
    }
  }
  if(orange||matches<20)throw Error(JSON.stringify({color,matches,orange}));
  return {selected:+count!,color,matches,orange};
});
