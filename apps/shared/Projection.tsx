import React,{useState} from 'react';

export function workingProjection(name:string,activeEpsg?:number){
  return activeEpsg&&activeEpsg!==4326?activeEpsg:
    ['ChicagoCCA','ChicagoSDOH','Carjackings'].includes(name)||name.startsWith('ChicagoCCA ')?32616:4326;
}

export function coordinateLabel(v:number,epsg:number){
  const unit=epsg===4326?'°':epsg===3435?' ftUS':' m';
  return v.toLocaleString('en-US',{maximumFractionDigits:epsg===4326?7:3})+unit;
}

type ProjectionOption = [number, string, string?];
const projections: ProjectionOption[]=[
  [4326,'WGS 84 · degrees'],[3857,'Web Mercator · meters'],[3435,'NAD83 / Illinois East · US survey feet'],
  ...['North','South'].flatMap((side,k)=>Array.from({length:60},(_,i): ProjectionOption=>
    [32601+100*k+i,'UTM '+(i+1)+side[0]+' · meters','WGS 84 UTM '+side]))
];
export function Projection({value,select}: {value: number; select(code: number): void}){
  const [query,search]=useState('');
  const terms=query.trim().toLowerCase().split(/\s+/);
  const matches=projections.filter(([code,label,group])=>{
    const text=('EPSG:'+code+' '+label+' '+(group||'')).toLowerCase();
    return terms.every(term=>text.includes(term));
  });
  function choose(code?: number){
    if(!code)return;
    select(code);
    search('');
  }
  const selected=matches.some(([code])=>code===value);
  return <div className="projection-picker">
    <label htmlFor="geometry-crs">Working projection</label>
    <input type="search" id="geometry-search" aria-label="Search projections" placeholder="Search name or EPSG"
      aria-controls="geometry-crs" value={query} onChange={e=>{e.stopPropagation();search(e.target.value)}}
      onKeyDown={e=>{
        if(e.key==='Enter'){e.preventDefault();if(query.trim())choose(matches[0]?.[0])}
        if(e.key==='Escape'&&query){e.preventDefault();e.stopPropagation();search('')}
      }}/>
    <select id="geometry-crs" value={selected?value:''} disabled={!matches.length} onChange={e=>choose(+e.target.value)}>
      {!selected&&<option disabled value="">{matches.length?'Choose projection':'No matching projections'}</option>}
      {[undefined,'WGS 84 UTM North','WGS 84 UTM South'].map(group=>{
        const options=matches.filter(row=>row[2]===group).map(([code,label])=>
          <option key={code} value={code}>{label}</option>);
        return group?options.length>0&&<optgroup key={group} label={group}>{options}</optgroup>:options;
      })}
    </select>
    {query&&<small role="status">{matches.length} matches · Current EPSG:{value}</small>}
  </div>;
}
