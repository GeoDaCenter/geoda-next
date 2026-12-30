async function driveDensityHierarchy(action,arg){
  const root=()=>document.querySelector('[data-study=hdbscan30]');
  const q=s=>root()?.querySelector(s);
  const all=s=>[...root().querySelectorAll(s)];
  async function wait(test){
    for(let i=0;i<600;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await new Promise(r=>setTimeout(r,15));
    }
    throw Error('HDBSCAN '+action+' '+arg+' '+root()?.innerText.slice(0,400));
  }
  async function changeMap(target){
    q('[data-lisa-trigger]').click();
    await wait(()=>q('.lisa-actions:not([hidden]) [data-density-space]'));
    q('[data-density-space]').click();
    await wait(()=>q(target)&&all('.d30-maps section').length===1);
  }
  async function link(slots){
    const ids=slots.slice().sort((a,b)=>a-b).join();
    const hits=s=>all(s+' [data-slot]'+'[data-selected="true"]').map(el=>+el.dataset.slot).join();
    await wait(()=>+root().dataset.count===slots.length&&hits('[data-plane]')===ids);
    await changeMap('[data-regions]');
    await wait(()=>hits('[data-regions]')===ids);
    await changeMap('[data-plane]');
  }
  const press=key=>q('[data-h56="'+key+'"]').click();
  function set(el,v){
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(v));
    el.dispatchEvent(new Event('input',{bubbles:true}));
  }
  const forest=()=>all('[data-part]').map(b=>b.dataset.part.split(',').map(Number));
  const members=()=>all('[data-member]').map(b=>[+b.dataset.member,+b.dataset.core,+b.dataset.leave,+b.dataset.delta]);
  const branch=()=>q('[data-branch-id]').dataset;
  if(action==='solve'){
    const preset='[data-density-preset="tree'+arg+'"]';
    await wait(()=>q(preset+':enabled'));
    q(preset).click();
    await wait(()=>!q('.h56')&&+q('[data-regional-setting=minPts]').value===arg&&
      +q('[data-regional-setting=minSize]').value===2&&q('[data-regional-setting=transform]').value==='raw');
    q('button[type=submit]').click();
    await wait(()=>q('[data-mst56]')&&all('[data-mst-edge]').length===8);
    return {edges:all('[data-mst-edge]').map(el=>[...el.dataset.endpoints.split(',').map(Number),+el.dataset.weight]),
      labels:all('[data-plane] [data-slot]').map(el=>+el.dataset.cluster)};
  }
  if(action==='cut'){
    if(arg===1)q('[data-mst-edge="0"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    else if(arg===2)q('[data-more]').click();
    else if(arg)set(q('[aria-label="MST edges removed"]'),arg);
    await wait(()=>q('[data-forest="'+arg+'"]'));
    return {groups:forest(),distance:+q('[data-direct]').dataset.direct,lambda:+q('[data-direct]').dataset.lambda};
  }
  if(action==='component'){
    const ids=forest()[arg];
    all('[data-part]')[arg].click();
    await link(ids);
    return true;
  }
  if(action==='mass'){
    if(arg===0)press('mass');
    else{
      if(!q('[data-child-branch="'+arg+'"]')){
        q('[data-parent-branch]').click();
        await wait(()=>q('[data-branch-id="0"]'));
      }
      q('[data-child-branch="'+arg+'"]').click();
    }
    await wait(()=>q('[data-branch-id="'+arg+'"]'));
    if(q('[data-round56]').checked)q('[data-round56]').click();
    await wait(()=>!q('[data-round56]').checked);
    const s=branch();
    const exact=members();
    q('[data-select-branch]').click();
    await link(exact.map(row=>row[0]));
    q('[data-round56]').click();
    await wait(()=>q('[data-reciprocal]'));
    return {birth:+s.birth,selected:s.retainedBranch==='true',stability:+s.stability,childMass:+s.childMass,
      rounded:+q('[data-sum56]').dataset.sum56,reciprocal:+q('[data-reciprocal]').dataset.reciprocal,
      rows:exact,display:members()};
  }
  if(action==='point'){
    q('[data-member="'+arg+'"] button').click();
    await link([arg]);
    return true;
  }
  if(action==='level'){
    press('level');
    await wait(()=>q('#density-level56'));
    const profile=[];
    for(const value of [.02,.04,.09,.12,.17,.06]){
      set(q('#density-level56'),value);
      await wait(()=>+q('#density-level56').value===value&&q('.h56-tools label')?.textContent.includes(value.toFixed(3)));
      const count=all('[data-island]').length;
      if(count!==+q('[data-islands]').dataset.islands)throw Error('Inconsistent level set rendering');
      profile.push([value,count]);
    }
    return {profile,parent:+q('[data-parent]').dataset.parent,children:+q('[data-children]').dataset.children};
  }
  throw Error(action);
}

async function visitDensityHierarchy(h){
  await h.load('Prim49',9);
  await h.open('hdbscan30','Clusters');
  const study=(...args)=>h.study(driveDensityHierarchy,...args);
  const pair=await study('solve',2);
  const cuts=[];
  for(let i=0;i<=8;i++){
    const cut=await study('cut',i);
    if(i===1||i===2){
      await study('component',0);
      cut.keys=await h.selected(i===1?8:6);
      if(i===2)await h.capture('prune-mst');
    }
    cuts.push(cut);
  }
  const mass=[];
  for(const [i,n] of [9,6,2].entries()){
    const branch=await study('mass',i);
    branch.keys=await h.selected(n);
    if(i===1)await h.capture('stability');
    mass.push(branch);
  }
  await study('point',7);
  const point=await h.selected(1);
  const level=await study('level');
  await h.capture('level-set');
  const retained=await h.selected(1);
  const four=await study('solve',4);
  four.cuts=[];
  for(let i=0;i<=8;i++)four.cuts.push(await study('cut',i));
  four.branch=await study('mass',0);
  four.branch.keys=await h.selected(9);
  await h.close();
  return {passed:true,pair,cuts,mass,point,level,retained,four};
}
module.exports={visitDensityHierarchy};
