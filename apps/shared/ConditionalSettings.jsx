import React from 'react';
import {PlotDialog,PrecisionDialog} from './PlotSettings.jsx';
import {usePlotText} from './locale.jsx';

export function ConditionalSettings({panel,close,style,set,digits,setDigits,intervals,setIntervals,n}){
  const t=usePlotText();
  if(panel==='axes')return <PrecisionDialog axes digits={style.axisDigits} fixed={style.axisFixed}
    apply={(axisDigits,axisFixed)=>set({axisDigits,axisFixed})} close={close}/>;
  if(panel==='digits')return <PrecisionDialog digits={digits} max={6} fixed={style.displayFixed}
    apply={(v,displayFixed)=>{setDigits(v);set({displayFixed})}} close={close}/>;
  const title=t('Intervals in the Histogram');
  return <PlotDialog title={title} close={close}>
    <form onSubmit={e=>{e.preventDefault();setIntervals(e.currentTarget.elements.intervals.valueAsNumber);close()}}>
      <strong>{title}</strong>
      <label>{t('Intervals')}<input name="intervals" defaultValue={intervals} min="1" max={Math.min(200,n)} step="1" required type="number"/></label>
      <footer><button type="button" onClick={close}>{t('Close')}</button><button type="submit">{t('OK')}</button></footer>
    </form>
  </PlotDialog>;
}

// Public cell numbers follow the visible grid, starting at top left.
// Keep row membership private to the host, including cells with no fit.
export function conditionalSummary(result,keys,layout){
  const {panels,cols,rows,edges,peak,color}=result;
  const values=keys.length<=1000?keys.map(()=>null):null;
  const cells=panels.map(({slots,fit,bins,box},i)=>{
    if(values)for(const row of slots)values[row]=i+1;
    return {cell:i+1,row:1+Math.floor(i/cols.length),column:1+i%cols.length,count:slots.length,
      slope:fit?.slope?.value??null,p:fit?.slope?.p??null,median:box?.median,
      ...(bins?{frequencies:bins.map(b=>b.length)}:{})};
  });
  return {rows:rows.length,cols:cols.length,counts:cells.map(c=>c.count),cells,
    ...(layout?{canvas:{width:layout.width,height:layout.height}}:{}),
    horizontalLabels:result.horizontal?.theme.text?cols.map(i=>result.horizontal.theme.legend[i].label):undefined,
    verticalLabels:result.vertical?.theme.text?rows.map(i=>result.vertical.theme.legend[i].label):undefined,
    horizontalDividers:result.horizontalDividers,verticalDividers:result.verticalDividers,
    ...(color?{legend:color.theme.legend.map(({count,label})=>({count,label}))}:{}),
    ...(edges?.length?{edges,peak}:{}),
    outputs:values?{keys,categories:values,categoryCount:cells.length,
      ...(layout?{centers:layout.centers}:{}),
      values:color?.classes.map(i=>color.theme.legend[i].label==='No data'?null:i+1)}:undefined};
}
