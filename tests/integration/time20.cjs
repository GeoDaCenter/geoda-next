// Vol I §9.2–9.3. Each function may execute in an isolated renderer.
async function exerciseTimeEditor20(groups=['p_P614NS','p_PJOB','p_PHA','p_CAR']){
  const root=()=>document.querySelector('[data-study=timeEditor]');
  const q=s=>root()?.querySelector(s);
  const read=()=>Array.from(q('[aria-label="Grouped Variables"]').options,o=>o.value);
  const wait=async(check,label)=>{
    for(let i=0;i<500;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(check())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Time Editor '+label+' '+root()?.textContent.slice(-260));
  };
  function input(el,value){
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event('input',{bubbles:true}));
  }
  const labels=['2000','2010','2020'];
  const include=()=>q('[aria-label="Include variables"]');
  const create=()=>q('[aria-label="Create group"]');
  await wait(()=>include(),'open');
  for(const [i,name] of groups.entries()){
    for(const [j,suffix] of ['00','10','20'].entries()){
      const field=name+suffix,sel=q('[aria-label="Ungrouped Variables"]');
      sel.value=field;
      if(sel.value!==field)throw Error('Missing variable '+field);
      sel.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>!include().disabled,'include '+field);
      if(j===0)sel.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
      else include().click();
      await wait(()=>q('.t20-list tbody')?.rows[j]?.querySelector('button')?.textContent===field,field);
      if(!i)input(q('[aria-label="Time '+j+'"]'),labels[j]);
    }
    input(q('[aria-label="Group name"]'),name);
    await wait(()=>!create().disabled,'add '+name);
    create().click();
    await wait(()=>read()[i]===name && !root().querySelector('output').textContent.includes('Working'),'group '+name);
  }
  const last=groups.at(-1);
  for(const next of [last+'_copy',last]){
    const btn=Array.from(root().querySelectorAll('button')).find(el=>el.textContent==='Edit group…');
    await wait(()=>btn&&!btn.disabled,'group edit');
    btn.click();
    await wait(()=>q('[aria-label="Update group"]'),'edit existing');
    input(q('[aria-label="Group name"]'),next);
    await wait(()=>q('[aria-label="Group name"]').value===next,'rename group');
    q('[aria-label="Update group"]').click();
    await wait(()=>read().at(-1)===next&&create(),'saved group');
  }
  const result={groups:read(),labels:Array.from(root().querySelectorAll('.t20-list input'),el=>el.value)};
  if(result.labels.join()!==labels.join() || result.groups.join()!==groups.join())throw Error('Time Editor groups');
  return result;
}

async function exerciseTimePlayer20(index){
  const root=()=>document.querySelector('[data-study=timePlayer]');
  const q=s=>root()?.querySelector(s);
  const current=()=>q('select[aria-label="Current time"]');
  const wait=async(check,label)=>{
    for(let i=0;i<500;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(check())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Time Player '+label+' '+root()?.textContent.slice(-240));
  };
  await wait(()=>current() && !current().disabled,'open');
  if((+current().value+1)%3===index)q('[aria-label="Next period"]').click();
  else if(+current().value!==index){
    current().value=index;
    current().dispatchEvent(new Event('change',{bubbles:true}));
  }
  await wait(()=>+current().value===index && !current().disabled,'seek '+index);
  const time=current().selectedOptions[0].textContent;
  if(time!==String(2000+10*index))throw Error('Unexpected period '+time);
  return {index,time};
}

async function exerciseTimeBox20(){
  const root=()=>document.querySelector('[data-study=box]');
  const q=s=>root()?.querySelector(s);
  const numbers=()=>JSON.parse(root()?.dataset.numbers||'null');
  const wait=async(check,label)=>{
    for(let i=0;i<500;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(check())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Time box '+label+' '+root()?.textContent.slice(-260));
  };
  await wait(()=>q('select[name=setting]'),'open');
  q('select[name=setting]').value='p_P614NS';
  q('button[type=submit]').click();
  await wait(()=>numbers()?.kind==='timebox'&&numbers().values.length===3,'all periods');
  const values=numbers().values;
  const medians=values.map(b=>+b[0].toFixed(2)),iqr=values.map(b=>+b[1].toFixed(2)),upper=values.map(b=>b[3]);
  if(medians.join()!=='9.13,4.53,4.51'||iqr.join()!=='6.79,4.27,3.85'||upper.join()!=='16,13,22')
    throw Error('Unexpected dynamic box statistics '+JSON.stringify(values));
  const select=q('[aria-label="Number of Box Plots"]');
  for(const value of [2,0]){
    select.value=value;
    select.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>numbers().values.length===(value||3),'boxes '+value);
  }
  q('[data-period="2"][data-outliers=upper]').click();
  await wait(()=>+q('canvas[data-layer=fallback]').dataset.selected===22,'2020 upper outliers');
  return {medians,iqr,upper,selected:22};
}

async function exerciseTimeScatter20(){
  const root=()=>document.querySelector('[data-study=SCATTER]');
  const q=s=>root()?.querySelector(s);
  const model=()=>JSON.parse(root()?.dataset.numbers||'null');
  const wait=async(check,label)=>{
    for(let i=0;i<500;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(check())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Time scatter '+label+' '+root()?.textContent.slice(-240));
  };
  const set=(field,value)=>{
    const el=q('[aria-label="Scatter Plot '+field+'"]');
    el.value=value;
    if(el.value!==value)throw Error('Missing '+field+' '+value);
    el.dispatchEvent(new Event('change',{bubbles:true}));
  };
  await wait(()=>q('[aria-label="Scatter Plot Y"]'),'open');
  for(const axis of ['X','Y']){
    set(axis,'p_PJOB');
    await wait(()=>q('[aria-label="Scatter Plot '+axis+' Time"]'),'group '+axis);
  }
  q('[data-lisa-trigger]').click();
  await wait(()=>q('.lisa-actions:not([hidden])'),'LOWESS options');
  q('[data-submenu="Smoother"]').click();
  q('.lisa-actions summary').click();
  const span=q('[aria-label=Bandwidth]');
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(span),'value').set.call(span,'0.4');
  span.dispatchEvent(new Event('input',{bubbles:true}));
  await wait(()=>+q('[aria-label=Bandwidth]').value===.4,'span');
  Array.from(q('.lisa-actions').querySelectorAll('label')).find(l=>l.textContent.includes('Show LOWESS')).querySelector('input').click();
  window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
  const slopes=[],r2=[];
  for(const [a,b,expected] of [['00','10',.288],['10','20',.600]]){
    set('X Time','p_PJOB'+a);
    await wait(()=>q('[aria-label="Scatter Plot X Time"]').value==='p_PJOB'+a,'X time');
    set('Y Time','p_PJOB'+b);
    await wait(()=>+model()?.full?.slope.value.toFixed(3)===expected && q('[data-curve="570"]'),'fit '+b);
    slopes.push(+model().full.slope.value.toFixed(3));
    r2.push(+model().full.r2.toFixed(3));
  }
  if(r2.join()!=='0.1,0.249')throw Error('Unexpected R² '+r2);
  return {slopes,r2,span:.4};
}

module.exports={exerciseTimeEditor20,exerciseTimePlayer20,exerciseTimeBox20,exerciseTimeScatter20};
