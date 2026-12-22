// Each layer has its own row domain. Park only its typed window recipes,
// never live handles, linked selection callbacks or network permissions.
function layerViews(){
  const parked=new Map();
  const key=(p,i)=>p.viewIds?.[i]??i;
  const active=p=>key(p,p.layers.findIndex(l=>l.active));
  function prune(p){
    const ids=new Set(p.layers.map((_,i)=>key(p,i)));
    for(const id of parked.keys())if(!ids.has(id))parked.delete(id);
  }
  function open(p,archive=[]){
    parked.clear();
    if(Array.isArray(archive))return archive;
    for(const {layer,views} of archive.inactive)parked.set(key(p,layer),views);
    return archive.active;
  }
  function switchTo(prev,p,snapshot,edited){
    const before=active(prev),after=active(p);
    if(before===after){
      prune(p);
      // An overlay changes the project epoch but not the current row domain.
      return edited||(p.layers.length>prev.layers.length?snapshot():[]);
    }
    const views=snapshot();
    if(views.length)parked.set(before,views);
    else parked.delete(before);
    prune(p);
    const next=parked.get(after)||[];
    parked.delete(after);
    return next;
  }
  function archive(p,views){
    const inactive=[];
    p.layers.forEach((l,layer)=>{
      const saved=parked.get(key(p,layer));
      if(!l.active&&saved?.length)inactive.push({layer,views:saved});
    });
    return inactive.length?{active:views,inactive}:views;
  }
  return {open,switchTo,archive,prune};
}
module.exports={layerViews};
