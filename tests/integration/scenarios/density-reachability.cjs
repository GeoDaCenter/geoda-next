async function inspectReachability(action,arg){
  const root=()=>document.querySelector('[data-study=dbscan30]');
  const q=s=>root()?.querySelector(s);
  const all=s=>[...root().querySelectorAll(s)];
  async function wait(test){
    for(let i=0;i<600;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await new Promise(r=>setTimeout(r,15));
    }
    throw Error(action+' '+JSON.stringify(arg)+' '+root()?.innerText.slice(-450));
  }
  async function choose(el,v){
    el.value=String(v);
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>el.value===String(v));
  }
  const dots=()=>all('.trace51 circle[data-role]');
  const roles=()=>dots().map(el=>el.dataset.role);
  const degree=()=>q('[data-degree]').dataset.degree.split(',').map(Number);
  async function linked(slots){
    const ids=slots.slice().sort((a,b)=>a-b).join();
    // The border audit also renders a region map. Verify each view separately.
    const linkedViews=s=>{
      const views=all(s);
      return views.length&&views.every(view=>Array.from(view.querySelectorAll('[data-slot][data-selected="true"]'),
        el=>+el.dataset.slot).join()===ids);
    };
    await wait(()=>+root().dataset.count===slots.length&&linkedViews('[data-plane]')&&linkedViews('[data-regions]'));
  }
  if(action==='solve'){
    const preset='[data-density-preset='+arg+']';
    await wait(()=>q(preset+':enabled'));
    q(preset).click();
    await wait(()=>!q('.trace51')&&q('[data-regional-setting=transform]').value==='raw');
    q('button[type=submit]').click();
    await wait(()=>q('.trace51')&&dots().length===9);
    if(arg==='xy'){
      const choice=q('[aria-label="Display clusters or roles"]');
      await choose(choice,'role');
      await wait(()=>all('[data-density-role]').length===3);
      if(!all('[data-density-role]').every(el=>el.innerText.includes('(3)')))throw Error('DBSCAN role counts');
      await choose(choice,'cluster');
      await wait(()=>q('[data-density-group="0"]')?.innerText.includes('Not Clustered (3)'));
    }
    q('[data-db-tab=inspect]').click();
    return {maxmin:+q('[data-maxmin]').dataset.maxmin,radius:+q('[data-maxmin]').dataset.radius,degree:degree(),roles:roles(),
      clusters:dots().map(el=>+el.dataset.cluster),core:dots().map(el=>+el.dataset.core),
      edges:all('.trace51 [data-edge]').map(el=>[...el.dataset.edge.split(',').map(Number),+el.dataset.distance])};
  }
  if(action==='pick'){
    q('[data-role-group='+arg[0]+']').click();
    await linked(roles().flatMap((k,i)=>k===arg[0]?[i]:[]));
    return true;
  }
  if(action==='trace'){
    const snapshots=[];
    q('[data-replay]').click();
    for(let i=0;i<18;i++){
      await wait(()=>+q('[data-step]')?.dataset.step===i);
      const current=+q('[aria-label="From point"]').value;
      const added=JSON.parse(q('[data-step]').dataset.assigned);
      await linked(added.length?added:[current]);
      snapshots.push({current,added,roles:roles()});
      if(q('[data-next]').disabled)break;
      q('[data-next]').click();
    }
    q('[data-final]').click();
    await wait(()=>q('[data-chain]'));
    return snapshots;
  }
  if(action==='path'||action==='swap'){
    const a=q('[aria-label="From point"]'),b=q('[aria-label="To point"]');
    if(action==='swap')q('[data-swap-points]').click();
    else {await choose(a,arg[0]);await choose(b,arg[1]);}
    await wait(()=>+a.value===arg[0]&&+b.value===arg[1]);
    const path=JSON.parse(q('[data-chain]').dataset.chain);
    if(path.length>1){q('[data-inspect-path]').click();await linked(path);}
    return {path,mutual:+q('[data-mutual]').dataset.mutual};
  }
  if(action==='reachable'){
    q('[data-inspect-reachable]').click();
    await linked([0,3,4,5,6]);
    return true;
  }
  throw Error(action);
}

