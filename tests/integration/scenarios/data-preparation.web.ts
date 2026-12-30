import type {BrowserContext} from '../../../apps/web/app.tsx';
import { mount } from '../../../apps/web/app.tsx';
import {preparePointRows,makeCsvTable,driveShapeTools} from '../shape-tools.cjs';
import {driveTableMerge} from '../merge-tables.cjs';
import { exerciseDataPreparation,visitDataPreparation } from './data-preparation.cjs';


type SampleProperties = {
  GEOID: number;
  TOT_POP: number;
  MEDINC: number;
  GEOG: number;
};

const post = (result: unknown)=>fetch(location.pathname,{method:'POST',body:JSON.stringify(result)});
const q=(s: string)=>document.querySelector<HTMLElement>(s)!;
async function wait(fn: () => unknown,name: string){
  for(let i=0;i<600;i++){
    if(q('[role=alert]')?.innerText) throw Error(q('[role=alert]').innerText);
    if(fn()) return;
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error(name);
}
async function click(title: string,cmd: string){
  q('[data-menu="'+title+'"]').click();
  const sel='[data-command="'+cmd+'"]';
  await wait(()=>q(sel),cmd);
  q(sel).click();
}
async function run(ctx: BrowserContext){
  const result=await visitDataPreparation({
    async points(){
      const csv=preparePointRows((await (await fetch('./Carjackings.geojson')).json()).features);
      await ctx.pick([new File([csv],'Chicago_2020_carjackings.csv')],false);
      await makeCsvTable();
      await wait(()=>ctx.state().scene.rowCount===1412,'CSV import');
      await ctx.settled();
      await click('Tools','table-points');
      return driveShapeTools('points');
    },
    async grid(){
      await click('Tools','table-grid');
      return driveShapeTools('grid');
    },
    async merge(){
      const profiles=(await (await fetch('./ChicagoCCA.geojson')).json()).features
        .map(({properties:p}: { properties: SampleProperties })=>[p.GEOID,p.TOT_POP,p.MEDINC,p.GEOG]);
      await click('Table','table-merge');
      return driveTableMerge(profiles,{select:true,apply:true});
    },
    async load(name: string,n: number){
      await click('Sample Data',name);
      await wait(()=>ctx.state().scene.rowCount===n,name);
      await ctx.settled();
    },
    open:(op: string)=>op==='pca'?click('Clusters','pca'):op==='group'?click('Table','table-group'):click('Tools','tools-dissolve'),
    drive:exerciseDataPreparation,
    async capture(){},
    async selected(n: number){
      await ctx.settled();
      const {selected,scene,bins}=ctx.state();
      if(ctx.drawn()!==ctx.state()||selected.length!==n||bins.reduce((a: number,b: number)=>a+b,0)!==n) throw Error('Draw mismatch');
      return Array.from(selected as ArrayLike<number>,i=>scene.keys[i]).sort();
    }
  });
  await post({passed:true,...result});
}
const fail=(e: Error)=>post({error:String(e.stack||e)});
mount(ctx=>run(ctx).catch(fail)).catch(fail);
