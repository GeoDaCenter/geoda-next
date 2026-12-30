import type {BrowserContext} from '../../../apps/web/app.tsx';
import {mount} from '../../../apps/web/app.tsx';
import {visitThematicMaps} from './thematic-maps.cjs';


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
  const invoke=<Args extends unknown[], R>(fn: (...args: Args) => R, ...args: Args) => fn(...args);
  const r=await visitThematicMaps({
    async load(){
      await click('Sample Data','Ceara');
      await wait(()=>ctx.state().scene.rowCount===184,'Ceara');
      await ctx.settled();
    },
    async open(cmd: string){
      await ctx.settled();
      await click('Map',cmd,cmd==='map-custom-new'?'map-custom':null);
    },
    async close(){
      q('.floating button[title="Close window"]').click();
      await wait(()=>!q('.floating'),'close');
    },
    toolbar:invoke,study:invoke,table:invoke,
    async capture(){},
    async selected(n: number){
      await ctx.settled();
      const {selected,scene,bins}=ctx.state();
      if(ctx.drawn()!==ctx.state()||selected.length!==n||bins.reduce((a: number,b: number)=>a+b,0)!==n)
        throw Error('Draw mismatch '+JSON.stringify({n,bins,selected:selected.length}));
      return Array.from(selected as ArrayLike<number>,i=>scene.keys[i]).sort();
    }
  });
  await post(r);
}
const fail=(e: Error)=>post({error:String(e.stack||e)});
mount(ctx=>run(ctx).catch(fail)).catch(fail);
