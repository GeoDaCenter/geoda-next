import {WindowFrame} from './WindowFrame.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {TimeBox20} from './TimeBox20.jsx';
import {groupOf,groupedFields} from './time20.mjs';
import {schemes} from './colocation.cjs';
import { Plot, style } from './Explore.jsx';

const distributionStyle = `
.d19{position:relative;overflow:auto}
.d19 .xp-area{background:var(--d19-bg)}
.d19 .xp-controls button,.d19 .xp-controls select{max-width:154px}
.d19 .xp-row{gap:7px 10px}
.d19 .xp-foot{flex-wrap:wrap;gap:6px 10px}
.d19 .xp-foot button{margin:0;max-width:none}
.d19 .xp-foot button:last-child{margin-left:auto}
.d19 .xp-foot b{color:#163e61;font-weight:600}
.d19 .d19-modal{position:absolute;inset:0;background:#142c4429;display:grid;place-items:center;z-index:5}
.d19 .d19-modal form{display:grid;gap:12px;padding:17px;min-width:min(295px,95%);max-width:95%;max-height:96%;
 overflow:auto;background:white;box-shadow:0 9px 30px #08203932;border-radius:12px;border:1px solid #bccdda}
.d19 .d19-modal strong{font-size:15px}
.d19 .d19-modal select,.d19 .d19-modal input{max-width:none;padding:5px;font-size:13px}
.d19 .d19-modal form>div{display:flex;gap:7px;justify-content:flex-end}
.d19 .d19-modal form button[type=submit]{background:#05756e;color:white;border-color:#05756e;min-width:65px}
.d19 .d19-data{overflow:auto;max-height:140px;flex-shrink:0;border-top:1px solid #dae5ec}
.d19 .d19-data table{width:100%;font:12px system-ui;font-variant-numeric:tabular-nums;text-align:right;
 border-spacing:0;white-space:nowrap}
.d19 .d19-data td,.d19 .d19-data th{padding:3px 10px;border-bottom:1px solid #edf2f5;text-align:right}
.d19 .d19-columns table{table-layout:fixed}
.d19 .d19-columns td,.d19 .d19-columns th{padding:1px 2px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.d19 .d19-data.d19-columns th{font-size:10px;position:sticky;left:0;text-align:right}
.d19 .d19-data.d19-columns button{width:100%;text-align:center;margin:0;padding:0 2px;border:0;border-radius:0;border-top:4px solid;overflow:hidden;text-overflow:ellipsis}
.d19 .d19-columns td[data-linked=true],.d19 .d19-data tr[data-linked=true]{background:#fff1e4}
.d19 .d19-data th{position:sticky;top:0;background:#f3f8fb;z-index:1;color:#3f617e}
.d19 .d19-data button{display:block;margin-left:auto;min-height:19px;text-align:right;max-width:none;
 padding:1px 4px;border:1px solid transparent;background:transparent;color:#086a76}
.d19 .d19-data button:hover{background:#e3f2f4}
.d19 .d19-data td i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px}
.d19 .d114{max-height:210px}
.d19 .d114>div{display:flex;align-items:center;gap:9px;flex-wrap:wrap;padding:5px 12px;font-size:12px}
.d19 .d114>div button{margin-left:0;border:1px solid #c7dce3;background:#f2f9fb}
.d19 .d114 tbody th{position:static}
.d19 .d114 td button{width:100%;font-variant-numeric:tabular-nums}
.d19 .d114 button:disabled{opacity:.5}
.d19[data-status=false] .xp-caption{display:none}
.d19 .d19-alert{font-size:12px;padding:6px 15px;color:#8a301a;background:#fff1ec}
`;

function mode(e) {
  return e.altKey ? 'subtract' : e.ctrlKey || e.metaKey ? 'toggle' : e.shiftKey ? 'add' : 'replace';
}

