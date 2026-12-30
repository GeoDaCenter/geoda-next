// The same function executes inside each Electron study and Web floating view.
async function exerciseLocalJoinCounts(kind,expected){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const stats=()=>JSON.parse(root()?.dataset.numbers||'null');
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(check,label){
    for(let i=0;i<750;i++){
      const error=q('[role=alert]');
      if(error)throw Error(kind+' '+label+' '+error.innerText);
      if(check())return;
      await tick();
    }
    throw Error(kind+' '+label+' '+root()?.innerText.slice(-240));
  }
  async function choose(s,v){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const e=q(s);
    if(e.value!==v){
      e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));
      await tick();
    }
    if(q(s)?.value!==v)throw Error('Expected '+s+' = '+v);
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'),s);
    q(s).click();await tick();
  }
  const quantile=kind.startsWith('quantile');
  if(kind==='joinCo'){
    const candidate=field=>'#lisa29-fields input[value="'+field+'"]';
    const first=candidate(expected.fields[0]);
    await click(first);await click(first);
    if(q(first).checked)throw Error('Candidate was not removed');
    for(const field of expected.fields)await click(candidate(field));
  }else if(kind==='quantileMulti'){
    if(expected.separate)await click('#lisa29-separate');
    for(const [i,field] of expected.fields.entries()){
      await choose('#lisa29-source',field);
      if(quantile)await choose('#lisa29-at',String(expected.at[i]));
      await click('#lisa29-add');
      await wait(()=>q('#lisa29-target tbody').rows.length===i+1,'Add '+field);
    }
  }else{
    for(const [i,field] of expected.fields.entries())await choose('#lisa29-variable-'+i,field);
    if(quantile)await choose('#lisa29-at','5');
  }
  if(quantile)await click('#lisa29-write');
  await choose('#lisa26-permutations','999');
  await click('#lisa26-run');
  await wait(()=>stats()?.permutations===999&&q('[data-lisa-significance="1"]'),'Significance map');
  const {fields,counts,cuts,sites,seed,breaks}=stats();
  if(fields.join()!==expected.fields.join()||counts[1]!==expected.n||sites!==expected.sites||seed!==123456789)
    throw Error('Unexpected '+JSON.stringify(stats()));
  if(q('[data-lisa-map=cluster]'))throw Error('Join Count should only show the significance map');
  await click('#lisa26-save');
  await wait(()=>q('.lisa-save input[type=text]'),'Save Results');
  const names=Array.from(root().querySelectorAll('.lisa-save input[type=text]'),e=>e.value);
  const required=['JC','NN','PP_VAL'];
  if(quantile)required.push(...fields.map((_,i)=>kind==='quantileLocal'?'QT':'QT'+(i+1)));
  if(required.some(f=>!names.includes(f)))throw Error('Expected '+required+' in '+names);
  await click('#lisa26-done');
  if(expected.filtered){
    await choose('#lisa26-filter','0.01');
    await wait(()=>stats()?.counts[1]===expected.filtered,'Filter p ≤ 0.01');
  }
  await click('#lisa26-select');
  await click('#lisa26-cores');
  const selected=expected.filtered||expected.n;
  await wait(()=>+root()?.dataset.count===selected,'Select cores');
  return {passed:true,fields,counts,cuts,sites,seed,breaks,names,selected};
}
async function visitJoinCountMaps(h){
  await h.load('ChicagoSDOH',791);
  const r={passed:true};
  for(const [kind,tag,expected] of [
    ['joinLocal','joinLocal',{fields:['Hisp'],sites:173,n:130,filtered:98}],
    ['joinBi','joinBi',{fields:['Blk','Hisp'],sites:287,n:7}],
    ['joinCo','joinCo',{fields:['Blk','CAR'],sites:167,n:88,filtered:59}],
    ['quantileLocal','quantileLocal',{fields:['ChldPvt14'],sites:158,n:78}],
    ['quantileMulti','quantileOutlier',{fields:['ChldPvt14','ChldPvt14'],at:[1,5],separate:true,sites:158,n:1}],
    ['quantileMulti','quantileMulti',{fields:['ChldPvt14','EP_CROWD','EP_UNINSUR'],at:[5,5,5],sites:19,n:8}]
  ]){
    await h.open(kind,'Space');
    const report=await h.study(exerciseLocalJoinCounts,kind,expected);
    r[tag]={...report,keys:await h.selected(report.selected)};
    await h.capture(tag);
    await h.close();
  }
  return r;
}
module.exports={visitJoinCountMaps};
