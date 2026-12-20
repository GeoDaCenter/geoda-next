// Volume 1 §5.5, figures 5.11–5.12. Exercise the real brush, not only the slider.
async function seekFromPanel(){
  const q=s=>document.querySelector('[data-study=movie] '+s);
  const input=q('#movie-cutoff');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'0.536');
  input.dispatchEvent(new Event('input',{bubbles:true}));
  await new Promise(r=>requestAnimationFrame(r));
  q('.movie-seek button').click();
  for(let i=0;i<200;i++){
    const out=q('output[data-linked=true][data-frame="21"]');
    if(out)return {text:out.textContent,panels:document.querySelectorAll('[data-study=movie] > section > .study-frame').length};
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Cutoff did not update '+q('output')?.outerHTML);
}

module.exports=async(h,invoke)=>{
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  const state=()=>invoke('geoda_workspace_state',{});
  await h.load('Ceara',184);
  const {epoch}=await state();
  const {view}=await invoke('geoda_view_open',{epoch,kind:'movie',fields:['sanitation','infra']});
  const id=view.id;
  if(h.attached)await h.attached('movie');
  const panel=await h.study(seekFromPanel);
  check(panel.text.includes('2301208')&&panel.text.endsWith('0.536')&&panel.panels===1,JSON.stringify(panel));
  const initial=await state();
  check(initial.selectedCount===21&&initial.windows.some(w=>w.sourceId===id&&w.role==='second'),'Expected two linked windows');
  await h.capture('movie-cutoff');
  const update=async opts=>(await invoke('geoda_view_update',{epoch,id,...opts})).view;
  const once=await update({cutoff:.536,cumulative:false,revision:initial.revision});
  check(once.options.frame===21&&once.summary.observation===14&&once.summary.selectedCount===1,'Single frame '+JSON.stringify(once));
  const single=await state();
  check(String(single.selectedKeys[0])==='2301208','Wrong single selection');
  const reversed=await update({frame:1,descending:true,reverse:true,loop:false,speed:6,revision:single.revision});
  check(reversed.summary.displayValue===.926,'Wrong maximum');
  const end=await state();
  const batch=await update({frame:184,cumulative:true,revision:end.revision});
  check(batch.summary.selectedCount===184&&batch.summary.displayValue===.417,'Full selection');
  const all=await state();
  await invoke('geoda_selection',{epoch,revision:all.revision,mode:'replace',keys:single.selectedKeys});
  await h.load('Oaxaca',570,'add');
  const added=await state();
  await invoke('geoda_layer_activate',{epoch:added.epoch,index:0,layerId:added.layers[0].layerId,snapshot:true});
  for(let i=0;i<100;i++){
    const s=await state(),m=s.windows.find(w=>w.kind==='movie'&&w.ready);
    if(m){
      check(m.options.frame===184&&m.options.speed===6&&m.options.reverse&&!m.options.loop&&m.options.descending&&
        !m.summary.playing&&!m.summary.linked&&s.selectedCount===1&&String(s.selectedKeys[0])==='2301208',
        'Restored movie changed a later selection '+JSON.stringify([m,s.selectedCount,s.selectedKeys[0]]));
      return {panel,selected:initial.selectedKeys.slice().sort(),options:m.options,restored:s.selectedKeys};
    }
    await new Promise(r=>setTimeout(r,40));
  }
  throw Error('Movie was not restored');
};
