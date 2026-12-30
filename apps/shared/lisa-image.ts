// The same projected paths, classes and current selection drive the panel,
// clipboard, file download and MCP PNG. No screen capture or external tiles.
import {comparisonValues} from './local-comparison.ts';
import {cellSummary} from './local-inference.ts';
import {periodLabel} from './periods.ts';
import {lisaMethods} from './view-state.ts';
import type {ComparisonSide,pairedCounts} from './local-comparison.ts';
import type {LocalLegend} from './local-inference.ts';
import type {LayoutPanel} from './lisa-layout.ts';
import {oneOf} from './guards.ts';

type Translate=(s:string)=>string;
type Title={kind:string;fields:string[];permutations:number;name?:string;standard?:boolean;upperTail?:boolean;
  quantiles?:{at:number;k:number}[];save?:string[]};
type ClusterAxis={method:string;field:string;breaks?:number[];labels?:string[];ticks?:number[]};
type Split=Omit<Parameters<typeof cellSummary>[0],'axes'>&{cells:(number|null)[];sheet?:unknown;axes:ClusterAxis[]};
type DrawLayer={draw(ctx:CanvasRenderingContext2D):void};
type Configure={configure(options:Record<string,unknown>):void};
type Tiles={palette:{water:number[];land:number[];river:number[]};land:number[][][][];
  transport:number[][];cities:[number[],string][];rivers:number[][][];roads:number[][][];borders:number[][][]};
type Base=NonNullable<LayoutPanel['base']>&Partial<Configure>&{underlay?:unknown;options?:unknown;
  viewport?:{left:number;top:number;width:number;height:number};opacity?:number;tiles?:Tiles|false|null;
  image?:{bounds:number[];image:CanvasImageSource}|null};
type Panel={
  geo:{paths:string[]};selected:number[]|Uint32Array;keys:string[];status?:boolean;caption?:string;
  result:Title&{seed:number;ranges:number;center?:unknown;local:(number|null)[];p:(number|null)[];extra?:{values:(number|null)[]}[]};
  view:Partial<Record<'cluster'|'significance'|'box'|'binary',number[]>>&{cutoff?:number;legends:Record<string,LocalLegend[]>};
  sheet?:Split|null;split?:Split|null;time?:unknown;weightsLabel?:string;camera?:number[];base?:Base;
  setCamera?(v:number[]):void;t?:Translate;scopeRows?(s:string):Promise<number[]>;components?(mutual:boolean):Promise<{groups:number[][]}>;
  appearance?:Partial<Configure>&{summary:{outlines?:boolean;background?:string|null}};
  graph?:DrawLayer&Configure&{hidden?:boolean;summary:{ready?:boolean};
    symbol(i:number,active:Set<number>,color:string,stroke:string,width:number):{fill:string;stroke:string;width:number;opacity:number}};
  border?:DrawLayer|null;stack?:{above:DrawLayer[];below:DrawLayer[];visible?:boolean;ready?:boolean;opacity?:number;summary?:unknown};
};
type Side=Panel&ComparisonSide;
type Pair={left:Side;right:Side;type:string}&Pick<ReturnType<typeof pairedCounts>,'membership'|'summary'>;
type Match=Omit<Panel,'geo'|'result'>&{result:{fields:string[];seed?:number;ranges?:number;permutations?:number}};
export type ImagePanel=Panel|Pair;
type Reader={read(args:Record<string,unknown>):unknown};
type Request={id:string;map:string;output?:string;page?:number;category?:number;rightCategory?:number;overlap?:string;
  cell?:number;scope?:string;component?:number;links?:string;selectScope?:boolean;layout?:Partial<typeof layoutDefaults>;
  navigate?:boolean;camera?:number[];style?:Record<string,unknown>;appearance?:Record<string,unknown>;connectivity?:Record<string,unknown>};

function classes(view:Panel['view'],map:string){
  if(oneOf(map,['cluster','significance','box','binary'])&&view[map])return view[map];
  throw Error('Unknown local map.');
}
function entries(view:Panel['view'],map:string){
  const legend=view.legends[map];
  if(!legend)throw Error('Unknown legend.');
  return legend;
}

