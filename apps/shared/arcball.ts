type Vector=[number,number,number];
type Basis=[Vector,Vector,Vector];

// GeoDa's Arcball uses a unit hemisphere inside the viewport ellipse and
// projects beyond it to the equator. Compose the drag with the button-down
// rotation, so the result is independent of event rate and pointer history.
const radians=Math.PI/180;
const dot=([a,b,c]: Vector,[x,y,z]: Vector)=>a*x+b*y+c*z;
const cross: (a: Vector,b: Vector)=>Vector=([a,b,c]: Vector,[x,y,z]: Vector)=>[b*z-c*y,c*x-a*z,a*y-b*x];
function transpose([a,b,c]: Basis): Basis {
  return [[a[0],b[0],c[0]],[a[1],b[1],c[1]],[a[2],b[2],c[2]]];
}

export function cubeBasis(angles: number[],roll=0): Basis {
  const [yaw,pitch]=angles;
  if(yaw===undefined||pitch===undefined)throw Error("Expected yaw and pitch.");
  const a=-yaw*radians,b=-pitch*radians,c=roll*radians;
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cc=Math.cos(c),sc=Math.sin(c);
  // Rz(roll) Rx(-pitch) Ry(-yaw). Zero roll preserves old two-angle projects.
  return [
    [cc*ca-sc*sb*sa,-sc*cb,cc*sa+sc*sb*ca],
    [sc*ca+cc*sb*sa,cc*cb,sc*sa-cc*sb*ca],
    [-cb*sa,sb,cb*ca]
  ];
}
export function screenDelta(angles: number[],roll: number|undefined,dx: number,dy: number){
  const [u,v]=cubeBasis(angles,roll);
  return u.map((n,i)=>n*dx+v[i]!*dy);
}
function sphere(p: number[],w: number,h: number): Vector {
  const [x,y]=p;
  if(x===undefined||y===undefined)throw Error("Expected a screen position.");
  const u=2*x/w-1,v=1-2*y/h,r=Math.hypot(u,v);
  return r>1?[u/r,v/r,0]:[u,v,Math.sqrt(Math.max(0,1-r*r))];
}
export function arcball({angles,roll=0,w,h}: {angles: number[]; roll?: number|undefined; w: number; h: number},from: number[],to: number[]){
  if(from[0]===to[0]&&from[1]===to[1])return {angles,roll};
  const a=sphere(from,w,h),b=sphere(to,w,h),axis=cross(a,b),s=dot(a,b);
  // Unit drag quaternion (cross, dot) rotates each current basis column.
  const rotate=(p: Vector): Vector=>{
    const t=cross(axis,p),u=cross(axis,t);
    const value=(i: 0|1|2)=>p[i]+2*(s*t[i]+u[i]);
    return [value(0),value(1),value(2)];
  };
  const [i,j,k]=transpose(cubeBasis(angles,roll));
  const x=rotate(i),y=rotate(j),z=rotate(k),cp=Math.hypot(x[2],z[2]);
  const pitch=Math.atan2(-y[2],cp);
  // At a pole yaw and roll are coupled. Place the full turn on roll.
  const yaw=cp<1e-10?0:Math.atan2(x[2],z[2]);
  const spin=cp<1e-10?Math.atan2(x[1],x[0]):Math.atan2(-y[0],y[1]);
  return {angles:[yaw/radians,pitch/radians],roll:spin/radians};
}
