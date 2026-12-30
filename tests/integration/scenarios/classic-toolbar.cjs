// Exercise the actual controls. Both hosts return the icon data to an
// independent verifier, so reordering two titles or bitmaps cannot pass.
async function inspectToolbar() {
  const q=s=>document.querySelector(s);
  const wait=async f=>{
    for(let t=0;t<320;t++){
      if(f())return;
      await new Promise(resolve=>setTimeout(resolve,15));
    }
    throw Error('Toolbar: '+f);
  };
  const tools=Array.from(document.querySelectorAll('[data-classic] > button[data-tool]'));
  if(tools.length!==25)throw Error('Missing toolbar positions '+tools.length);
  const list=[];
  for(const b of tools){
    const img=b.querySelector('img');
    await img.decode();
    if(b.disabled!==(b.dataset.tool==='time')||b.title!==b.getAttribute('aria-label')||img.naturalWidth<32||img.naturalWidth!==img.naturalHeight||
      b.offsetWidth<28||b.offsetHeight<28||img.clientWidth<20)throw Error('Invisible tool '+b.title);
    const bytes=Uint8Array.from(atob(img.src.split(',')[1]),c=>c.charCodeAt(0));
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    list.push({id:b.dataset.tool,title:b.title,menu:b.hasAttribute('aria-haspopup'),
      sha256:Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')});
  }
  const keys=[];
  tools[0].focus();
  for(const key of ['End','ArrowRight','ArrowLeft','Home']){
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
    keys.push(document.activeElement.dataset.tool);
  }
  tools[1].click();
  await wait(()=>q('.close-workspace[open]'));
  q('[data-stay]').click();
  await wait(()=>!q('.close-workspace[open]'));
  tools[3].click();
  return {list,keys};
}
async function selectFirst(){
  const first=()=>document.querySelector('tbody tr[data-key="35"]');
  if(!first())throw Error('Expected Douglas');
  first().click();
  for(let i=0;i<300;i++){
    if(first()?.ariaSelected==='true')return;
    await new Promise(resolve=>setTimeout(resolve,20));
  }
  throw Error('Missing table selection');
}
async function activeStudy(kind){
  for(let i=0;i<400;i++){
    const frame=document.querySelector('[data-study="'+kind+'"]');
    if(kind==='cartogram'&&frame?.querySelector('[data-cart-create]')){
      const lists=frame.querySelectorAll('select');
      if(lists.length!==2||!frame.innerText.includes('Circle Size'))throw Error('Cartogram variables');
      return kind;
    }
    if(frame?.dataset.count==='1'&&frame.innerText.trim().length>4) {
      const variables=frame.querySelector('[data-variables40="conditional"][open]');
      if(kind==='conditional'&&variables){
        if(variables.querySelector('select[aria-label="Map Theme"]')){
          for(const [i,value] of ['2000_POP','2010_POP','TOT_POP'].entries()){
            const el=variables.querySelector('[data-variable="'+i+'"]');
            el.value=value;
            if(el.value!==value)throw Error('Missing Chicago field '+value);
            el.dispatchEvent(new Event('change',{bubbles:true}));
          }
        }
        const ok=variables.querySelector('[data-variable-ok]');
        if(ok.disabled)throw Error('Missing conditioning variable');
        ok.click();
        await new Promise(resolve=>setTimeout(resolve,20));
        continue;
      }
      if(frame.querySelector('[role=alert]')?.textContent)throw Error(frame.innerText.slice(-240));
      return frame.dataset.study;
    }
    await new Promise(resolve=>setTimeout(resolve,20));
  }
  throw Error(kind+' failed to open '+document.body.innerText.slice(-160));
}
const {applyIcons,inspectIcons}=require('../toolbar-style.cjs');
async function inspectEntry(tab){
  const q=s=>document.querySelector(s);
  for(let i=0;i<280;i++){
    if(q('#connect-source[open] [data-source="'+tab+'"][aria-pressed=true]')){
      q('#connect-source [aria-label=Close]').click();
      return;
    }
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Missing '+tab+' source');
}
async function checkMenus(h){
  for(const [id,label,tab] of [
    ['file-new','New','Sample Data'],['file-recent','New From Recent','Recent']
  ]){
    await h.menuItem('File',id,label);
    await (h.source||h.toolbar)(inspectEntry,tab);
  }
  for(const [section,id,label,kind] of [
    ['Edit','edit-time','Time','timeEditor'],['Edit','edit-category','Category','categories'],
    ['Map','map-conditional','Conditional Map','conditional']
  ]){
    await h.menuItem(section,id,label,kind);
    await h.study(activeStudy,kind);
    if(kind==='conditional')await h.study(async()=>{
      for(let i=0;i<250;i++){
        const slots=document.querySelectorAll('[data-study=conditional] [data-micromap] [data-slot]');
        if(slots.length===77&&new Set(Array.from(slots,el=>el.dataset.slot)).size===77)return;
        await new Promise(resolve=>setTimeout(resolve,20));
      }
      throw Error('Expected Conditional Map of 77 Chicago areas');
    });
    await h.close();
  }
}
async function visitClassicToolbar(h) {
  await h.checkFileDialogs();
  const source=h.source||h.toolbar;
  await h.toolbar(()=>document.querySelector('[data-tool=OPEN]').click());
  await source(async()=>{
    const q=s=>document.querySelector(s);
    for(let i=0;i<180&&!q('[data-sample=ChicagoCCA]');i++)await new Promise(r=>setTimeout(r,20));
    const dlg=q('#connect-source[open]');
    if(!dlg?.querySelector('#connect-file')||!q('[data-source=File][aria-pressed=true]')||
      !q('[data-source="Sample Data"][aria-pressed=true]'))throw Error('Expected two source panels');
    if(innerWidth>850&&(!q('.co-items').offsetHeight||q('.co-drop').offsetHeight<90||
       q('.co-source').offsetWidth<300||q('.co-library').offsetWidth<300))throw Error('Source panes collapsed');
    if(innerWidth>850&&q('.co-library').getBoundingClientRect().left<=q('.co-source').getBoundingClientRect().left)
      throw Error('Library must be on the right');
  });
  await h.capture('connect','connect');
  await source(()=>document.querySelector('[data-sample=ChicagoCCA]').click());
  await h.sampleReady();
  await h.toolbarWidths?.(inspectIcons);
  const baseline=await h.toolbar(inspectIcons,'classic-hd');
  async function switchTo(style){
    await h.open('preferences','File');
    await h.study(applyIcons,style);
    if(style==='classic')await h.capture('preferences-icons');
    await h.close();
    const layout=await h.toolbar(inspectIcons,style);
    if(JSON.stringify(layout)!==JSON.stringify(baseline))throw Error('Changing icons moved the tools');
  }
  await switchTo('classic');
  await h.toolbar(()=>document.querySelector('[data-tool=OPEN]').click());
  await source(inspectEntry,'Sample Data');
  const result={passed:true,...await h.toolbar(inspectToolbar),opened:[]};
  await h.capture('classic','toolbar');
  await switchTo('modern');
  await h.checkTable();
  await h.table(selectFirst);
  result.selected=await h.selected(1);
  await checkMenus(h);
  await h.capture('toolbar','toolbar');
  // One study at a time. Cover direct commands and every popup family.
  for(const [button,kind,item,title] of [
    ['tools-menu','weights22','weights22','Weights Manager'],
    ['MAP','categories','map-custom-edit','Category Editor'],
    ['cartogram','cartogram'],['movie','movie'],['categories','categories'],
    ['weights22','weights22'],['HISTOGRAM','HISTOGRAM'],['SCATTER','SCATTER'],['matrix','matrix'],
    ['bubble','bubble'],['3d','3d'],['pcp','pcp'],['regression','regression'],
    ['box','box'],['conditional','conditional','conditional-box','Box Plot'],
    ['clusters','pca','pca','PCA'],['moran-menu','moran','moran','Univariate Moran’s I'],
    ['pair-menu','distanceScatter','distanceScatter','Distance Scatter Plot'],
    ['lisa-menu','lisa26','lisa26','Univariate Local Moran’s I…'],
    ['averages','averages'],
  ]){
    await h.quick(button,kind,item,title);
    result.opened.push([button,await h.study(activeStudy,kind)]);
    await h.close();
  }
  await h.menuItem('Time','timeEditor','Time Editor','timeEditor');
  result.opened.push(['time-editor-menu',await h.study(activeStudy,'timeEditor')]);
  await h.close();
  result.retained=await h.selected(1);
  return result;
}
module.exports={visitClassicToolbar};
