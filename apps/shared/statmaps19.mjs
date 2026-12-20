// Match the six decimals displayed by GeoDa (e.g. 0.53600001 is 0.536).
// The Rust order excludes missing values. Include the entire boundary tie.
export const displayValue=value=>Number(value.toFixed(6));
export function cutoffFrame({order,left},cutoff,descending){
  if(!Number.isFinite(cutoff))throw Error('Choose a finite movie cutoff');
  const boundary=displayValue(cutoff);
  const end=order.findIndex(slot=>descending?displayValue(left.values[slot])<boundary:
    displayValue(left.values[slot])>boundary);
  return end<0?order.length:end;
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

export function matchLegend({counts,labels}){
  const colors=['#a7d3e9','#185482','#23857f','#e0a834','#8a66bd','#bd5661'];
  return labels.map((label,i)=>({label,count:counts[i],color:
      label==='Mismatch'?'#dbe2e6':label==='No data'?'#767e8a':colors[i]||'hsl('+((i*137)%360)+' 52% 47%)'}));
}

export function moveItem(order,id,step){
  const from=order.indexOf(id),to=from+step;
  if(from<0||to<0||to>=order.length)return order;
  const next=order.slice();
  next.splice(from,1);
  next.splice(to,0,id);
  return next;
}
