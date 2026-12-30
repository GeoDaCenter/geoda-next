import type {BrowserContext} from '../../../apps/web/app.tsx';
import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {mount} from '../../../apps/web/app.tsx';


export type WebVisit138LayerItem = LegacyRecord & {
  rows: number;
};

const post=(result: unknown)=>fetch(location.pathname,{method:'POST',body:JSON.stringify(result)});
const q=(selector: string)=>document.querySelector<HTMLElement>(selector)!;
async function run(ctx: BrowserContext){
  const res=await fetch('/desktop138.gda');
  await ctx.load([new File([await res.blob()],'portable.gda')]);
  await ctx.settled();
  async function checkViews(){
    if(q('#theme-x')?.getClientRects().length||q('#theme-y')?.getClientRects().length)throw Error('Global axis controls');
    for(let i=0;i<300;i++){
      const plots=[...document.querySelectorAll('[data-study=SCATTER][data-count="1"]')];
      const other=['svg[data-panel=amount] [data-selected=true]','svg[data-panel=score] [data-selected=true]',
        '[data-distribution=missing]','[data-distribution=score]'];
      const ward=q('[data-study=ward][data-count="1"] [data-cut="5"]');
      const db=q('[data-study=dbscan30][data-count="1"]');
      const heat=q('[data-study=heat30][data-count="1"]');
      const hdb=q('[data-study=hdbscan30][data-count="1"]');
      if(hdb?.querySelector('[data-hdb-panel=condensed][aria-pressed=true]')&&hdb.querySelector('[data-condensed]')&&
        hdb.querySelector<HTMLInputElement>('[data-density-layer]')?.value==='outlier'&&
        Object.entries({selection:'leaf',minPts:'7',minSize:'8',alpha:'1.25'}).every(([k,v])=>
          hdb.querySelector<HTMLInputElement>('[data-regional-setting='+k+']')?.value===v)&&ward&&db?.querySelector<HTMLInputElement>('[aria-label="Display clusters or roles"]')?.value==='role'&&
        db.querySelector<HTMLInputElement>('[data-radius]')?.value==='3'&&heat?.querySelectorAll('[data-kernel]').length===125&&
        heat.querySelector<HTMLInputElement>('[data-regional-setting=epsg]')?.value==='3857'&&heat.querySelector<HTMLInputElement>('[data-radius]')?.value==='56000'&&heat.querySelector<HTMLInputElement>('input[type=color]')?.value==='#a84020'&&
        plots.length===2&&other.every(sel=>q('[data-study][data-count="1"] '+sel))&&plots.every(p=>p.querySelector('canvas')&&!p.querySelector('dialog[open]'))){
        const fields=plots.map(p=>['X','Y'].map(a=>p.querySelector<HTMLSelectElement>('select[aria-label="Scatter Plot '+a+'"]')!.value).join());
        if(fields.join('|')!=='amount,score|score,amount')throw Error('Scatter fields '+fields);
        return;
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Independent views failed to restore '+(q('[role=alert],.alert')?.textContent||
      [...document.querySelectorAll<HTMLElement>('[data-study]')].map(el=>el.dataset.study+' ('+el.dataset.count+')').join(', ')));
  }
  await checkViews();
  await ctx.editLayer({action:'activate',index:0,value:null});
  await ctx.settled();
  const restored=()=>q('[data-micromap] [data-slot]')&&q('[data-matrix-size="3"]')&&
    q('[data-study=bubble] .m20-classified canvas')&&q('[data-study=pcp] [data-axis68=Litercy]')&&
    q('[data-study="3d"] [data-project="2"]:checked');
  const waitFor=async(fn: () => unknown,msg: string)=>{
    for(let n=0;n<300;n++){
      if(fn())return;
      await new Promise(r=>setTimeout(r,24));
    }
    throw Error(msg+' '+document.body.innerText.slice(-260));
  };
  const bubble=(sel: string)=>q('[data-study=bubble] '+sel);
  await waitFor(restored,'Five Guerry plots did not restore');
  bubble('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
  await waitFor(()=>bubble('[data-adjust-bubble]'),'Missing bubble context menu');
  bubble('[data-adjust-bubble]').click();
  await waitFor(()=>bubble('[data-bubble-scale]'),'Missing bubble size dialog');
  const size=bubble('[data-bubble-scale]');
  if((size as HTMLInputElement).value!=='1.2'||size.closest('form')!.querySelector('output')!.textContent!=='120%')
    throw Error('Restored bubble scale '+(size as HTMLInputElement).value);
  size.closest('form')!.querySelector<HTMLElement>('[type=submit]')!.click()!;
  await waitFor(()=>!bubble('[data-bubble-scale]'),'Size did not close');
  const legend=q('[data-study=bubble] .m20-legend');
  if(!restored()||document.querySelectorAll('.floating').length!==5||
     legend?.getAttribute('aria-label')!=='Litercy'||legend.scrollWidth>legend.clientWidth+1||
     (q('[data-study=pcp] [data-field="0"]') as HTMLInputElement).value!=='Litercy'||!q('[data-study="3d"] [data-cube-select]:checked')||
     (q('[data-study="3d"] [aria-label=Zoom]') as HTMLInputElement).value!=='1.3'||ctx.state().selected.length!==0||
     !q('[data-matrix-size="3"][data-standard="true"]')||
     document.querySelectorAll('[data-micromap] [data-slot]').length!==85||
     document.querySelectorAll('.m20-map [data-multi-class]').length!==3)throw Error('Incorrect inactive layer views');
  await ctx.editLayer({action:'activate',index:1,value:null});
  await ctx.settled();
  await checkViews();
  const {scene,selected}=ctx.state();
  if(!q('.table-host tbody tr'))q('[data-tool=TABLE]').click();
  await waitFor(()=>q('.table-host tbody tr'),'Table did not open');
  const first=q('.table-host tbody tr')!;
  if(scene.project.layers.length!==2||selected.length!==1||scene.keys[selected[0]]!=='k24'||
    first.dataset.key!=='k24'||first.getAttribute('aria-selected')!=='true')
    throw Error('Lost desktop selection or table '+document.body.innerText.slice(-450));
  const text=JSON.parse(await ctx.saveProject());
  const layer=text.layers[text.active],{columns,rows}=layer.dataset;
  if(rows[0][columns.indexOf('city')]!=='Edited'||q('[data-edit-type=amount]').textContent!=='123')throw Error('Missing edited data');
  if(rows[1][columns.indexOf('中文')]!=='测试'||rows[1][columns.indexOf('city')]!=="Xi'an 1"||
     rows[1][columns.indexOf('score')]!==1/3||rows[0][columns.indexOf('missing')]!==null)
    throw Error('Changed input values');
  await ctx.editLayer({action:'maptool',index:0,value:'pan'});
  await ctx.settled();
  q('.table-host tbody tr:nth-child(2)').click();
  await ctx.settled();
  await checkViews();
  const old=HTMLAnchorElement.prototype.click;
  const create=URL.createObjectURL;
  let download,blobUrl: Blob;
  try{
    URL.createObjectURL=b=>{if (!(b instanceof Blob)) throw Error("Expected project Blob");blobUrl=b;return create.call(URL,b)};
    HTMLAnchorElement.prototype.click=function(){
      if(!this.download.endsWith('.gda'))throw Error(this.download);
      download=blobUrl;
    };
    q('#project-save').click();
    for(let n=0;!download&&n<500;n++)await new Promise(r=>setTimeout(r,25));
    if(!download)throw Error('No database '+document.body.innerText.slice(-240));
  }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=old}
  const blob=await download;
  const file=new File([blob],'from-web.gda');
  const before=ctx.state().epoch;
  await ctx.load([file]);
  await ctx.settled();
  const copy=JSON.parse(await ctx.saveProject());
  if(ctx.state().epoch===before||copy.map_tool!=='pan'||copy.layers[copy.active].selected.join()!=='k23')
    throw Error('Web round trip lost settings');
  // Edit the first visible row of the sorted table after reopening. Validate by
  // source row key, including survival of all nine linked windows on epoch change.
  await checkViews();
  if(!q('.table-host tbody tr'))q('[data-tool=TABLE]').click();
  await waitFor(()=>q('[data-column=city]'),'Missing city column');
  const city=q('[data-column=city]').closest('th')!.dataset.fieldIndex;
  const cell=()=>q('.table-host tbody tr[data-key=k24] td[data-cell-index="'+city+'"]');
  cell().dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
  await waitFor(()=>cell()?.querySelector('[data-edit-cell]'),'No Web cell editor');
  const input=cell().querySelector('[data-edit-cell]')!;
  (input as HTMLInputElement).value='Browser edit';
  input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
  await waitFor(()=>cell()?.title==='Browser edit','Sorted Web edit failed');
  await ctx.settled();
  await checkViews();
  const edited=JSON.parse(await ctx.saveProject());
  const after=edited.layers[edited.active];
  if(after.dataset.rows[24][columns.indexOf('city')]!=='Browser edit'||
     after.dataset.rows[0][columns.indexOf('city')]!=='Edited'||after.selected.join()!=='k23')
    throw Error('Web edit changed the wrong row or selection');
  for(const history of ['undo','redo']){
    const oldEpoch=ctx.state().epoch;
    const selector='[data-table-history="'+history+'"]:enabled';
    await waitFor(()=>q(selector),'History unavailable '+history);
    q(selector).click();
    await waitFor(()=>ctx.state().epoch!==oldEpoch&&cell()?.title===(history==='redo'?'Browser edit':"Xi'an 24"),'Web '+history);
    await ctx.settled();
    await checkViews();
  }
  const reader=new FileReader();
  const db=await new Promise((resolve,reject)=>{
    reader.onload=()=>resolve((reader.result as string).split(',')[1]);reader.onerror=reject;
    reader.readAsDataURL(blob);
  });
  await post({passed:true,layers:scene.project.layers.map((l: WebVisit138LayerItem)=>l.rows),first:'k24',selected:selected.length,db});
}
const fail=(e: Error)=>post({error:String(e.stack||e)});
mount(ctx=>run(ctx).catch(fail)).catch(fail);
