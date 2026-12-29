import React from 'react';
import samples from './samples.json';
import classic from './classic-samples.json';
import ChicagoCCA from '../../assets/samples/ChicagoCommunityAreas.png';
import Carjackings from '../../assets/samples/ChicagoCarjackings.png';
import ChicagoSDOH from '../../assets/samples/ChicagoSDOH.png';
import Ceara from '../../assets/samples/CearaZika.png';
import Oaxaca from '../../assets/samples/OaxacaDevelopment.png';
import ItalyBanks from '../../assets/samples/ItalyCommunityBanks.png';
import Spirals from '../../assets/samples/Spirals.png';
import Guerry from '../../assets/samples/Guerry.png';
import Counties from '../../assets/samples/USHomicides.png';
import Baltimore from '../../assets/samples/BaltimoreHomeSales.png';
import Boston from '../../assets/samples/BostonHomeSales.png';
import NYC from '../../assets/samples/NYCData.png';

type SampleId = keyof typeof classic;
const thumbnails: Record<SampleId, string> = {
  ChicagoCCA, Carjackings, ChicagoSDOH, Ceara, Oaxaca, ItalyBanks,
  Spirals, Guerry, Counties, Baltimore, Boston, NYC,
};
import textbook from './book-samples.json';
import additional from './extra-samples.json';

type Sample = {
  fields: string[];
  geometry: string;
  rows: number;
  volumes?: number[];
  place?: string;
  description?: string;
  key?: string;
};
const catalog: Record<SampleId, Sample> = {...textbook, ...additional};
const geometryLabel = (s: Sample) => s.geometry==='Points'?'Point features':'Polygon features';
// GeoDa orders the catalog by layer. Volume filters follow the order of each book.
const ids = Object.keys(classic) as SampleId[];
const bookIds = Object.keys(textbook) as SampleId[];
const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();

export type SampleFilter = {query: string; volume: string; chosen: string};
type Props = {
  filter: SampleFilter;
  setFilter: (state: SampleFilter) => void;
  open: (id: keyof typeof samples) => void;
  t: (label: string) => string;
};

export function SampleBrowser({filter, setFilter, open, t}: Props) {
  const {query,volume,chosen}=filter;
  const term=normalize(query.trim());
  const matches=(volume==='all'?ids:bookIds).filter(id=>{
    const item=catalog[id];
    if (volume!=='all' && !(volume==='0'?item.volumes?.length:item.volumes?.includes(Number(volume)))) return false;
    return normalize([id,classic[id],samples[id],item.place,item.description,t(item.description??''),...item.fields].join(' ')).includes(term);
  });
  const current=matches.find(id=>id===chosen)??matches[0];
  const data=current && catalog[current];
  const matching=data?.fields.filter(f=>term && normalize(f).includes(term))??[];
  return <>
    <div className="co-find">
      <input type="search" aria-label={t('Search sample data')} placeholder={t('Search datasets or variables')}
        value={query} onChange={e=>setFilter({...filter,query:e.target.value})}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&current)open(current)}}/>
      <select aria-label={t('Textbook volume')} data-volume="" value={volume}
        onChange={e=>setFilter({...filter,volume:e.target.value})}>
        <option value="all">{t('All samples')}</option>
        <option value="0">{t('Both volumes')}</option>
        <option value="1">{t('Volume 1')}</option>
        <option value="2">{t('Volume 2')}</option>
      </select>
    </div>
    <div className="co-grid">
      <div className="co-items" aria-label={t('Sample Data')}>
        {matches.map(id=>{
          const item=catalog[id];
          return <button key={id} data-sample={id} data-current={id===current?id:undefined}
            title={t(item.description??samples[id])} onFocus={()=>setFilter({...filter,chosen:id})} onClick={()=>open(id)}>
            <img src={thumbnails[id]} alt="" data-geometry={item.geometry} />
            <span>{classic[id]}</span>
            <small>{id==='Baltimore'?t('Local grid · unknown projection'):t(item.place??geometryLabel(item))} · {item.rows.toLocaleString('en-US')} {t('rows')}</small>
          </button>;
        })}
        {!current&&<p>{t('No matching data. Try a different field name or volume.')}</p>}
      </div>
      {current&&data&&<div className="co-detail">
        <div>{t(data.description??samples[current])}</div>
        <small>{t(geometryLabel(data))} · {data.fields.length} {t('fields')} · {matching.length?
          t('Matching fields')+' · '+matching.join(', '):data.key?t('Key')+' · '+data.key:data.fields.slice(0,4).join(', ')}</small>
      </div>}
    </div>
  </>;
}
