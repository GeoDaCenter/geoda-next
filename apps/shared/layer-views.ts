import type {Placement} from './screen-rect.ts';
type LayerId = number|string;
type Project = {viewIds?: LayerId[]; layers: {active: boolean}[]};
export type WindowRecipe = Record<string,unknown> & {
  kind: string; fields: string[]; options: Record<string,unknown>; rect?: Placement; outlets?: Record<string,Placement>|null;
};
type Parked = {layer: number; views: WindowRecipe[]};
export type ViewArchive = WindowRecipe[] | {active: WindowRecipe[]; inactive: Parked[]};

// Each layer has its own row domain. Park only its typed window recipes,
// never live handles, linked selection callbacks or network permissions.
export function layerViews(){
  const parked=new Map<LayerId,WindowRecipe[]>();
  const key=(p: Project,i: number)=>p.viewIds?.[i]??i;
  const active=(p: Project)=>key(p,p.layers.findIndex(l=>l.active));
  function prune(p: Project){
    const ids=new Set(p.layers.map((_,i)=>key(p,i)));
    for(const id of parked.keys())if(!ids.has(id))parked.delete(id);
  }
  function open(p: Project,archive: ViewArchive=[]){
    parked.clear();
    if(Array.isArray(archive))return archive;
    for(const {layer,views} of archive.inactive)parked.set(key(p,layer),views);
    return archive.active;
  }
  function switchTo(prev: Project,p: Project,snapshot: ()=>WindowRecipe[],edited?: WindowRecipe[]|null){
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
  function archive(p: Project,views: WindowRecipe[]): ViewArchive{
    const inactive: Parked[]=[];
    p.layers.forEach((l,layer)=>{
      const saved=parked.get(key(p,layer));
      if(!l.active&&saved?.length)inactive.push({layer,views:saved});
    });
    return inactive.length?{active:views,inactive}:views;
  }
  return {open,switchTo,archive,prune};
}

// Seed the initial workspace through the same path used by File > Open.
export function openLayerViews(project: Project,archive: ViewArchive){
  const layerWindows=layerViews();
  return {layerWindows,initialRecipes:layerWindows.open(project,archive)};
}
