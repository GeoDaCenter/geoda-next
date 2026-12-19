// Source slot i has the same meaning on the paired maps. Each legend has
// its own independently calculated break points, as in Figures 12.10–13.
export function compare124(left,right){
  const n=left.values.length;
  if(!n||right.values.length!==n||left.map.classes.length!==n||right.map.classes.length!==n)
    throw Error('Both maps must describe the same observations.');
  const changes=[],different=[],moves=new Map();
  let meanX=0,meanY=0,xx=0,xy=0,yy=0;
  for(let i=0;i<n;i++){
    const x=left.values[i],y=right.values[i];
    if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('Rate comparisons require finite values.');
    const dx=x-meanX,dy=y-meanY;
    meanX+=dx/(i+1);meanY+=dy/(i+1);
    xx+=dx*(x-meanX);xy+=dx*(y-meanY);yy+=dy*(y-meanY);
    if(x!==y)different.push(i);
    const from=left.map.classes[i],to=right.map.classes[i];
    if(from===to)continue;
    changes.push(i);
    const key=from+'-'+to;
    if(!moves.has(key))moves.set(key,{from,to,slots:[]});
    moves.get(key).slots.push(i);
  }
  const r=(xy/Math.sqrt(xx))/Math.sqrt(yy);
  const transitions=[...moves.values()].sort((a,b)=>a.from-b.from||a.to-b.to);
  return {different,changes,transitions,correlation:Number.isFinite(r)?Math.max(-1,Math.min(1,r)):null};
}

export function comparisonSpec124(id,kind,fields,options){
  if(id==='rate'||id==='eb'||id==='queen')
    return {model:'spatial_tool',method:id==='queen'?kind:id,x:fields,options};
  if(!id.startsWith('weights:')||id.length===8)throw Error('Select a comparison map.');
  return {model:'weights22',options:{action:'transform',name:id.slice(8),
    params:{...options,op:kind,x:fields[0],y:fields[1]}}};
}
