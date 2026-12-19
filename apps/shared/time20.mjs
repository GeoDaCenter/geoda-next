// Virtual groups always resolve to a real source column. Row keys, SQL,
// arrows and calculator inputs never depend on the displayed column label.
export function groupOf(time,field){
  return time?.groups.find(g=>g.fields.includes(field));
}

export function groupedFields(columns,time) {
  if(!time)return columns.map(c=>[c,c]);
  const groups=new Map(time.groups.flatMap(g=>g.fields.map(f=>[f,g])));
  const result=[];
  for(const field of columns){
    const group=groups.get(field);
    if(!group)result.push([field,field]);
    else if(group.fields[0]===field)result.push([group.fields[time.index],group.name+' ('+time.labels[time.index]+')']);
  }
  return result;
}

export function groupGrid(columns,time,order){
  if(!time)return {order,names:columns,resolve:i=>i};
  const names=[...columns], indices=new Map();
  for(const group of time.groups){
    const index=columns.indexOf(group.fields[time.index]);
    if(index<0)continue;
    names[index]=group.name+' ('+time.labels[time.index]+')';
    for(const field of group.fields)indices.set(columns.indexOf(field),index);
  }
  const resolve=i=>indices.get(i)??i;
  return {order:[...new Set(order.map(resolve))],names,resolve};
}

export function nextPeriod(index,length,reverse,loop){
  if(length<2)return null;
  const next=index+(reverse?-1:1);
  if(next>=0 && next<length)return next;
  return loop?(next+length)%length:null;
}

export function boxPeriods(length,index,count){
  const n=count?Math.min(count,length):length;
  const start=Math.min(index,length-n);
  return Array.from({length:n},(_,i)=>start+i);
}

export function suggestedGroup(field) {
  return field.replace(/[_\- ]?\d+$/,'') || 'Group';
}

export async function spaceTimeFiles(query,time,selected,active){
  const csv=[],gal=[];
  const slots=Array.from(selected||[]);
  let start=0,total;
  do {
    const batch=await query({model:'time_table',weights:active?'active':undefined,
      options:{time,selected:slots,start,limit:2048}});
    if(!(batch.end>start) || (total && batch.total!==total) || Boolean(batch.gal)!==Boolean(active))
      throw Error('Table or weights changed. Start the export again.');
    csv.push(batch.csv);
    if(batch.gal)gal.push(batch.gal);
    start=batch.end;
    total=batch.total;
  }while(start<total);
  return {total,csv:new Blob(csv,{type:'text/csv;charset=utf-8'}),
    gal:gal.length?new Blob(gal,{type:'text/plain;charset=utf-8'}):null};
}
