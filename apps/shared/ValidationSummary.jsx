import React,{useRef,useState} from 'react';
import {usePlotText} from './locale.jsx';

// Format Rust's per-partition statistics. Keep the printed report only,
// without retaining paths, row memberships or full geometries.
export function validationText(p,name,epsg,t){
  const f=(v,n=4)=>v==null?'—':v.toFixed(n);
  const row=values=>values.map(x=>String(x).replace(/[\r\n\t]/g,' ')).join('\t');
  const b=p.balance,n=p.values.length;
  const lines=[t('Spatial Validation'),row([t('Variable'),name])];
  const section=(title,heads,rows)=>{
    lines.push('',t(title),row(heads.map(t)),...rows.map(row));
  };
  section('Fragmentation',['Clusters','Entropy','Entropy*','Simpson','Simpson*'],
    [[b.n,f(b.entropy),f(b.stdEntropy),f(b.simpson),f(b.stdSimpson)]]);
  if(p.connected)lines.push('',t('Subcluster Fragmentation'),t('All original clusters are connected. No moves are needed.'));
  else section('Subcluster Fragmentation',['Cluster','N','Fraction','#Sub','Entropy','Entropy*','Simpson','Simpson*','Min','Max','Mean'],
    p.detail.map(({fragmentation:s},i)=>[p.ids[i],p.sizes[i],f(p.sizes[i]/n),s?.n??0,f(s?.entropy),f(s?.stdEntropy),
      f(s?.simpson),f(s?.stdSimpson),s?.min??'—',s?.max??'—',f(s?.mean)]));
  section('Join count ratio',['Cluster','N','Neighbors','Joins','Ratio'],
    [...p.detail.map((s,i)=>[p.ids[i],p.sizes[i],s.neighbors,s.joins,f(s.ratio)]),[t('All'),n,p.neighbors,p.joins,f(p.ratio)]]);
  if(p.connected){
    lines.push('',row(['EPSG',epsg,epsg===4326?t('Planar degrees and square degrees'):t('Metres and square metres')]));
    section('Compactness',['Cluster','Area','Perimeter','IPQ'],p.detail.map((s,i)=>[p.ids[i],f(s.area),f(s.perimeter),f(s.ipq,6)]));
    section('Diameter',['Cluster','Steps','Steps / N'],p.detail.map((s,i)=>[p.ids[i],s.diameter,f(s.stepsPerObservation,6)]));
  }else for(const title of ['Compactness','Diameter'])lines.push('',t(title),t('Unavailable for disconnected clusters.'));
  return lines.join('\n');
}

export function ValidationSummary({reports}){
  const t=usePlotText(),area=useRef(null),[menu,setMenu]=useState(false);
  const text=reports.join('\n\n-----\n');
  const select=()=>{area.current.focus();area.current.select();setMenu(false)};
  async function copy(){
    const {selectionStart:a,selectionEnd:b}=area.current;
    try{await navigator.clipboard.writeText(text.slice(a,b)||text);setMenu(false)}
    catch{select()}
  }
  const save=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
    a.download='Spatial-Validation.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  return <details data-validation-summary="" onKeyDown={e=>{if(e.key==='Escape'&&menu){e.stopPropagation();setMenu(false)}}}>
    <summary>{t('Spatial Validation Summary')} ({reports.length})</summary>
    <div className="top21" role="group" aria-label={t('Report')}>
      <button type="button" onClick={save}>{t('Save Results as Text')}</button>
      <button type="button" onClick={copy}>{t('Copy')}</button>
      {menu&&<><button type="button" data-validation-select="" onClick={select}>{t('Select All')}</button>
        <button type="button" onClick={()=>setMenu(false)}>{t('Cancel')}</button></>}
    </div>
    <textarea ref={area} aria-label={t('Spatial Validation Summary')} readOnly value={text}
      onContextMenu={e=>{e.preventDefault();e.stopPropagation();setMenu(true)}}
      style={{width:'100%',height:330,whiteSpace:'pre',fontFamily:'ui-monospace,monospace',tabSize:14}}/>
  </details>;
}
