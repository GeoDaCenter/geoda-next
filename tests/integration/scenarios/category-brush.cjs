async function categoryBrush({menu,call,toolbar,drive,capture}){
  const sample=name=>require('./classic-menus.cjs').sample(toolbar,call,name);
  const epoch=await sample('Oaxaca');
  if(capture)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await menu('Map','map-custom-new');
  const ui=await drive('study',async()=>{
    const q=s=>document.querySelector('.category-editor '+s);
    const wait=async f=>{
      for(let i=0;i<310;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('.cat-chart')?.innerText);
    };
    await wait(()=>q('#category-initial'));
    q('#category-initial').value='ppov_10';
    q('#category-initial').dispatchEvent(new Event('change',{bubbles:true}));
    q('.cat-prompt .main-action').click();
    await wait(()=>q('.cat-prompt[open] input'));
    q('.cat-prompt .main-action').click();
    await wait(()=>q('#category-apply:enabled')&&q('.cat-chart h3').textContent==='ppov_10');
    const context=async()=>{
      q('.cat-bars').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:740,clientY:210}));
      await wait(()=>q('.lisa-actions:not([hidden]) [data-cat-status]'));
    };
    await context();
    q('[data-submenu=color]').click();
    await wait(()=>q('[data-cat-bg]'));
    const el=q('[data-cat-bg]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'#325170');
    el.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>q('.cat-histogram').style.background==='rgb(50, 81, 112)');
    q('[data-back]').click();
    await wait(()=>q('[data-cat-status]'));
    q('[data-cat-status]').click();
    await wait(()=>q('[data-cat-readout]'));
    const bar=q('[data-category="2"]');
    bar.focus();bar.click();
    await wait(()=>q('[data-cat-readout]').textContent.includes('114 / 114'));
    return q('[data-cat-readout]').textContent;
  },'categoryBrush445');
  if(capture)await capture('brush','.cat-histogram');
  const state=()=>call('geoda_workspace_state',{});
  const brush=async(categories,mode='replace')=>call('geoda_custom_breaks',{epoch,action:'select',title:'Brush',field:'ppov_10',
    source:'geoquantile',k:5,categories,mode,revision:(await state()).revision});
  for(const ids of [[6],[2,2]])if(await brush(ids).then(()=>true,()=>false))throw Error('Invalid category accepted');
  const add=await brush([1,3],'add');
  if(add.created||add.selectedCount!==342||add.matched!==228)throw Error(JSON.stringify(add));
  const sub=await brush([1],'subtract');
  if(sub.selectedCount!==228)throw Error('Subtract');
  await drive('study',async()=>{
    const q=s=>document.querySelector('.category-editor '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    q('#category-options').click();
    await wait(()=>q('.lisa-actions:not([hidden]) [data-cat-selection]'));
    q('[data-cat-selection]').click();
    await wait(()=>q('dialog[data-study-selection][open]'));
    if(q('#weights22-count-field').value!=='SELECTED'||q('[data-count-yes]').value!=='1'||q('[data-count-no]').value!=='0'||
       q('[data-included]').textContent!=='228')throw Error('Selection defaults');
    q('#weights22-save-count').click();
  },'categoryBrush445');
  let next;
  for(let i=0;i<250;i++){
    next=await state().catch(()=>null);
    if(next&&next.epoch!==epoch)break;
    await new Promise(r=>setTimeout(r,30));
  }
  if(!next||next.epoch===epoch)throw Error('Selection was not saved');
  let count=0;
  for(let offset=0;offset<570;offset+=100){
    const {rows}=await call('geoda_table_read',{epoch:next.epoch,fields:['ppov_10','SELECTED'],offset,limit:100});
    for(const {values:[x,y]} of rows){
      if(y!==Number(x>=71.25&&x<=90.05))throw Error('Bad selection '+x+' '+y);
      count+=y;
    }
  }
  if(count!==228)throw Error('Rows '+count);
  return {ui,count,matched:add.matched};
}
module.exports={categoryBrush};
