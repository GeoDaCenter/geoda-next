// The linked PCP is in its own Electron renderer or Web floating window.
module.exports=async function linkedParallel(n,pixels=false){
  for(let i=0;i<400;i++){
    const canvas=document.querySelector('[data-linked-parallel] canvas[role=img]');
    if(canvas?.dataset.selected===String(n)){
      if(!pixels)return true;
      if(canvas.geodaPixels&&canvas.dataset.renderer==='webgpu'){
        // PCP highlights preserve the series color. Verify the frame and compare brushes.
        const {hash,ink}=await canvas.geodaPixels();
        if(ink)return hash;
      }
    }
    await new Promise(resolve=>setTimeout(resolve,25));
  }
  throw Error('Missing linked parallel selection '+n);
};
