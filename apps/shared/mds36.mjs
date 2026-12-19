export const bank2013=['CAPRAT13','Z_13','LIQASS_13','NPL_13','LLP_13','INTR_13','DEPO_13','EQLN_13','SERV_13','EXPE_13'];

// V1 and V2 define the original neighborhood. Keep its IDs fixed through
// rotations to expose how much of the actual separation is hidden in V3.
export function neighborsOf(result,anchor,count){
  const points=result.coordinates;
  const [x,y]=points[anchor];
  const z=result.mds.third;
  const list=[];
  for(let i=0;i<points.length;i++){
    if(i===anchor)continue;
    const d=Math.hypot(points[i][0]-x,points[i][1]-y);
    const at=list.findIndex(item=>d<item.d);
    if(at<0&&list.length>=count)continue;
    const full=z?Math.hypot(d,z[i]-z[anchor]):d;
    list.splice(at<0?list.length:at,0,{slot:i,d,full});
    if(list.length>count)list.pop();
  }
  return list;
}
