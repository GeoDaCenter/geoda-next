const {readCalculatedFields}=require('./field-calculator.cjs');

async function comparisonWeights(){
  const q=s=>document.querySelector('[data-study=weights22] '+s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,22));
  async function wait(test){
    for(let i=0;i<720;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(test+' '+q('.wm22')?.innerText.slice(-200));
  }
  async function click(s){await wait(()=>q(s)?.matches(':enabled'));q(s).click();await tick()}
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const e=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,value);
    e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    if(q(s)?.value!==String(value))throw Error('Set '+s+' to '+value);
  }
  const result={};
  for(const name of ['q1','q2','k6','idk6','region']){
    await wait(()=>q('#weights22-id')||q('#weights22-new:enabled'));
    if(!q('#weights22-id'))await click('#weights22-new');
    await set('#weights22-id','mun');
    if(name[0]==='q'){
      await click('#weights22-contiguity');
      if(name==='q2'){
        await set('#weights22-order',2);
        await click('#weights22-lower');
      }
    }else if(name==='region'){
      await click('#weights22-distance');
      await set('#distance22-method','block');
      await click('#weights22-block-fields [value="Region"]');
    }else{
      await click(name==='idk6'?'#weights22-advanced':'#weights22-distance');
      await set('#distance22-method','knn');
      await set('[aria-label="Distance metric"]','km');
      await set('[aria-label="Number of neighbors"]',6);
    }
    await set('#weights22-name',name);
    await click('#weights22-create');
    await wait(()=>q('#weights22-active:enabled')?.value===name&&q('.wm22')?.dataset.weights===name&&
      q('[data-property=Links]')&&!q('#weights22-create'));
    result[name]=+q('[data-property=Links]').textContent.replaceAll(',','');
  }
  return result;
}

async function driveRateComparison(step,source,target){
  const root=()=>document.querySelector(step==='reference'?'[data-study=mapOutput]':'[data-study=spatialrate],[data-study=spatialeb]');
  const q=s=>root()?.querySelector(s),all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,22));
  async function wait(test){
    for(let i=0;i<780;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+source+' '+target+' '+test+' '+root()?.innerText.slice(-320));
  }
  async function click(s){await wait(()=>q(s)?.matches(':enabled'));q(s).click();await tick()}
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const e=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,value);
    e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    if(q(s)?.value!==String(value))throw Error('Set '+s+' to '+value);
  }
  const paths=i=>'[data-side124="'+i+'"] [data-rate-map] path[data-slot]';
  const marked=i=>all(paths(i)+'[data-selected="true"]').map(p=>+p.dataset.slot);
  const values=i=>all(paths(i)).map(p=>[+p.dataset.slot,+p.dataset.value,+p.dataset.class]);
  if(step==='reference'){
    await wait(()=>all(paths(0)).length===570&&(!target||marked(0).length===target));
    return target?marked(0):values(0);
  }
  if(step==='end'){
    if(q('[data-pair124]'))await click('[data-compare124]');
    await wait(()=>!q('[data-pair124]'));
    return;
  }
  if(step==='save'){
    await click('[data-both64]');
    await wait(()=>q('[data-raw64]')?.value==='R_EBS'&&q('[data-rate-field]').value==='R_SPAT_EBS');
    q('[data-save-rates]').click();
    return;
  }
  if(step==='select'){
    if(source==='move'){q('[data-transitions124] summary').click();await tick()}
    await click(source==='move'?'[data-shift124="4-3"]':'[data-upper124]');
    await wait(()=>marked(1).length===target);
    return marked(1);
  }
  if(step==='hinge'){
    await set('[data-rate-theme]','box30');
    await click('button[type=submit]');
    await wait(()=>all('[data-rate-map] path[data-slot]').length===570&&q('[data-source124]'));
  }
  if(step==='start'){
    await wait(()=>q('[data-rate-case=DIS20]')&&q('[data-rate-weights]'));
    await click('[data-rate-case=DIS20]');
    await set('[data-rate-weights]',target);
    await click('button[type=submit]');
    await wait(()=>all('[data-rate-map] path[data-slot]').length===570&&q('[data-source124]'));
  }
  if(q('[data-source124]').value!==source)await set('[data-source124]',source);
  await click('[data-compare124]');
  await wait(()=>q('[data-pair124]')?.dataset.source===source&&all(paths(1)).length===570);
  q('[data-pair124]').scrollIntoView({block:'center'});
  return {name:q('[data-rate-field]').value,title:q('[data-rate-title]').textContent,
    correlation:+q('[data-correlation124]').dataset.correlation124,
    classified:+q('[data-changes124]').dataset.changes124,upper:+q('[data-upper124]').dataset.upper124,
    moves:Object.fromEntries(all('[data-shift124]').map(el=>[el.dataset.shift124,+el.dataset.n])),
    maps:[values(1)]};
}

async function visitRateComparison(h){
  await h.load('Oaxaca',570);
  await h.open('weights22','Tools');
  const matrices=await h.study(comparisonWeights);
  await h.close();
  const d={passed:true,matrices};
  for(const name of ['q1','q2','idk6','region']){
    const kind=name==='region'?'spatialeb':'spatialrate';
    await h.open(kind,'Rates');
    async function exercise(step,source,target){
      const result=await h.study(driveRateComparison,step,source,target);
      if(h.attached)await h.attached('mapOutput');
      const first=await h.study(driveRateComparison,'reference',null,step==='select'?target:0);
      if(h.attached)await h.attached(kind);
      if(step==='select')return [first,result];
      result.maps.unshift(first);
      return result;
    }
    const source=name==='idk6'?'weights:k6':name==='region'?'eb':'rate';
    d[name]=await exercise('start',source,name);
    if(name==='q2'){
      d.both=await exercise('pair','weights:q1',name);
      d.entered=await exercise('select','upper',12);
      d.twelve=await h.selected(12);
      await h.capture('queen-pair');
    }
    if(name==='idk6')await h.capture('inverse-pair');
    if(name==='region'){
      d.shift=await exercise('select','move',4);
      d.four=await h.selected(4);
      d.upper=await exercise('select','upper',5);
      d.five=await h.selected(5);
      await h.capture('eb-pair');
      d.wide=await exercise('hinge','eb',name);
      d.enteredWide=await exercise('select','upper',1);
      d.one=await h.selected(1);
      await h.capture('eb-wide');
      await h.study(driveRateComparison,'save');
      await h.closeAfterSave();
      d.saved=await h.table(readCalculatedFields,['R_EBS','R_SPAT_EBS'],570);
    }else {
      await h.study(driveRateComparison,'end');
      await h.close();
    }
  }
  return d;
}
module.exports={visitRateComparison};
