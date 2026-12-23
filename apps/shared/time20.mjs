// Empty names represent classic time placeholders, never source columns. Row keys, SQL,
// arrows and calculator inputs never depend on the displayed column label.
import {timedLisaKinds} from './view-state.cjs';
export function groupOf(time,field){
  return field?time?.groups.find(g=>g.fields.includes(field)):undefined;
}


// Local Moran and its conditioning axes follow the player independently.
// Keep physical field names in projects, calculations and tool results.
export function lisaPeriods(time,kind,fields,options){
  const moving=fields&&!options.compareKind&&(timedLisaKinds.includes(kind)||kind==='gearyMulti');
  const flags=kind==='gearyMulti'?options.syncFields:[options.sync,options.syncSecond];
  const next=moving?parallelPeriods(time,fields,flags):null;
  const missingPeriods=next?.missingPeriods.slice()??[];
  // Conditioning axes have separate clocks. A gap on one must not
  // substitute a placeholder or stop the other axis from advancing.
  function follow(axis,name,sync){
    const group=sync!==false&&groupOf(time,name);
    if(!group)return name;
    const value=group.fields[time.index];
    if(!value)missingPeriods.push({axis,period:time.index});
    return value||name;
  }
  return {
    fields:next?.fields??fields,
    horizontalField:follow('X',options.horizontalField,options.syncX),
    verticalField:follow('Y',options.verticalField,options.syncY),
    missingPeriods,conflicts:next?.conflicts??[]
  };
}

export function periodLabel(time,field){
  const group=groupOf(time,field);
  return group?group.name+' ('+time.labels[group.fields.indexOf(field)]+')':field;
}

// Matrix-style pickers expose every observed period, independent of the player.
export function expandedColumns(columns,time){
  if(!time?.groups.length)return columns;
  const remaining=new Set(columns),ordered=[];
  for(const column of columns){
    if(!remaining.has(column))continue;
    for(const field of groupOf(time,column)?.fields??[column])
      if(field&&remaining.delete(field))ordered.push(field);
  }
  return ordered;
}

export function groupedFields(columns,time) {
  if(!time)return columns.map(c=>[c,c]);
  const groups=new Map(time.groups.flatMap(g=>g.fields.map(f=>[f,g])));
  const result=[];
  for(const field of columns){
    const group=groups.get(field);
    if(!group)result.push([field,field]);
    else if(group.fields.find(Boolean)===field && group.fields[time.index])result.push([group.fields[time.index],group.name+' ('+time.labels[time.index]+')']);
  }
  return result;
}

// Views with a local period chooser can use this list. A blank at the current period
// must not make an entire series disappear from the variable list.
export const availablePeriods=group=>group?.fields.flatMap((f,i)=>f?[i]:[])??[];

export function periodColumns(columns,time,period){
  const groups=new Map(time?.groups.flatMap(g=>g.fields.filter(Boolean).map(f=>[f,g])));
  const seen=new Set(),options=[];
  for(const field of columns){
    const group=groups.get(field);
    if(!group)options.push([field,field]);
    else if(!seen.has(group)){
      seen.add(group);
      const current=group.fields[period];
      options.push([current||field,current?group.name:group.name+' ('+time.labels[group.fields.indexOf(field)]+')']);
    }
  }
  return options;
}

export function groupGrid(columns,time,order){
  const missing=new Set();
  if(!time)return {order,names:columns,missing,resolve:i=>i};
  const names=[...columns], indices=new Map();
  for(const group of time.groups){
    const active=group.fields[time.index];
    const index=columns.indexOf(active||group.fields.find(Boolean));
    if(index<0)continue;
    if(!active)missing.add(index);
    names[index]=group.name+' ('+time.labels[time.index]+')';
    for(const field of group.fields)if(field)indices.set(columns.indexOf(field),index);
  }
  const resolve=i=>indices.get(i)??i;
  return {order:[...new Set(order.map(resolve))],names,missing,resolve};
}

// TimeChooserDlg uses an integer, quadratic 0–100 slider.
// Open a compact clock above the grouping editor. On a short screen
// keep both title bars in reach and leave the player in front.
export function timeWindowBounds(width,height,top=88){
  const clockWidth=Math.min(width-8,540),editorWidth=Math.min(width-8,960);
  const playerY=Math.max(0,Math.min(top,height-684));
  const editorY=Math.max(0,Math.min(playerY+236,height-444));
  return {
    timePlayer:{x:Math.round((width-clockWidth)/2),y:playerY,width:clockWidth,height:228},
    timeEditor:{x:Math.round((width-editorWidth)/2),y:editorY,width:editorWidth,height:Math.min(680,height-editorY-4)}
  };
}

