function inspectPanel(){
  const dialog=document.querySelector('#connect-source[open]');
  const q=s=>dialog.querySelector(s);
  if(!!q('.co-library')===q('#connect-hide-samples').checked)throw Error('Checkbox mismatch');
  const check=()=>{
    const footer=q(':scope > .co-bottom'),box=footer.getBoundingClientRect();
    const bottom=dialog.getBoundingClientRect().top+dialog.clientTop+dialog.clientHeight;
    if(Math.abs(bottom-box.bottom)>1||box.bottom>innerHeight+1||dialog.scrollHeight>dialog.clientHeight+1)
      throw Error('Connect footer '+box.bottom+' vs '+bottom);
    for(const el of footer.querySelectorAll('button,select,input')){
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height||r.top<box.top||r.bottom>box.bottom||r.left<box.left||r.right>box.right)
        throw Error('Clipped footer control '+el.outerHTML);
    }
    const panes=q('.co-columns').getBoundingClientRect();
    if(panes.height<=0||Math.abs(panes.bottom-box.top)>1)throw Error('Gap or overlap above footer');
    return {body:panes.height,dialog:dialog.clientHeight};
  };
  const full=check(),height=dialog.style.height;
  try{
    dialog.style.height='310px';
    const short=check();
    if(Math.abs((full.dialog-short.dialog)-(full.body-short.body))>1)
      throw Error('Connect panes did not resize with the dialog');
  }finally{dialog.style.height=height}
  return q('.co-library button[aria-pressed=true]')?.dataset.source||'hidden';
}

async function connectPanel({call,toolbar,source=toolbar,drive,menu,menuItems}){
  const wait=async f=>{
    for(let i=0;i<320;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  await require('./classic-menus.cjs').sample(toolbar,call,'Guerry');
  if(menuItems)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await menu('File','preferences');
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(requestAnimationFrame);
    const el=q('#pref-show-samples');
    if(!el.checked)throw Error('Default hidden');
    el.click();await tick();q('#pref-apply').click();await tick();
    if(el.checked||!q('.pref128 [role=status]'))throw Error('Apply');
    q('#pref-defaults').click();await tick();
    if(!el.checked)throw Error('Reset');
    const text=el.closest('label').innerText.trim();
    q('.pref128 footer button:nth-child(2)').click();
    return text;
  },'connectPanel495');
  if(!label.includes(menuItems?'示例数据':'Sample Data'))throw Error(label);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  const inspect=async expected=>{
    await wait(()=>source(()=>!!document.querySelector('#connect-source[open] #connect-hide-samples')));
    const actual=await source(inspectPanel);
    if(actual!==expected)throw Error(expected+' vs '+actual);
  };
  const close=async()=>{
    await source(()=>document.querySelector('#connect-source [aria-label=Close]').click());
    await wait(async()=>!await source(()=>!!document.querySelector('#connect-source[open]')));
  };
  const open=opts=>call('geoda_connect_source',{source:'file',...opts});
  await menu('File','file-recent');await inspect('Recent');await close();
  const override=await open({showSamples:true});
  if(override.showSamples!==true)throw Error('Override lost');
  await inspect('Sample Data');await close();
  await open({});await inspect('hidden');
  await source(()=>document.querySelector('#connect-hide-samples').click());
  await inspect('Sample Data');await close();
  await open({showSamples:false});await inspect('hidden');await close();
  await toolbar(()=>document.querySelector('[data-tool=OPEN]').click());
  await inspect('Sample Data');
  const count=await source(()=>document.querySelectorAll('.co-items [data-sample]').length);
  await source(async()=>{
    const search=document.querySelector('.co-library input[type=search]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'no-match-495');
    search.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    if(!document.querySelector('.co-library .co-items p')||document.querySelector('.co-library .co-detail'))
      throw Error('Expected empty sample results');
  });
  await inspect('Sample Data');
  await close();
  const {samples}=await call('geoda_workspace_state',{});
  if(!count||count!==samples.length)throw Error('Sample catalog '+count);
  return {label,count};
}
module.exports={connectPanel};
