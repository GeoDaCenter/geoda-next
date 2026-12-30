// Self-contained functions run both in Electron's isolated renderer and on Web.
async function inspectCustomLegend(action,value){
  const q=s=>document.querySelector(s);
  const legend=()=>q('.gda-legend');
  const all=()=>[...legend().querySelectorAll('[data-legend-item]')];
  const sleep=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<450;i++){if(test())return;await sleep();}
    throw Error('Map legend '+action+' '+value+' '+q('#legend-options .lg-ranks')?.outerHTML+' '+legend()?.outerHTML.slice(0,280)+' '+q('[role=alert]')?.textContent);
  }
  function right(el){el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));}
  async function select(id,text){
    const el=()=>q('#theme-'+id);
    await wait(()=>el()?.querySelector('option[value="'+text+'"]'));
    if(el().value===text)return;
    el().value=text;
    el().dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>el()?.value===text);
  }
  const state=()=>({
    field:legend().dataset.mapField,method:legend().dataset.method,
    breaks:JSON.parse(legend().dataset.breaks),
    counts:all().map(b=>+b.dataset.count),labels:all().map(b=>b.querySelector('.gda-class-label').textContent),
    ties:all().map(b=>+(b.querySelector('[data-ties]')?.dataset.ties||0)),
  });
  if(action==='init'){
    for(const [id,text] of Object.entries({field:'housing',method:'geoquantile',k:'5'}))
      await select(id,text);
    await wait(()=>legend()?.dataset.method==='geoquantile'&&all()[2]?.querySelector('[data-ties="7"]'));
    return state();
  }
  if(action==='inspect'){
    right(all()[2]);
    await wait(()=>q('#legend-options[open] button[data-rank-tie="'+value+'"]'));
    return [...q('#legend-options').querySelectorAll('.lg-ranks button')].map(b=>b.textContent);
  }
  if(action==='go'){
    q('#legend-options button[data-rank-tie="'+value+'"]').click();
    await wait(()=>!q('#legend-options')&&+all()[2]?.dataset.selected===38);
    return true;
  }
  if(action==='menu'){
    right(q('.plot.map'));
    await wait(()=>q('#brush-menu'));
    const item=[...q('#brush-menu').querySelectorAll('button')].find(b=>b.textContent===value);
    if(!item||item.disabled)throw Error('Unavailable menu '+value);
    if(item.closest('details'))item.closest('details').querySelector('summary').click();
    if(value==='Outlines Visible'&&!q('#map-boundary-option').disabled)throw Error('Boundary active with outlines');
    const old=item.getAttribute('aria-checked');
    item.click();
    await wait(()=>!q('#brush-menu'));
    return old;
  }
  if(action==='style'){
    if(value==='hide'||value==='show'){
      await wait(()=>!!q('#map-status')===(value==='show'));
      return q('#map-status')?.textContent??null;
    }
    if(value==='boundary'){
      await wait(()=>legend()?.dataset.mapBoundary==='true');
      return true;
    }
    if(value==='outline'){
      await wait(()=>all()[0]?.querySelector('.gda-swatch')?.style.boxShadow==='none');
      return true;
    }
    await wait(()=>q('#legend-options[open]'));
    const result=['#legend-outlines','#map-boundary','#map-show-status'].map(id=>q(id).checked);
    [...q('#legend-options').querySelectorAll('button')].find(b=>b.textContent==='Cancel').click();
    await wait(()=>!q('#legend-options'));
    return result;
  }
  if(action==='labels'){
    await wait(()=>legend()?.dataset.method==='custom:Custom1');
    await select('field',value);
    await wait(()=>legend()?.dataset.mapField===value&&all().length===5);
    const i=value==='sanitation'?4:0;
    all()[i].click();
    await wait(()=>+all()[i].dataset.selected===+all()[i].dataset.count);
    return state();
  }
  throw Error(action);
}

