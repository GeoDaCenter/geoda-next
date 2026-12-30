import type {LegacyRecord} from './types.ts';
import React,{useLayoutEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {Postgis} from './Postgis.tsx';
import {WebDataSource} from './WebDataSource.tsx';

export function TableSource({source,epoch,upload,close}: {
  source: string;
  epoch: number|string;
  upload: (value: File[]) => void;
  close: () => void;
}){
  const t=usePlotText(),ref=useRef<HTMLDialogElement>(null);
  const [tab,choose]=useState(source==='postgis'?'Database':'Web');
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  const query=window.geoTable?(input: LegacyRecord)=>window.geoTable.readDatabase(epoch,input):undefined;
  const receive=(bytes: BlobPart)=>upload([new File([bytes],'Source.geojson',{type:'application/geo+json'})]);
  return <dialog id="table-source" ref={ref} aria-labelledby="table-source-title"
    onKeyDown={e=>e.stopPropagation()} onCancel={close}>
    <div className="source-title"><strong id="table-source-title">{t('Connect to Data Source')}</strong>
      <button id="table-source-close" aria-label={t('Close')} onClick={close}>×</button>
    </div>
    <nav>{['Database','Web'].map(key=><button key={key} data-source={key}
      aria-pressed={tab===key} onClick={()=>choose(key)}>{t(key)}</button>)}</nav>
    {tab==='Database'?<>
      <p>{t('PostgreSQL/PostGIS Database')}</p>
      <Postgis query={query!} onTable={bytes=>upload([new File([bytes],'PostGIS.csv',{type:'text/csv'})])} onWeb={receive} onClose={close}/>
    </>:<WebDataSource entry={{source}} onWeb={receive} onClose={close}/>}
  </dialog>;
}