function LinkedMap130({theme,counts}){
  const total=theme.legend.reduce((sum,r)=>sum+r.count,0);
  const n=counts.reduce((a,b)=>a+b,0);
  const pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—';
  return <div className="d19-data" data-summary130={n} style={{maxHeight:175}}>
    <table aria-label="Selected distribution across map classes">
      <thead><tr>
        <th>Map · {theme.field}</th><th>All</th><th>Selected</th><th>Expected</th>
        <th>Share of all</th><th>Share of selection</th>
      </tr></thead>
      <tbody>{theme.legend.map(({count,label,color},i)=>{
        const value=counts[i];
        return <tr key={i} data-map130={i} data-active={value} data-count={count}>
          <td style={{textAlign:'left'}}><i style={{background:color}}/>{label}</td>
          <td>{count}</td><td>{value}</td>
          <td data-expected130>{total?(count*n/total).toFixed(2):'—'}</td>
          {[[count,total,color],[value,n,'#e97c30']].map(([v,d,ink],k)=>
            <td key={k} style={{background:'linear-gradient(to right, '+ink+'33 '+(d?100*v/d:0)+'%, transparent 0)'}}>
              {pct(v,d)}
            </td>)}
        </tr>;
      })}</tbody>
      <tfoot><tr><th>Total</th><td>{total}</td><td>{n}</td><td colSpan={3}>Expected counts assume proportional selection</td></tr></tfoot>
    </table>
  </div>;
}

function ClassificationComparison({result,base,selected,onSelect}){
  const pair=useMemo(()=>{
    const groups=new Map();
    for(const [i,bin] of base.bins.entries())for(const id of bin.slots)groups.set(id,i);
    const cells=base.bins.map(()=>result.bins.map(()=>[]));
    const directions=[[],[],[]];
    for(const [j,bin] of result.bins.entries())for(const id of bin.slots){
      if(!groups.has(id))continue;
      const i=groups.get(id);
      cells[i][j].push(id);
      directions[1+Math.sign(j-i)].push(id);
    }
    return {cells,directions};
  },[base,result]);
  const marked=new Set(selected);
  const count=slots=>slots.reduce((n,k)=>n+Number(marked.has(k)),0);
  return <div className="d19-data d114">
    <div>
      <b>{base.field} ↓ / {result.field} →</b>
      {pair.directions.map((slots,i)=><button key={i} type="button" disabled={!slots.length}
        onClick={e=>onSelect(slots,mode(e))} data-direction114={i}>
        {['Lower','Same class','Higher'][i]} · {slots.length}</button>)}
      <span>Complete pairs · {pair.directions.reduce((s,v)=>s+v.length,0)}</span>
    </div>
    <table aria-label="Compare custom classes">
      <thead><tr><th scope="col">Map / Histogram</th>
        {result.bins.map((bin,j)=><th scope="col" key={j}>{bin.label||j+1}</th>)}
      </tr></thead>
      <tbody>{pair.cells.map((row,i)=><tr key={i}>
        <th scope="row">{base.bins[i].label||i+1}</th>
        {row.map((slots,j)=>{
          const linked=count(slots);
          return <td key={j} style={{background:linked?'#fff0df':i===j?'#e2f2f0':undefined}}>
            <button disabled={!slots.length} aria-label={'Map class '+(i+1)+', histogram class '+(j+1)+', '+linked+' selected of '+slots.length}
              data-cell114={i+'-'+j} data-linked={linked} data-total={slots.length}
              onClick={e=>onSelect(slots,mode(e))}>
              {linked>0&&<b style={{color:'#bc4a12'}}>{linked} / </b>}{slots.length}
            </button>
          </td>;
        })}
      </tr>)}</tbody>
    </table>
  </div>;
}