async function inspectClassTable(target,ranks){
  const q=s=>document.querySelector(s);
  const button=()=>q('button[data-column="housing"]');
  const row=rank=>q('tr[data-rank="'+rank+'"]');
  for(let i=0;i<450;i++){
    if(row(target)?.getAttribute('aria-selected')==='true'&&button()?.closest('th').getAttribute('aria-sort')==='ascending'
        &&row(target).closest('table').getAttribute('aria-busy')==='false'&&document.activeElement===row(target)){
      const field=button().closest('th').dataset.fieldIndex;
      return {
        start:+row(target).closest('tbody').dataset.start,
        focus:+document.activeElement.dataset.rank,
        chosen:[...row(target).closest('tbody').querySelectorAll('tr[aria-selected=true]')].map(b=>b.dataset.key),
        sample:ranks.map(rank=>[rank,row(rank).dataset.key,+row(rank).querySelector('td[data-cell-index="'+field+'"]').title]),
      };
    }
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Rank '+target+' '+button()?.closest('th').outerHTML.slice(0,150)+' '+document.activeElement?.outerHTML.slice(0,120));
}

async function inspectClassLabels(action){
  const q=s=>document.querySelector('.category-editor '+s);
  const sleep=()=>new Promise(r=>setTimeout(r,20));
  const ready=()=>q('#category-apply:enabled');
  async function wait(check){
    for(let i=0;i<450;i++){if(check())return;await sleep();}
    throw Error('Category Editor '+q('.cat-bars')?.dataset.counts+' '+[0,1,2,3].map(i=>q('#category-break-'+i)?.value)+' '+action+' '+(q('[role=alert]')?.innerText||q('[role=status]')?.innerText));
  }
  async function set(selector,text){
    const el=q(selector);
    if(!el||el.disabled)throw Error('Unavailable field '+selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,text);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await sleep();
  }
  await wait(ready);
  if(action==='apply'){
    ready().click();
    await wait(()=>ready()&&q('#category-profile')?.value==='Custom1'&&q('[role=status]')?.textContent.startsWith('Applied'));
    return q('#category-profile').value;
  }
  for(const [id,text] of Object.entries({title:'Custom1',variable:'sanitation',scheme:'sequential',k:'5'}))
    await set('#category-'+id,text);
  await wait(()=>ready()&&q('#category-break-3')&&!q('#category-break-4'));
  for(const [index,value] of ['0.4','0.6','0.8','0.9'].entries()){
    await set('#category-break-'+index,value);
  }
  await wait(()=>ready()&&q('.cat-bars')?.dataset.counts==='[0,75,95,12,2]');
  const manual=['Very low','Low','Medium','High','Very high'];
  const label=i=>'input[aria-label="Category label '+(i+1)+'"]';
  if(!q('#category-auto').checked||!q(label(0)).disabled)throw Error('Automatic labels disabled by default');
  const automatic=manual.map((_,i)=>q(label(i)).value);
  q('#category-auto').click();
  await wait(()=>!q(label(0)).disabled);
  for(const [i,text] of manual.entries())await set(label(i),text);
  await wait(ready);
  return {automatic,manual:manual.map((_,i)=>q(label(i)).value)};
}

async function visitCustomClasses(h){
  await h.load('Ceara',184);
  const bar=(...args)=>h.toolbar(inspectCustomLegend,...args);
  await h.toolbar(require('./thematic-maps.cjs').selectMapAxes,'housing','sanitation');
  const housing=await bar('init');
  const descriptions=await bar('inspect',74);
  await h.capture('tied-class','toolbar');
  await bar('go',74);
  const first=await h.table(inspectClassTable,74,[37,38,73,74,75,76,77,100]);
  const keys=await h.selected(38);
  await h.capture('tied-table');
  await bar('inspect',109);
  await bar('go',109);
  const second=await h.table(inspectClassTable,109,[101,108,109,110,111,112,184]);
  const menu=label=>h.mapMenu?h.mapMenu(label):bar('menu',label);
  const hide=await menu('Show Status Bar');
  await bar('style','hide');
  const show=await menu('Show Status Bar');
  const status=await bar('style','show');
  const outline=await menu('Outlines Visible');
  await bar('style','outline');
  const boundary=await menu('Show Map Boundary');
  await bar('style','boundary');
  await menu('Fill, Outline and Background Colors…');
  const flags=await bar('style','read');
  const options={hide,show,status,outline,boundary,flags,keys:await h.selected(38)};
  await h.open('map-custom-new','Map');
  await h.study(require('../category-prompt.cjs'));
  const labels=await h.study(inspectClassLabels,'draft');
  await h.capture('custom-labels');
  const profile=await h.study(inspectClassLabels,'apply');
  await h.close();
  const sanitation=await bar('labels','sanitation');
  sanitation.keys=await h.selected(2);
  const infra=await bar('labels','infra');
  infra.keys=await h.selected(16);
  await h.capture('custom-legend','toolbar');
  return {passed:true,housing,descriptions,first,second,keys,options,labels,profile,sanitation,infra};
}
module.exports={visitCustomClasses,inspectCustomLegend};
