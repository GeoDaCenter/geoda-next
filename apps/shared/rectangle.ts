type Coordinates = readonly number[];
type Point = [number,number];
type Box = [number,number,number,number];
function isBox(box: Coordinates|null|undefined): box is Box {
  return !!box && box.length===4;
}

function point(p: Coordinates): asserts p is Point {
  if(p.length!==2)throw Error('Expected a pair of plot coordinates.');
}

type PointerKeys = Pick<PointerEvent,'pointerId'> & Partial<Pick<PointerEvent,'altKey'|'metaKey'|'ctrlKey'|'shiftKey'>>;

// Positions are local to the plot. Derive every preview from the start
// position, so skipped pointer events never change the size of the brush.
export function bounds(a: Coordinates, b: Coordinates): Box {
  point(a);point(b);
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}
// Circle and line endpoints are directed. Match BrushShape::movable in
// logical pixels. The workspace uses Rust; SVG studies use containsCenter.
export function inside(box: Coordinates|null|undefined, p: Coordinates, shape='rectangle') {
  if (!isBox(box)) return false;
  point(p);
  const [x,y]=p;
  const [a,b,c,d]=box;
  const u=x-a, v=y-b, dx=c-a, dy=d-b, squaredLength=dx*dx+dy*dy;
  if (shape==='circle') return u*u+v*v<=squaredLength;
  if (shape==='line') {
    const t=squaredLength?Math.max(0,Math.min(1,(u*dx+v*dy)/squaredLength)):0;
    return Math.hypot(u-t*dx,v-t*dy)<=5;
  }
  return x>=a && x<=c && y>=b && y<=d;
}

// Like brush17::Region::contains, a line uses the bounding rectangle
// and a 3-unit tolerance. Its 5-unit drag handle is intentionally wider.
export function containsCenter(box: Coordinates|null|undefined, p: Coordinates|null|undefined, shape='rectangle') {
  if(!isBox(box)||!p)return false;
  point(p);
  if(shape!=='line')return inside(box,p,shape);
  const [a,b,c,d]=box,[x,y]=p;
  return x>=Math.min(a,c)&&x<=Math.max(a,c)&&y>=Math.min(b,d)&&y<=Math.max(b,d)
    && Math.abs((x-a)*(d-b)-(y-b)*(c-a))<=3*Math.hypot(c-a,d-b);
}

export function outline([x,y,u,v]: Box,shape='rectangle') {
  const w=u-x,h=v-y;
  if(shape==='circle') {
    const r=Math.hypot(w,h);
    return {left:x-r+'px',top:y-r+'px',width:2*r+'px',height:2*r+'px'};
  }
  if(shape==='line') return {left:x+'px',top:y-1+'px',width:Math.hypot(w,h)+'px',height:'2px',
    transform:'rotate('+Math.atan2(h,w)+'rad)'};
  return {left:x+'px',top:y+'px',width:w+'px',height:h+'px'};
}

export function arm(e: PointerKeys, p: number[], prior?: number[]|null, shape='rectangle') {
  point(p);
  const moving = inside(prior, p, shape);
  const mode = moving
    ? 'replace'
    : e.altKey
    ? 'subtract'
    : e.metaKey || e.ctrlKey
    ? 'toggle'
    : e.shiftKey
    ? 'add'
    : 'replace';
  return { id: e.pointerId, anchor: p, prior, moving, mode, moved: false, shape };
}

export function advance(g: ReturnType<typeof arm>, p: number[]): Box {
  point(p);
  const [x, y] = g.anchor,
    dx = p[0] - x,
    dy = p[1] - y;
  if (g.moving && isBox(g.prior)) {
    const [a, b, c, d] = g.prior;
    g.moved ||= Math.abs(dx) + Math.abs(dy) > 2;
    return [a + dx, b + dy, c + dx, d + dy];
  }
  g.moved ||= Math.abs(dx) + Math.abs(dy) > 2;
  return g.shape==='rectangle' ? bounds(g.anchor, p) : [x,y,p[0],p[1]];
}
