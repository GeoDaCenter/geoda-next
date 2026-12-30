// Menu identifiers are shared by Electron's native popup and Web's popup.
// Picking a shape affects only the initiating plot, never all open maps.
import {rateTools} from './rateCalculations.ts';
import geometry from './geometry-actions.json' with {type:'json'};
import mapsZh from './maps.zh.json' with {type:'json'};
import plotsZh from './plots.zh.json' with {type:'json'};
const maps:Record<string,string>=mapsZh,plots:Record<string,string>=plotsZh;
export type MenuItem = {
  label?:string;id?:string;enabled?:boolean;type?:'radio'|'checkbox'|'separator';
  checked?:boolean;click?:()=>void;submenu?:MenuItem[];
};
type Popup = {
  shape?:string;map?:boolean;overview?:boolean;canUndo?:boolean;profiles?:{title:string}[];
  mapStyle?:{hide_status?:boolean;outlines?:boolean;boundary?:boolean};
  pointLayer?:boolean;activeWeights?:unknown;neighbors?:boolean;
};
const shapes = {rectangle:'Rectangle',circle:'Circle',line:'Line'};
const mapTools = Object.fromEntries(Object.entries(geometry)
  .map(([id,{label}])=>[id,[label,id==='centers'?'mean':'display'] as const]));
function popupTemplate({shape,map,overview,canUndo,profiles=[],mapStyle,pointLayer,activeWeights,neighbors}:Popup,choose:(id:string)=>void,language='en') {
  const items:MenuItem[]=[
    {label:'Selection Shape',submenu:Object.entries(shapes).map(([id,label])=>({
      id:'brush-'+id,label,type:'radio' as const,checked:shape===id,click:()=>choose(id),
    }))},
    ...(overview?[{label:'Overview Variables…',click:()=>choose('overviewVariables')}]:[]),
    {label:'Undo Selection',enabled:!!canUndo,click:()=>choose('undo')},
    {label:'Invert Selection',click:()=>choose('invert')},
    {label:'Clear Selection',click:()=>choose('clear')},
    {label:'Save Selection',click:()=>choose('indicator')},
    ...(map?[
      {type:'separator' as const},
      {label:'Change Current Map Type',click:()=>choose('mapType')},
      ...(pointLayer?[{label:'Heat Map',click:()=>choose('heat30')}]:[]),
      {label:'Connectivity',submenu:[
        {id:'brush-neighbors',type:'checkbox' as const,label:'Show Selection and Neighbors',enabled:!!activeWeights,
          checked:!!neighbors,click:()=>choose('neighbors')},
        ...(neighbors?[{id:'brush-neighbor-colors',label:'Change Fill and Outline Colors of Neighbors…',
          click:()=>choose('neighborColors')}]:[]),
        {id:'brush-connectivity',label:'Connectivity Map…',click:()=>choose('connectivity')},
      ]},
      {label:'Rates',submenu:Object.entries(rateTools).map(([id,label])=>({
        id:'rates-'+id,label,click:()=>choose(id),
      }))},
      {label:'Show Status Bar',type:'checkbox' as const,checked:!mapStyle?.hide_status,click:()=>choose('statusBar')},
      {label:'Color',submenu:[
        {id:'map-outlines',label:'Outlines Visible',type:'checkbox' as const,checked:mapStyle?.outlines!==false,click:()=>choose('outlineVisible')},
        {id:'map-boundary-option',label:'Show Map Boundary',type:'checkbox' as const,checked:!!mapStyle?.boundary,
          enabled:mapStyle?.outlines===false,click:()=>choose('mapBoundary')},
        {id:'map-color',label:'Fill, Outline and Background Colors…',click:()=>choose('legendOptions')},
      ]},
      {label:'Layers & style…',click:()=>choose('layers')},
      {label:'Legend Options…',click:()=>choose('legendOptions')},
      {label:'Save Categories',click:()=>choose('saveCategories')},
      {label:'Custom Breaks',submenu:[
        {id:'brush-create-custom',label:'Create New Custom',click:()=>choose('newCategories')},
        {id:'brush-category-editor',label:'Category Editor',click:()=>choose('editCategories')},
        ...profiles.map(({title},i)=>({id:'brush-custom-'+i,label:title,click:()=>choose('custom:'+title)})),
      ]},
      {type:'separator' as const},
      ...Object.entries(mapTools).map(([id,[label]])=>({label,click:()=>choose(id)})),
      {type:'separator' as const},
      {label:'Basemap…',click:()=>choose('baseOptions')},
      {label:'Copy Image to Clipboard',click:()=>choose('copyImage')},
      {label:'Save Image As…',click:()=>choose('saveImage')},
    ]:[]),
  ];
  if(language==='zh'){
    const translate=(item:MenuItem)=>{
      // User-defined category names remain verbatim in every language.
      if(item.label&&!item.id?.startsWith('brush-custom-'))
        item.label=Object.hasOwn(plots,item.label)?plots[item.label]!:Object.hasOwn(maps,item.label)?maps[item.label]!:item.label;
      item.submenu?.forEach(translate);
    };
    items.forEach(translate);
  }
  return items;
}
export {shapes,mapTools,rateTools,popupTemplate};
