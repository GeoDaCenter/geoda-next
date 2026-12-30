export const bank2013=['CAPRAT13','Z_13','LIQASS_13','NPL_13','LLP_13','INTR_13','DEPO_13','EQLN_13','SERV_13','EXPE_13'];

// V1 and V2 define the original neighborhood. Keep its IDs fixed through
// rotations to expose how much of the actual separation is hidden in V3.
export function neighborsOf(result: {coordinates: number[][];mds: {third?: number[]|null}},anchor: number,count: number){
  const points=result.coordinates;
  const [x,y]=points[anchor]??[];
  if(x===undefined||y===undefined)throw Error('Choose a point in the embedding.');
  const z=result.mds.third;
  if(z&&z.length!==points.length)throw Error('Incomplete third coordinate.');
  const list: {slot: number;d: number;full: number}[]=[];
  for(let i=0;i<points.length;i++){
    if(i===anchor)continue;
    const [px,py]=points[i]!;
    if(px===undefined||py===undefined)throw Error('Incomplete point coordinates.');
    const d=Math.hypot(px-x,py-y);
    const at=list.findIndex(item=>d<item.d);
    if(at<0&&list.length>=count)continue;
    const full=z?Math.hypot(d,z[i]!-z[anchor]!):d;
    list.splice(at<0?list.length:at,0,{slot:i,d,full});
    if(list.length>count)list.pop();
  }
  return list;
}
