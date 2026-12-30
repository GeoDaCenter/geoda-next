async function configureCsv(){
  const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,25));
  const wait=async f=>{
    for(let i=0;i<430;i++){if(f())return;await tick()}
    throw Error(String(f)+' '+(q('#merge-csv [role=alert],.tool-error')?.textContent||''));
  };
  const set=async(s,v)=>{
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));await tick();
  };
  const load=async(name,text)=>{
    const files=new DataTransfer();
    files.items.add(new File([text],name));
    const el=q('#data-files');
    el.files=files.files;el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#merge-csv[open] #merge-csv-ok:enabled'));
  };
  await wait(()=>q('#tools-ready[data-ready=true] #data-files'));
  if(q('#data-files').accept!=='.csv,.tsv')throw Error('Missing CSV preset');
  await load('Codes.tsv','7\t007\n8\t008\n9\t009');
  q('#merge-header').click();
  await wait(()=>q('#merge-csv tbody')?.rows.length===3);
  if(q('#merge-csv tbody').rows[0].cells[1].textContent!=='007')throw Error('Leading zero');
  q('#merge-csv-cancel').click();await tick();
  if(q('#merge-source').value)throw Error('Cancel imported data');
  const rows=Array.from({length:12},(_,i)=>[i+1,String(i+1).padStart(3,'0'),'"市中心, '+i+'"',i===11?'2.5':i,-87+i/100,41].join(','));
  await load('Sample.csv',['id,code,title,average,lon,lat',...rows].join('\n'));
  if(q('#merge-csv tbody').rows.length!==10||q('[data-merge-type="1"]').value!=='VARCHAR')throw Error('Preview');
  await set('#merge-preview-rows','12');
  if(q('#merge-csv tbody').rows.length!==12)throw Error('Preview count');
  await set('[data-merge-type="3"]','INTEGER');
  q('#merge-csv-ok').click();
  await wait(()=>q('#merge-csv [role=alert]'));
  await set('[data-merge-type="3"]','DOUBLE');
  const axes=q('#merge-csv').querySelectorAll('.csv-config')[1].querySelectorAll('select');
  for(const [i,axis] of Array.from(axes).entries()){
    axis.value=i?'lat':'lon';axis.dispatchEvent(new Event('change',{bubbles:true}));await tick();
  }
  const grid=getComputedStyle(q('#merge-csv fieldset')),dialog=q('#merge-csv');
  const ok=q('#merge-csv-ok').getBoundingClientRect();
  if(grid.display!=='grid'||parseFloat(grid.rowGap)<8||dialog.scrollWidth>dialog.clientWidth||
      !q('#merge-csv-ok').contains(document.elementFromPoint(ok.x+5,ok.y+5)))
    throw Error('CSV configuration layout '+[grid.display,grid.rowGap,dialog.scrollWidth,dialog.clientWidth,ok.bottom,innerHeight]);
  return q('#merge-csv-title').innerText;
}
async function mergeCsv({call,toolbar,drive,capture,menu}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const merge=opts=>call('geoda_table_merge',{epoch,...opts});
  const opened=await merge({source:'csv'});
  if(!opened.awaitingInput)throw Error('Expected file review');
  const label=await drive('table',configureCsv,'mergeCsv494');
  if(!label.startsWith(menu?'GeoDa CSV 文件配置':'GeoDa CSV File Configuration'))throw Error(label);
  if(capture)await capture('table');
  await drive('table',async()=>{
    const q=s=>document.querySelector(s);
    q('#merge-csv-ok').click();
    for(let i=0;i<450;i++){
      if(q('#merge-source')?.value==='overlay'&&!q('#merge-csv'))return true;
      if(q('[role=alert],.tool-error'))throw Error(q('[role=alert],.tool-error').textContent);
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('No table');
  },'mergeCsv494');
  const {tables}=await merge({});
  const t=tables.find(t=>t.name==='overlay');
  if(!t?.spatial||t.rows!==12)throw Error(JSON.stringify(t));
  const plan={table:'overlay',mode:'key',currentKey:'area_num_1',importKey:'id',fields:['code','title','average'],targets:['code494','title494','avg494']};
  const preview=await merge(plan);
  if(preview.matched!==12||preview.unmatched!==65)throw Error('Key match');
  const result=await merge({...plan,apply:true});
  const {rows}=await call('geoda_table_read',{epoch:result.epoch,fields:['area_num_1',...plan.targets],limit:100});
  for(const {values:[id,code,title,avg]} of rows){
    if(id<=12?(code!==String(id).padStart(3,'0')||title!=='市中心, '+(id-1)||avg!==(id===12?2.5:id-1)):[code,title,avg].some(v=>v!==null))
      throw Error('Row '+JSON.stringify([id,code,title,avg]));
  }
  return {label,matched:preview.matched,unmatched:preview.unmatched,rows:rows.length};
}
module.exports={mergeCsv};
