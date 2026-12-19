const calls=[
  ['state',{}],['view',{tool:'pan'}],['view',{camera:[.45,.55,2]}],
  ['basemap',{source:'atlas',transparency:40}],['palette',{preset:'lagoon',reverse:true}],
  ['layer',{index:0,opacity:.5}],['view',{fit:true}],['view',{tool:'select'}]
].map(([id,args])=>['geoda_map_'+id,args]);
function validate(states){
  const [initial,pan,camera,base,ramp,layer,fit,done]=states;
  if(!initial?.palettes?.includes('lagoon')||pan.tool!=='pan'||camera.camera[2]!==2||
    base.basemap.source!=='atlas'||base.basemap.transparency!==40||ramp.colors[0]!=='#133257'||
    layer.layers[0].opacity!==.5||fit.camera[2]!==1||done.tool!=='select')
    throw Error('Map automation mismatch '+JSON.stringify(states).slice(0,650));
}
module.exports={calls,validate};
