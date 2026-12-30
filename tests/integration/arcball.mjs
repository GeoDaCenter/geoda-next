import {strict as assert} from 'node:assert';
import {arcball,cubeBasis,screenDelta} from '../../apps/shared/arcball.ts';
import {cubeFrame,project} from '../../apps/shared/multivariate-scenes.ts';
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' vs '+b);
const w=800,h=560;
const center=[400,280],pole=[400,280*(1-Math.SQRT1_2)];
const normal={angles:[0,0],w,h};
const vertical=arcball(normal,center,pole);
near(vertical.angles[1],90);
const edge=arcball(normal,[800,280],[800,0]);
near(edge.roll,90);
const step=screenDelta([0,0],edge.roll,1,0);
step.forEach((n,i)=>near(n,[0,-1,0][i]));
let n=0;
for(const pitch of [-90,-89,0,37,90])for(const yaw of [-114,0,71])for(const roll of [-180,-55,0,90,155]){
  const start={w,h,angles:[yaw,pitch],roll};
  const a=[91,118],b=[703,75];
  const temp=arcball(start,a,b);
  const end=arcball({w,h,...temp},b,a);
  const basis=cubeBasis(start.angles,roll).flat();
  cubeBasis(end.angles,end.roll).flat().forEach((v,i)=>near(v,basis[i]));
  const frame=cubeFrame(w,h,start.angles,roll);
  for(let i=0;i<8;i++){
    const [x,y]=project([1,2,4].map(bit=>(i&bit)?.5:-.5),frame);
    assert(x>=17.99&&x<=w-17.99&&y>=17.99&&y<=h-17.99);
  }
  n++;
}
console.log('PASS pole, equator, inverse drags and fitted corners',n);
