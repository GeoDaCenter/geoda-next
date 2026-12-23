// DataMovieDlg truncates twice. TimeChooserDlg has a different interval.
export function movieDelay(speed){
  return 50+Math.floor(950*Math.floor((100-speed)**2/100)/100);
}

// Keep up to six decimals for cutoffs even if the classic three-decimal
// label would hide a difference. Rust supplies a sorted, non-missing order.
export const displayValue=value=>Number(value.toFixed(6));
export function movieLabel(value){
  const n=displayValue(value);
  return Number.isInteger(n)?String(n):Number(n.toFixed(3))===n?n.toFixed(3):String(n);
}
function boundaryRank({order,left},boundary,descending,inclusive){
  let lo=0,hi=order.length;
  while(lo<hi){
    const mid=Math.floor((lo+hi)/2);
    const value=displayValue(left.values[order[mid]]);
    if(value===boundary?inclusive:descending?value>boundary:value<boundary)lo=mid+1;
    else hi=mid;
  }
  return lo;
}
export function cutoffFrame(result,cutoff,descending){
  if(!Number.isFinite(cutoff))throw Error('Choose a finite movie cutoff');
  return boundaryRank(result,displayValue(cutoff),descending,true);
}
export function movieRanks(result,frame,descending){
  if(!frame)return null;
  const value=displayValue(result.left.values[result.order[frame-1]]);
  return [boundaryRank(result,value,descending,false)+1,boundaryRank(result,value,descending,true)];
}

export function movieFrame(order,frame,cumulative){
  if(!Number.isInteger(frame)||frame<0||frame>order.length) throw Error('Invalid animation frame');
  return frame===0?[]:order.slice(cumulative?0:frame-1,frame);
}

// GeoDa's Step buttons include the blank position at rank zero.
// Continuous playback instead visits each valid record before wrapping.
export function manualFrame(frame,count,back){
  if(!Number.isInteger(count)||count<1||!Number.isInteger(frame)||frame<0||frame>count)
    throw Error('Invalid animation frame');
  return (frame+(back?count:1))%(count+1);
}

export function nextFrame(frame,count,reverse,loop){
  if(!count)return null;
  if(frame===0)return reverse?count:1;
  const next=frame+(reverse?-1:1);
  if(next>count||next<1)return loop?(reverse?count:1):null;
  return next;
}

// Cartogram hit testing in the same 620 x 500 viewBox as the SVG.
// Match TemplateCanvas::UpdateSelectionCircles, including its finite line
// guard and contact at a rectangle corner. Other plots still use centers.
export function circleBrush([x,y,u,v],shape){
  const dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
  const left=Math.min(x,u),top=Math.min(y,v),right=Math.max(x,u),bottom=Math.max(y,v);
  return (cx,cy,r)=>{
    const a=cx-x,b=cy-y;
    return shape==='circle'||!len?Math.hypot(a,b)<=len+r:
      shape==='line'?Math.abs(a*dy-b*dx)<=r*len&&Math.hypot(a-dx/2,b-dy/2)<=r+len/2:
      Math.hypot(Math.max(0,left-cx,cx-right),Math.max(0,top-cy,cy-bottom))<=r;
  };
}

export function cartogramHits({locations,radius},bounds,shape){
  const touches=circleBrush(bounds,shape),slots=[];
  locations.forEach(([cx,cy],i)=>{
    if(touches(cx,cy,radius[i]))slots.push(i);
  });
  return slots;
}

export function circleLayout({locations,radius}){
  let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity;
  locations.forEach(([x,y],i)=>{
    const d=radius[i];
    l=Math.min(l,x-d);r=Math.max(r,x+d);
    t=Math.max(t,y+d);b=Math.min(b,y-d);
  });
  const scale=Math.min(590/(r-l),470/(t-b));
  return {locations:locations.map(([x,y])=>[310+scale*(x-(l+r)/2),250-scale*(y-(t+b)/2)]),
    radius:radius.map(v=>v*scale)};
}

import {coLegend} from './colocation.cjs';
export function matchLegend(data){
  return coLegend(data).legend;
}

export function moveItem(order,id,step){
  const from=order.indexOf(id),to=from+step;
  if(from<0||to<0||to>=order.length)return order;
  const next=order.slice();
  next.splice(from,1);
  next.splice(to,0,id);
  return next;
}
