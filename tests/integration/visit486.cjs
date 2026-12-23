async function sampleCatalog({call,toolbar,source=toolbar,menu,capture}){
  const wait=async f=>{
    for(let i=0;i<350;i++){
      if(await f())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Sample Data '+f);
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  const {samples}=await call('geoda_workspace_state',{});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await toolbar(()=>document.querySelector('[data-tool=OPEN]').click());
  await wait(()=>source(()=>!!document.querySelector('#connect-source[open] [data-volume]')));
  const result=await source(async()=>{
    const q=s=>document.querySelector(s);
    const names=()=>Array.from(document.querySelectorAll('.co-items [data-sample]'),b=>b.dataset.sample);
    const change=async value=>{
      const el=q('[data-volume]');
      el.value=value;
      el.dispatchEvent(new Event('change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
      return names();
    };
    const all=names(),label=q('[data-volume] option:checked').innerText;
    const one=await change('1'),two=await change('2'),both=await change('0');
    if(one.length!==7||two.length!==5||one.join()!==both.join()||two.some(id=>!one.includes(id)))
      throw Error('Volume filter '+JSON.stringify({one,two,both}));
    await change('all');
    const search=q('.co-find input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'litercy');
    search.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    if(names().join()!=='Guerry'||!q('.co-detail').innerText.includes('Litercy')||
       !q('[data-sample=Guerry] small').innerText.includes('85')||!q('[data-sample=Guerry] path').getTotalLength())
      throw Error('Field search '+names());
    return {all,one,two,label};
  });
  if(result.label!==(menu?'全部示例':'All samples')||result.all.length!==17||
    result.all.slice().sort().join()!==samples.slice().sort().join())throw Error(JSON.stringify(result));
  if(menu)await capture('connect');
  await source(()=>document.querySelector('[data-sample=Guerry]').click());
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const {epoch,rowCount}=await call('geoda_workspace_state',{});
  if(rowCount!==85)throw Error('Guerry '+rowCount);
  const {rows}=await call('geoda_table_read',{epoch,fields:['Litercy'],limit:2});
  if(rows.length!==2)throw Error('Guerry data');
  return {...result,rowCount};
}
module.exports={sampleCatalog};
