async function pcaTime({menu,toolbar,call,drive,capture}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const fields=['p_PJOB00','p_PJOB10','p_PJOB20'];
  await call('geoda_time_group',{epoch,name:'Jobs',fields,labels:['2000','2010','2020']});
  await toolbar(()=>localStorage.setItem('geoda-next.appearance.v1','dark'));
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','pca');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=pca]')));
    await toolbar(()=>document.querySelector('[data-command=pca]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector('.atool')?.innerText.slice(-210));
    };
    await wait(()=>q('.vp-list [data-candidate]'));
    const candidates=()=>Array.from(document.querySelectorAll('.atool [data-candidate]'));
    const selected=()=>candidates().filter(el=>el.checked).map(el=>el.value).join();
    const shift=el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}));
    const list=candidates();
    list[0].click();
    shift(list[34]);
    await wait(()=>q('.vp-hint').textContent.includes('32'));
    if(selected()!==list[0].value)throw Error('Oversized selection partially applied');
    q('[data-clear-variables]').click();
    const search=q('.variable-picker input[type=search]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'Jobs (20');
    search.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>candidates().length===3);
    const [a,b,c]=candidates();
    if([a,b,c].map(x=>x.getAttribute('aria-label')).join()!=='Jobs (2000),Jobs (2010),Jobs (2020)')throw Error('Labels');
    a.click();
    shift(c);
    await wait(()=>selected()==='p_PJOB00,p_PJOB10,p_PJOB20');
    b.click();
    await wait(()=>selected()==='p_PJOB00,p_PJOB20');
    c.click();
    await wait(()=>selected()==='p_PJOB00');
    for(const [el,expected] of [[a,'p_PJOB00,p_PJOB10'],[b,'p_PJOB00,p_PJOB10,p_PJOB20']]){
      el.focus();
      el.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key:'ArrowDown',shiftKey:true}));
      await wait(()=>selected()===expected);
    }
    q('[type=submit]').click();
    await wait(()=>q('[data-pca-count]')?.value==='2');
    for(const s of ['[data-loadings-panel]','[data-score-panel]','[data-decompose62]'])q(s+' summary').click();
    await wait(()=>q('[data-loading-grid]')&&q('[data-score-worksheet]')&&q('[data-summary62]'));
    if(!q('[data-loading-grid]').textContent.includes('Jobs (2010)')||
        !q('[data-score-name=p_PJOB20]').textContent.includes('Jobs (2020)')||
        q('[data-i62]').options[0].text!=='Jobs (2000)'||
        Math.abs(+q('[data-score-sum]').dataset.scoreSum-(+q('[data-score-value]').dataset.scoreValue))>1e-8)throw Error('PCA worksheets');
    const header=q('[data-loading-grid] thead');
    const luminance=css=>css.match(/[0-9.]+/g).slice(0,3).map(c=>c/255).reduce((sum,c,i)=>
      sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4),0);
    const bg=luminance(getComputedStyle(header).backgroundColor),fg=luminance(getComputedStyle(header.querySelector('th')).color);
    const ratio=(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
    if(!(ratio>=4.5))throw Error('Header contrast '+ratio);
    q('[data-pca-save]').click();
    await wait(()=>q('[data-pca-dialog][open]'));
    if(!q('[data-pca-include="0"]').checked||!q('[data-pca-include="1"]').checked||q('[data-pca-include="2"]'))throw Error('Save defaults');
  },'pcaTime412');
  if(capture)await capture('components','[data-pca-dialog][open]');
  const view=await wait(async()=> (await state()).windows.find(w=>w.kind==='pca'&&w.ready));
  const {eigenvalues,kaiser,recommended,reaches95,inputLabels,squared}=view.summary;
  if(view.fields.join()!==fields.join()||kaiser!==1||recommended!==2||reaches95!==3||
    eigenvalues.some((v,i)=>Math.abs(v-[1.76813,.730595,.501272][i])>5.1e-6)||
    squared[0].some((v,i)=>Math.abs(v-[.459355,.649924,.658853][i])>1e-6))throw Error(JSON.stringify(view.summary).slice(0,760));
  const {text}=await call('geoda_pca_report',{epoch,id:view.id});
  if(!inputLabels.every(f=>text.includes(f))||text.includes('p_PJOB'))throw Error('Report labels');
  return {eigenvalues,kaiser,recommended,reaches95,inputLabels};
}
module.exports={pcaTime};
