import {exercise} from '../web-textbook.ts';
import {visitEmptyQuantiles} from './empty-quantiles.cjs';

type MapTestHarness = {
  mapFrame: () => Promise<{
    r: DOMRect;
    box: DOMRect;
    img: {pixels: Uint8Array; width: number; height: number};
  }>;
};

exercise(async (h: MapTestHarness)=>{
  const result=await visitEmptyQuantiles(h);
  const {img,box,r}=await h.mapFrame(), dpi=devicePixelRatio;
  const counts=new Map();
  for(let y=Math.ceil((r.top-box.top)*dpi);y<Math.floor((r.bottom-box.top)*dpi);y++)
    for(let x=Math.ceil((r.left-box.left)*dpi);x<Math.floor((r.right-box.left)*dpi);x++){
      const off=4*(y*img.width+x);
      const [red,green,blue]=img.pixels.subarray(off,off+3);
      const rgb=(red<<16)|(green<<8)|blue;
      counts.set(rgb,(counts.get(rgb)||0)+1);
    }
  for(const {selected,color} of result.classes)
    if(selected&&!(counts.get(parseInt(color.slice(1),16))>=10))
      throw Error('Lost thematic color '+color);
  if(counts.has(0xff6313)||counts.has(0xff6818))throw Error('Solid orange map selection');
  return result;
});
