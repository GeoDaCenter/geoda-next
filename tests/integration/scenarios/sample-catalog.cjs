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
    const previews={};
    for(const id of all){
      const button=q('[data-sample="'+id+'"]'),img=button.querySelector('img');
      if(!img||button.querySelector('svg'))throw Error('Missing GeoDa Next thumbnail '+id);
      await img.decode();
      if(!img.clientWidth||img.naturalWidth!==220||img.naturalHeight!==161)throw Error('Image dimensions '+id);
      const bytes=Uint8Array.from(atob(img.src.split(',')[1]),c=>c.charCodeAt(0));
      const sum=await crypto.subtle.digest('SHA-256',bytes);
      previews[id]={geometry:img.dataset.geometry,sha256:Array.from(new Uint8Array(sum),n=>n.toString(16).padStart(2,'0')).join('')};
    }
    const one=await change('1'),two=await change('2'),both=await change('0');
    if(one.length!==7||two.length!==5||one.join()!==both.join()||two.some(id=>!one.includes(id)))
      throw Error('Volume filter '+JSON.stringify({one,two,both}));
    await change('all');
    const search=q('.co-find input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'litercy');
    search.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    if(names().join()!=='Guerry'||!q('.co-detail').innerText.includes('Litercy')||
       !q('[data-sample=Guerry] small').innerText.includes('85')||!q('[data-sample=Guerry] img'))
      throw Error('Field search '+names());
    return {all,one,two,label,previews};
  });
  const expected=['ChicagoCCA','Carjackings','ChicagoSDOH','Ceara','Oaxaca','ItalyBanks',
    'Spirals','Guerry','Counties','Baltimore','Boston','NYC'];
  if(result.label!==(menu?'全部示例':'All samples')||result.all.join()!==expected.join()||
    samples.join()!==expected.join())throw Error(JSON.stringify(result));
  const captures=require('../../../assets/samples/previews.json');
  for(const id of expected){
    const preview=result.previews[id],capture=captures[id];
    if(preview.geometry!==capture.geometry||preview.sha256!==capture.sha256)
      throw Error('Wrong map displayed for '+id);
  }
  const {Counties,Carjackings}=result.previews;
  if(Counties.geometry!=='Polygons'||Carjackings.geometry!=='Points'||
     new Set(expected.map(id=>result.previews[id].sha256)).size!==expected.length)
    throw Error('Expected distinct polygon and point maps');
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
