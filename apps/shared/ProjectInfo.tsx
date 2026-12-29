import type {LegacyRecord} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useLayoutEffect,useRef,useState} from 'react';

type ProjectInfoData = {
  projectTitle: string;
  layer: string;
  projectFile: string;
  sourceType: string;
  sourceFile: string;
  layerCount: number;
  records: number;
  selected: number;
  fields: number;
  tableColumns: number;
  tableGroups: number;
  activeWeights: string;
  sourceEpsg: number;
  proj4: string;
  boundsSource: number[];
  boundsWgs84: number[];
};


export function ProjectInfo({read,close}: { read: () => Promise<LegacyRecord>; close: () => void }){
  const t=usePlotText();
  const ref=useRef<HTMLDialogElement>(null);
  const [data,setData]=useState<ProjectInfoData | null>(null);
  const [error,fail]=useState('');
  useLayoutEffect(()=>{
    let active=true;
    const el=ref.current!;
    el.showModal();
    Promise.resolve().then(read).then(v=>{if(active)setData(v as ProjectInfoData)},e=>{if(active)fail(e.message)});
    return ()=>{active=false;el.close()};
  },[]);
  const corner=(bounds: number[],index: number)=>bounds.slice(index,index+2).map((n: number)=>n.toFixed(6)).join(', ');
  const na=t('N/A');
  const rows=data&&[
    ['Project Title',data.projectTitle||data.layer],['Project File',data.projectFile||na],
    ['Data Source Type',data.sourceType||na],['Data Source File',data.sourceFile||na],
    ['Layer Name',data.layer],['Map Layers',data.layerCount],
    ['Records / Observations',data.records],['Selected',data.selected],
    ['Row Key',t('Separate column')],['Attribute Fields',data.fields],['Table Columns',data.tableColumns],
    ['Table Groups',data.tableGroups],['Active Weights',data.activeWeights||t('None')],
    ['Source CRS',data.sourceEpsg?'EPSG:'+data.sourceEpsg:na],
    ...(data.proj4?[['CRS (proj4 format)',data.proj4]]:[]),
    ...(data.boundsSource&&data.sourceEpsg!==4326?
      [['Lower left (source)',corner(data.boundsSource,0)],['Upper right (source)',corner(data.boundsSource,2)]]:[]),
    ...(data.boundsWgs84?[['Lower left (WGS 84)',corner(data.boundsWgs84,0)],['Upper right (WGS 84)',corner(data.boundsWgs84,2)]]:[])
  ];
  return <dialog id="project-information" ref={ref} aria-labelledby="project-title" onCancel={close}>
    <style>{`
      #project-information{width:min(620px,96vw);max-height:96vh;overflow:auto;padding:18px 22px;border:1px solid #c4d3e4;border-radius:12px;
        background:#fff;color:#173651;font:14px system-ui;box-shadow:0 18px 50px #10253e29;box-sizing:border-box}
      #project-information[open]{display:grid;grid-template-rows:auto minmax(0,1fr) auto}
      #project-information::backdrop{background:#12273c40}
      #project-information h2{font-size:18px;margin:0 0 16px}
      #project-information dl{display:grid;min-height:0;overflow:auto;grid-template-columns:minmax(125px,36%) minmax(0,1fr);column-gap:12px;margin:0 0 12px;font-variant-numeric:tabular-nums}
      #project-information dt,#project-information dd{margin:0;padding:4px 0;border-bottom:1px solid #e5ecf3}
      #project-information dt{color:#4a677d}
      #project-information dd{text-align:left;overflow-wrap:anywhere;user-select:text}
      #project-information button{display:block;justify-self:end;white-space:nowrap;min-width:84px;color:white;border:0;background:#087774;
        font-weight:600;border-radius:6px;padding:7px 24px;cursor:pointer}
    `}</style>
    <h2 id="project-title">{t('Project Information')}</h2>
    {error?<p role="alert">{error}</p>:rows?<dl>{rows.map(([label,value]) =>
      <React.Fragment key={String(label)}><dt>{t(String(label))}</dt><dd data-info-field={label}>{value}</dd></React.Fragment>)}</dl>:<p>{t('Reading layer…')}</p>}
    <button onClick={close}>{t('OK')}</button>
  </dialog>;
}
