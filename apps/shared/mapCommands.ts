import {checkInput,makeTool,bool as boolean,choice,type Tool} from './command-schema.ts';
import {workspaceTools,selectionAlphaSchema} from './workspace-tools.ts';
import {isRecord} from './guards.ts';
import {selectionAlpha,coloredClasses,mapEdit,mapStyle,palette,presets,recolor} from './map-palette.ts';

import {baseChoice} from './baseMenu.ts';
import {onlineThemes,baseSources as sources} from './view-state.ts';
export {onlineThemes};
const color={type:'string',pattern:'^#[0-9a-fA-F]{6}$'} as const;
const tool=makeTool('geoda_map_');
export const MIN_ZOOM=1/16, MAX_ZOOM=24;
const point={type:'array',items:{type:'number'},minItems:2,maxItems:2} as const;
export const mapTools=[
  tool('state','Inspect active map, classification, layer visibility, basemap, camera and available palettes.',{},[]),
  tool('legend','Place the active legend at [x,y] fractions of available travel, or dock on the left. Width in logical pixels (140–480, 0 resets to auto). Set label and outline styles, legend background and map_background. Omitted backgrounds follow the UI theme until explicitly customized.',{
    selectionAlpha:selectionAlphaSchema,useProfileAlpha:boolean,
    categoryOutlines:{type:'array',minItems:0,items:{type:'string',pattern:'^(?:#[0-9a-fA-F]{6})?$'},maxItems:66,
      description:'Class outlines in original category order. Empty entries inherit outline. [] clears all overrides.'},
    position:{type:'array',items:{type:'number',minimum:0,maximum:1},minItems:2,maxItems:2},
    width:{type:'integer',minimum:0,maximum:480},dock:boolean,precision:{type:'integer',minimum:0,maximum:15},background:color,map_background:color,outline:color,outlines:boolean,scientific:boolean
  },[]),
  tool('palette','Recolor classes in display order. Set preset OR colors, optionally reverse. No-data is preserved.',{
    preset:choice(...Object.keys(presets)),colors:{type:'array',items:color,minItems:2,maxItems:10},reverse:boolean
  },[]),
  tool('basemap','Select an offline source or OpenFreeMap theme. Online themes require online=true and send viewport tile requests to tiles.openfreemap.org. Transparency applies to the thematic layer.',{
    source:choice(...sources),online:boolean,transparency:{type:'integer',minimum:0,maximum:100},
    labels:boolean,rivers:boolean,monochrome:boolean
  },['source']),
  tool('refresh','Redraw the current map and retry its permitted online tiles. Keeps the camera and selection.',{},[]),
  tool('transparency','Change transparency on the current basemap without changing the source or connecting to a provider.',{
    percent:{type:'integer',minimum:0,maximum:100}
  },['percent']),
  tool('view','Set statusBar visibility, set the active tool, fit the extent or set camera [x, y, zoom minZoom..24]. The data spans 0..1. See cameraBounds for the world limits on each axis.',{
    tool:choice('select','pan','zoomIn','zoomOut'),fit:boolean,statusBar:boolean,
    camera:{type:'array',items:{type:'number'},minItems:3,maxItems:3}
  },[]),
  tool('navigate','First choose the tool via geoda_map_view. Send normalized world endpoints (data spans 0..1). Omit b for a click. Drag a box to zoom in. Zoom out halves scale at center. Optional frame is usable width and height divided by fitted data dimensions, default [1,1].',{
    tool:choice('zoomIn','zoomOut','pan'),a:point,b:point,frame:point,reverse:boolean
  },['tool','a']),
  tool('association','Set or clear linked highlighting from the active layer to another visible dataset. Supply target index and layerId from workspace_state. Use sourceField and targetField, or sourceSequence/targetSequence=true for the zero-based original row numbers. Lines default to off.',{
    index:{type:'integer',minimum:0,maximum:19},layerId:{type:'string',minLength:1,maxLength:60},
    sourceField:{type:'string',minLength:1,maxLength:1024},targetField:{type:'string',minLength:1,maxLength:1024},
    sourceSequence:boolean,targetSequence:boolean,lines:boolean,color,clear:boolean
  },['index','layerId']),
  tool('layer','Change one layer by zero-based index. Set visible or opacity. To edit an overlay supply its layerId from geoda_workspace_state and one or more style properties. Radius is in pixels for points. Boundary draws only the polygon perimeter. resetStyle restores defaults.',{
    index:{type:'integer',minimum:0,maximum:19},visible:boolean,opacity:{type:'number',minimum:0,maximum:1},
    layerId:{type:'string',minLength:1,maxLength:60},fill:color,outline:color,outlines:boolean,boundary:boolean,
    radius:{type:'integer',minimum:1,maximum:32},resetStyle:boolean
  },['index'])
];
export const allTools=[...mapTools,...workspaceTools];
type Appearance={fill?:number[]|null;outline:number[];visible:boolean;boundary?:boolean;radius?:number};
type Project=Omit<Parameters<typeof baseChoice>[0],'layers'>&{
  layers:{active:boolean;name:string;visible:boolean;opacity:number;epsg?:number|null;appearance?:Appearance|null;polygons?:boolean}[];
  viewIds?:number[];mapOpacity?:number;mapSelectable?:boolean;mapTool?:string;legendPosition?:number[]|null;legendWidth?:number;
  camera:number[];cameraBounds?:number[][];minZoom?:number;mapExtent?:unknown;associations?:{layers:number[]}[];
};
export type MapState={
  project:Project;theme:Parameters<typeof mapStyle>[0]&Parameters<typeof mapEdit>[1]&{breaks?:number[]};
  epoch:string|number;tiles?:string;mapAlphaDefault?:readonly [number,number];
  associationCounts?:{target:number;related:number;pairs:number}[];
};
export function clampCenter(project:{cameraBounds?:number[][];minZoom?:number},axis:number,value:number){
  const [lo=0,hi=1]=project.cameraBounds?.[axis]??[];
  return Math.max(lo,Math.min(hi,value));
}
export function mapState({project:p,theme:t,epoch,tiles,mapAlphaDefault,associationCounts=[]}:MapState){
  const ids=coloredClasses(t);
  const active=p.layers.find(l=>l.active);
  const mapOpacity=active?.visible?(p.mapOpacity??active.opacity):0;
  return {epoch,field:t.field,method:t.method,classes:ids.length,colors:ids.map(i=>t.legend[i]!.color),
    legend:{...mapStyle(t),selectionAlpha:selectionAlpha(t.mapStyle,false,mapAlphaDefault),position:p.legendPosition??null,width:p.legendWidth??0},
    palettes:Object.keys(presets),sources:sources.filter(s=>s!=='maplibre'||(p.mapLibreCoverage??p.coverage)),
    mapOpacity,mapSelectable:p.mapSelectable??!!(active?.epsg&&mapOpacity),statusBar:!t.mapStyle?.hide_status,tool:p.mapTool||'select',camera:p.camera,cameraBounds:p.cameraBounds,minZoom:p.minZoom??MIN_ZOOM,tiles:p.background&&p.mapExtent?tiles||'loading':undefined,
    basemap:p.background&&p.coverage?p.baseMap||{source:'maplibre'}:{source:'none'},
    associations:(p.associations||[]).map(a=>{
      const i=a.layers.indexOf(p.layers.findIndex(l=>l.active));
      return {...a,...(i>=0?associationCounts.find(c=>c.target===a.layers[1-i]):null)};
    }),
    layers:p.layers.map(({name,active,visible,opacity,appearance},index)=>({index,name,active,visible,opacity,appearance}))};
}
export function mapCommand(command:string,input:unknown,state:MapState){
  const [name,args]=checkInput(mapTools,command,input);
  const {project:p,theme:t}=state;
  const index=p.layers.findIndex(l=>l.active);
  const edit=(action:string,value:unknown)=>({action,value,index});
  switch(name){
    case 'geoda_map_state':return null;
    case 'geoda_map_legend':{
      const {position,dock,width,useProfileAlpha,...changes}=args;
      if(useProfileAlpha!=null&&(!useProfileAlpha||changes.selectionAlpha))throw Error('Choose selectionAlpha or useProfileAlpha=true.');
      if(width && width<140)throw Error('Use width 140–480 or 0 for auto');
      if(dock!=null&&(!dock||position))throw Error('Use dock=true or position');
      const layout:{position?:number[]|null;width?:number}={};
      if(position||dock)layout.position=dock?null:position!;
      if(width!=null)layout.width=width;
      if(!useProfileAlpha&&!Object.keys(changes).length){
        if(!Object.keys(layout).length)throw Error('Provide a legend position, width or style');
        return edit('legend',layout);
      }
      const style={...mapStyle(t),...changes};
      if(useProfileAlpha)delete style.selectionAlpha;
      if(changes.categoryOutlines){
        if(changes.categoryOutlines.length>t.legend.length)throw Error('More outlines than map categories');
        if(changes.categoryOutlines.some(Boolean))style.outlines=changes.outlines??true;
        else delete style.categoryOutlines;
      }
      if(style.outlines)style.boundary=false;
      const request=mapEdit(p,t,style);
      Object.assign(request.value,layout);
      return request;
    }
    case 'geoda_map_palette':{
      const {preset,colors,reverse}=args,style=mapStyle(t),ids=coloredClasses(t);
      if((colors&&preset)||(!colors&&!preset&&!reverse))throw Error('Specify a palette, custom colors or reverse');
      const ramp=preset?palette(preset,ids.length):colors?.slice()||ids.map(i=>style.colors[i]!);
      if(reverse)ramp.reverse();
      return mapEdit(p,t,{...style,colors:recolor(t,style.colors,ramp)});
    }
    case 'geoda_map_basemap':{
      const {source,online,...opts}=args;
      if(source==='none')return edit('background',false);
      if(!p.layers.some(l=>l.epsg)||!mapState(state).sources.includes(source))throw Error('No coverage for this source');
      if(Object.hasOwn(onlineThemes,source)&&!online)throw Error('Online tiles need explicit opt-in');
      const {value}=baseChoice(p,source);
      if(typeof value!=='object')throw Error('Unknown basemap');
      return edit('basemap',{...value,...opts});
    }
    case 'geoda_map_refresh':return edit('refresh',null);
    case 'geoda_map_transparency':
      if(!p.background||!p.coverage)throw Error('Choose a basemap first.');
      return edit('transparency',args.percent);
    case 'geoda_map_view':{
      const {tool,fit,camera,statusBar}=args;
      if([tool,fit,camera,statusBar!=null].filter(Boolean).length!==1)throw Error('Choose one view action');
      if(statusBar!=null)return mapEdit(p,t,{...mapStyle(t),hide_status:!statusBar});
      if(tool)return edit('maptool',tool);
      if(fit)return edit('camera',[.5,.5,1]);
      if(!camera)throw Error('Missing camera.');
      const [x,y,z]=camera;
      if(z<(p.minZoom??MIN_ZOOM)||z>MAX_ZOOM||[x,y].some((n,i)=>n!==(clampCenter(p,i,n))))throw Error('Camera outside map extent');
      return edit('camera',camera);
    }
    case 'geoda_map_navigate':{
      const {tool,a,b,frame,reverse}=args;
      if(tool!==p.mapTool)throw Error('Choose the same map tool with geoda_map_view first.');
      if(frame?.some(n=>n<=0)||reverse&&tool!=='zoomIn'||tool==='pan'&&!b)throw Error('Invalid navigation gesture.');
      return edit('navigate',{tool,a,b:b??a,click:!b||b.every((n,i)=>n===a[i]),frame,reverse});
    }
    case 'geoda_map_association':{
      const {index:target,layerId,clear,...config}=args;
      if(target===index||!p.layers[target]||layerId!==state.epoch+'@'+(p.viewIds?.[target]??target))
        throw Error('Refresh geoda_workspace_state and choose a different layer.');
      if(clear){
        if(Object.keys(config).length)throw Error('Clear takes no style or field settings.');
        return {action:'clear_association',index:target,value:null};
      }
      function field(side:'source'|'target'){
        const name=config[`${side}Field`],seq=config[`${side}Sequence`];
        if(Boolean(name)===Boolean(seq))throw Error('Specify either a field or sequence for '+side);
        return name??'';
      }
      return {action:'associate',index:target,value:{associated:field('source'),field:field('target'),
        lines:config.lines??false,color:config.color??'#ff0000'}};
    }
    case 'geoda_map_layer':{
      const {index,visible,opacity,layerId,resetStyle,...style}=args;
      const layer=p.layers[index];
      if(layerId||resetStyle!==undefined||Object.keys(style).length){
        if(!layer||layer.active||layerId!==state.epoch+'@'+(p.viewIds?.[index]??index))
          throw Error('Use an overlay layerId from geoda_workspace_state.');
        if(visible!=null||opacity!=null||(!Object.keys(style).length)!==!!resetStyle)
          throw Error('Choose overlay style properties or resetStyle alone.');
        if(resetStyle)return {index,action:'appearance',value:{opacity:1,style:null}};
        const prev:Appearance=layer.appearance||{fill:null,outline:[37,72,106],visible:!!layer.polygons,boundary:false};
        const rgb=(hex:string)=>hex.slice(1).match(/../g)!.map(s=>parseInt(s,16));
        const boundary=style.boundary??(style.outlines===false?false:prev.boundary);
        const next={...prev,boundary,visible:style.outlines??(boundary||prev.visible)};
        if(style.radius!=null)next.radius=style.radius;
        if(style.fill)next.fill=rgb(style.fill);
        if(style.outline)next.outline=rgb(style.outline);
        if((boundary&&(!next.visible||!layer.polygons))||(next.radius!=null&&layer.polygons))
          throw Error('Boundary requires visible polygon outlines. Radius requires a point layer.');
        return {index,action:'appearance',value:{opacity:layer.opacity,style:next}};
      }
      if(!p.layers[index]||(visible==null)===(opacity==null))throw Error('Choose one layer and one property');
      return {index,action:visible==null?'opacity':'visible',value:visible??opacity};
    }
  }
}

