import {displayHint,type Bounds,type Placement} from './screen-rect.ts';
import type {WindowRecipe} from './layer-views.ts';
type Area = {width: number;height: number;top?: number};
type Rect = Placement & Bounds;
type WindowFrame = {kind: string;rect: Rect|undefined};
type Item = WindowFrame & {linked: boolean;missing: boolean;put: (r: Rect)=>void};
function complete(rect?: Placement): rect is Rect{
  return !!rect&&rect.x!==undefined&&rect.y!==undefined&&rect.width!==undefined&&rect.height!==undefined;
}
export const multiKinds=['pcp','bubble','3d'];
// Allow restored plots to share a laptop display. Dialogs and analyses
// keep their usual minimum width.
export function studyWidth(kind: string,normal: number){
  if(kind==='weights22')return 420;
  if(kind==='mapView'||kind==='colocation')return 360;
  return [...multiKinds,'conditional','matrix','HISTOGRAM','SCATTER','box','averages'].includes(kind)?560:normal;
}
// Give each new connectivity study its own corner. Never rearrange an
// existing window or override a saved project rectangle.
export function weightsBounds(area: Area,options?: WindowRecipe['options']){
  const view=options?.weightsName&&options.connectivity;
  const right=view==='histogram'||view==='graph';
  const bottom=view==='map'||view==='graph';
  const gap=8,top=area.top??90;
  const width=Math.min(820,Math.floor((area.width-gap*3)/2));
  const height=Math.min(650,Math.floor((area.height-top-gap*2)/2));
  const w=Math.max(view?420:640,width),h=Math.max(400,height);
  return fitWindow({x:right?area.width-w-gap:gap,y:bottom?area.height-h-gap:top,width:w,height:h},area,w,h);
}
// Keep each display's tiled rows independent. If screens are missing (including
// a desktop project opened in a browser), fit the displaced windows together
// with those on the toolbar screen, preserving stacking order and outlet roles.
export function restoreLayout(views: WindowRecipe[],area: Area,normal: number,others: (Area & {screenOffset: number[]})[]=[]){
  const screens=new Map(others.map(screen=>[screen.screenOffset.join(),screen]));
  const groups=new Map<Area,Item[]>();
  const result: WindowRecipe[]=views.map(v=>({...v,...(v.outlets&&{outlets:{...v.outlets}})}));
  function add(kind: string,rect: Placement|undefined,put: (r: Rect)=>void,linked: boolean){
    const offset=rect?.screenOffset;
    const target=(offset&&screens.get(offset.join()))??area;
    if(!groups.has(target))groups.set(target,[]);
    groups.get(target)!.push({kind,rect:complete(rect)?rect:undefined,put,linked,missing:complete(rect)&&!!offset&&target===area});
  }
  for(const v of result){
    add(v.kind,v.rect,r=>{if(r)v.rect=r},false);
    for(const [role,r] of Object.entries(v.outlets??{})){
      if(!r.closed&&r.width)add('mapOutput',r,p=>{v.outlets![role]=p},true);
    }
  }
  for(const [target,items] of groups){
    if(!items.some(w=>w.missing)){
      const parents=items.filter(w=>!w.linked);
      const fitted=fitComparisonRow(parents,target,normal);
      parents.forEach((w,i)=>{const rect=fitted[i]?.rect;if(rect)w.put(rect)});
      continue;
    }
    const frames=items.filter((w): w is Item & {rect: Rect}=>!!w.rect);
    const gap=6,top=target.top??0;
    const min=Math.max(...frames.map(w=>w.linked?350:studyWidth(w.kind,normal)));
    const cols=Math.max(1,Math.min(frames.length,Math.floor((target.width-gap)/(min+gap))));
    const rows=Math.ceil(frames.length/cols);
    const width=Math.floor((target.width-gap)/cols)-gap;
    const height=Math.floor((target.height-top-gap)/rows)-gap;
    frames.sort((a,b)=>{
      const [ax=0,ay=0]=a.rect.screenOffset??[], [bx=0,by=0]=b.rect.screenOffset??[];
      return ay-by||ax-bx||a.rect.y-b.rect.y||a.rect.x-b.rect.x;
    });
    frames.forEach(({rect,put},i)=>{
      const {screenOffset,...rest}=rect;
      if(width>=min&&height>=440){
        put({...rest,x:gap+(i%cols)*(width+gap),y:top+gap+Math.floor(i/cols)*(height+gap),width,height});
      }else{
        // A small laptop cannot tile all views. Keep title bars reachable.
        const delta=Math.min(32,Math.max(0,Math.floor((target.height-top-440)/frames.length)));
        const y=top+delta*i;
        put({...rest,x:Math.min(i*18,Math.max(0,target.width-min)),y,
          width:Math.min(rest.width,Math.max(min,target.width-i*18)),height:Math.min(rest.height,Math.max(440,target.height-y))});
      }
    });
  }
  return result;
}
// Preserve intentional layering. Only resize rows that form a tiled grid.
// The original array order doubles as the window stacking order.
export function fitComparisonRow<T extends WindowFrame>(views: T[],area: Area,normal: number): T[]{
  if(views.length<2||!views.every((v): v is T & {rect: Rect}=>!!v.rect))return views;
  const bands: {top: number;bottom: number;items: {v: T & {rect: Rect};i: number}[]}[]=[];
  for(const item of views.map((v,i)=>({v,i})).sort((a,b)=>a.v.rect.y-b.v.rect.y)){
    const {y,height}=item.v.rect;
    const last=bands.at(-1);
    if(!last||y>=last.bottom)bands.push({top:y,bottom:y+height,items:[item]});
    else last.items.push(item);
  }
  if(bands.length===1)return fitOneRow(views,area,normal);
  for(const {top,bottom,items} of bands){
    let end=-Infinity,min=0;
    for(const {v:{kind,rect:r}} of items.sort((a,b)=>a.v.rect.x-b.v.rect.x)){
      if(r.y!==top||r.y+r.height!==bottom||r.x<end)return views;
      end=r.x+r.width;
      min+=studyWidth(kind,normal);
    }
    if(min>area.width)return views;
  }
  const resize=bands.at(-1)!.bottom>area.height;
  const spare=area.height-440*bands.length;
  if(resize&&spare<0)return views;
  const top=Math.min(area.top??0,Math.max(0,spare-4*(bands.length+1)));
  const gap=Math.min(10,Math.floor((spare-top)/(bands.length+1)));
  const height=Math.floor((area.height-top-(bands.length+1)*gap)/bands.length);
  const fitted=views.slice();
  bands.forEach(({items},j)=>{
    const row=items.map(({v})=>resize?{...v,rect:{...v.rect,y:top+gap+j*(height+gap),height}}:v);
    fitOneRow(row,area,normal).forEach((v,i)=>{fitted[items[i]!.i]=v});
  });
  return fitted.every((v,i)=>v===views[i])?views:fitted;
}
function fitOneRow<T extends WindowFrame & {rect: Rect}>(views: T[],area: Area,normal: number){
  const row=views.map(({kind,rect},i)=>({i,...rect,min:studyWidth(kind,normal)})).sort((a,b)=>a.x-b.x);
  if(row.some((v,i)=>i&&row[i-1]!.x+row[i-1]!.width>v.x)||
     Math.max(...row.map(r=>r.y))>=Math.min(...row.map(r=>r.y+r.height)))return views;
  const last=row.at(-1)!;
  const keepX=row[0]!.x>=0&&last.x+last.width<=area.width&&row.every(r=>r.width>=r.min);
  if(keepX&&row.every(r=>r.y+r.height<=area.height))return views;
  const available=area.width-row.reduce((n,r)=>n+r.min,0);
  if(available<0)return views;
  const gap=Math.min(10,Math.floor(available/(row.length+1)));
  const spare=available-(row.length+1)*gap;
  const flex=row.reduce((n,r)=>n+Math.max(0,r.width-r.min),0);
  const scale=flex?Math.min(1,spare/flex):0;
  const result=views.slice();
  let x=gap+Math.floor((spare-flex*scale)/2);
  for(const r of row){
    const width=keepX?r.width:r.min+Math.floor(Math.max(0,r.width-r.min)*scale);
    const y=r.y+r.height<=area.height?r.y:Math.max(0,Math.min(r.y,120,area.height-440));
    const height=Math.min(r.height,area.height-y);
    result[r.i]={...views[r.i]!,rect:{...displayHint(views[r.i]!.rect),x:keepX?r.x:x,y,width,height}};
    x+=width+gap;
  }
  return result;
}
// Desktop uses work-area coordinates. Web uses viewport coordinates.
export function fitWindow(rect: Placement,area: Area,minWidth: number,minHeight: number){
  const width=Math.min(area.width,Math.max(minWidth,Math.round(rect.width??minWidth)));
  const height=Math.min(area.height,Math.max(minHeight,Math.round(rect.height??minHeight)));
  const x=Math.max(0,Math.min(area.width-width,Math.round(rect.x??0)));
  const y=Math.max(0,Math.min(area.height-height,Math.round(rect.y??0)));
  return {x,y,width,height};
}
