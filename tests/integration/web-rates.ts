import type {BrowserContext} from '../../apps/web/app.tsx';
import type {LegacyRecord} from '../../apps/shared/types.ts';
// Headless-only Chrome. Exercise menu, context menu, worker, calculator,
// selection and persistence through the same controls used in class.
import {mount} from '../../apps/web/app.tsx';


type WebRates19FeatureItem = LegacyRecord & {
  properties: number;
};

type WebRates19RowItem = LegacyRecord & {
  code7: number;
  mun_name: string;
};

const post=(result: unknown)=>fetch(location.pathname,{method:'POST',body:JSON.stringify(result)});
const q=(s: string)=>document.querySelector<HTMLElement>(s)!;
const all=(s: string)=>Array.from(document.querySelectorAll(s));
const check=(pass: unknown,name: string)=>{if(!pass) throw Error(name)};
const pause=()=>new Promise(r=>setTimeout(r,20));
async function wait(test: () => unknown,name: string){
  for(let i=0;i<500;i++){
    const error=q('[role=alert]')?.textContent;
    if(error)throw Error(name+' · '+error);
    if(test()) return;
    await pause();
  }
  throw Error('Timed out · '+name+' · '+(q('.atool')?.innerText||'').slice(0,300));
}
async function click(sel: string){
  await wait(()=>q(sel)&&!(q(sel) as HTMLButtonElement).disabled,sel);
  q(sel).scrollIntoView({block:'nearest'});
  await pause();
  q(sel).click();
  await pause();
}
async function menu(title: string,id: string,parent?: string | null){
  await click('[data-menu="'+title+'"]');
  if(parent)await click('[data-command="'+parent+'"]');
  await click('[data-command="'+id+'"]');
}
async function set(sel: string,value: string){
  const el=q(sel)!;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value')!.set!.call(el,value);
  el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  await pause();
  check((q(sel) as HTMLInputElement).value===value,'Cannot set '+sel);
}
function context(el: HTMLElement){
  el.dispatchEvent(new MouseEvent('contextmenu',{clientX:115,clientY:208,bubbles:true,cancelable:true,button:2}));
}
async function run(ctx: BrowserContext){
  const data=await (await fetch('/Ceara.geojson')).json();
  const rows=data.features.map((f: WebRates19FeatureItem)=>f.properties);
  const keys=rows.map((r: WebRates19RowItem)=>String(r.code7));
  await menu('Sample Data','Ceara');
  await wait(()=>ctx.state().scene.rowCount===184,'Ceara');
  await ctx.settled();
  // The first default axis (acu_mic_4q) is missing in some municipalities.
  // Use the chapter variables for linked histograms and scatter plots.
  for(const [axis,name] of [['x','pop'],['y','gdp'],['field','gdpcap']]){
    const el=q('#theme-'+axis)!;
    (el as HTMLInputElement).value=name;
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>ctx.state().scene.theme[axis]===name,'Set '+name);
    await ctx.settled();
  }
  const results: Record<string,{groups:number[];field:string;reference:number}>={};
  async function selected(slots: number[]){
    await wait(()=>Array.from(ctx.state().selected).join()===slots.join(),'selected '+slots.join());
    await ctx.settled();
    const {scene,selected,bins}=ctx.state();
    check(ctx.drawn()===ctx.state()&&bins.reduce((a: number,b: number)=>a+b,0)===slots.length,'Linked histogram '+ JSON.stringify({slots,selected:[...selected],bins,drawn:ctx.drawn()===ctx.state()}));
    check(Array.from(selected as ArrayLike<number>,i=>scene.keys[i]).sort().join()===slots.map((i)=>keys[i]).sort().join(),'Wrong selected keys');
    if(q('[data-rate-map]')){
      const colored=all('[data-rate-map] path[data-selected="true"]').map(p=>Number((p as HTMLElement).dataset.slot));
      check(colored.join()===slots.join(),'Rate map highlights '+colored);
    }
  }
  async function calculate(name: string,field: string,expected: number[]){
    await click('.atool button[type=submit]');
    await wait(()=>all('[data-rate-map] path[data-slot]').length===184,'Rate map');
    const groups=all('[data-group]').map(b=>Number(b.textContent.split('·').at(-1)));
    check(groups.join()===expected.join(),name+' groups '+groups);
    check((q('[data-rate-field]') as HTMLInputElement).value===field,'Default field '+field);
    const vals=all('[data-rate-map] path[data-slot]').map(el=>Number((el as HTMLElement).dataset.value));
    results[name as keyof typeof results]={groups,field,reference:Number(q('[data-rate-reference]').dataset.rateReference)};
    return vals;
  }
  async function close(){
    if(q('.floating'))await click('.floating [title="Close window"]');
    await wait(()=>!q('.floating'),'Close map');
  }
  async function save(){
    const epoch=ctx.state().epoch;
    await click('[data-save-rates]');
    await wait(()=>ctx.state().epoch!==epoch,'Save Rates');
    await ctx.settled();
    await close();
  }
  await menu('Map','map-rate','maps');
  await wait(()=>q('[data-rate-theme]'),'Raw map');
  await click('[data-rate-case="gdp"]');
  check((q('[data-rate-theme]') as HTMLInputElement).value==='box15','Raw version of Fig. 6.4');
  const raw=await calculate('rate','R_RAW_RT',[0,46,46,46,28,18]);
  check(q('[data-rate-title]').innerText==='Raw Rate gdp over pop','Raw title');
  raw.forEach((v,i)=>check(+v.toFixed(3)===rows[i].gdpcap,'GDP '+i));
  const highest=raw.map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v).slice(0,18).map(r=>r.i).sort((a,b)=>a-b);
  await click('[data-group="5"]');
  await selected(highest);
  context(q('[data-rate-map]'));
  await click('[data-rate-context]');
  check(document.activeElement===q('[data-rate-field]'),'Save Rates focus');
  await save();
  await selected(highest);
  context(ctx.boxes[0]);
  await click('#brush-menu summary');
  await click('#rates-risk');
  const risk=await calculate('risk','R_EXCESS',[0,104,71,5,3,1]);
  const quixere=rows.findIndex((r: WebRates19RowItem)=>r.mun_name==='Quixeré');
  await click('[data-group="5"]');
  await selected([quixere]);
  check(+risk[quixere].toFixed(2)===4.34,'Quixeré risk');
  context(q('[data-rate-map]'));
  await click('[data-rate-method="rate"]');
  await click('[data-rate-case="acu_zik_3q"]');
  await calculate('crude','R_RAW_RT',[0,0,0,152,1,31]);
  context(q('[data-rate-map]'));
  await click('[data-rate-method="eb"]');
  const eb=await calculate('eb','R_EBS',[31,30,31,31,30,31]);
  await click('[data-rate-comparison] summary');
  const small=all('[data-rate-slot]').map(r=>Number((r as HTMLElement).dataset.rateSlot));
  check(small.length===10&&rows[small[0]].mun_name==='Guaramiranga','Small areas');
  check(+(eb[small[0]]*100000).toFixed(1)===5.5,'EB change');
  await click('[data-rate-slot] button');
  await selected([small[0]]);
  await set('[data-rate-sort]','large');
  check(+q('[data-rate-slot]').dataset.rateSlot! ===rows.findIndex((r: WebRates19RowItem)=>r.mun_name==='Fortaleza'),'Largest area');
  await save();
  await selected([small[0]]);
  await menu('Table','table-calculate');
  await wait(()=>q('#tools-ready[data-ready=true][data-tool=calculate]'),'Calculator');
  await click('#calc-rates');
  async function preview(values: number[]){
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled')&&q('[data-preview]'),'Rate preview');
    const preview=all('[data-preview] tr');
    check(preview.length===100,'Expected 100 preview rows.');
    preview.forEach((r,i)=>{
      check((r as HTMLElement).dataset.key===keys[i],'Key '+i);
      check(Number((r as HTMLTableRowElement).cells[1].textContent)===values[i],'Calculator value '+i);
    });
  }
  await set('#calc-x','gdp');
  await set('#calc-y','pop');
  await set('#calc-field','r_gdpcap');
  await preview(raw);
  await set('#calc-operation','eb');
  check(!q('[data-preview]'),'Stale preview');
  await set('#calc-x','acu_zik_3q');
  await set('#calc-y','pop_zikv');
  await preview(eb);
  await set('#calc-operation','risk');
  await set('#calc-x','gdp');
  await set('#calc-y','pop');
  await set('#calc-field','R_EXCESS');
  await preview(risk);
  await click('[data-preview] tr');
  await selected([0]);
  const epoch=ctx.state().epoch;
  await click('#tools-apply');
  await wait(()=>ctx.state().epoch!==epoch,'Store calculated excess risk');
  await ctx.settled();
  await selected([0]);
  await menu('Map','map-rate','maps');
  await wait(()=>q('[data-variable="0"]'),'Verify saved fields');
  const names=all('[data-variable="0"] option').map(el=>(el as HTMLInputElement).value);
  const saved=['R_RAW_RT','R_EBS','R_EXCESS'];
  saved.forEach(name=>check(names.includes(name),'Missing '+name));
  await close();
  return {passed:true,rows:rows.length,results,saved,previewComparisons:300,selectionChecks:7};
}
mount(ctx=>run(ctx).then(post,e=>post({error:String(e.stack||e)}))).catch(e=>post({error:String(e.stack||e)}));
