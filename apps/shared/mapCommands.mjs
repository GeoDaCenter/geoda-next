import {coloredClasses,mapEdit,mapStyle,palette,presets,recolor} from './palette106.mjs';

export const onlineThemes={positron:'Positron · Light',liberty:'Liberty · Streets',bright:'Bright',dark:'Dark'};
const sources=['none','earth','atlas','maplibre',...Object.keys(onlineThemes)];
const boolean={type:'boolean'},color={type:'string',pattern:'^#[0-9a-fA-F]{6}$'};
const choice=(...values)=>({type:'string',enum:values});
const tool=(name,description,properties={},required=[])=>({
  name:'geoda_map_'+name,description,inputSchema:{type:'object',properties,required,additionalProperties:false}
});
export const mapTools=[
  tool('state','Inspect active map, classification, layer visibility, basemap, camera and available palettes.'),
  tool('palette','Recolor classes in display order. Set preset OR colors, optionally reverse. No-data is preserved.',{
    preset:choice(...Object.keys(presets)),colors:{type:'array',items:color,minItems:2,maxItems:10},reverse:boolean
  }),
  tool('basemap','Select an offline source or OpenFreeMap theme. Online themes require online=true and send viewport tile requests to tiles.openfreemap.org. Transparency applies to the thematic layer.',{
    source:choice(...sources),online:boolean,transparency:{type:'integer',minimum:0,maximum:100},
    labels:boolean,rivers:boolean,monochrome:boolean
  },['source']),
  tool('view','Set the active tool, fit the extent or set camera [normalized x, normalized y, zoom 1..24].',{
    tool:choice('select','pan','zoomIn','zoomOut'),fit:boolean,
    camera:{type:'array',items:{type:'number'},minItems:3,maxItems:3}
  }),
  tool('layer','Change visibility or opacity of one map layer by zero-based index.',{
    index:{type:'integer',minimum:0},visible:boolean,opacity:{type:'number',minimum:0,maximum:1}
  },['index'])
];
function valid(v,s){
  if(s.type==='array')return Array.isArray(v)&&v.length>=s.minItems&&v.length<=s.maxItems&&v.every(i=>valid(i,s.items));
  if(['number','integer'].includes(s.type))return Number.isFinite(v)&&(s.type==='number'||Number.isInteger(v))&&
    v>=(s.minimum??-Infinity)&&v<=(s.maximum??Infinity);
  return typeof v===s.type&&(!s.enum||s.enum.includes(v))&&(!s.pattern||new RegExp(s.pattern).test(v));
}
export function mapState({project:p,theme:t,epoch,tiles}){
  const ids=coloredClasses(t);
  return {epoch,field:t.field,method:t.method,classes:ids.length,colors:ids.map(i=>t.legend[i].color),
    palettes:Object.keys(presets),sources:sources.filter(s=>s!=='maplibre'||(p.mapLibreCoverage??p.coverage)),
    tool:p.mapTool||'select',camera:p.camera,tiles:p.background&&p.mapExtent?tiles||'loading':undefined,
    basemap:p.background&&p.coverage?p.baseMap||{source:'maplibre'}:{source:'none'},
    layers:p.layers.map(({name,active,visible,opacity},index)=>({index,name,active,visible,opacity}))};
}
export function mapCommand(name,args,state){
  const schema=mapTools.find(t=>t.name===name)?.inputSchema;
  if(!schema||!args||typeof args!=='object'||Array.isArray(args)||
    schema.required.some(k=>!Object.hasOwn(args,k))||Object.keys(args).some(k=>
      !Object.hasOwn(schema.properties,k)||!valid(args[k],schema.properties[k])))throw Error('Invalid map tool arguments');
  const {project:p,theme:t}=state;
  const index=p.layers.findIndex(l=>l.active);
  const edit=(action,value)=>({action,value,index});
  switch(name){
    case 'geoda_map_state':return null;
    case 'geoda_map_palette':{
      const {preset,colors,reverse}=args,style=mapStyle(t),ids=coloredClasses(t);
      if((colors&&preset)||(!colors&&!preset&&!reverse))throw Error('Specify a palette, custom colors or reverse');
      const ramp=preset?palette(preset,ids.length):colors?.slice()||ids.map(i=>style.colors[i]);
      if(reverse)ramp.reverse();
      return mapEdit(p,t,{...style,colors:recolor(t,style.colors,ramp)});
    }
    case 'geoda_map_basemap':{
      const {source,online,...opts}=args;
      if(source==='none')return edit('background',false);
      if(!p.layers.some(l=>l.epsg)||!mapState(state).sources.includes(source))throw Error('No coverage for this source');
      if(Object.hasOwn(onlineThemes,source)&&!online)throw Error('Online tiles need explicit opt-in');
      return edit('basemap',{labels:true,rivers:true,monochrome:false,transparency:online?35:69,...p.baseMap,source,...opts});
    }
    case 'geoda_map_view':{
      const {tool,fit,camera}=args;
      if([tool,fit,camera].filter(Boolean).length!==1)throw Error('Choose one view action');
      if(tool)return edit('maptool',tool);
      if(fit)return edit('camera',[.5,.5,1]);
      const [x,y,z]=camera;
      if(z<1||z>24||[x,y].some(n=>n<.5/z||n>1-.5/z))throw Error('Camera outside map extent');
      return edit('camera',camera);
    }
    case 'geoda_map_layer':{
      const {index,visible,opacity}=args;
      if(!p.layers[index]||(visible==null)===(opacity==null))throw Error('Choose one layer and one property');
      return {index,action:visible==null?'opacity':'visible',value:visible??opacity};
    }
  }
}

export function registerWebMaps(run,host=[document.modelContext,navigator.modelContext,window.toolManager].find(h=>h?.registerTool)){
  if(!host?.registerTool)return;
  const abort=new AbortController();
  const installed=[];
  for(const spec of mapTools){
    try{
      const registration=host.registerTool({...spec,execute:async args=>{
        try{
          const result=await run(spec.name,args||{});
          return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};
        }catch(e){return {isError:true,content:[{type:'text',text:e.message}]}}
      }},{signal:abort.signal});
      registration?.catch?.(e=>console.warn('Map tool registration',e));
      installed.push(spec.name);
    }catch(e){console.warn('Map tool registration',e)}
  }
  return ()=>{
    for(const name of installed)host.unregisterTool?.(name);
    abort.abort();
  };
}