// Classic LISA maps retain the class hue on selection, including in PNG exports.
export function lisaOutline(color:string){
  if(!/^#[0-9a-f]{6}$/i.test(color))return '#647382';
  return '#'+color.slice(1).replace(/../g,hex=>Math.round(parseInt(hex,16)*.74).toString(16).padStart(2,'0'));
}
const panels=new Map<string,ImagePanel|Match|Reader>();
const key=(id:string,type:string)=>id+'|'+type;
export function registerLisaMap(id:string,type:string,panel:ImagePanel|Match|Reader){
  const k=key(id,type);
  panels.set(k,panel);
  return ()=>{if(panels.get(k)===panel)panels.delete(k)};
}
export function getisInference(result:Pick<Title,'permutations'|'kind'|'standard'>,t:Translate){
  return t('pseudo p')+' ('+result.permutations+' '+t('permutations')+') · '+t(result.standard===false?'binary W':'row-standardized W');
}
export function getisSaveTitle(result:Pick<Title,'permutations'|'kind'|'standard'>,t:Translate){
  return t(result.kind==='getis'?'Save Results: Gi-stats':'Save Results: Gi*-stats')+' · '+getisInference(result,t);
}
export function lisaTitle(type:string,result:Title,override?:string,t:Translate=s=>s){
  const weights=result.name==='@rook'?'Rook':result.name||'Queen';
  const bi=result.kind==='localBi';
  if(bi)return t(type==='cluster'?'BiLISA Cluster Map':'BiLISA Significance Map')+
    ' · '+result.fields.join(' w/ ')+' · '+(override||weights)+' · '+result.permutations+' '+t('permutations');
  const fields=result.fields.join(', ');
  if(result.quantiles)return t(result.kind==='quantileMulti'?'Multivariate Quantile LISA Map':'Quantile LISA Map')+
    ' ('+result.fields.map((f,i)=>[f,result.quantiles![i]!.at,result.quantiles![i]!.k].join('/')).join(', ')+') · '+
    (override||weights)+' · '+t(result.upperTail?'Upper tail':'pseudo p')+' ('+result.permutations+' '+t('permutations')+')';
  if(result.save?.[0]==='JC')return t('Local Join Count Significance Map')+' ('+(override||weights)+') · '+
    fields+' · '+t(result.upperTail?'Upper tail':'pseudo p')+' ('+result.permutations+' '+t('permutations')+')';
  if(result.kind==='getis'||result.kind==='getisStar'){
    return (result.kind==='getis'?'Gi':'Gi*')+' '+t(type==='cluster'?'Cluster Map':'Significance Map')+
      ' ('+(override||weights)+') · '+fields+' · '+getisInference(result,t);
  }
  if(result.kind==='gearyMulti')return t(type==='cluster'?'Local Geary Cluster Map':'Local Geary Significance Map')+
    ' · '+result.fields.join('/')+' · '+(override||weights)+' · '+result.permutations+' '+t('permutations');
  if(result.kind==='gearyLocal')return t(type==='cluster'?'Local Geary Cluster Map':'Local Geary Significance Map')+
    ': '+(override||weights)+', C_'+fields+' ('+result.permutations+' '+t('perm')+')';
  const label=type==='cluster'?'LISA Cluster Map':'LISA Significance Map';
  if(result.kind==='diffLocal')return t(type==='cluster'?'Differential LISA Cluster Map':'Differential Significance Map')+
    ': '+(override||weights)+', '+result.fields.join(' - ')+' ('+result.permutations+' '+t('perm')+')';
  if(result.kind==='ebLocal')return t(label)+': '+(override||weights)+', '+t('EB Rate')+': '+
    result.fields.join(' / ')+' ('+result.permutations+' '+t('perm')+')';
  const subtitle=result.kind==='medianLocal'?'Median':undefined;
  if(result.kind==='lisa26'||subtitle){
    const variable=result.fields.join(' / ');
    return t(label)+(subtitle?' ('+t(subtitle)+')':'')+' · '+variable+' · '+(override||weights);
  }
  return 'LISA '+(type==='cluster'?'Cluster':'Significance')+' Map · '+fields+' · '+(override||weights);
}
export function mapStatus(panel:Panel){
  const {keys,selected,result,view}=panel;
  if(view.cutoff===undefined)throw Error('Missing cutoff.');
  return '#obs='+keys.length+'   ·   '+selected.length+' selected   ·   p ≤ '+Number(view.cutoff.toPrecision(6))+
    '   ·   '+result.permutations+' permutations';
}
function drawPair({left,right,type,summary}:Pair){
  const a=draw(left,type),b=draw(right,type);
  const canvas=document.createElement('canvas');
  canvas.width=a.width+b.width;canvas.height=a.height+76;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas unavailable.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(a,0,0);ctx.drawImage(b,a.width,0);
  ctx.fillStyle='#c4d5df';ctx.fillRect(a.width-1,0,2,a.height);
  const o=summary.overlap;
  ctx.font='bold 26px sans-serif';ctx.fillStyle='#16334d';ctx.textAlign='center';
  ctx.fillText('Significant in both  '+o.both+'     ·     Left only  '+o.left+'     ·     Right only  '+o.right+
    '     ·     Neither  '+o.neither+'     ·     Untested  '+o.omitted,canvas.width/2,a.height+48,canvas.width-60);
  return canvas;
}
// Draw in the same viewport as the foreground so zoom, pan and clipping
// affect the exported basemap and the classified geometries together.
function drawBackdrop(ctx:CanvasRenderingContext2D,base?:Base){
  if(!base?.underlay||!base.viewport)return;
  const {tiles,image,viewport:{left,top,width,height}}=base;
  ctx.save();
  ctx.translate(left,top);
  ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
  if(image){
    const [x=0,y=0,w=1,h=1]=image.bounds;
    ctx.drawImage(image.image,x*width,y*height,w*width,h*height);
  }else{
    if(!tiles)throw Error('Missing map tiles.');
    const rgb=(c:number[])=>'rgb('+c.join(',')+')';
    const {palette,land,rivers,roads,borders,cities,transport}=tiles;
    const line=(ring:number[][])=>ring.forEach(([x=0,y=0],i)=>i?ctx.lineTo(x*width,y*height):ctx.moveTo(x*width,y*height));
    ctx.fillStyle=rgb(palette.water);ctx.fillRect(0,0,width,height);
    ctx.fillStyle=rgb(palette.land);
    for(const part of land){
      ctx.beginPath();
      for(const ring of part){line(ring);ctx.closePath()}
      ctx.fill('evenodd');
    }
    ctx.lineWidth=.8*width/620;
    [rivers,roads,borders].forEach((lines,i)=>{
      if(!lines?.length)return;
      ctx.strokeStyle=rgb(i?transport[i-1]!:palette.river);
      ctx.beginPath();lines.forEach(line);ctx.stroke();
    });
    ctx.font=11*width/620+'px sans-serif';
    ctx.fillStyle='#364352';ctx.strokeStyle='white';ctx.lineWidth=2*width/620;
    for(const [[x=0,y=0],label] of cities){
      ctx.strokeText(label,x*width,y*height);
      ctx.fillText(label,x*width,y*height);
    }
  }
  ctx.restore();
}

import {captureLayout,layoutImage,layoutDefaults,tileCredit} from './lisa-layout.ts';
function draw(panel:Panel,type:string){
  const {geo,selected,result,view,status}=panel;
  const legend=entries(view,type),values=classes(view,type),active=new Set(selected);
  const palette=new Map(legend.map(row=>[row.i,row.color]));
  const canvas=document.createElement('canvas');
  const split=panel.sheet??panel.split;
  const width=split?Math.min(4096,Math.max(800,210+split.cols*260)):800;
  const height=split?Math.min(4096,Math.max(450,128+split.rows*192)):450;
  canvas.width=width*2;canvas.height=height*2;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Canvas unavailable.');
  ctx.scale(2,2);
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,width,height);
  ctx.fillStyle='#16334d';ctx.font='bold 16px sans-serif';
  ctx.fillText(panel.caption||((split?'Conditional Map · ':'')+lisaTitle(type,
    {...result,fields:result.fields.map(f=>periodLabel(panel.time,f))},panel.weightsLabel)),16,26,width-32);
  ctx.fillStyle='#d6e0e7';ctx.fillRect(0,40,width,1);ctx.fillRect(194,41,1,height-74);
  ctx.font='13px sans-serif';
  legend.forEach(({color,label,n},i)=>{
    const y=60+i*28;
    ctx.fillStyle=color;ctx.fillRect(15,y,17,14);
    ctx.strokeStyle='#0003';ctx.strokeRect(15,y,17,14);
    ctx.fillStyle='#20384a';ctx.fillText(label+' ('+n+')',40,y+12,148);
  });
  const paths=geo.paths.map(path=>path?new Path2D(path):null);
  const paint=(i:number)=>{
    const shape=paths[i];
    if(!shape)return;
    const marked=active.has(i);
    const color=palette.get(values[i]!)??'#647382';
    const stroke=marked?lisaOutline(color):panel.appearance?.summary.outlines===false?'transparent':'#929ca3';
    const symbol=panel.graph?.symbol(i,active,color,stroke,marked?1:.45);
    const opacity=(symbol?.opacity??(active.size&&!marked ? .43 : 1))*(panel.base?.opacity??1);
    ctx.globalAlpha=opacity*(panel.stack?.opacity??1);
    ctx.fillStyle=symbol?.fill??color;
    ctx.fill(shape,'evenodd');
    ctx.globalAlpha=opacity;
    ctx.strokeStyle=symbol?.stroke??stroke;
    ctx.lineWidth=(symbol?.width??(marked?1:.45))/(panel.camera?.[2]??1);
    ctx.stroke(shape);
  }
  ctx.save();
  if(split){
    const w=(width-210)/split.cols,h=(height-128)/split.rows;
    const scale=Math.min((w-8)/584,(h-28)/370);
    ctx.textAlign='center';
    split.groups.forEach(({label,slots},i)=>{
      ctx.save();
      ctx.translate(202+(i%split.cols+.5)*w,46+Math.floor(i/split.cols)*h);
      ctx.fillText(label+' ('+slots.length+')',0,16,w-12);
      ctx.translate(-292*scale,(h+20-370*scale)/2);
      ctx.scale(scale,scale);
      ctx.fillStyle='#c9c9c9';
      for(const path of paths)if(path)ctx.fill(path,'evenodd');
      slots.forEach(paint);
      ctx.restore();
    });
    split.axes.forEach(({method,field,breaks,labels,ticks},i)=>{
      const label=[i||!split.recipe.horizontalField?'Y':'X',method.startsWith('custom:')?method.slice(7):lisaMethods[method as keyof typeof lisaMethods],field,...(labels??(ticks??breaks??[]).map(v=>v.toFixed(split.recipe.axisDigits??3)))];
      ctx.fillText(label.join(' · '),width/2+96,height-63+i*20,width-215);
    });
  }else{
    const [x=.5,y=.5,z=1]=panel.camera??[];
    ctx.beginPath();ctx.rect(195,41,605,377);ctx.clip();
    if(panel.appearance?.summary.background){
      ctx.fillStyle=panel.appearance.summary.background;
      ctx.fillRect(195,41,605,377);
    }
    ctx.translate(497,230);ctx.scale(z,z);ctx.translate(-584*x,-370*y);
    drawBackdrop(ctx,panel.base);
    panel.stack?.below.forEach(layer=>layer.draw(ctx));
    if(panel.stack?.visible!==false&&!panel.graph?.hidden){
      paths.forEach((_,i)=>paint(i));
      panel.border?.draw(ctx);
    }
    panel.stack?.above.forEach(layer=>layer.draw(ctx));
    panel.graph?.draw(ctx);
  }
  ctx.restore();
  if(panel.base?.image){
    ctx.font='11px sans-serif';
    const w=ctx.measureText(tileCredit).width+12;
    ctx.fillStyle='#ffffffed';ctx.fillRect(width-w,height-52,w,19);
    ctx.fillStyle='#20384a';ctx.fillText(tileCredit,width-w+6,height-39);
  }
  if(status){
    ctx.fillStyle='#f1f5f8';ctx.fillRect(0,height-32,width,32);
    ctx.fillStyle='#30485b';ctx.fillText(mapStatus(panel),15,height-11);
  }
  return canvas;
}
export function lisaPng(panel:Panel|Pair,type:string){
  const canvas='left' in panel?drawPair(panel):draw(panel,type);
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not encode PNG.'))));
}

