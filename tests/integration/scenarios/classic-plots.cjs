// Vol. I, Figs. 7.5, 7.8 and 7.10. Exercise real study windows and both command transports.
async function plots({toolbar,drive,call}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const state=()=>call('geoda_workspace_state',{});
  const open=async(kind,fields,options)=>(await call('geoda_view_open',{epoch,kind,fields,...options})).view;
  const update=async(id,options)=>(await call('geoda_view_update',{epoch,id,...options})).view;
  await toolbar(()=>{
    // Private profile. Exercise Chinese alongside the English browser driver.
    if(location.protocol==='file:')localStorage.setItem('geoda-next.language','zh');
    document.querySelector('[data-tool=HISTOGRAM]').click();
  });
  const hist=await drive('study',async()=>{
    const root=()=>document.querySelector('.d19'), q=s=>root()?.querySelector(s);
    async function wait(f){
      for(let i=0;i<320;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+root()?.innerText.slice(-380));
    }
    await wait(()=>q('.d19-modal select'));
    if(window.study&&q('.d19-modal strong').innerText!=='变量设置')throw Error('Missing Chinese histogram picker');
    q('.d19-modal select').value='ppov_20';
    q('.d19-modal button[type=submit]').click();
    await wait(()=>q('[data-choose-intervals]')&&root().dataset.distribution==='ppov_20');
    const menu=async page=>{
      q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
      await wait(()=>q('.lisa-actions:not([hidden])'));
      q('[data-submenu="'+page+'"]').click();
      await wait(()=>q('[data-back]'));
    };
    await menu('View');
    q('[data-show-stats]').click();
    // Identify stats independently of translated labels and menu order.
    await wait(()=>q('.d19-columns'));
    const counts=()=>Array.from(root().querySelectorAll('[data-bin-column]'),b=>+b.dataset.count);
    const seven=counts();
    if(seven.join()!=='13,20,34,53,94,144,212')throw Error('Fig 7.5 '+seven);
    q('[data-choose-intervals]').click();
    await wait(()=>q('input[name=setting]'));
    q('input[name=setting]').value='10';
    q('.d19-modal button[type=submit]').click();
    await wait(()=>counts().length===10);
    const ten=counts();
    if(ten.join()!=='7,11,17,18,37,46,58,99,127,150')throw Error('Ten bins '+ten);
    await menu('Histogram Classification');
    q('[data-hist-custom]').click();
    await wait(()=>q('#category-apply:enabled'));
    if(q('#category-k').value!=='10'||q('#category-title').value!=='Custom Breaks (ppov_20)')throw Error('Histogram seed');
    q('#category-apply').click();
    await wait(()=>root().dataset.classification.startsWith('custom:')&&root().dataset.distribution==='ppov_20');
    if(counts().join()!==ten.join())throw Error('Custom changed boundaries '+counts());
    return {seven,ten,classification:root().dataset.classification};
  },'hist161');
  const box=await open('box',['c_ptot12'],{hinge:1.5,displayDigits:4,axisFixed:false});
  if(box.summary.legend[2].count!==15)throw Error('Fig 7.8');
  const stats=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=box] '+s);
    const wait=async f=>{for(let i=0;i<220;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('[data-box-stat=Median]'));
    const v=Object.fromEntries(Array.from(document.querySelectorAll('[data-box-stat]'),b=>[b.dataset.boxStat,b.innerText]));
    if(Object.keys(v).length!==8||v.Median!=='2.9702'||v.Q1!=='-3.2289'||v.Q3!=='10.6607')throw Error(JSON.stringify(v));
    q('[data-lisa-trigger]').click();
    await wait(()=>q('.lisa-actions:not([hidden])'));
    q('[data-submenu=View]').click();
    await wait(()=>q('[data-back]'));
    q('[data-precision=axes]').click();
    await wait(()=>q('input[name=digits]'));
    q('input[name=digits]').value='3';
    q('[name=fixedPoint]').click();
    q('.plot-settings button[type=submit]').click();
    await wait(()=>!q('.plot-settings'));
    return v;
  },'box161');
  const wide=await update(box.id,{hinge:3});
  if(!wide.options.axisFixed||wide.options.axisDigits!==3||wide.summary.legend[2].count!==5)throw Error('Hinge or precision '+JSON.stringify(wide.options));
  const high=await call('geoda_class_select',{epoch,id:box.id,revision:(await state()).revision,categories:[3],mode:'replace'});
  if(high.selectedCount!==5)throw Error('Outlier selection');
  await toolbar(()=>document.querySelector('[data-tool=SCATTER]').click());
  const scatter=await drive('study',async()=>{
    const q=s=>document.querySelector('.s19 '+s);
    const wait=async f=>{for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+document.querySelector('.s19')?.innerText.slice(-240))};
    await wait(()=>q('[data-variable-ok]'));
    for(const [i,v] of ['ppov_20','pfood_20'].entries()){
      const el=q('[data-variable="'+i+'"]');
      el.value=v;
      el.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>el.value===v);
    }
    q('[data-variable-ok]').click();
    const row=()=>q('[data-regime=All]');
    await wait(()=>row()?.cells[1].textContent==='570');
    const values=[2,3,7].map(i=>+row().cells[i].textContent);
    if(values.join()!=='0.091,7.907,0.243')throw Error('Fig 7.10 '+values);
    q('[aria-label="Variable Settings"]').click();
    await wait(()=>q('[data-variable-cancel]'));
    q('[data-variable-cancel]').click();
    await wait(()=>!q('[data-variable-ok]'));
    if(q('[data-regime=Selected]').cells[1].innerText!=='5')throw Error('Selection lost');
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
    q('[data-submenu=Smoother]').click();
    await wait(()=>q('[data-back]'));
    q('[data-edit-lowess]').click();
    await wait(()=>q('[name=span]'));
    if(window.study&&q('.plot-settings strong').innerText!=='LOWESS平滑参数')throw Error('Missing Chinese LOWESS');
    const input=q('[name=span]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'0.4');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    q('[data-lowess-reset]').click();
    await wait(()=>+input.value===.2);
    q('.plot-settings button[type=submit]').click();
    await wait(()=>+document.querySelector('.s19').dataset.curve===570);
    return values;
  },'scatter161');
  const {windows}=await state();
  const id=windows.find(w=>w.kind==='SCATTER').id;
  const read=async()=> (await call('geoda_analysis_rows',{epoch,id,limit:1})).rows[0].coordinates;
  const pair=await read();
  const swapped=await update(id,{fields:['pfood_20','ppov_20'],shape:'circle'});
  if(!swapped.options.lowess||pair.slice().reverse().join()!==(await read()).join())throw Error('Swap X Y');
  const z=await update(id,{standard:true,displayFixed:false,axisFixed:true,axisDigits:3});
  if(Math.abs(z.summary.full.slope.value-.301)>.0005||(await read()).join()===pair.slice().reverse().join())throw Error('Z scores');
  await drive('study',async()=>{
    const q=s=>document.querySelector('.s19 '+s);
    for(let i=0;i<250;i++){
      if(q('canvas')&&q('[data-plot-export]')){
        if(window.study){
          q('[data-plot-export]').click();
          await new Promise(requestAnimationFrame);
          q('.image-dimensions button[type=submit]').click();
        }
        return;
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Missing scatter export');
  },'scatter161');
  return {hist,stats,upper:[15,5],scatter,xy:pair,zSlope:z.summary.full.slope.value};
}
module.exports={plots};
