import React,{useLayoutEffect,useRef,useState} from 'react';

export function ProjectInfo({read,close}){
  const ref=useRef(null);
  const [data,setData]=useState(null);
  const [error,fail]=useState('');
  useLayoutEffect(()=>{
    let active=true;
    const el=ref.current;
    el.showModal();
    Promise.resolve().then(read).then(v=>{if(active)setData(v)},e=>{if(active)fail(e.message)});
    return ()=>{active=false;el.close()};
  },[]);
  const corner=index=>data.boundsWgs84.slice(index,index+2).map(n=>n.toFixed(6)).join(', ');
  const rows=data&&[
    ['Layer Name',data.layer],['Map Layers',data.layerCount],
    ['Records / Observations',data.records],['Selected',data.selected],
    ['Row Key','Separate column'],['Attribute Fields',data.fields],['Table Columns',data.tableColumns],
    ['Table Groups',data.tableGroups],['Active Weights',data.activeWeights||'None'],
    ['Source CRS',data.sourceEpsg?'EPSG:'+data.sourceEpsg:'N/A'],
    ...(data.boundsWgs84?[['Lower left (WGS 84)',corner(0)],['Upper right (WGS 84)',corner(2)]]:[])
  ];
  return <dialog id="project-information" ref={ref} aria-labelledby="project-title" onCancel={close}>
    <style>{`
      #project-information{width:min(455px,92vw);padding:22px;border:1px solid #c4d3e4;border-radius:12px;
        background:#fff;color:#173651;font:14px system-ui;box-shadow:0 18px 50px #10253e29;box-sizing:border-box}
      #project-information::backdrop{background:#12273c40}
      #project-information h2{font-size:18px;margin:0 0 16px}
      #project-information dl{display:grid;grid-template-columns:1fr 1fr;margin:0 0 20px;font-variant-numeric:tabular-nums}
      #project-information dt,#project-information dd{margin:0;padding:7px 0;border-bottom:1px solid #e5ecf3}
      #project-information dt{color:#4a677d}
      #project-information dd{text-align:right;overflow-wrap:anywhere}
      #project-information button{display:block;margin-left:auto;color:white;border:0;background:#087774;
        font-weight:600;border-radius:6px;padding:7px 24px;cursor:pointer}
    `}</style>
    <h2 id="project-title">Project Information</h2>
    {error?<p role="alert">{error}</p>:rows?<dl>{rows.map(([label,value])=>
      <React.Fragment key={label}><dt>{label}</dt><dd>{value}</dd></React.Fragment>)}</dl>:<p>Reading layer…</p>}
    <button onClick={close}>OK</button>
  </dialog>;
}