function readPair(panel:Pair,{output,page,category,rightCategory,overlap,cell,scope}:Request){
  if(cell!==undefined||scope!==undefined)throw Error('Invalid comparison filter');
  const {left,right,type,summary,membership}=panel;
  const {keys,selected,result}=left;
  const describe=(side:Side)=>({kind:side.result.kind,fields:side.result.fields,center:side.result.center,caption:side.caption});
  const meta={...summary,left:{...summary.left,...describe(left)},right:{...summary.right,...describe(right)},
    seed:result.seed,permutations:result.permutations,ranges:result.ranges,total:keys.length,selected:selected.length};
  if(output==='png'){
    if([page,category,rightCategory,overlap].some(v=>v!==undefined))throw Error('Invalid row options for PNG');
    const canvas=drawPair(panel);
    return {...meta,width:canvas.width,height:canvas.height,mimeType:'image/png',base64:canvas.toDataURL().split(',')[1]};
  }
  for(const [side,c] of [[left,category],[right,rightCategory]] as const){
    if(c!==undefined&&!entries(side.view,type).some(v=>v.i===c))throw Error('Unknown comparison category');
  }
  const slots=membership.flatMap((group,i)=>(!overlap||group===overlap)&&
    (category===undefined||classes(left.view,type)[i]===category)&&
    (rightCategory===undefined||classes(right.view,type)[i]===rightCategory)?[i]:[]);
  const pages=Math.max(1,Math.ceil(slots.length/100));
  page??=0;
  if(page>=pages)throw Error('Invalid result page');
  const marked=new Set(selected);
  const values=(side:Side,i:number)=>comparisonValues(side,type,i);
  return {...meta,page,pages,matches:slots.length,rows:slots.slice(page*100,page*100+100).map(i=>({
    key:keys[i],selected:marked.has(i),overlap:membership[i],left:values(left,i),right:values(right,i)
  }))};
}

