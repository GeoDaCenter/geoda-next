import type {DensityHierarchyResult} from './DensityHierarchy.tsx';

export function condensedTreeLayout({branches,parent,exit}: DensityHierarchyResult['hierarchy']){
  const width=Math.max(370,Math.min(900,branches.length*17+85));
  const span=width-114;
  const depth=branches.reduce((max,b)=>Math.max(max,b.death),0)||1;
  const hits:number[][]=branches.map(()=>[]);
  const events=branches.map(()=>new Map<number,number>());
  parent.forEach((owner,slot)=>{
    const departures=events[owner];
    departures.set(exit[slot],(departures.get(exit[slot])??0)+1);
    for(let i=owner;;i=branches[i].parent){
      hits[i].push(slot);
      if(!i)break;
    }
  });

  // Binary splits at the same λ need distinct connector rows, not extra
  // lifetime. Reserve a gap in the axis after each split level. Parallel
  // splits share a row, nested ties use the next row in solver order.
  const rows=new Map<number,number>();
  const rank:number[]=[];
  for(const [i,b] of branches.entries()){
    if(!b.children.length)continue;
    rank[i]=i!==0&&b.birth===b.death?rank[b.parent]+1:0;
    rows.set(b.death,Math.max(rows.get(b.death)??0,rank[i]+1));
  }
  const rowCount=[...rows.values()].reduce((sum,n)=>sum+n,0);
  const step=Math.min(6,42/Math.max(1,rowCount));
  const ticks=Array.from({length:6},(_,j)=>depth*(j/5));
  const positions=new Map<number,number>();
  const gaps:{from:number;to:number}[]=[];
  let offset=12;
  const levels=new Set([...exit,...rows.keys(),...ticks]);
  const height=213-step*rowCount;
  for(const level of [...levels].sort((a,b)=>a-b)){
    const from=offset+height*(level/depth);
    positions.set(level,from);
    const gap=step*(rows.get(level)??0);
    if(gap){
      gaps.push({from,to:from+gap});
      offset+=gap;
    }
  }
  const y=(level:number)=>positions.get(level)!;
  const after=(level:number)=>y(level)+step*(rows.get(level)??0);

  // Each subtree gets room for its initial population and whitespace per
  // leaf. Use one points-to-width scale across all branches and exit bands.
  const leaves=branches.map(()=>1);
  for(let i=branches.length-1;i>=0;i--){
    const {children}=branches[i];
    if(children.length)leaves[i]=children.reduce((sum,j)=>sum+leaves[j],0);
  }
  const scale=span*.52/parent.length;
  const left=[48],room=[span];
  const nodes=branches.map((b,i)=>{
    const childSize=b.children.reduce((sum,j)=>sum+branches[j].size,0);
    const gap=(room[i]-scale*childSize)/leaves[i];
    let start=left[i];
    for(const j of b.children){
      left[j]=start;
      room[j]=scale*branches[j].size+gap*leaves[j];
      start+=room[j];
    }
    const x=left[i]+room[i]/2;
    const birth=i?after(b.birth):12,death=y(b.death);
    const fork=b.children.length?death+step*(rank[i]+.5):death;
    const junction=death-birth<1;
    const top=junction&&b.children.length?fork:birth;
    const bottom=junction?top:death;
    const bands:{from:number;to:number;size:number;width:number}[]=[];
    let size=b.size,from=birth;
    for(const [end,count] of [...events[i]].sort(([a],[b])=>a-b)){
      const to=y(end);
      if(to>from)bands.push({from,to,size,width:size*scale});
      size-=count;
      from=Math.max(from,to);
    }
    if(size&&death>from)bands.push({from,to:death,size,width:size*scale});
    const edge=(side:number)=>bands.flatMap(({from,to,width})=>[[x+side*width/2,from],[x+side*width/2,to]]);
    const contour=[...edge(-1),...edge(1).reverse()].join(' ');
    return {x,top,bottom,fork,junction,bands,contour,slots:hits[i]};
  });
  return {width,ticks:ticks.map(value=>({value,y:y(value)})),gaps,nodes};
}
