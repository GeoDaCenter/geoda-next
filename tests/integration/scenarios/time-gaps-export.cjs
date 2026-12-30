// Complementary gaps in a period-major table across the Rust export page boundary.
async function timeGapsExport({call,toolbar,menu,drive,capture,exportFormat}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['1990','2000','2010','2020'];
  const groups=[{name:'Cars',fields:['','p_CAR00','','p_CAR20']},
    {name:'Housing',fields:['','','p_PHA10','p_PHA20']}];
  const missing=[{group:'Cars',periods:['1990','2010']},{group:'Housing',periods:['1990','2000']}];
  const fields=['ID','p_CAR00','p_CAR20','p_PHA10','p_PHA20'],source=[];
  for(const offset of [0,200,400])source.push(...(await call('geoda_table_read',{epoch,fields,offset,limit:200})).rows);
  for(const group of groups)await call('geoda_time_group',{epoch,labels,...group});
  await call('geoda_weights',{epoch,action:'create',name:'Queen515',kind:'queen',idField:'ID'});
  const wait=async f=>{for(let i=0;i<500;i++){if(await f())return true;await new Promise(r=>setTimeout(r,25))}throw Error(String(f))};
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Time','timeEditor');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Time]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=timeEditor]')));
    await toolbar(()=>document.querySelector('[data-command=timeEditor]').click());
  }
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=timeEditor] '+s);
    const wait=async f=>{for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}throw Error(String(f))};
    await wait(()=>q('#time-export-open:enabled'));
    q('#time-export-open').click();await wait(()=>q('[data-time-gaps]'));
    const gaps=q('[data-time-gaps]');
    gaps.querySelector('summary').click();
    await wait(()=>gaps.open);
    if([...gaps.querySelectorAll('li')].map(e=>e.textContent).join('|')!=='Cars · 1990, 2010|Housing · 1990, 2000')
      throw Error(gaps.textContent);
    const name=q('#time-filename');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(name,'Gaps515');
    name.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>q('#time-save:enabled')&&q('#time-save').isConnected);
    return gaps.querySelector('summary').textContent;
  },'timeGapsExport515');
  if(label!==(menu?'含缺失时期的变量组 (2)':'Groups with missing periods (2)'))throw Error(label);
  if(capture)await capture('gaps','[data-time-gaps] li');
  const api=args=>call('geoda_time_table',{epoch,...args});
  const csv=await exportFormat('Gaps515.csv',wait,'time');
  const file=await api({format:'csv'});
  if(file.base64!==csv||JSON.stringify(file.missingPeriods)!==JSON.stringify(missing))throw Error('Different API file');
  const lines=atob(csv).trimEnd().split('\n');
  if(lines.shift()!=='STID,ID,TIME,T_1990,T_2000,T_2010,T_2020,Cars,Housing'||lines.length!==2280)throw Error(lines[0]);
  const expected=i=>{
    const row=source[i%570].values,t=Math.floor(i/570);
    return [i+1,String(row[0]),labels[t],...labels.map((_,j)=>Number(j===t)),
      ...groups.map(g=>g.fields[t]?row[fields.indexOf(g.fields[t])]:null)];
  };
  for(let i=0;i<lines.length;i++){
    const cells=lines[i].split(',');
    if(cells.length!==9||expected(i).some((v,j)=>v===null?cells[j]!=='':typeof v==='number'?cells[j]===''||+cells[j]!==v:cells[j]!==v))
      throw Error(JSON.stringify([i,lines[i],expected(i)]));
  }
  for(const offset of [569,1139,1709,2047]){
    const page=await api({offset,limit:2});
    if(JSON.stringify(page.missingPeriods)!==JSON.stringify(missing)||
       JSON.stringify(page.rows)!==JSON.stringify([expected(offset),expected(offset+1)]))throw Error(JSON.stringify(page.rows));
  }
  return {label,rows:lines.length,gaps:file.missingPeriods,bytes:atob(csv).length};
}
module.exports={timeGapsExport};