export async function readLisaMap(message:Record<string,unknown>){
  if(typeof message.id!=='string'||typeof message.map!=='string')throw Error('Missing map id or type.');
  // The workspace command schema checks the command-specific options before dispatch.
  const args=message as Request;
  const {id,map,output,category,cell,scope}=args;
  let {page}=args;
  const panel=panels.get(key(id,map));
  if(!panel)throw Error(map==='plot'?'Closed or hidden plot.':'Closed or hidden Local Moran map.');
  if('read' in panel){
    const result=await panel.read(args);
    if(panels.get(key(id,map))!==panel)throw Error('Analysis changed. Read again.');
    return result;
  }
  if('left' in panel)return readPair(panel,args);
  if(args.navigate){
    if(!panel.setCamera)throw Error('Choose a single map.');
    if(args.style&&!panel.base?.configure)throw Error('This layer has no geographic extent.');
    if(args.camera)panel.setCamera(args.camera);
    if(args.style)panel.base!.configure!(args.style);
    if(args.connectivity){
      if(!panel.graph)throw Error('Missing connectivity.');
      panel.graph.configure(args.connectivity);
    }
    if(args.appearance){
      if(!panel.appearance?.configure)throw Error('Missing appearance.');
      panel.appearance.configure(args.appearance);
    }
    return {camera:panel.camera,style:panel.base?.options,background:panel.base?.summary,connectivity:panel.graph?.summary,appearance:panel.appearance?.summary};
  }
  const {view,keys,result,selected,split}=panel;
  if(cell!==undefined&&(!Number.isInteger(cell)||!split?.groups[cell]))throw Error('Invalid conditional map cell');
  const legend=entries(view,map);
  const meta:Record<string,unknown>={legend,fields:result.fields,cutoff:view.cutoff,permutations:result.permutations,
    seed:result.seed,ranges:result.ranges,selected:selected.length,total:keys.length};
  if(panel.appearance)meta.appearance=panel.appearance.summary;
  if(panel.graph)meta.connectivity=panel.graph.summary;
  if(panel.stack?.summary)Object.assign(meta,{layers:panel.stack.summary,layersReady:panel.stack.ready});
  if(panel.base?.image)meta.attribution=tileCredit;
  if(panel.camera)Object.assign(meta,{camera:panel.camera,style:panel.base?.options,background:panel.base?.summary});
  if(split)meta.conditional={...cellSummary(split,{legends:view.legends,cluster:classes(view,'cluster')}),...(panel.sheet?.sheet?{sheet:panel.sheet.sheet}:{})};
  if(oneOf(output,['png','bmp','svg'])){
    if(page!==undefined||category!==undefined||cell!==undefined||scope!==undefined)throw Error('Invalid row options for image');
    if(args.layout||output!=='png'||map==='matches'){
      const layout={...layoutDefaults,...args.layout};
      const blob=await layoutImage(captureLayout(panel,map,panel.t),layout,output);
      if(blob.size>16*1024*1024)throw Error('Use a smaller image.');
      const base64=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>typeof reader.result==='string'?resolve(reader.result.split(',')[1]!):reject(Error('Invalid image.'));
        reader.onerror=()=>reject(reader.error);
        reader.readAsDataURL(blob);
      });
      return {...meta,layout,width:layout.width,height:layout.height,mimeType:blob.type,base64};
    }
    if(!('geo' in panel))throw Error('Missing map geometry.');
    const canvas=draw(panel,map);
    return {...meta,mimeType:'image/png',width:canvas.width,height:canvas.height,base64:canvas.toDataURL().split(',')[1]};
  }
  if(!('local' in result))throw Error('Use geoda_neighbor_match for rows.');
  if(category!==undefined&&!legend.some(row=>row.i===category))throw Error('Unknown legend category');
  // Expand all significant cores before applying any cell or category filter.
  const values=classes(view,map);
  let subset:Set<number>|undefined;
  if(scope){
    if(!panel.scopeRows)throw Error('Scope unavailable.');
    subset=new Set(await panel.scopeRows(scope));
    if(panels.get(key(id,map))!==panel)throw Error('Local Moran map changed. Read again.');
    if(args.selectScope)return {keys:Array.from(subset,i=>keys[i])};
    meta.scope=scope;
    meta.scopeTotal=subset.size;
  }
  let membership:Map<number,number>|undefined;
  if(args.links){
    if(!panel.components)throw Error('Components unavailable.');
    const {groups}=await panel.components(args.links==='mutual');
    if(panels.get(key(id,map))!==panel)throw Error('Cluster map changed. Read again.');
    if(args.component!==undefined&&args.component>groups.length)throw Error('Unknown connected group');
    membership=new Map();
    groups.forEach((slots,j)=>slots.forEach(slot=>membership!.set(slot,j+1)));
    Object.assign(meta,{links:args.links,components:groups.length});
  }
  const slots=keys.flatMap((_,i)=>(!membership||membership.has(i)&&(args.component===undefined||membership.get(i)===args.component))&&
    (!subset||subset.has(i))&&(cell===undefined||split!.cells[i]===cell)&&
    (category===undefined||values[i]===category)?[i]:[]);
  const pages=Math.max(1,Math.ceil(slots.length/100));
  page??=0;
  if(page>=pages)throw Error('Invalid result page');
  const marked=new Set(selected);
  return {...meta,page,pages,matches:slots.length,rows:slots.slice(page*100,page*100+100).map(i=>({
    key:keys[i],...(membership?{component:membership.get(i)}:{}),...(split?{cell:split!.cells[i]}:{}),category:values[i],local:result.local[i],p:result.p[i],
    ...(result.save?.[0]==='JC'?{neighbors:result.extra?.[0]?.values[i]}:{}),selected:marked.has(i)
  }))};
}

export async function exportLisaMap(panel:Panel|Pair|null|false|undefined,type:string,action:string,epoch:string|number){
  if(!panel)throw Error('Map unavailable.');
  const {study}=window as Window&{study?:{copyImage(bytes:Uint8Array):Promise<unknown>;saveLisa(options:Record<string,unknown>):Promise<unknown>}};
  const png=lisaPng(panel,type);
  if(action==='copy'&&!study?.copyImage){
    if(!navigator.clipboard?.write||!window.ClipboardItem)throw Error('Clipboard unavailable. Use Save Image As.');
    return navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
  }
  const image=await png;
  const name=type==='comparison'?'LISA Map Comparison':('split' in panel&&panel.split?'Conditional ':'')+'LISA '+(type==='cluster'?'Cluster':'Significance')+' Map';
  if(study?.saveLisa){
    const bytes=new Uint8Array(await image.arrayBuffer());
    return action==='copy'?study.copyImage(bytes):study.saveLisa({bytes,epoch,name,extension:'png'});
  }
  const link=document.createElement('a');
  link.download=name+'.png';link.href=URL.createObjectURL(image);
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
}
