async function bandIsolates({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Tools','weights22');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=weights22]').click());
  }
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('.wm22 '+s);
    const wait=async f=>{
      for(let i=0;i<550;i++){
        if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
        if(f())return;
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error(String(f)+' '+document.querySelector('.wm22')?.innerText.slice(0,530));
    };
    const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
    const set=async(s,v)=>{
      const el=q(s);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      if(q(s)?.value!==v)throw Error('Invalid '+s+' '+v);
    };
    await click('#weights22-new');
    if(!q('#weights22-distance:disabled'))throw Error('Missing ID');
    await set('#weights22-id','idd');
    await click('#weights22-distance');
    await set('#distance22-source','xy');
    await set('[aria-label="Distance X"]','COORD_X');
    await set('[aria-label="Distance Y"]','COORD_Y');
    await set('[aria-label="Coordinate units"]','m');
    await wait(()=>+q('[data-threshold]')?.dataset.threshold>124659);
    await set('#weights22-name','ItalyBands520');
    await set('#distance22-threshold','50000');
    await click('#weights22-create');
    await wait(()=>q('#threshold120[open]'));
    const warning=q('#threshold120');
    if(warning.dataset.islands!=='6'||Number(warning.dataset.minimum).toFixed(6)!=='124659.981205'||
      document.activeElement.id!=='threshold120-no')throw Error(warning.innerText);
    const title=warning.querySelector('strong').textContent;
    await click('#threshold120-yes');
    await wait(()=>q('#weights22-active')?.value==='ItalyBands520'&&q('[data-isolates="6"]'));
    return title;
  },'bandIsolates520');
  if(ui!==(menu?'有观测没有邻居':'Some observations have no neighbors'))throw Error(ui);
  const weights=opts=>call('geoda_weights',{epoch,action:'inspect',name:'ItalyBands520',...opts});
  const pts=[];
  for(const offset of [0,200])pts.push(...(await call('geoda_table_read',{epoch,fields:['idd','COORD_X','COORD_Y'],offset,limit:200})).rows);
  let links=0;
  for(let offset=0;offset<261;offset+=20){
    const {rows}=await weights({offset,limit:20,includeNeighbors:true});
    for(const [i,{sourceKey,key,ids}] of rows.entries()){
      const a=pts[i+offset];
      const expected=pts.filter(b=>a!==b&&Math.hypot(a.values[1]-b.values[1],a.values[2]-b.values[2])<=50000)
        .map(b=>String(b.values[0])).sort();
      if(sourceKey!==a.key||key!==String(a.values[0])||ids.sort().join()!==expected.join())throw Error('Incorrect links '+key);
      links+=ids.length;
    }
  }
  const {rows,entry}=await weights({isolates:true});
  const expected=rows.map(r=>r.sourceKey);
  if(links!==3290||entry.summary.islands!==6||rows.map(r=>+r.key).sort((a,b)=>a-b).join()!=='214,250,269,287,302,413')throw Error('Isolates '+links);
  const {view}=await call('geoda_connectivity',{epoch,weightsName:'ItalyBands520',connectivity:'histogram'});
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector('.wm22[data-standalone=histogram] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('[data-neighborless="6"]'));
    q('.wm-chart').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:165,clientY:172}));
    await wait(()=>q('[data-select-isolates]:enabled'));
    q('[data-select-isolates]').click();
    await wait(()=>q('[data-selected="6"]'));
    return q('[data-neighborless]').textContent;
  },'bandIsolates520:hist');
  if(!label.includes(menu?'警告':'Warning'))throw Error(label);
  const s=await call('geoda_workspace_state',{epoch});
  if(s.selectedKeys.join()!==expected.join())throw Error('Wrong source keys');
  const svg=atob((await call('geoda_plot_image',{epoch,id:view.id,format:'svg'})).base64);
  if(!svg.includes('data-neighborless="6"')||!svg.includes('data-selected="6"'))throw Error('Missing exported warning');
  const kernel=await weights({action:'preview',kind:'kernel',kernel:'uniform',idField:'idd',fields:['COORD_X','COORD_Y'],
    bandwidth:'manual',threshold:50000,isolates:true});
  if(kernel.entry.summary.islands!==6||kernel.matches!==6||kernel.rows.some(r=>r.neighbors!==1)||
     kernel.rows.map(r=>r.sourceKey).join()!==expected.join())throw Error('Diagonal '+JSON.stringify(kernel).slice(0,420));
  return {ui,label,links,ids:rows.map(r=>r.key),diagonalOnly:kernel.matches};
}
module.exports={bandIsolates};
