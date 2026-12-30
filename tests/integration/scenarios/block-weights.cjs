// Each entry is the smallest POLY_ID in its complete component, including self.
// Classic GeoDa, OaxacaDR392.gal, District + Region, source-order POLY_ID.
const group=[
    1,2,3,4,5,6,7,8,9,10,2,12,13,1,6,16,17,10,6,20,21,22,17,24,2,5,3,17,6,6,
    31,5,12,34,1,36,20,5,6,16,5,31,31,12,1,20,20,24,49,2,34,7,10,8,16,56,36,36,7,7,
    5,62,6,31,24,66,4,66,1,34,9,1,3,8,62,13,24,6,34,56,36,20,12,62,3,34,13,16,3,24,
    5,62,3,3,49,7,66,7,99,17,12,99,20,34,8,10,49,49,3,110,31,16,62,8,13,99,3,49,9,31,
    13,56,16,99,10,36,9,66,16,99,22,6,56,8,16,2,34,2,139,99,17,7,6,31,6,7,56,66,7,66,
    139,34,22,12,155,66,139,99,3,139,66,5,34,8,31,56,5,5,2,66,8,62,2,66,31,16,1,34,22,17,
    34,34,62,5,12,17,2,2,62,1,8,12,31,62,195,4,31,34,56,7,1,56,6,12,9,99,155,20,9,195,
    4,21,66,16,66,195,155,1,7,99,7,16,56,17,49,99,99,7,62,56,34,31,139,12,4,2,56,31,66,66,
    5,20,16,16,20,21,8,31,5,99,36,7,12,16,13,66,7,22,31,139,99,16,12,1,5,1,7,6,66,13,
    1,20,16,7,10,155,110,7,4,17,2,66,7,36,22,8,62,21,22,1,66,12,66,110,34,34,10,1,16,56,
    99,24,8,62,99,36,7,13,36,36,2,3,17,62,17,155,8,9,16,155,66,16,49,31,4,13,56,17,6,8,
    7,17,7,49,56,4,49,5,1,1,49,3,56,66,62,49,66,21,56,3,66,5,20,139,49,66,31,17,56,9,
    10,1,8,9,66,1,155,1,13,62,8,10,9,16,16,16,5,31,3,12,24,10,16,56,5,16,16,66,3,139,
    10,7,110,10,3,66,24,8,22,4,7,3,5,7,31,6,13,62,3,16,3,9,56,36,13,62,24,31,2,36,
    1,31,139,36,22,49,66,17,34,6,9,139,16,31,99,155,31,4,17,4,17,13,36,6,99,1,16,16,16,24,
    139,56,139,7,8,36,4,5,5,99,5,195,1,12,5,7,22,4,62,62,195,21,36,99,36,1,62,56,5,139,
    17,49,6,16,16,62,34,12,62,34,22,62,31,139,7,7,34,66,1,155,195,49,16,12,4,99,56,62,36,13,
    6,16,7,66,6,99,36,139,4,49,3,5,49,99,7,5,6,8,34,16,66,155,17,21,5,12,66,34,4,99,
    20,155,1,31,56,49,22,56,22,3,4,110,6,17,49,34,49,155,110,56,99,139,99,49,8,20,7,12,5,10
];
async function blockPage(step){
  const q=s=>document.querySelector('.wm22 '+s);
  const wait=async f=>{
    for(let i=0;i<500;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(f())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f)+' '+document.querySelector('.wm22')?.innerText.slice(0,300));
  };
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
  const set=async(s,v)=>{
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
  };
  if(step.endsWith(':create')){
    await click('#weights22-create');
    await wait(()=>q('#weights22-active:enabled')?.value==='Block392'&&q('[data-property="Block variables"]'));
    if(q('[data-property="Block variables"]').textContent!=='District · Region'||+q('[data-property=Links]').textContent!==11984)
      throw Error('Wrong blocks');
    return q('[data-property=Type]').textContent;
  }
  await click('#weights22-new');
  await wait(()=>q('#weights22-block:disabled'));
  await set('#weights22-id','POLY_ID');
  await click('#weights22-block');
  const pick=f=>click('#weights22-block-fields [value="'+f+'"]');
  await pick('Region');await pick('Region');
  if(!q('#weights22-preview:disabled')||!q('#weights22-create:disabled')||q('#weights22-order'))throw Error('Empty block');
  await pick('District');await pick('Region');
  await click('#weights22-block-fields .vp-switch button:last-child');
  await set('#weights22-name','Block392');
  await click('#weights22-preview');
  await wait(()=>q('#weights22-create:enabled')&&document.querySelector('.wm22[data-preview=true] .wm-chart'));
  if(q('#weights22-active').value||document.querySelectorAll('#weights22-block-fields [data-candidate]:checked').length!==2)
    throw Error('Preview changed active matrix or fields');
  return true;
}
async function blockWeights({call,toolbar,menu,drive,capture}){
  const open=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const {epoch}=await call('geoda_weights',{action:'addId',epoch:open,field:'POLY_ID'});
  const weights=opts=>call('geoda_weights',{epoch,...opts});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));menu('Tools','weights22');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=weights22]').click());
  }
  const step=part=>drive('study',blockPage,'blockWeights392:'+part);
  await step('preview');
  if(capture)await capture('block','#weights22-block-fields');
  const title=await step('create');
  if(title!==(menu?'分块权重':'Block weights'))throw Error(title);
  const args={kind:'block',idField:'POLY_ID',fields:['Region','District']};
  for(const invalid of [{fields:['Region','Region']},{fields:undefined},{order:2},{metric:'mi'},{fields:['Shape_Area']}]){
    let rejected=false;
    try{await weights({action:'preview',...args,...invalid})}catch{rejected=true}
    if(!rejected)throw Error('Invalid block '+JSON.stringify(invalid));
  }
  const peek=await weights({action:'preview',...args,key:'1'});
  if(peek.count!==25||peek.entry.summary.links!==11984)throw Error('Block preview');
  await weights({action:'create',name:'BlockTool392',...args});
  for(const name of ['Block392','BlockTool392']){
    let checked=0,links=0;
    for(let offset=0;offset<570;offset+=28){
      const {rows}=await weights({action:'inspect',name,offset,limit:28,includeNeighbors:true});
      for(const row of rows){
        const i=checked++;
        const expected=group.flatMap((g,j)=>j!==i&&g===group[i]?[j+1]:[]);
        if(row.key!==String(i+1)||row.ids.map(Number).sort((a,b)=>a-b).join()!==expected.join())
          throw Error(name+' GAL mismatch at '+row.key);
        links+=row.neighbors;
      }
    }
    if(checked!==570||links!==11984)throw Error(name+' incomplete');
  }
  return {title,rows:570,links:11984,matrices:2};
}
module.exports={blockWeights};
