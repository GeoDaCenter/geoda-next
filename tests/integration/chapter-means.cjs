// Exercise the project loader, variable ordering and rate defaults on Oaxaca.
async function reorder(){
  const root=document.querySelector('[data-study=matrix]');
  const find=text=>[...root.querySelectorAll('button')].find(el=>el.textContent===text);
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  find('Add/Remove Variables…').click();
  await frame();
  const list=root.querySelector('select[aria-label=Include]');
  list.value='ALTID';
  list.dispatchEvent(new Event('change',{bubbles:true}));
  await frame();
  find('Up').click();
  await frame();
  if(list.options[2].value!=='ALTID')throw Error('Matrix row order did not change');
  find('Done').click();
}
async function defaults(){
  for(let i=0;i<160;i++){
    const root=document.querySelector('[data-study=rate] .rate-setup');
    if(root){
      const pair=root.querySelectorAll('.rate-variables select');
      if(pair.length!==2||root.querySelector('[data-rate-theme]').value!=='geoquantile'||
         root.querySelector('[data-setting=classes]').value!=='4'||root.querySelector('article').offsetWidth)
        throw Error('Expected paired variables and four quantiles');
      return;
    }
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error('Missing rate setup');
}
exports.projects=async(h,invoke)=>{
  const state=()=>invoke('geoda_workspace_state',{});
  async function restored(kind,field){
    for(let i=0;i<180;i++){
      const v=(await state()).windows.find(w=>w.kind===kind&&w.ready&&(!field||w.fields[2]===field));
      if(v)return v;
      await new Promise(r=>setTimeout(r,30));
    }
    throw Error('Missing restored '+kind+' '+JSON.stringify((await state()).windows).slice(0,260));
  }
  await h.load('Oaxaca-Averages',570,'gda');
  const map=await restored('mapView'),mean=await restored('averages');
  if(map.options.style!=='box15'||map.fields[0]!=='pfood_20'||mean.summary.periods[0].selected.n!==121)
    throw Error('Missing food insecurity box map or Region 8 selection');
  if(h.attached)await h.attached('averages');
  await h.capture('average-project');
  await h.load('Oaxaca-Correlations',570,'gda');
  const matrix=await restored('matrix','c_ptot12');
  if(matrix.summary.cells!==12||!matrix.options.standard)throw Error('Missing correlations');
  if(h.attached)await h.attached('matrix');
  await h.capture('correlation-project');
  await h.study(reorder);
  const changed=await restored('matrix','ALTID');
  await h.open('rate','Rates');
  await h.study(defaults);
  await h.capture('quantiles');
  return {order:changed.fields,selected:mean.summary.periods[0].selected.n};
};

// Vol I, 7.2 through 7.5. Exercise real linked windows on both hosts.
exports.means=async(h,invoke)=>{
  await h.load('Oaxaca',570);
  const state=()=>invoke('geoda_workspace_state',{});
  const {epoch}=await state();
  const open=async(kind,fields,options={})=>(await invoke('geoda_view_open',{epoch,kind,fields,...options})).view;
  const keys=[];
  for(const offset of [0,200,400]){
    const {rows}=await invoke('geoda_table_read',{epoch,fields:['Region'],offset,limit:200});
    keys.push(...rows.filter(r=>Number(r.values[0])===8).map(r=>r.key));
  }
  if(keys.length!==121)throw Error('Unexpected Region 8 size '+keys.length);
  for(const offset of [0,100])await invoke('geoda_selection',{epoch,revision:(await state()).revision,
    mode:offset?'add':'replace',keys:keys.slice(offset,offset+100)});
  const avg=await open('averages',['pfood_20']);
  const {periods,comparison}=avg.summary, {selected,unselected}=periods[0];
  if(selected.n!==121||Math.abs(selected.mean-17.652066)>1e-5||Math.abs(unselected.mean-29.086414)>1e-5||
      comparison?.df!==568||Math.abs(comparison.f-64.992716)>.0001)throw Error('ANOVA '+JSON.stringify({selected,unselected,comparison}));
  if(h.attached)await h.attached('averages');
  await h.capture('means');
  const {view:second}=await invoke('geoda_view_update',{epoch,id:avg.id,fields:['pfood_10','pfood_20'],
    periods:[0,1],valueRange:[0,60],axisDigits:3});
  if(!second.summary.interaction||second.options.valueRange[1]!==60)throw Error('Missing interaction');
  const fields=['ppov_20','pfood_20','c_ptot12','ALTID'];
  const scatter=await open('SCATTER',fields.slice(0,2),{standard:true,regimes:true,statistics:true});
  const matrix=await open('matrix',fields,{standard:true,regimes:true});
  const {cells}=await invoke('geoda_matrix_cells',{epoch,id:matrix.id});
  const pair=cells.find(c=>c.row===1&&c.col===0);
  if(cells.length!==12||matrix.summary.intervals!==23||pair?.marked!==121||
     Math.abs(pair.value-.30141203383)>1e-8||pair.value!==scatter.summary.full.slope.value)
    throw Error('Matrix mismatch '+JSON.stringify({pair,summary:matrix.summary}));
  if(h.attached)await h.attached('matrix');
  await h.capture('matrix');
  const box=await open('box',['c_ptot12'],{hinge:1.5,showStats:true});
  const {view:wide}=await invoke('geoda_view_update',{epoch,id:box.id,hinge:3});
  const high=await invoke('geoda_class_select',{epoch,id:box.id,revision:(await state()).revision,categories:[3],mode:'replace'});
  if(box.summary.legend[2].count!==15||high.selectedCount!==5)throw Error('Outliers '+JSON.stringify([box.summary,high]));
  let refreshed;
  for(let i=0;i<100;i++){
    refreshed=(await state()).windows.find(w=>w.id===avg.id&&w.ready);
    if(refreshed?.summary.periods[0].selected.n===5)break;
    await new Promise(r=>setTimeout(r,40));
  }
  if(refreshed?.summary.periods[0].selected.n!==5)throw Error('Stale linked means '+JSON.stringify(refreshed).slice(0,260));
  return {region:selected.n,df:comparison.df,intervals:matrix.summary.intervals,cells:cells.length,outliers:wide.summary.legend[2].count};
};

async function rateLists(){
  for(let i=0;i<160&&!document.querySelector('[data-study=rate] .rate-variables select');i++)
    await new Promise(r=>setTimeout(r,25));
  const lists=[...document.querySelectorAll('[data-study=rate] .rate-variables select')];
  if(lists.length!==2||lists.some(s=>s.size<4))throw Error('Expected paired selectors '+document.body.innerText.slice(0,160));
  for(const [i,name] of ['gdp','pop'].entries()){
    lists[i].value=name;
    lists[i].dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(r=>requestAnimationFrame(r));
  }
}
async function rateMenu(){
  const root=document.querySelector('[data-study=rate]');
  root.querySelector('button[type=submit]').click();
  for(let i=0;i<160&&!root.querySelector('[data-rate-map]');i++)await new Promise(r=>setTimeout(r,30));
  const map=root.querySelector('[data-rate-map]');
  if(!map)throw Error('Missing raw map '+root.textContent.slice(-150));
  map.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:150,clientY:155}));
  await new Promise(r=>requestAnimationFrame(r));
  root.querySelector('[data-rate-context]').click();
  await new Promise(r=>requestAnimationFrame(r));
  const input=root.querySelector('dialog[open] [data-rate-field]');
  if(input?.value!=='R_RAW_RT')throw Error('Missing default field '+input?.value);
}
exports.rates=async(h,invoke)=>{
  await h.load('Ceara',184);
  const {epoch}=await invoke('geoda_workspace_state',{});
  const preview=async offset=>(await invoke('geoda_rate_calculate',{epoch,kind:'risk',fields:['gdp','pop'],offset,limit:100})).rows;
  const rows=[...await preview(0),...await preview(100)].sort((a,b)=>b.value-a.value);
  if(rows.length!==184||rows.filter(r=>r.value>1).length!==9||Math.abs(rows[0].value-4.343995912)>.000001)
    throw Error('Excess risk '+JSON.stringify(rows[0]));
  await h.open('rate','Rates');
  await h.study(rateLists);
  await h.capture('rate-lists');
  await h.study(rateMenu);
  await h.capture('rate-save');
  await h.study(()=>document.querySelector('[data-study=rate] dialog').close());
  const {view}=await invoke('geoda_view_open',{epoch,kind:'eb',fields:['acu_zik_3q','pop_zikv'],rateScale:100000});
  const saved=await invoke('geoda_rate_save',{epoch,id:view.id,field:'EBS',rawField:'RAW',categoryField:'CAT'});
  const written=await invoke('geoda_table_read',{epoch:saved.epoch,fields:['acu_zik_3q','pop_zikv','RAW','EBS','CAT'],limit:200});
  if(written.rows.length!==184||written.rows.some(({values:[x,y,raw,eb,c]})=>Math.abs(raw-x/y*100000)>.00001||!(eb>0)||!(c>=1)))
    throw Error('Scaled raw rate and EB result must share the source key');
  return {top:rows[0].key,aboveOne:9,fields:saved.fields,rows:saved.rows};
};
