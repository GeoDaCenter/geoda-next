async function sourceTimeout({call,toolbar,source=toolbar,drive,menu,menuItems}){
  const wait=async f=>{
    for(let i=0;i<320;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  await require('./classic-menus.cjs').sample(toolbar,call,'Guerry');
  if(menuItems)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await menu('File','preferences');
  const initial=await drive('study',async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(requestAnimationFrame);
    q('#pref-tab-Data').click();await tick();
    const el=q('#pref-http-timeout');
    const set=async v=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));await tick();
    };
    if(el.value!=='5')throw Error('Initial '+el.value);
    for(const v of ['','-1','1.5','2147484']){
      await set(v);
      q('#pref-apply').click();await tick();
      if(!q('.pref128 [role=alert]')||!el.matches('[aria-invalid=true]'))throw Error('Accepted '+v);
    }
    await set('1');q('#pref-apply').click();await tick();
    if(!q('.pref128 [role=status]'))throw Error('Preference not applied');
    q('#pref-defaults').click();await tick();
    if(el.value!=='5')throw Error('Default draft');
    const label=el.closest('label').innerText;
    q('.pref128 footer button:nth-child(2)').click();
    return label;
  },'sourceTimeout488');
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  const open=args=>call('geoda_connect_source',args);
  for(const args of [{source:'file',timeoutSeconds:2},{source:'wfs',timeoutSeconds:-1},{source:'geojson',timeoutSeconds:2.5}]){
    let failed=false;
    try{await open(args)}catch{failed=true}
    if(!failed)throw Error('Invalid timeout accepted');
  }
  const fields=async()=>wait(()=>source(()=>!!document.querySelector('#source53-timeout')));
  const address='https://example.org/features';
  const cfg=await open({source:'wfs',address,timeoutSeconds:0});
  if(!cfg.awaitingInput||cfg.timeoutSeconds!==0)throw Error('Connection not staged');
  await fields();
  const timed=await source(async()=>{
    const q=s=>document.querySelector(s),el=q('#source53-timeout');
    if(el.value!=='0'||!q('#source53-list:enabled'))throw Error('Override');
    // No live network. Deliver a stale completion after Stop, then stall the retry.
    const Worker=window.Worker,workers=[];
    window.Worker=class {
      constructor(){workers.push(this)}
      postMessage({action}){this.action=action;this.late=this.onmessage}
      terminate(){this.done=true}
    };
    const wait=async f=>{
      for(let i=0;i<180;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.body.innerText.slice(-150));
    };
    try{
      q('#source53-list').click();
      await wait(()=>el.matches(':disabled'));
      const stop=Array.from(q('#connect-source').querySelectorAll('button')).find(b=>['Stop','停止'].includes(b.innerText));
      if(!stop||workers[0]?.action!=='catalog')throw Error('Stop button');
      stop.click();await wait(()=>!el.matches(':disabled'));
      if(!workers[0].done)throw Error('Worker left running');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'1');
      el.dispatchEvent(new Event('input',{bubbles:true}));
      await wait(()=>el.value==='1');
      const start=performance.now();
      q('#source53-list').click();
      await wait(()=>workers.length===2);
      workers[0].late({data:{error:'stale'}});
      await wait(()=>q('#source53-error'));
      const result=q('#source53-error').innerText;
      if(!workers[1].done||performance.now()-start<900||!/timed out|超时/.test(result)||el.matches(':disabled'))
        throw Error('Expected timeout '+result);
      return result;
    }finally{window.Worker=Worker}
  });
  await source(()=>document.querySelector('#connect-source [aria-label=Close]').click());
  await wait(async()=>!await source(()=>!!document.querySelector('#connect-source[open]')));
  await open({source:'geojson',address});
  await fields();
  const restored=await source(()=>document.querySelector('#source53-timeout').value);
  if(restored!=='1')throw Error('Did not inherit the applied timeout '+restored);
  await source(()=>document.querySelector('#connect-source [aria-label=Close]').click());
  return {initial,timed,restored};
}
module.exports={sourceTimeout};