const webWindow=tool('window','Show or close the main Web map without closing the project. Omit visible to read its state.',{visible:boolean},[]);
type Host={
  registerTool(tool:Tool&{execute(args:Record<string,unknown>):Promise<unknown>},options:{signal:AbortSignal}):void|Promise<unknown>;
  unregisterTool?(name:string):void;
};
function browserHost(){
  const page=document as Document&{modelContext?:Host};
  const browser=navigator as Navigator&{modelContext?:Host};
  const manager=window as Window&{toolManager?:Host};
  return [page.modelContext,browser.modelContext,manager.toolManager].find(h=>h?.registerTool);
}
export function registerWebMaps(run:(name:string,args:Record<string,unknown>)=>unknown,host=browserHost()){
  if(!host?.registerTool)return;
  const abort=new AbortController();
  const installed:string[]=[];
  for(const spec of [...allTools,webWindow]){
    try{
      const registration=host.registerTool({...spec,execute:async args=>{
        try{
          if(spec===webWindow)checkInput([webWindow],spec.name,args??{});
          const result=await run(spec.name,args||{});
          if(['geoda_lisa_map','geoda_plot_image'].includes(spec.name)&&isRecord(result)&&result.base64){
            const {base64,...metadata}=result;
            return {content:[{type:'image',mimeType:result.mimeType,data:base64}],structuredContent:metadata};
          }
          return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};
        }catch(e){return {isError:true,content:[{type:'text',text:e instanceof Error?e.message:String(e)}]}}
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