async function inspectDensityCore(action,arg){
  const root=()=>document.querySelector('[data-study=hdbscan30],[data-study=heat30]');
  const q=s=>root()?.querySelector(s);
  const all=s=>[...root().querySelectorAll(s)];
  async function wait(test){
    for(let i=0;i<700;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(test())return;
      await new Promise(r=>setTimeout(r,15));
    }
    throw Error(action+' '+arg+' '+root()?.innerText.slice(0,450));
  }
  async function choose(selector,v){
    const el=q(selector);
    if(!Array.from(el.options).some(o=>o.value===v))throw Error('Missing '+v);
    el.value=v;
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q(selector)?.value===v);
  }
  const plane=()=>q('[data-plane]');
  const circles=()=>all('[data-plane] [data-kernel]');
  async function popup(key){
    plane().dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('.heat51[open]')||q('.lisa-actions:not([hidden]) [data-heat-options]'));
    if(!q('.heat51[open]'))q('[data-heat-options]').click();
    const btn='[data-heat-command='+key+']:enabled';
    await wait(()=>q('.heat51[open]')&&q(btn));
    q(btn).click();
  }
  async function apply(){
    await wait(()=>q('[data-heat-apply]'));
    q('[data-heat-apply]').click();
    await wait(()=>!q('.heat51'));
  }
  if(action==='run'){
    const preset='[data-density-preset='+arg+']';
    await wait(()=>q(preset));
    q(preset).click();
    await wait(()=>all('[data-candidate]:checked').sort((a,b)=>a.dataset.variable-b.dataset.variable).map(el=>el.value).join()==='COORD_X,COORD_Y');
    q('button[type=submit]').click();
    await wait(()=>plane()&&all('[data-plane] [data-slot]').length===261);
    if(arg==='heat')return true;
    return JSON.parse(q('[data-density-summary]').dataset.densitySummary);
  }
  if(action==='bandwidth'){
    await popup('radius');
    await wait(()=>q('[aria-label="Bandwidth slider"]'));
    const slider=q('[aria-label="Bandwidth slider"]');
    const radius=Math.floor(Number(slider.max)*.4);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(slider,String(radius));
    slider.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>+q('.heat51 input[type=number]').value===radius);
    await apply();
    await wait(()=>circles().length===261&&circles().every(c=>+c.dataset.radius===radius));
    return true;
  }
  if(action==='field'){
    await popup('field');
    await wait(()=>q('[data-radius-field]'));
    if(arg){
      await choose('[data-radius-field]','HDB_CORE');
      await choose('[data-radius-group]','CL');
    }
    await apply();
    await wait(()=>circles().length===261&&(!arg||q('[data-regional-setting=coreField]').value==='HDB_CORE'));
    const ordered=circles().sort((a,b)=>+a.dataset.kernel- +b.dataset.kernel);
    const attr=(el,name)=>el.getAttribute(name);
    const dots=all('[data-plane] [data-slot]');
    const rows=ordered.map((el,i)=>{
      if(+el.dataset.kernel!==i||+dots[i].dataset.slot!==i||el.dataset.group!==dots[i].dataset.cluster||
        attr(el,'cx')!==attr(dots[i],'cx')||attr(el,'cy')!==attr(dots[i],'cy'))throw Error('Misaligned radius '+i);
      return [+attr(el,'cx'),+attr(el,'cy'),+el.dataset.radius,+attr(el,'r'),+el.dataset.group,attr(el,'fill')];
    });
    return {scale:+q('[data-kernel-map]').dataset.scale,rows};
  }
  if(action==='options'){
    await popup('opacity');
    await wait(()=>q('.heat51 input[type=range]'));
    const el=q('.heat51 input[type=range]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'.72');
    el.dispatchEvent(new Event('input',{bubbles:true}));
    await apply();
    await popup('top');
    await wait(()=>plane().lastElementChild?.matches('[data-kernel-map]'));
    const alpha=+circles()[0].getAttribute('fill-opacity');
    await popup('display');
    await wait(()=>!circles().length);
    await popup('display');
    await wait(()=>circles().length===261);
    return {top:plane().lastElementChild.matches('[data-kernel-map]'),alpha};
  }
  if(action==='pick'){
    q('[data-density-group="1"]').click();
    await wait(()=>+root().dataset.count===68&&all('[data-plane] [data-selected="true"]').length===68);
    return true;
  }
  if(action==='save'){
    q('.d30-save summary').click();
    await wait(()=>q('.d30-save[open]'));
    q('[data-density-save]').click();
    return true;
  }
  throw Error(action);
}

async function readDensityFields(){
  const q=s=>document.querySelector(s);
  const fields=['CL','HDB_CORE','HDB_PVAL','HDB_OUT'];
  const index=k=>q('[data-column="'+k+'"]')?.closest('th').dataset.fieldIndex;
  for(let i=0;i<600;i++){
    if(fields.every(k=>index(k)!=null)&&q('tbody[data-epoch]')?.closest('table').ariaBusy==='false'){
      const rows=[...q('tbody[data-epoch]').querySelectorAll('tr[data-key]')];
      return rows.slice(0,10).map(row=>[row.dataset.key,
        ...fields.slice(0,2).map(k=>+row.querySelector('td[data-cell-index="'+index(k)+'"]').title)]);
    }
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('HDBSCAN fields not saved');
}

async function visitDensityReachability(h){
  const graph=(...args)=>h.study(inspectReachability,...args);
  const core=(...args)=>h.study(inspectDensityCore,...args);
  await h.load('Prim49',9);
  await h.open('dbscan30','Clusters');
  const automatic=await graph('solve','maxmin');
  const nine=await graph('solve','xy');
  const roles={};
  for(const [role,n] of [['Core',3],['Border',3],['Noise',3]]){
    await graph('pick',[role,n]);
    roles[role]=await h.selected(n);
  }
  await h.capture('dbscan-noise');
  const trace=await graph('trace');
  const direct=await graph('path',[1,0]);
  direct.keys=await h.selected(2);
  const reverse=await graph('swap',[0,1]);
  const blocked=await graph('path',[1,7]);
  const chain=await graph('path',[1,6]);
  chain.keys=await h.selected(3);
  await h.capture('dbscan-path');
  await graph('reachable');
  const reachable=await h.selected(5);
  await h.close();
  await h.load('ItalyBanks',261);
  await h.open('hdbscan30','Clusters');
  const summary=await core('run','meters');
  const projected=await core('field',false);
  await h.capture('hdbscan-meters');
  await core('pick');
  const chosen=await h.selected(68);
  await core('save');
  const saved=await h.table(readDensityFields);
  await h.closeAfterSave();
  await h.open('heat30','Map');
  await core('run','heat');
  await core('bandwidth');
  await h.capture('heat-uniform');
  const restored=await core('field',true);
  const options=await core('options');
  await core('pick');
  const linked=await h.selected(68);
  await h.capture('hdbscan-heat');
  await h.close();
  return {passed:true,automatic,nine,roles,trace,direct,reverse,blocked,chain,reachable,
    summary,projected,chosen,saved,restored,options,linked};
}
module.exports={visitDensityReachability};
