async function tableDefaults({call,toolbar,menu,drive,menuItems}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menuItems)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const props=(field,opts={})=>call('geoda_table_properties',{epoch,field,...opts});
  const read=async()=>(await call('geoda_table_read',{epoch,fields:['Longitude','Latitude'],limit:2})).rows;
  const rows=await read();
  const latitude=await props('Latitude',{digits:0});
  epoch=latitude.epoch;
  if(latitude.effectiveDigits!==0||(await props('Longitude')).effectiveDigits!==6)throw Error('Effective precision');
  await toolbar(()=>document.querySelector('[data-tool=TABLE]').click());
  async function check(digits){
    const q=s=>document.querySelector(s);
    const cell=name=>{
      const index=q('[data-column="'+name+'"]')?.closest('th').dataset.fieldIndex;
      return q('td[data-cell-index="'+index+'"]');
    };
    for(let i=0;i<250;i++){
      const x=cell('Longitude'),y=cell('Latitude');
      if(x&&y&&x.textContent===Number(x.title).toFixed(digits)&&y.textContent===Number(y.title).toFixed(0)){
        if(digits===2){
          x.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
          await new Promise(requestAnimationFrame);
          const el=q('[data-edit-cell]');
          if(!el||el.value!==x.title||el.value===Number(x.title).toFixed(2))throw Error('Editing a rounded value');
          el.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
          await new Promise(requestAnimationFrame);
        }
        return [x.textContent,y.textContent,x.title];
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Expected '+digits+' digits: '+cell('Longitude')?.outerHTML+' '+cell('Latitude')?.outerHTML);
  }
  const before=await drive('table',check,6);
  await menu('File','preferences');
  const preview=await drive('study',async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(requestAnimationFrame);
    q('#pref-tab-Data').click();await tick();
    const el=q('#pref-digits');
    if(el.value!=='6')throw Error('Initial precision');
    el.value='2';el.dispatchEvent(new Event('change',{bubbles:true}));await tick();
    const sample=q('#pref-preview').textContent;
    q('#pref-apply').click();await tick();
    q('#pref-defaults').click();await tick();
    if(q('#pref-digits').value!=='6')throw Error('Reset draft');
    q('.pref128 footer button:nth-child(2)').click();
    return sample;
  },'tableDefaults479');
  const after=await drive('table',check,2);
  const info=await props('Longitude');
  if(info.effectiveDigits!==2||info.format.digits!=null||(await props('Latitude')).effectiveDigits!==0||
    preview!=='123.46'||JSON.stringify(rows)!==JSON.stringify(await read()))throw Error(JSON.stringify({info,preview}));
  return {before,after,preview,epoch,raw:rows[0].values};
}
module.exports={tableDefaults};
