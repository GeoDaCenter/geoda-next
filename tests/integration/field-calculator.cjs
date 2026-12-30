// Reusable from Electron executeJavaScript or the browser tests.
// Start with the Guerry grid visible and no active dialogs.
async function driveFieldCalculator({apply=false,expectedOrder}={}) {
  const query=s=>document.querySelector(s);
  const sleep=()=>new Promise(r=>setTimeout(r,20));
  async function wait(predicate,label) {
    for (let i=0;i<700;++i) {
      const error=query('#tools-ready .tool-error');
      if (error) throw Error(error.textContent);
      if (predicate()) return;
      await sleep();
    }
    throw Error('Calculator waiting for '+label);
  }
  async function click(sel) {
    await wait(()=>query(sel) && !query(sel).disabled,sel);
    const el=query(sel);
    el.scrollIntoView({block:'nearest'});
    await sleep();
    const rect=el.getBoundingClientRect();
    if (!el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)))
      throw Error('Covered button '+sel+' by '+document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)?.outerHTML.slice(0,200));
    el.click();
    await sleep();
  }
  async function set(sel,value) {
    const input=query(sel);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input),'value').set.call(input,value);
    input.dispatchEvent(new Event(input.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await sleep();
    if (query(sel).value!==value) throw Error('Failed setting '+sel);
  }
  async function preview() {
    await click('#tools-preview');
    await wait(()=>query('#tools-apply:enabled') && query('[data-preview]'),'preview');
    const rows=Array.from(query('[data-preview]').rows,r=>[r.dataset.key,Number(r.cells[1].textContent)]);
    if (rows.length!==85 || rows.some(([,v])=>!Number.isFinite(v))) throw Error('Incomplete Guerry preview');
    return rows;
  }
  if (!query('#tools-ready')) await click('#calculator-toggle');
  await wait(()=>query('#tools-ready[data-ready=true][data-tool=calculate]'),'editor');
  await set('#calc-field','Check17');
  await click('#calc-univariate');
  await set('#calc-operation','z');
  await set('#calc-x','Litercy');
  const z=await preview();
  if (Math.abs(z.reduce((s,[,v])=>s+v,0))>1e-10 ||
      Math.abs(z.reduce((s,[,v])=>s+v*v,0)-84)>1e-10) throw Error('Wrong z scores');
  await click('#calc-bivariate');
  if (query('[data-preview]') || query('#tools-apply:enabled')) throw Error('Stale preview');
  await set('#calc-operation','power');
  await set('#calc-x','Litercy');
  await set('#calc-y','');
  await set('#calc-b','2');
  const squares=await preview();
  if (squares.find(([id])=>id==='01')?.[1]!==1369) throw Error('Wrong power');
  await click('#calc-special');
  await set('#calc-operation','enumerate');
  const rank=await preview();
  if (rank.some(([key,v],i)=>v!==i+1 || (expectedOrder && expectedOrder[i]!==key))) throw Error('Wrong rank');
  await click(apply?'#tools-apply':'#tools-close');
  return {z,squares,rank};
}
module.exports={driveFieldCalculator};
