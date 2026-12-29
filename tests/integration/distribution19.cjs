// Real viewport controllers for GeoDa I §7.2. Both are serializable with
// Function.toString(). Open a fresh study for each kind on Oaxaca.
async function exerciseHistogram19() {
  const root=()=>document.querySelector('[data-study="HISTOGRAM"]');
  const q=s=>root()?.querySelector(s),canvas=()=>q('canvas[data-layer=fallback]');
  const wait=async (fn,label)=>{
    for(let t=0;t<500;t++){
      if(fn())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Histogram '+label+' '+(q('[role=alert]')?.textContent||root()?.textContent.slice(0,260)));
  };
  function change(el,v){
    el.value=v;
    el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  async function menu(){
    canvas().dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'),'options');
  }
  const counts=()=>Array.from(root().querySelectorAll('.d19-data [data-bin-column]'),r=>+r.dataset.count);
  async function verify(expected) {
    await wait(()=>counts().join()===expected.join() && Number(canvas()?.dataset.visible)===570,'counts '+expected);
    return counts();
  }
  await wait(()=>q('select[name=setting]'),'Variable Settings');
  q('select[name=setting]').value='ppov_20';
  q('button[type=submit]').click();
  await wait(()=>q('[data-distribution="ppov_20"]') && canvas(),'ppov_20');
  Array.from(q('.lisa-actions').querySelectorAll('label')).find(el=>el.textContent==='Display Statistics').querySelector('input').click();
  const seven=await verify([13,20,34,53,94,144,212]);
  await menu();
  q('.lisa-actions [data-choose-intervals]').click();
  await wait(()=>q('input[name=setting]'),'Choose Intervals');
  q('input[name=setting]').value='12';
  q('button[type=submit]').click();
  const twelve=await verify([5,10,12,12,23,28,33,53,70,88,110,126]);
  change(q('select[data-field="0"]'),'CATMAX20');
  await wait(()=>q('[data-distribution="CATMAX20"]'),'CATMAX20');
  await menu();
  q('[data-submenu="View"]').click();
  const item=Array.from(q('.lisa-actions').querySelectorAll('label')).find(el=>el.textContent.includes('Set as Unique Value'));
  item.querySelector('input').click();
  window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
  const unique=await verify([26,73,123,191,80,42,16,15,4]);
  const chart=canvas(),rect=chart.getBoundingClientRect();
  const bars=JSON.parse(chart.dataset.intervals);
  if(bars.length!==9)throw Error('Expected nine unique bars');
  for(const [action,x,y] of [['down',bars[0][1],1],['up',bars[1][1],chart.clientHeight-1]]){
    chart.dispatchEvent(new PointerEvent('pointer'+action,{pointerId:23,button:0,bubbles:true,
      clientX:rect.left+x,clientY:rect.top+y}));
  }
  await wait(()=>+chart.dataset.selected===99 &&
    +q('[data-bin-column="1"]').dataset.active===26 && +q('[data-bin-column="2"]').dataset.active===73,'linked CATMAX20');
  return {seven,twelve,unique,selected:+chart.dataset.selected};
}

async function exerciseBox19(hinge=1.5) {
  const root=()=>document.querySelector('[data-study="box"]');
  const q=s=>root()?.querySelector(s),canvas=()=>q('canvas[data-layer=fallback]');
  const wait=async (fn,label)=>{
    for(let t=0;t<500;t++){
      if(fn())return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Box Plot '+label+' '+root()?.textContent.slice(0,260));
  };
  await wait(()=>q('select[name=setting]') || q('[data-distribution="c_ptot12"]'),'Variable Settings');
  if(q('select[name=setting]')) {
    q('select[name=setting]').value='c_ptot12';
    q('button[type=submit]').click();
  }
  const numbers=()=>JSON.parse(root().dataset.numbers || 'null');
  await wait(()=>numbers()?.names?.[0]==='c_ptot12' && +canvas()?.dataset.visible===570,'c_ptot12');
  canvas().dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
  await wait(()=>q('.lisa-actions:not([hidden])'),'Options');
  q('[data-submenu="Hinge"]').click();
  const selector='button[data-hinge="'+hinge+'"]';
  await wait(()=>q(selector),'Hinge');
  q(selector).click();
  await wait(()=>numbers()?.hinge===hinge && !q('.lisa-actions:not([hidden])'),'Hinge '+hinge);
  const [min,q1,,q3,max]=numbers().values;
  const lower=q1-hinge*(q3-q1),upper=q3+hinge*(q3-q1);
  const chart=canvas(),rect=chart.getBoundingClientRect();
  // Box plots extend the vertical domain to the displayed tick grid.
  const low=Math.min(min,lower),high=Math.max(max,upper);
  const unit=10**(Math.floor(Math.log10(high-low))-1);
  const lo=Math.floor(low/unit)*unit,hi=Math.ceil(high/unit)*unit;
  const bottom=27+(hi-upper)/(hi-lo)*(chart.clientHeight-67);
  for(const [action,x,y] of [['down',1,1],['up',chart.clientWidth-1,bottom]]) {
    chart.dispatchEvent(new PointerEvent('pointer'+action,{pointerId:24,button:0,bubbles:true,
      clientX:rect.left+x,clientY:rect.top+y}));
  }
  await wait(()=>+chart.dataset.selected===(hinge===1.5?15:5),'upper outliers');
  return {hinge,lower,upper,selected:+chart.dataset.selected};
}

module.exports = { exerciseHistogram19, exerciseBox19 };