// Vol. I Fig. 7.5. Keep each column directly below its bar when space
// permits. In narrow views the row labels stay pinned while scrolling.
function BinColumns({bins,digits,selected,onSelect,axes,unique}){
  const set=new Set(selected);
  const linked=bins.map(b=>b.slots.reduce((n,s)=>n+Number(set.has(s)),0));
  const rows=[
    [unique?'Value':'From',b=>b.label??b.lo.toFixed(digits)],
    ...(!unique&&!bins.some(b=>b.label)?[['To',b=>b.hi.toFixed(digits)]]:[]),
    ['# Obs.',b=>b.count],['% total',b=>b.percent.toFixed(digits)],
    ['SD from μ',b=>b.sdDistance.toFixed(digits)],['Selected',(_,i)=>linked[i]]
  ];
  return <div className="d19-data d19-columns" style={{paddingRight:axes?24:12}}>
    <table aria-label="Histogram statistics by column" style={{minWidth:63+bins.length*(45+digits*5)}}>
      <colgroup><col style={{width:63}}/>{bins.map((_,i)=><col key={i}/>)}</colgroup>
      <tbody>{rows.map(([name,read],row)=><tr key={name}>
        <th scope="row">{name}</th>
        {bins.map((b,i)=><td key={i} data-linked={linked[i]>0} title={String(read(b,i))}>
          {row===0?<button data-bin-column={i+1} disabled={!b.count} style={{borderTopColor:b.color}}
            aria-label={'Select bin '+(i+1)+', '+linked[i]+' selected of '+b.count}
            onClick={e=>onSelect(b.slots,mode(e))}>{read(b,i)}</button>:read(b,i)}
        </td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function IntervalTable({bins, digits, selected, onSelect, markColor, unique}) {
  const set = new Set(selected);
  return <div className="d19-data">
    <table aria-label="Histogram statistics">
      <thead><tr>
        <th>Bin</th><th>{unique ? 'Value' : 'Interval'}</th><th># Obs.</th><th>% of total</th>
        <th title="Signed distance to the mean in sample standard deviations">SD from mean</th><th>Selected</th>
        <th title="Selected in this bin divided by the total number selected">% of selected</th>
        <th title="Expected count if the selection followed the overall distribution">Expected</th>
      </tr></thead>
      <tbody>{bins.map(({count, slots, lo, hi, label, color, percent, sdDistance}, i) => {
        const linked = slots.reduce((sum,j) => sum + Number(set.has(j)), 0);
        const text = label || (unique ? String(lo) : '[' + lo.toFixed(digits) + ', ' + hi.toFixed(digits) + (i === bins.length - 1 ? ']' : ')'));
        return <tr key={i} data-bin={i} data-linked={linked > 0} data-active={linked} data-count={count}>
          <td>{i + 1}</td>
          <td><button disabled={!count} onClick={e=>onSelect(slots,mode(e))}>
            <i style={{background:color || markColor}}/>{text}</button></td>
          <td>{count}</td><td>{percent.toFixed(digits)}%</td><td>{sdDistance.toFixed(digits)}</td><td>{linked}</td>
          <td data-share68="">{set.size?(100*linked/set.size).toFixed(digits)+'%':'—'}</td>
          <td data-expected68="">{set.size?(percent*set.size/100).toFixed(digits):'—'}</td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

function Precision({label, value, onChange}) {
  return <label>{label}
    <select aria-label={label} value={value} onChange={e=>onChange(+e.target.value)}>
      {Array.from({length:10}, (_,i) => <option key={i}>{i}</option>)}
    </select>
  </label>;
}

export function Distribution19({ view, record, kind, data, selected=[], onSelect, onPreview, onCancel, onClose, onStatistics, run, time, mapTheme, mapCounts, profiles=[] }) {
  const histogram = kind === 'HISTOGRAM';
  const columns = Object.keys(data.columns);
  const restored=view && columns.includes(view.fields[0]);
  const [source, choose] = useState(() => restored?view.fields[0]:columns.includes(data.x) ? data.x : columns[0]);
  const [sync,follow] = useState(view?.options.sync??true), [manual,seek] = useState(view?.options.manual??0);
  const [fixed,lock] = useState(view?.options.fixed??true), [count,showPeriods] = useState(view?.options.count<time?.labels.length?view.options.count:0);
  const group = groupOf(time,source);
  const index = group ? Math.min(sync?time.index:manual,time.labels.length-1) : 0;
  const field = group ? group.fields[index] : source;
  const dynamic = !histogram && Boolean(group);
  const [hinge, changeHinge] = useState(view?.options.hinge??1.5);
  const [method, classify] = useState(view?.options.method??'histogram');
  const [intervals, setIntervals] = useState(Math.min(view?.options.intervals??7, data.keys.length));
  const [panel, show] = useState(restored?'':'variable');
  const saved=view?.options??{};
  const [showStats, stats] = useState(saved.showStats??!histogram);
  const [status, showStatus] = useState(saved.status??true), [axes, showAxes] = useState(saved.showAxes??true);
  const [digits, precision] = useState(saved.displayDigits??(histogram?3:2)), [axisDigits, axisPrecision] = useState(saved.axisDigits??1);
  const [markColor, marks] = useState(saved.markColor??'#2c74b0'), [background, fill] = useState(saved.background??'#ffffff');
  const [binColumns, arrange] = useState(saved.binColumns??false);
  const [multicolor, colorBins] = useState(saved.multicolor??true);
  const [error, warn] = useState('');
  const [response, setResponse] = useState();
  const exportPlot = useRef();
  const queue = useRef(Promise.resolve()), submit = useRef(run);
  submit.current = run;
  // Electron sends a new theme object on every selection. Only changing
  // the actual profile should invalidate the histogram or a retained brush.
  const profile = JSON.stringify(profiles.find(p=>'custom:'+p.title === method));
  const active = method.startsWith('custom:') && !profile ? 'histogram' : method;
  const [mapStats,showMap]=useState(false);
  const [operation,brush]=useState('replace');
  const apply=(slots,mode='replace')=>onSelect(slots,mode==='replace'?operation:mode);
  const liveMap=histogram&&mapCounts?.length>0&&mapTheme?.legend?.length===mapCounts.length;
  const [compare,compareMap]=useState(false);
  const compatible=histogram&&profile&&mapTheme?.method===active&&mapTheme.field!==field&&columns.includes(mapTheme.field);
  const baseField=compatible&&compare?mapTheme.field:null;
  const request = useMemo(() => {
    if (!field || dynamic) return null;
    const options = { field };
    if (!histogram) options.method = 'box';
    else if (active === 'histogram') Object.assign(options,{method:active, bins:intervals});
    else if (active === 'unique') options.method = active;
    else Object.assign(options,{method:'custom',definition:JSON.parse(profile)});
    return {model:'distribution', options,baseField};
  }, [field,histogram,active,intervals,profile,dynamic,baseField]);

  useEffect(() => {
    if (!request) return;
    let obsolete = false;
    queue.current = queue.current.then(async () => {
      if (obsolete) return;
      try {
        const {model,options,baseField}=request;
        const result = await submit.current({model,options});
        const base=baseField&&!obsolete?await submit.current({model,options:{...options,field:baseField}}):null;
        if (!obsolete) setResponse({request,result,base});
      } catch (e) {
        if (!obsolete) setResponse({ request, error:e.message });
      }
    });
    return () => { obsolete = true; };
  }, [request]);

  const current = response?.request === request;
  const result = useMemo(()=>{
    const r=response?.result;
    if(dynamic||!r||!histogram)return dynamic?null:r;
    const colors=schemes.unique.colors;
    return {...r,bins:r.bins.map((b,i)=>({...b,color:b.color||(multicolor?colors[i%colors.length]:markColor)}))};
  },[dynamic,response,histogram,multicolor,markColor]);
  useEffect(()=>{
    if(!source||panel==='variable')return;
    const settings={hinge,sync,manual,fixed,count,showStats,status,showAxes:axes,displayDigits:digits,axisDigits,markColor,background};
    if(dynamic)return void record?.([field],settings);
    if(!current||!result)return void record?.(null,null);
    if(!histogram){
      const {lower,upper,lowerSlots,upperSlots}=hinge===1.5?result.box15:result.box30;
      const summary={...result.summary,lower,upper,legend:[
        {category:1,label:'Lower outliers',count:lowerSlots.length},
        {category:2,label:'Inside fences',count:result.summary.n-lowerSlots.length-upperSlots.length},
        {category:3,label:'Upper outliers',count:upperSlots.length}
      ]};
      if(data.keys.length<=1000){
        const values=data.columns[field];
        const categories=Array.from(values,x=>Number.isFinite(x)?2:null);
        lowerSlots.forEach(i=>{categories[i]=1;});
        upperSlots.forEach(i=>{categories[i]=3;});
        summary.outputs={keys:data.keys,values,categories,categoryCount:3};
      }
      record?.([field],settings,summary);
      return;
    }
    const bins=result.bins.map(({slots,...bin},i)=>({...bin,category:i+1}));
    const summary={...result.summary,bins};
    if(data.keys.length<=1000){
      // Use the exact Rust membership, including custom boundaries and gaps.
      const categories=Array(data.keys.length).fill(null);
      result.bins.forEach((b,i)=>b.slots.forEach(j=>{categories[j]=i+1;}));
      summary.outputs={keys:data.keys,values:data.columns[field],categories,categoryCount:bins.length};
    }
    record?.([field],{...settings,method:active,intervals,binColumns,multicolor},summary);
  },[field,hinge,active,intervals,panel,sync,manual,fixed,count,showStats,status,axes,digits,axisDigits,
     markColor,background,binColumns,multicolor,current,result]);
  const options = useMemo(() => {
    if (!result) return null;
    const box = histogram ? null : {...result.summary,...(hinge===1.5 ? result.box15 : result.box30)};
    return { kind, columns:data.columns, names:[result.field], distribution:result, box, hinge, showStats,
      axes, markColor, digits, axisDigits, multicolor, unique:response.request.options.method==='unique' };
  }, [kind,histogram,result,response,data.columns,hinge,showStats,axes,markColor,digits,axisDigits,multicolor]);
  useEffect(() => {
    if (!options || !current || !onStatistics) return;
    const {min,q1,median,q3,max} = result.summary;
    const values = histogram ? result.bins.map(b=>b.count) : [min,q1,median,q3,max];
    onStatistics({kind, names:options.names, values, hinge, method:active, summary:result.summary});
  }, [options,current,onStatistics]);

  function changeField(value) {
    const chosen=time?.groups.find(g=>g.name===value);
    choose(chosen?.fields[0]||value);
    follow(true);
    showPeriods(0);
    show('');
  }
  async function command(name) {
    show('');
    warn('');
    try {
      if (name==='saveSelection') {
        await queue.current;
        return await run({model:'plot_selection'});
      }
      const image = exportPlot.current(background);
      if (name==='copy') {
        if (!navigator.clipboard?.write || !window.ClipboardItem) throw Error('Clipboard unavailable. Use Save Image As.');
        await navigator.clipboard.write([new ClipboardItem({'image/png':image})]);
      } else {
        const url = URL.createObjectURL(await image);
        const a = document.createElement('a');
        a.download = (histogram?'Histogram':'Box Plot')+' - '+field+'.png';
        a.href = url;
        a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
      }
    } catch(e) { warn(e.message); }
  }
  const unique = active==='unique';
  const available = Math.min(200,data.keys.length);
  const choices = groupedFields(columns,time).map(([key,label])=>{
    const owner = groupOf(time,key);
    return <option key={key} value={owner?.name||key}>{owner?.name||label}</option>;
  });
  const timeOptions=group && <>
    <label>Time<select aria-label="Time period" value={index} onChange={e=>{follow(false);seek(+e.target.value);}}>
      {time.labels.map((t,i)=><option key={i} value={i}>{t}</option>)}
    </select></label>
    <label><input type="checkbox" checked={sync} onChange={()=>{seek(index);follow(!sync);}}/>Synchronize with Time Player</label>
    {dynamic && <>
      <label>Number of Box Plots
        <select aria-label="Number of Box Plots" value={count} onChange={e=>showPeriods(+e.target.value)}>
          <option value={0}>All</option>
          {time.labels.slice(1).map((_,i)=><option key={i} value={i+1}>{i+1}</option>)}
        </select>
      </label>
      <label><input type="checkbox" checked={fixed} onChange={()=>lock(!fixed)}/>Fixed scale over time</label>
    </>}
  </>;
  const summary = result?.summary, box = options?.box;
  const toggle = () => classify(unique ? 'histogram' : 'unique');
  const classification = <select aria-label="Histogram Classification" value={active} onChange={e=>classify(e.target.value)}>
    <option value="histogram">Equal Intervals</option>
    <option value="unique">Unique Values</option>
    {profiles.map(p=><option key={p.title} value={'custom:'+p.title}>{p.title}</option>)}
  </select>;

  const intervalsAction=histogram&&(<button data-choose-intervals onClick={()=>show('intervals')}>Choose Intervals{active==='histogram'?' · '+intervals:'…'}</button>);
  return <WindowFrame heading={(histogram?'Histogram':'Box Plot')+' · '+field}
    count={selected.length} onClose={onClose} locked={!!panel} optionProps={{'data-distribution-options':''}}
    shortcuts={<>
      {histogram?intervalsAction:<label>Hinge
          <select aria-label="Hinge" value={hinge} onChange={e=>changeHinge(+e.target.value)}>
            <option value="1.5">1.5</option><option value="3">3.0</option>
          </select>
      </label>}
    </>}
    actions={<>
        <button onClick={()=>show('variable')}>Variable Settings…</button>
      {intervalsAction}
      <hr/>
    </>}
    pages={{
      Data:<>
        <label>Variable
          <select aria-label="Variable" data-field="0" value={group?.name||field} onChange={e=>changeField(e.target.value)}>{choices}</select>
        </label>
        {timeOptions}
      </>,
      'Histogram Classification':histogram&&<>
        {classification}
      {histogram && <label><input type="checkbox" checked={unique} onChange={toggle} />Set as Unique Value</label>}
      </>,
      Hinge:!histogram&&<>
        {[1.5,3].map(value=><button key={value} data-hinge={value} aria-pressed={hinge===value}
          onClick={()=>{changeHinge(value);show('');}}>{value.toFixed(1)}</button>)}
      </>,
      'Bin Selection':histogram&&<>
          <select aria-label="Bin selection" value={operation} onChange={e=>brush(e.target.value)}>
            <option value="replace">New selection</option><option value="add">Add to selection</option>
            <option value="subtract">Remove from selection</option><option value="toggle">Toggle selection</option>
          </select>
      </>,
      View:<>
      <label><input type="checkbox" checked={showStats&&!baseField&&!mapStats} onChange={()=>{stats(baseField||mapStats?true:!showStats);compareMap(false);showMap(false);}} />Display Statistics</label>
      {histogram&&<label><input type="checkbox" checked={binColumns} onChange={()=>{
        arrange(!binColumns);stats(true);compareMap(false);showMap(false);
      }}/>Statistics below bars</label>}
      <label><input type="checkbox" checked={axes} onChange={()=>showAxes(!axes)} />{histogram?'Show Axes':'Show Vertical Axis'}</label>
      <label><input type="checkbox" checked={status} onChange={()=>showStatus(!status)} />Show Status Bar</label>
      <Precision label="Set Display Precision" value={digits} onChange={precision}/>
      <Precision label="Set Display Precision on Axes" value={axisDigits} onChange={axisPrecision}/>
          {liveMap&&<button data-map-summary130 aria-pressed={mapStats} onClick={()=>{showMap(!mapStats);compareMap(false);}}>Map distribution</button>}
          {compatible&&<button data-compare114 aria-pressed={compare} onClick={()=>{compareMap(!compare);showMap(false);}}>Compare with map</button>}
      </>,
      Color:<>
      <label>Background<input type="color" value={background} onChange={e=>fill(e.target.value)}/></label>
      {histogram&&!profile&&<label><input type="checkbox" checked={multicolor} onChange={()=>colorBins(!multicolor)}/>Color by bin</label>}
      {!profile && <label>{histogram?'Bars':'Points'}<input type="color" value={markColor} onChange={e=>{marks(e.target.value);colorBins(false)}}/></label>}
      </>,
      'Save & Export':<>
      <button disabled={!dynamic && !current || !selected.length} onClick={()=>command('saveSelection')}>Save Selection</button>
      <button disabled={!dynamic && (!options || !current)} onClick={()=>command('copy')}>Copy Image to Clipboard</button>
      <button disabled={!dynamic && (!options || !current)} onClick={()=>command('image')}>Save Image As…</button>
      </>
    }}
    className="xp-root d19" data-explore={kind} data-status={status} style={{'--d19-bg':background}}
    data-distribution={result && current ? result.field : ''} data-classification={active}
    onKeyDown={e=>{ if(panel && e.key==='Escape'){ e.stopPropagation(); show(''); } }}>
    <style>{style+distributionStyle}</style>
    {!field?<div className="xp-empty">Choose a layer with a numeric variable.</div>:<>
      {error && <div className="d19-alert" role="alert">{error} <button onClick={()=>warn('')}>Dismiss</button></div>}
      {dynamic ? <TimeBox20 {...{group,time,data,queue,submit,exportPlot,selected,onSelect,onPreview,onCancel,onStatistics}}
        settings={{hinge,digits,axisDigits,showStats,axes,markColor,fixed,count,index}}/> :
        !options ? <div className="xp-empty" role={response?.error?'alert':'status'}>{response?.error || 'Calculating…'}</div> : <>
        <Plot {...{options,data,selected,onCancel,exportPlot}} onSelect={apply} onPreview={onPreview?((slots,mode)=>onPreview(slots,mode==='replace'?operation:mode)):undefined} probe={Boolean(onStatistics)}/>
        {baseField&&current&&response?.base&&<ClassificationComparison {...{result,base:response.base,selected,onSelect:apply}}/>}
        {liveMap&&mapStats&&<LinkedMap130 theme={mapTheme} counts={mapCounts}/>}
        {!baseField&&!(liveMap&&mapStats)&&showStats && histogram && (binColumns?
          <BinColumns {...{bins:result.bins,digits,selected,onSelect:apply,axes,unique:options.unique}}/>:
          <IntervalTable {...{bins:result.bins,digits,selected,onSelect:apply,markColor,unique:options.unique}}/>)}
        <div className="xp-foot">
          <span>{current ? 'Linked selection' : 'Calculating…'}</span>
          {showStats && <>
            <b>Mean {summary.mean.toFixed(digits)}</b>
            <b>SD {summary.sd.toFixed(digits)}</b>
            {histogram && <>
              <b>Median {summary.median.toFixed(digits)}</b>
              <b>Min {summary.min.toFixed(digits)}</b><b>Max {summary.max.toFixed(digits)}</b>
              <b>N {summary.n}</b>
            </>}
          </>}
          {summary.missing>0 && <b>{summary.missing} missing</b>}
          {box && ['lower','upper'].map(side=>{
            const slots = box[side+'Slots'];
            return <button key={side} disabled={!slots.length || !current} data-outliers={side}
              title={side+' fence '+box[side]} onClick={e=>onSelect(slots,mode(e))}>
              {side==='lower'?'Lower':'Upper'} outliers · {slots.length}
            </button>;
          })}
          {box&&<button disabled={!current||!(box.lowerSlots.length+box.upperSlots.length)} data-outliers="both"
            onClick={e=>onSelect([...box.lowerSlots,...box.upperSlots].sort((a,b)=>a-b),mode(e))}>All outliers</button>}
          <button onClick={()=>onSelect([],'replace')} disabled={!selected.length}>Clear</button>
        </div>
      </>}
    </>}
    {field && ['variable','intervals'].includes(panel) && <div className="d19-modal" role="dialog"
      aria-label={panel==='variable'?'Variable Settings':'Choose Intervals'}>
      <form key={panel} onSubmit={e=>{
        e.preventDefault();
        const value = e.currentTarget.elements.namedItem('setting').value;
        if (panel==='variable') changeField(value);
        else {setIntervals(+value); classify('histogram'); show('');}
      }}>
        {panel==='variable' ? <>
          <strong>Variable Settings</strong>
          <select autoFocus name="setting" aria-label="Numeric variable" size={Math.min(9,Math.max(3,columns.length))}
            defaultValue={group?.name||field} onDoubleClick={e=>changeField(e.currentTarget.value)} required>{choices}</select>
        </> : <>
          <strong>Choose Intervals</strong>
          <label>Number of intervals (1–{available})
            <input autoFocus name="setting" type="number" required min={1} max={available} step={1}
              defaultValue={intervals} onFocus={e=>e.target.select()}/>
          </label>
        </>}
        <div><button type="button" onClick={()=>show('')}>Cancel</button><button type="submit">OK</button></div>
      </form>
    </div>}
  </WindowFrame>;
}
