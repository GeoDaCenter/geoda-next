import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React, {useState} from 'react';
import {usePlotText} from './locale.tsx';
import {coordinateError} from './shape-input.ts';

type PointPreviewResult = {
  sample: number[][];
  bounds: number[];
  count: number;
  total: number;
};


export function PointPreview({x,y,epsg,skip,request}: {
  x: string;
  y: string;
  epsg: number;
  skip: boolean;
  request: (value: LegacyRecord) => Promise<LegacyRecord>;
}) {
  const t=usePlotText();
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState<PointPreviewResult | null>(null);
  const [error,setError]=useState('');
  async function preview(){
    if(busy)return;
    setBusy(true);
    try{
      setResult(await request({op:'pointPreview',x,y}) as PointPreviewResult);
    }catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  if(!result)return <div className="full">
    <button type="button" id="point-preview" disabled={busy} onClick={preview}
      style={{border:0,padding:'6px 10px',borderRadius:6}}>
      {t(busy?'Checking coordinates…':'Preview point pattern')}
    </button>
    {error&&<p role="alert">{error}</p>}
  </div>;
  const {bounds,sample,count,total}=result;
  const [west,south,east,north]=bounds;
  const width=east-west,height=north-south;
  const problem=coordinateError(west,south,epsg)||coordinateError(east,north,epsg);
  if(problem)return <p role="alert">{t(problem)}</p>;
  const scale=176/(Math.max(width,height)||1);
  const path=sample.map(([a,b]: number[])=>'M'+(96+(a-west-width/2)*scale).toFixed(2)+
    ' '+(96-(b-south-height/2)*scale).toFixed(2)+'h.01').join(' ');
  const unit=epsg===4326?'degrees':epsg===3435?'US survey feet':'meters';
  const length=(n: number)=>n.toLocaleString('en-US',{maximumSignificantDigits:8});
  return <div className="full" id="point-pattern" data-count={count} data-bounds={JSON.stringify(bounds)}
    style={{display:'flex',alignItems:'center',gap:12,padding:8,background:'#eff6f6',borderRadius:8}}>
    <svg width="46%" viewBox="0 0 192 192" aria-label={t('X and Y at the same scale')} role="img" style={{background:'white',borderRadius:5}}>
      <path d={path} fill="none" stroke="#076273" opacity={0.85} strokeWidth="2.2" strokeLinecap="round"/>
    </svg>
    <div style={{flex:1}}>
      <strong>EPSG:{epsg}</strong>
      <p>{length(count)} {t('complete pairs')}{sample.length<count?' · '+length(sample.length)+' '+t('shown'):''}</p>
      {total>count&&<p role={skip?'status':'alert'}>{length(total-count)} {t(skip?'skipped':'missing pairs')}</p>}
      <p>{length(width)} × {length(height)} {t(unit)}</p>
      <p>{t('Equal scale on both axes. The linked map uses Web Mercator for alignment with the basemap.')}</p>
    </div>
  </div>;
}
