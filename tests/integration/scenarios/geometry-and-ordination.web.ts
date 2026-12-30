import type {BrowserContext} from '../../../apps/web/app.tsx';
import type {LegacyRecord} from '../../../apps/shared/types.ts';
import {mount} from '../../../apps/web/app.tsx';
import {exerciseVariableEditor} from '../edit-variable.cjs';
import {driveDataExport} from '../data-export.cjs';
import {driveGeometry,visitGeometryAndOrdination} from './geometry-and-ordination.cjs';


const post=(result: unknown)=>fetch(location.pathname,{method:'POST',body:JSON.stringify(result)});
const q=(s: string)=>document.querySelector<HTMLElement>(s)!;
async function wait(test: () => unknown,name: string){
  for(let i=0;i<600;i++){
    if(q('[role=alert]')?.innerText)throw Error(q('[role=alert]').innerText);
    if(test())return;
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error(name);
}
async function click(title: string,cmd: string,parent?: string | null){
  q('[data-menu="'+title+'"]').click();
  const sel='[data-command="'+cmd+'"]';
  await wait(()=>q(sel),cmd);
  if(parent)q('[data-command="'+parent+'"]').click();
  q(sel).click();
}
async function run(ctx: BrowserContext){
  const r=await visitGeometryAndOrdination({
    async load(name: string,n: number){
      await click('Sample Data',name);
      await wait(()=>ctx.state().scene.rowCount===n,name);
      await ctx.settled();
    },
    variables:exerciseVariableEditor,
    async open(menu: string){
      await ctx.settled();
      if(menu==='mds')await click('Clusters',menu);
      else await click('Map','map-'+menu,'map-'+menu.split('-')[0]);
    },
    async close(){
      q('.floating button[title="Close window"]').click();
      await wait(()=>!q('.floating'),'close');
    },
    async exportSelected(){
      await ctx.settled();
      await click('File','table-export-selected');
      const {ids}=await driveDataExport();
      return ids.map(String);
    },
    drive:driveGeometry,
    table:(arg: LegacyRecord)=>driveGeometry('table',arg),
    async capture(){},
    async selected(n: number){
      await ctx.settled();
      const {selected,scene,bins}=ctx.state();
      if(ctx.drawn()!==ctx.state()||selected.length!==n||bins.reduce((a: number,b: number)=>a+b,0)!==n)
        throw Error('Draw mismatch');
      return Array.from(selected as ArrayLike<number>,i=>scene.keys[i]).sort();
    }
  });
  await post({passed:true,...r});
}
const fail=(e: Error)=>post({error:String(e.stack||e)});
mount(ctx=>run(ctx).catch(fail)).catch(fail);
