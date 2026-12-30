async function tsneSeed({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('t-SNE: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','tsne');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=tsne]')));
    await toolbar(()=>document.querySelector('[data-command=tsne]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('article')?.innerText.slice(0,260));
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    const key='geoda-next.randomization.v1';
    const entry=localStorage.getItem(key);
    try{
      await wait(()=>q('[data-seed-change]'));
      if(q('[data-setting=perplexity]').value!=='25'||q('[data-search-trace]'))throw Error('Small sample settings');
      const toggle=q('[data-seed-check]'),change=q('[data-seed-change]');
      if(toggle.checked)toggle.click();
      await wait(()=>change.disabled);
      toggle.click();
      await wait(()=>!change.disabled);
      const open=async()=>{
        change.click();
        await wait(()=>q('[data-seed-dialog][open]'));
        return q('[data-setting=seed]').value;
      };
      const initial=await open();
      const value=window.study?'输入种子值':'Enter a seed value';
      if(q('[data-seed-dialog]').getAttribute('aria-label')!==value)throw Error('Dialog title');
      await set('[data-setting=seed]','771234');
      q('[data-seed-cancel]').click();
      if((await open())!==initial)throw Error('Cancel');
      await set('[data-setting=seed]','4294967296');
      q('[data-seed-ok]').click();
      await wait(()=>q('[data-seed-dialog][open] [role=alert]'));
      if(q('[data-seed-value]').value!==initial)throw Error('Invalid seed applied');
      await set('[data-setting=seed]',' 314159 ');
      q('[data-seed-ok]').click();
      await wait(()=>q('[data-seed-value]').value==='314159'&&!q('[data-seed-dialog][open]'));
      const profile=JSON.parse(localStorage.getItem(key));
      if(profile.seed!==314159||!profile.fixed)throw Error('Default');
      for(const name of ['TOT_POP','WHITE','UNEMP']){
        const field=q('[data-candidate][value="'+name+'"]');
        field.click();
        await wait(()=>field.checked);
      }
      await set('[data-setting=iterations]','265');
      q('button[type=submit]').click();
      await wait(()=>q('[data-iteration="265"]'));
      q('[data-parameters]').click();
      await wait(()=>q('form').offsetWidth>0);
      if((await open())!=='314159')throw Error('Seed reset after fitting');
    }finally{
      if(entry===null)localStorage.removeItem(key);
      else localStorage.setItem(key,entry);
    }
  },'tsneSeed264');
  if(capture)await capture('tsne');
  await drive('study',()=>document.querySelector('[data-seed-cancel]').click(),'tsneSeed264');
  const first=(await state()).windows.find(v=>v.kind==='tsne'&&v.ready);
  if(first?.options.seed!==314159||first?.options.perplexity!==25)throw Error(JSON.stringify(first));
  const view=args=>call('geoda_view_open',{epoch,kind:'tsne',fields:first.fields,maxIterations:265,...args});
  const fixed=await view({seed:314159});
  if(fixed.view.options.perplexity!==25||fixed.view.summary.kl!==first.summary.kl)throw Error('Seed parity');
  const random=await view({randomizeSeed:true});
  const seed=random.view.options.seed;
  if(!Number.isInteger(seed)||seed<0||seed>4294967295||random.view.options.randomizeSeed)throw Error('Replayable seed');
  for(const invalid of [{seed:3,randomizeSeed:true},{perplexity:25.1}]){
    let rejected=false;
    try{await view(invalid)}catch{rejected=true}
    if(!rejected)throw Error(JSON.stringify(invalid));
  }
  return {seed:first.options.seed,perplexity:first.options.perplexity,kl:first.summary.kl,random:seed};
}
module.exports={tsneSeed};
