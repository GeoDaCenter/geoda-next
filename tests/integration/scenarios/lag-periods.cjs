async function spatialPeriods(step){
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+(q('.tool-error')?.textContent||q('#tools-ready')?.innerText?.slice(0,270)));
  };
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
  const set=async(id,value)=>{
    const sel='#calc-'+id;
    await wait(()=>q(sel)?.matches(':enabled'));
    const el=q(sel);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    if(q(sel)?.value!==value)throw Error('Not set '+sel+' '+value);
  };
  if(step==='apply'){
    const epoch=q('[data-preview]').dataset.epoch;
    await click('#tools-apply');
    await wait(()=>q('tbody[data-epoch]')&&q('tbody[data-epoch]').dataset.epoch!==epoch&&q('#calculator-toggle'));
    return true;
  }
  await click('#calculator-toggle');
  await wait(()=>q('#tools-ready[data-ready=true]'));
  const preview=async()=>{
    await click('#tools-preview');
    await wait(()=>q('#calc-confirm')&&q('[data-preview] tr'));
    const first=q('[data-preview]').rows[0];
    if(first.cells.length!==7)throw Error('Missing period');
    return [1,3,5].map(i=>Number(first.cells[i].textContent));
  };
  await click('#calc-date');await set('target','p_CAR');
  await set('date-format','%Y%m%d%H%M%S');
  await set('date-constant','20201211162345');
  const years=await preview();
  if(years.some(y=>y!==2020))throw Error('Year output');
  await click('#calc-rates');await set('x','p_PHA00');await set('y','PTOT00');
  await set('time-x','all');
  const rates=await preview();
  await click('#calc-lag');
  await wait(()=>q('#calc-weights')?.value==='K4');
  await set('x','p_PHA00');await set('time-x','all');
  const lags=await preview();
  await click('#lag69-detail');
  await wait(()=>q('#lag69-period')?.options.length===3&&q('#lag69-summary'));
  const periods=q('#lag69-period');
  periods.value='2';periods.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>q('.lag69')?.innerText.includes('p_PHA20')&&q('#lag69-summary')&&document.querySelectorAll('[data-term69]').length===4);
  await set('confirm','p_CAR');await wait(()=>q('#tools-apply:enabled'));
  return {years,rates,lags,details:periods.selectedOptions[0].textContent};
}
async function lagPeriods({call,toolbar,drive,menu,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const labels=['2000','2010','2020'],cols=name=>labels.map(y=>name+y.slice(2));
  for(const name of ['p_CAR','p_PHA'])await call('geoda_time_group',{epoch,name,labels,fields:cols(name)});
  await call('geoda_weights',{epoch,action:'create',kind:'knn',k:4,name:'K4'});
  const state=()=>call('geoda_workspace_state',{});
  const read=async()=>{
    const rows=[];
    for(let offset=0;offset<570;offset+=200)
      rows.push(...(await call('geoda_table_read',{epoch,offset,limit:200,fields:[...cols('p_CAR'),...cols('p_PHA'),'PTOT00']})).rows);
    if(rows.length!==570)throw Error('Records');
    return rows;
  };
  const orig=await read();
  const resultGroup='p_CAR',fields=['p_PHA','PTOT00'];
  const lag=args=>call('geoda_spatial_lag',{epoch,resultGroup,x:'p_PHA',...args});
  const rate=args=>call('geoda_rate_calculate',{epoch,resultGroup,fields,kind:'rate',...args});
  const date=args=>call('geoda_calculator',{epoch,resultGroup,op:'date',part:'Year',pattern:'%Y%m%d%H%M%S',...args});
  const {neighbors}=await call('geoda_weights',{epoch,action:'inspect',key:orig[0].key});
  const expected=[3,4,5].map(j=>orig.filter(r=>neighbors.includes(r.key)).reduce((s,r)=>s+r.values[j],0)/4);
  const check=(a,b)=>{if(!Number.isFinite(a)||Math.abs(a-b)>1e-10)throw Error(a+' expected '+b)};
  const lagPage=await lag({limit:1}),ratePage=await rate({limit:1});
  const dates=await date({constant:'20201211162345',limit:1});
  const spatial=await rate({kind:'spatialrate',weightsName:'K4',limit:1});
  const region=orig.filter((r,i)=>i===0||neighbors.includes(r.key));
  const sum=j=>region.reduce((s,r)=>s+r.values[j],0);
  spatial.rows[0].values.forEach((v,j)=>check(v,sum(j+3)/sum(6)));
  for(const run of [()=>date({constant:'n/a',confirm:resultGroup}),()=>lag({weightId:orig[0].key}),()=>rate({confirm:resultGroup,field:'Bad'})]){
    let denied=false;try{await run()}catch{denied=true}
    if(!denied)throw Error('Accepted invalid combination');
  }
  await call('geoda_table_show',{epoch});
  const info=await drive('table',spatialPeriods,'lagPeriods385');
  for(let i=0;i<3;i++){
    check(info.lags[i],expected[i]);check(lagPage.rows[0].values[i],expected[i]);
    check(info.rates[i],orig[0].values[3+i]/orig[0].values[6]);
    check(ratePage.rows[0].values[i],info.rates[i]);check(info.years[i],dates.rows[0].values[i]);
  }
  if(capture)await capture('table');
  await drive('table',spatialPeriods,'apply');
  epoch=(await state()).epoch;
  const after=await read();
  for(let j=0;j<3;j++)check(after[0].values[j],expected[j]);
  epoch=(await rate({confirm:resultGroup})).epoch;
  const saved=await read();
  for(let i=0;i<570;i++)for(let j=0;j<3;j++)check(saved[i].values[j],orig[i].values[j+3]/orig[i].values[6]);
  return {info,cells:570*3,neighbors,expected};
}
module.exports={lagPeriods};
