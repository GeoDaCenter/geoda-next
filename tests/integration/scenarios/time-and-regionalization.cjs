const {selectMapAxes}=require('./thematic-maps.cjs');
const {selectionAction}=require('../drive-selection.cjs');
const {exerciseTimeEditor,exerciseTimePlayer,exerciseTimeBoxPlot,exerciseTimeScatterPlot}=require('../time-groups.cjs');
const {exerciseSpatialClustering,exerciseRegionalClustering}=require('../regional-clustering-ui.cjs');

async function groupedAverages(){
  const root=()=>document.querySelector('[data-study=averages]');
  const q=s=>root()?.querySelector(s);
  const numbers=()=>JSON.parse(root()?.dataset.numbers||'null');
  async function wait(fn){
    for(let i=0;i<500;i++){
      if(fn())return;
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Group comparison '+fn+' '+root()?.innerText.slice(-250));
  }
  async function set(label,value){
    const el=q('select[aria-label="'+label+'"]');
    el.value=value;
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('.avg20[aria-busy=false]')&&el.value===value);
  }
  await wait(()=>q('option[value="time:p_PHA"]')&&q('.avg20[aria-busy=false]'));
  await set('Averages variable','time:p_PHA');
  await wait(()=>numbers()?.periods.length===3);
  const means=numbers().periods.map(p=>[p.selected,p.unselected].map(g=>+g.mean.toFixed(2)));
  await set('Period 2','2');
  await wait(()=>numbers()?.interaction?.n===1140);
  q('[data-inline-report]').click();
  q('.av-primary').click();
  await wait(()=>q('[data-term=INTERACT]'));
  return {means,interaction:+q('[data-term=INTERACT] td').textContent,r2:+numbers().interaction.r2.toFixed(6)};
}
async function checkTimeViews(step,before){
  const q=s=>document.querySelector(s);
  async function until(fn){
    for(let i=0;i<350;i++){
      if(fn())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(step+' · '+fn);
  }
  const x=()=>q('[aria-label="Scatter Plot X Time"]')?.value;
  const y=()=>q('[aria-label="Scatter Plot Y Time"]')?.value;
  const limits=()=>q('[data-time-limits]')?.dataset.timeLimits;
  const tick=i=>document.querySelectorAll('[data-time-options] input')[i].click();
  if(step==='start'){
    // Keep X at 2010 and request Y from the currently active year, 2000.
    await until(()=>document.querySelectorAll('[data-time-options] input').length===2);
    tick(1);
    await until(()=>x()==='p_PJOB10'&&y()==='p_PJOB00');
    await until(()=>document.querySelector('[data-scale-axis=x]'));
    document.querySelector('[data-scale-axis=x]').click();
    await until(()=>limits());
    return limits();
  }
  if(step==='played'){
    await until(()=>x()==='p_PJOB10'&&y()==='p_PJOB20'&&limits()===before);
    q('[aria-label="Variable Settings"]').click();
    await until(()=>q('dialog[open] [data-picker-period="1"]'));
    const years=[...document.querySelectorAll('[data-picker-period]')].map(el=>el.value);
    if(years.join()!=='1,2')throw Error('Wrong scatter years '+years);
    return;
  }
  const yPicker=q('[data-picker-period="1"]');
  yPicker.value='0';
  yPicker.dispatchEvent(new Event('change',{bubbles:true}));
  await until(()=>q('[data-variable="1"]').value==='p_PJOB00');
  q('[data-variable-ok]').click();
  await until(()=>!q('[data-variables40]')&&y()==='p_PJOB00'&&x()==='p_PJOB10');
  if(document.querySelectorAll('[data-time-options] input')[1].checked)
    throw Error('Manual year must stay fixed');
}

async function checkPeriodMaps(step,prior){
  const host=()=>document.querySelector('.stat-view[data-study]')||document.querySelector('.stat-view');
  const q=s=>host()?.querySelector(s);
  async function until(fn){
    for(let i=0;i<400;i++){
      const err=q('[role=alert]');
      if(err)throw Error(err.textContent);
      if(fn())return;
      await new Promise(resolve=>setTimeout(resolve,25));
    }
    throw Error(step+' · '+fn+' '+q('aside')?.innerText.slice(0,300));
  }
  async function pick(selector,value){
    await until(()=>q(selector));
    const el=q(selector);
    el.value=value;
    if(el.value!==value)throw Error('No '+value+' in '+selector);
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await until(()=>q(selector)?.value===value);
  }
  const cuts=()=>q('section')?.dataset.mapBreaks;
  const counts=()=>[...host().querySelectorAll('.stat-panel')].map(panel=>
    [...panel.querySelectorAll('[data-bin]')].map(b=>+b.dataset.count));
  const legend=()=>[...host().querySelectorAll('.stat-panel [data-bin] span')].map(el=>el.textContent);
  const active=()=>[...host().querySelectorAll('.stat-panel')].map(p=>p.querySelectorAll('[data-selected=true]').length);
  const field=i=>'[data-stat-field="'+i+'"]';
  const breaks=i=>'[aria-label="Breaks for map '+i+'"]';
  const sync=i=>'[data-period-control="'+i+'"] input';
  if(step==='single'){
    await pick('.map-fields select','p_CAR00');
    q('.map-fields [type=submit]').click();
    await until(()=>q(sync(0))&&cuts());
    q(sync(0)).click();
    await pick(breaks(1),'p_CAR00');
    await until(()=>q('[data-preset]')&&cuts());
    q('[data-preset]').click();
    await until(()=>q('[popover]:popover-open [data-ramp=gold]'));
    q('[data-ramp=gold]').click();
    await until(()=>q('[data-preset]').dataset.preset==='gold');
  }else if(step==='compare'){
    await pick(field(0),'p_CAR00');
    await pick(field(1),'p_CAR00');
    await pick('#compare-style','geoquantile');
    await pick(breaks(1),'p_CAR00');
    await pick(breaks(2),'p_CAR00');
    q(sync(1)).click();
    await until(()=>q(sync(1)).checked&&cuts());
  }else{
    const pair=step==='paired';
    await until(()=>cuts()&&q(field(+pair))?.value==='p_CAR20'&&
      q(pair?'svg[data-panel="p_CAR (2000)"]':'svg[data-panel="p_CAR (2020)"]'));
    if(cuts()!==prior.cuts||legend().join()!==prior.legend.join())throw Error('Period changed breaks');
    if(pair&&counts()[0].join()!==prior.counts[0].join())throw Error('Pinned map moved');
    if(!pair&&q('[data-preset]').dataset.preset!=='gold')throw Error('Lost palette');
    if(!pair&&counts()[0].join()===prior.counts[0].join())throw Error('Unchanged class counts');
  }
  if(!active().every(n=>n===22)||!counts().every(row=>row.reduce((s,n)=>s+n,0)===570))throw Error('Lost linked records');
  return {cuts:cuts(),counts:counts(),legend:legend()};
}

async function visitTimeAndRegionalization(h){
  const r={passed:true};
  await h.load('Oaxaca',570);
  await h.open('timeEditor','Time');
  r.time=await h.study(exerciseTimeEditor);
  await h.capture('editor');
  await h.close();
  await h.open('timePlayer','Time');
  r.play=[];
  for(const i of [1,2,0])r.play.push(await h.study(exerciseTimePlayer,i));
  await h.capture('player');
  await h.close();
  await h.open('box','Explore');
  r.box=await h.study(exerciseTimeBoxPlot);
  r.outliers=await h.selected(22);
  await h.capture('periods');
  await h.close();
  await h.open('SCATTER','Explore');
  r.scatter=await h.study(exerciseTimeScatterPlot);
  await h.capture('lagged');
  const limits=await h.study(checkTimeViews,'start');
  await h.seekAlongside(exerciseTimePlayer,2);
  await h.study(checkTimeViews,'played',limits);
  await h.capture('timesettings');
  await h.study(checkTimeViews,'manual');
  await h.seekAlongside(exerciseTimePlayer,0);
  await h.close();
  for(const [kind,start,end] of [['mapView','single','moved'],['compare','compare','paired']]){
    await h.open(kind,'Map');
    async function read(step,prior=null){
      const result=await h.study(checkPeriodMaps,step,prior);
      if(kind==='compare'){
        const second=await h.linked('second',async year=>{
          for(let i=0;i<400;i++){
            const svg=document.querySelector('.stat-view[data-compact=true]:not([data-study]) svg[data-panel="p_CAR ('+year+')"]');
            const panel=svg?.closest('.stat-panel');
            if(panel&&panel.querySelectorAll('[data-selected=true]').length===22){
              const bins=Array.from(panel.querySelectorAll('[data-bin]'));
              return {counts:bins.map(b=>+b.dataset.count),labels:bins.map(b=>b.querySelector('span').textContent)};
            }
            await new Promise(r=>setTimeout(r,25));
          }
          throw Error('Unlinked map '+year);
        },prior?2020:2000);
        if(prior&&second.labels.join()!==prior.second.join())throw Error('Period changed comparison breaks');
        result.second=second.labels;
        result.counts.push(second.counts);
      }
      return result;
    }
    const first=await read(start);
    await h.seekAlongside(exerciseTimePlayer,2);
    const last=await read(end,first);
    const fixed=[114,114,115,113,114],moved=[3,18,49,105,395];
    const expected=kind==='mapView'?[[fixed],[moved]]:[[fixed,fixed],[fixed,moved]];
    r[kind]=[first.counts,last.counts];
    if(JSON.stringify(r[kind])!==JSON.stringify(expected))throw Error(kind+' changed Oaxaca breaks');
    await h.capture(end);
    await h.close();
    await h.open('timePlayer','Time');
    await h.study(exerciseTimePlayer,0);
    await h.close();
  }
  await h.table(selectionAction,'button');
  await h.table(selectionAction,'range',{mode:'new',column:'ALTID',min:'1807',max:'2616'});
  r.treated=await h.selected(190);
  await h.open('averages','Explore');
  r.policy=await h.study(groupedAverages);
  await h.capture('policy');
  await h.close();
  await h.load('Ceara',184);
  // Default acu_mic_4q omits 65 municipalities from the histogram.
  await h.toolbar(selectMapAxes);
  await h.open('scmeans','Clusters');
  r.spatial=await h.study(exerciseSpatialClustering);
  r.changed=await h.selected(114);
  await h.capture('spatial');
  await h.close();
  await h.open('skater','Clusters');
  r.regional=await h.study(exerciseRegionalClustering);
  r.members=await h.selected(43);
  await h.capture('regional');
  await h.close();
  return r;
}
module.exports={visitTimeAndRegionalization};