export function periodDelay(speed){
  return 200+28*Math.floor((100-speed)**2/100);
}
// Play and both single-step buttons wrap immediately. Only later timer
// ticks honor Loop, stopping on the last frame in the chosen direction.
export function playbackStep(index,length,reverse,loop,first){
  const target=nextPeriod(index,length,reverse,first||loop);
  const last=reverse?0:length-1;
  return {target,stop:target==null||(!first&&!loop&&target===last)};
}

export function nextPeriod(index,length,reverse,loop){
  if(length<2)return null;
  const next=index+(reverse?-1:1);
  if(next>=0 && next<length)return next;
  return loop?(next+length)%length:null;
}

// The first synchronized axis is the reference. Clamp it to the periods
// where every lagged axis exists (VarTools / ScatterNewPlotView).
export function scatterPeriods(time,names,{syncX,syncY}){
  const groups=names.map(f=>groupOf(time,f));
  const positions=groups.map((g,i)=>g?.fields.indexOf(names[i]));
  const paired=!!(groups[0]&&groups[1]&&syncX&&syncY);
  const lag=paired?positions[1]-positions[0]:0;
  const start=Math.max(0,-lag),end=(time?.labels.length??1)-1-Math.max(0,lag);
  const index=Math.max(start,Math.min(end,time?.index??0));
  const missing=groups.map((g,i)=>{
    const target=index+(i?lag:0);
    return g&&(i?syncY:syncX)&&!g.fields[target]?target:null;
  });
  // Do not move just one side of a lagged pair through a placeholder.
  const hold=missing.some(p=>p!==null);
  const valid=Array.from({length:end-start+1},(_,i)=>start+i).filter(j=>
    !paired||groups[0].fields[j]&&groups[1].fields[j+lag]);
  return groups.map((g,i)=>{
    const offset=i?lag:0;
    return {
      field:!hold&&g&&(i?syncY:syncX)?g.fields[index+offset]:names[i],
      label:g?g.name+' ('+time.labels[positions[i]]+')':names[i],
      missing:missing[i],
      range:g&&valid.map(j=>g.fields[j+offset]).filter(Boolean)
    };
  });
}

// One slot per visual role, even if size and color use the same field.
// Clamp the shared shift before looking up columns. A placeholder freezes
// all following roles together, so the next step preserves the same lags.
export function plotPeriods(time,fields,syncFields){
  const groups=fields.map(f=>groupOf(time,f));
  const positions=groups.map((g,i)=>g&&syncFields?.[i]!==false?g.fields.indexOf(fields[i]):null);
  const active=positions.filter(p=>p!==null);
  const start=active.length?-Math.min(...active):0;
  const end=active.length?time.labels.length-1-Math.max(...active):0;
  const delta=active.length?Math.max(start,Math.min(end,time.index-active[0])):0;
  const valid=[];
  for(let j=start;j<=end;j++){
    if(positions.every((p,i)=>p===null||groups[i].fields[p+j]))valid.push(j);
  }
  const missingPeriods=positions.flatMap((p,i)=>p!==null&&!groups[i].fields[p+delta]?[{slot:i,period:p+delta}]:[]);
  return {
    fields:positions.map((p,i)=>p===null||missingPeriods.length?fields[i]:groups[i].fields[p+delta]),
    ranges:groups.map((g,i)=>!g?null:positions[i]===null?g.fields.filter(Boolean):valid.map(j=>g.fields[positions[i]+j])),
    axisLabels:fields.map(f=>periodLabel(time,f)),
    missingPeriods
  };
}

// PCP axes must remain unique, even when a moving axis reaches a
// period already displayed by a pinned axis.
export function parallelPeriods(time,fields,flags){
  const result=plotPeriods(time,fields,flags);
  const duplicates=result.fields.filter((f,i,a)=>a.indexOf(f)!==i);
  if(duplicates.length){
    result.fields=fields;
    result.conflicts=duplicates;
  }
  return result;
}

// The lag between the two clocks is part of the Moran analysis. A
// differential plot always compares its explicitly selected periods.
export function moranPeriods(time,kind,fields,options){
  if(kind==='moranDiff'||!fields.some(f=>groupOf(time,f)))return null;
  return parallelPeriods(time,fields,[options.sync,options.syncSecond]);
}

export function periodLimits(ranges,columns,scale){
  return ranges.map((fields,i)=>{
    if(!scale[i]||!fields)return null;
    let lo=Infinity,hi=-Infinity;
    for(const field of fields)for(const v of columns[field]??[]){
      if(Number.isFinite(v)){lo=Math.min(lo,v);hi=Math.max(hi,v)}
    }
    return Number.isFinite(lo)?[lo,hi]:null;
  });
}

export function missingAxes(axes){
  return axes.flatMap((a,i)=>a.missing==null?[]:[{axis:i?'Y':'X',period:a.missing}]);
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
