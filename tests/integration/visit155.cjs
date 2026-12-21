// The same toolbar, dialog and selection assertions run in both hosts.
async function controls(){
  const q=s=>document.querySelector('.animation '+s);
  const wait=async test=>{
    for(let i=0;i<350;i++){
      if(test())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(test)+' '+document.body.innerText.slice(-340));
  };
  await wait(()=>q('#movie-play'));
  const field=q('[data-stat-field]');
  if(field.value||!q('#movie-play').disabled||!q('#movie-frame').disabled||
     !q('#movie-loop').checked||!q('#movie-cumulative').checked||q('#movie-reverse').checked||
     !q('[value=asc]').checked||q('svg'))throw Error('Unexpected Animation defaults');
  field.value='sanitation';
  field.dispatchEvent(new Event('change',{bubbles:true}));
  await wait(()=>q('#movie-frame').max==='184');
  const frame=k=>q('output[data-linked=true][data-frame="'+k+'"]');
  const click=id=>q('#movie-'+id).click();
  click('next');
  await wait(()=>frame(1)?.dataset.key==='2311959');
  q('[value=desc]').click();
  await wait(()=>frame(1)?.dataset.key==='2304350');
  click('reverse');
  click('next');
  await wait(()=>frame(2));
  click('play');
  await wait(()=>frame(1)&&q('#movie-play').getAttribute('aria-pressed')==='true');
  click('play');
  await new Promise(r=>setTimeout(r,460));
  if(!frame(1)||q('#movie-play').getAttribute('aria-pressed')!=='false')throw Error('Pause advanced');
  click('play');
  await wait(()=>frame(184));
  click('play');
  click('reset');
  await wait(()=>frame(0));
  q('[value=asc]').click();
  await wait(()=>q('.movie-range span')?.textContent.startsWith('Min'));
  const cutoff=q('#movie-cutoff');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(cutoff,'0.536');
  cutoff.dispatchEvent(new Event('input',{bubbles:true}));
  await wait(()=>q('.movie-seek button:enabled'));
  q('.movie-seek button').click();
  await wait(()=>frame(21)?.dataset.key==='2301208');
  return frame(21).textContent;
}
async function animation({call,toolbar,drive}){
  const wait=async test=>{
    for(let i=0;i<350;i++){
      const result=await test();
      if(result)return result;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(test));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  const {epoch}=await call('geoda_open_sample',{name:'Ceara'});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=movie]:enabled')));
  await toolbar(()=>document.querySelector('[data-tool=movie]').click());
  const text=await drive('study',controls,'animation');
  const state=()=>call('geoda_workspace_state',{});
  const snapshot=await wait(async()=>{
    const s=await state();
    return s.selectedCount===21&&s.windows.some(w=>w.kind==='movie'&&w.options?.frame===21)&&s;
  });
  const view=snapshot.windows.find(w=>w.kind==='movie');
  if(view.fields.join()!=='sanitation'||snapshot.windows.some(w=>w.sourceId===view.id))
    throw Error('Unexpected companion map');
  const {view:single}=await call('geoda_view_update',{id:view.id,epoch,revision:snapshot.revision,frame:21,cumulative:false});
  const one=await state();
  if(single.summary.selectedCount!==1||String(one.selectedKeys[0])!=='2301208')throw Error('Wrong single selection');
  await call('geoda_view_close',{id:view.id,epoch});
  await wait(async()=>!(await state()).windows.some(w=>w.id===view.id));
  const {view:restored}=await call('geoda_view_open',{epoch,kind:'movie',fields:['sanitation'],cutoff:.536,revision:one.revision});
  if(restored.summary.selectedCount!==21||restored.summary.observation!==14)throw Error('Wrong single-field automation result');
  return {text,keys:snapshot.selectedKeys.slice().sort(),solo:one.selectedKeys,paused:true};
}
module.exports={animation};
