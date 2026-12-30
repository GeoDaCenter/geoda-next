// The map toolbar owns the quick choices. The dialog is also available
// from the map's context menu and independent analysis windows.
import styles from './baseStyles.json' with {type:'json'};
// Matches BaseStyle::default for the main map. An existing project can override any setting.
const defaultBase=Object.freeze({source:'atlas',labels:true,rivers:true,monochrome:false,transparency:0});
type BaseProject = {
  background: boolean; coverage: boolean; mapLibreCoverage?: boolean;
  baseMap?: {source: string}|null; layers: {active: boolean}[];
};
function baseMenu(p: BaseProject,choose: (source: string)=>void,t: (text: string)=>string=x=>x){
  const current=p.background&&p.coverage?p.baseMap?.source??'maplibre':'none';
  const item=(id: string,label: string,enabled=true)=>({id:'base-'+id,label:t(label),enabled,click:()=>choose(id)});
  const source=(id: string,label: string,enabled=true)=>({...item(id,label,enabled),type:'checkbox' as const,checked:id===current});
  return [
    item('config','Basemap Configuration…'),
    item('transparency','Change Map Transparency…',current!=='none'),
    {type:'separator' as const},source('none','No Basemap'),
    {label:t('Offline'),submenu:[
      source('atlas','Natural Earth · Roads and borders'),
      source('earth','Natural Earth · World'),
      source('maplibre','MapLibre · Western Europe',p.mapLibreCoverage??p.coverage)
    ]},
    {label:t('Online · OpenFreeMap'),submenu:Object.entries(styles).map(([id,label])=>source(id,label))}
  ];
}
function baseChoice(p: BaseProject,id: string){
  const index=p.layers.findIndex(l=>l.active);
  if(id==='none')return {action:'background',index,value:false};
  if(!['atlas','earth','maplibre'].includes(id)&&!Object.hasOwn(styles,id))throw Error('Unknown basemap');
  return {action:'basemap',index,value:{
    ...defaultBase,...p.baseMap,source:id
  }};
}
export {baseMenu,baseChoice,defaultBase};
