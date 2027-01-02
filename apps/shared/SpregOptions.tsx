import React from 'react';
import {defaultQuorum,spregControls,spregDefaults,spregModels,type SpregSettings} from './spreg.ts';

type Props={
  settings:SpregSettings;
  change:(settings:SpregSettings)=>void;
  fields:string[];
  columns:string[];
  regimeFields:string[];
  label:(field:string)=>string;
  t:(text:string)=>string;
};

export function SpregOptions({settings:s,change,fields,columns,regimeFields,label,t}:Props){
  const {model,grouped,ols,lag,tsls,probit,nslx,skater,combo,required,iv,inference,hac,iterative,wx,mask}=spregControls(s);
  const x=fields.slice(1);
  const patch=(values:Partial<SpregSettings>)=>change({...s,...values});
  const free=(f:string)=>!fields.includes(f)&&!s.yend.includes(f)&&!s.q.includes(f)&&s.regime!==f;
  const field=(key:'east'|'north'|'regime',title:string,items=columns)=>
    <label>{t(title)}<select id={'spreg-'+key} value={s[key]} onChange={e=>patch({[key]:e.target.value})}>
      <option value="">{t('Select field')}</option>
      {items.map(f=><option key={f} value={f}>{label(f)}</option>)}
    </select></label>;
  const list=(key:'yend'|'q'|'lagged',title:string,items:string[])=>
    <label>{t(title)}<select multiple size={key==='lagged'?Math.max(2,Math.min(4,items.length)):4} id={'spreg-'+key} value={s[key]??items}
      onChange={e=>patch({[key]:Array.from(e.target.selectedOptions,o=>o.value)})}>
      {items.map(f=><option key={f} value={f}>{label(f)}</option>)}
    </select></label>;
  const number=(key:'bandwidth'|'iterations'|'epsilon'|'neighbors'|'leafsize'|'maxiter'|'regions'|'quorum',
                title:string,min=1,max?:number,step:number|'any'=1)=>
    <label>{t(title)}<input type="number" id={'spreg-'+key} min={min} max={max} step={step}
      value={s[key]} onChange={e=>patch({[key]:e.target.value})}/></label>;
  const select=(key:'constant'|'optim'|'scale'|'metric'|'variance'|'decay'|'family'|'order'|'instruments',
                title:string,values:(string|number)[])=>
    <label>{t(title)}<select id={'spreg-'+key} value={s[key]}
      onChange={e=>patch({[key]:typeof s[key]==='number'?Number(e.target.value):e.target.value})}>
      {values.map(v=><option key={v} value={v}>{t(String(v))}</option>)}
    </select></label>;
  const flag=(key:'spatial'|'moran'|'white'|'general'|'adjust'|'predictions'|'step'|'lagQ'|'separate',
              title:string,disabled=false)=>
    <label className="spreg-flag"><input id={'spreg-'+key} type="checkbox" checked={s[key]} disabled={disabled}
      onChange={e=>{
        const checked=e.target.checked;
        patch({[key]:checked,...(key==='moran'&&checked&&{spatial:true}),...(key==='spatial'&&!checked&&{moran:false}),
          ...(key==='white'&&checked&&{general:true}),...(key==='general'&&!checked&&{white:false}),
          ...(key==='separate'&&checked&&{constant:'many'})});
      }}/>{t(title)}</label>;
  return <div className="spreg-options">
    <label className="spreg-model">{t('Spreg model')}
      <select id="spreg-model" value={s.choice.id} onChange={e=>change(spregDefaults(e.target.value))}>
        {spregModels.map(m=><option key={m.id} value={m.id}>{t(m.label)}{m.grouped?' · '+t('By regime'):''}</option>)}
      </select>
    </label>
    {grouped&&<>
      {field('regime','Regime variable',regimeFields.filter(f=>f===s.regime||free(f)))}
      {!inference&&flag('separate',combo?'Separate lag and error by regime':'Regime-specific error')}
      {!s.separate&&select('constant','Constant',['many','one'])}
    </>}
    {iv&&<>
      {list('yend',required?'Endogenous variables':'Additional endogenous variables',columns.filter(f=>s.yend.includes(f)||free(f)))}
      {list('q','Instruments',columns.filter(f=>s.q.includes(f)||free(f)))}
    </>}
    {(lag||combo)&&<>
      {select('instruments','Lags for instruments',[1,2,3])}
      {flag('lagQ','Lag the instruments')}
    </>}
    {wx&&select('order','SLX lags of X',[0,1,2,3])}
    {mask&&list('lagged','SLX variables',x)}
    {inference&&<>
      <label>{t('Robust standard errors')}
        <select id="spreg-robust" value={s.robust} onChange={e=>{
          const robust=e.target.value;
          patch({robust,...(robust&&{white:false}),...(robust==='hac'&&{spatial:false,moran:false})});
        }}>
          <option value="">{t('None')}</option><option value="white">White</option><option value="hac">HAC</option>
        </select>
      </label>
      {flag('adjust',"σ² = u′u / (n − k)")}
      {(ols||tsls&&!grouped)&&flag('general','Non-spatial diagnostics')}
      {flag('spatial','Spatial dependence tests',hac)}
      {ols&&flag('moran',"Moran's I",hac)}
      {ols&&flag('white','White Test',!!s.robust)}
    </>}
    {(nslx||hac)&&<>{field('east','X coordinate')}{field('north','Y coordinate')}</>}
    {hac&&number('bandwidth','Kernel bandwidth',0,undefined,'any')}
    {iterative&&<>
      {number('iterations','Iterations',1,100)}
      {+s.iterations>1&&number('epsilon','Convergence tolerance',0,1,'any')}
      {model.endsWith('_het')&&flag('step','Step 1c')}
    </>}
    {probit&&<>
      {select('optim','Optimizer',['newton','bfgs','ncg'])}
      {number('maxiter','Optimizer iterations',1,10000)}
      {select('scale','Marginal effects scale',['phimean','xmean'])}
      {flag('predictions','Prediction table')}
      <small>{t('Use an outcome coded as 0 and 1.')}</small>
    </>}
    {nslx&&<>
      {select('metric','Distance',['Euclidean','Arc'])}
      {select('decay','Distance decay',['exponential','power'])}
      {number('neighbors','Neighbors',s.decay==='power'?2:1)}
      {number('leafsize','Leaf size')}
      {select('variance','Variance',['analytic','numeric'])}
    </>}
    {skater&&<>
      {number('regions','Regions',2,32)}
      {number('quorum','Quorum')}
      {select('family','Scoring regression',['spreg','statsmodels'])}
      <small>{t('Default quorum')} · {defaultQuorum(x.length)}</small>
    </>}
  </div>;
}
