import type {LegacyRecord} from '../../apps/shared/types.ts';
// Read the real WebGPU target. Two separated rings must not turn into solid disks.
import {plotGPU} from '../../apps/shared/plot-gpu.mjs';

async function verify(){
  const el=Object.assign(document.createElement('canvas'),{width:128,height:64});
  const gpu=await plotGPU(el,true,(error: Error)=>{throw error});
  try{
    const scene: Record<string,unknown>={scatter:true,hollow:true,rows:2,bars:[],lines:[],curve:[],boxes:[],dpr:1,
      palette:['#088c31'],colors:[0,0],points:{count:2,x:[32,96],y:[32,32],radius:[14,14],slots:[0,1]}};
    const read=async(fade: number,rows: LegacyRecord)=>{
      scene.fade=fade;
      gpu.draw(scene,rows);
      const {ink,orange,hash,uploads}=await gpu.read();
      if(orange||uploads!==1)throw Error('Recolored or re-uploaded scatter points.');
      return {ink,hash};
    };
    const full=await read(1,[]);
    const hidden=await read(0,[0]);
    const mid=await read(50/255,[0]);
    const shown=await read(1,[0]);
    if(hidden.ink<60||hidden.ink>260||hidden.ink*2!==full.ink||
      shown.ink!==full.ink||new Set([hidden.hash,mid.hash,shown.hash]).size!==3)
      throw Error(JSON.stringify({full,hidden,mid,shown}));
    return {full,hidden,mid,shown};
  }finally{gpu.dispose()}
}
verify().catch(e=>({error:String(e.stack||e)})).then(result=>
  fetch(location.pathname,{method:'POST',body:JSON.stringify(result)}));
