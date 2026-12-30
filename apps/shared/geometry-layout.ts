type Point = number[];
type Plane = {mercator:boolean;middleX:number;middleY:number;z:number};
// GWT has one directed record for each end of every undirected MST edge.
// Use the chosen source column, not row positions or formatted table cells.
export function gwt(result:{points:number[][];edges:number[][];identifiers:[string,string[]][]}, layer:string, field:string) {
  const {points,edges,identifiers}=result;
  const ids=identifiers.find(([k])=>k===field)?.[1];
  const safe=(id:unknown)=>typeof id==='string' && id.length && !/[\s"]/u.test(id);
  if(!safe(field)||!ids||ids.length!==points.length||!ids.every(safe)||new Set(ids).size!==ids.length)
    throw Error('Choose a unique, complete ID without spaces.');
  if(edges.length!==ids.length-1) throw Error('Incomplete tree');
  const rows=['0 '+ids.length+' "'+layer.replace(/["\r\n]/g,'_')+'" '+field];
  for(const [i=-1,j=-1,d=NaN] of edges){
    if(!ids[i]||!ids[j]||i===j||!Number.isFinite(d)||d<0) throw Error('Invalid tree edge');
    rows.push(ids[i]+' '+ids[j]+' '+d,ids[j]+' '+ids[i]+' '+d);
  }
  return rows.join('\n')+'\n';
}

const rad=Math.PI/180;
const mercatorPoint=([x=NaN,y=NaN]:Point):[number,number]=>[x*rad,Math.asinh(Math.tan(Math.max(-85.05112878,Math.min(85.05112878,y))*rad))];

// Keep projection coefficients serializable for linked windows.
export function layoutPoint({mercator,middleX,middleY,z}:Plane,point:Point):[number,number]{
  const [x=NaN,y=NaN]=mercator?mercatorPoint(point):point;
  return [310+(x-middleX)*z,250+(middleY-y)*z];
}

export function mapLayout({points,outlines,rings}:{points:Point[];outlines?:Point[][][];rings?:Point[][]},mercator=false){
  if(mercator){
    const project=mercatorPoint;
    points=points.map(project);
    outlines=outlines?.map(part=>part.map(r=>r.map(project)));
    rings=rings?.map(r=>r.map(project));
  }
  let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
  function include([x=NaN,y=NaN]:Point){
    left=Math.min(left,x);right=Math.max(right,x);top=Math.max(top,y);bottom=Math.min(bottom,y);
  }
  points.forEach(include);
  for(const ring of rings||[]) ring.forEach(include);
  for(const part of outlines||[]) for(const ring of part) ring.forEach(include);
  const z=Math.min(588/(right-left||1e-8),468/(top-bottom||1e-8));
  const plane={mercator:false,middleX:(left+right)/2,middleY:(top+bottom)/2,z};
  const project=(point:Point)=>layoutPoint(plane,point);
  const path=(ring:Point[])=>'M'+ring.map(p=>project(p).map(x=>+x.toFixed(3)).join(',')).join('L')+'Z';
  const extent=mercator?[(left+right)/2-310/z,-(top+bottom)/2-250/z,620/z,500/z]:undefined;
  return {projection:{...plane,mercator},...(extent?{extent}:{}),locations:points.map(project),areas:outlines?.map(o=>o.map(path).join('')),cells:rings?.map(path)};
}
