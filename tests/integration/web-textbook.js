import {mount} from '../../apps/web/app.jsx';
const post=result=>fetch(location.pathname,{method:'POST',body:JSON.stringify(result)});
const q=s=>document.querySelector(s);
async function wait(test,name){
  for(let i=0;i<600;i++){
    if(q('[role=alert]')?.innerText)throw Error(q('[role=alert]').innerText);
    if(test())return;
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error(name);
}
async function click(title,cmd,parent){
  q('[data-menu="'+title+'"]').click();
  const sel='[data-command="'+cmd+'"]';
  await wait(()=>q(sel),cmd);
  if(parent)q('[data-command="'+parent+'"]').click();
  q(sel).click();
}
export function exercise(visit){
async function run(ctx){
  const invoke=(fn,...args)=>fn(...args);
  const r=await visit({
    async load(name,n,format){
      const epoch=ctx.state().epoch;
      if(format==='gdan'||format==='gda'||format==='add'){
        const file=name+(format==='add'?'.geojson':'.'+format);
        const res=await fetch('/'+file);
        if(!res.ok)throw Error('Missing '+file);
        await ctx.load([new File([await res.arrayBuffer()],file)],undefined,format==='add');
      }else await click('Sample Data',name);
      await wait(()=>ctx.state().scene.rowCount===n&&(epoch==null||ctx.state().epoch!==epoch),name);
      await ctx.settled();
    },
    async aggregate(){await click('Table','table-group');},
    async dissolve(){await click('Tools','tools-dissolve');},
    async quick(button,kind,item,title){
      await ctx.settled();
      q('[data-tool="'+button+'"]').click();
      if(item){
        const opt=()=>q('.gda-dropdown [data-command="'+item+'"]');
        await wait(opt,item);
        const group=opt().closest('details');
        if(group&&!group.open)group.querySelector('summary').click();
        await wait(()=>opt()?.getClientRects().length,item+' visible');
        if(opt().innerText!==title)throw Error(item+' title '+opt().innerText);
        opt().click();
      }
    },
    async open(cmd,section){
      await ctx.settled();
      await click(section,cmd,cmd.startsWith('conditional-')?'conditional':undefined);
      if(cmd==='SCATTER')await require('./scatter-settings.cjs')();
    },
    async seekAlongside(fn,index){
      await click('Time','timePlayer');
      await fn(index);
      q('[data-study=timePlayer]').closest('.floating').querySelector('button[title="Close window"]').click();
      await wait(()=>!q('[data-study=timePlayer]'),'close time player');
    },
    async closeAfterSave(){
      if(q('.floating'))q('.floating button[title="Close window"]').click();
      await wait(()=>!q('.floating'),'close saved study');
    },
    async close(){
      q('.floating button[title="Close window"]').click();
      await wait(()=>!q('.floating'),'close');
    },
    toolbar:invoke,study:invoke,table:invoke,parallel:invoke,
    async capture(){},
    async mapFrame(){
      const img=await ctx.read();
      return {img,box:ctx.canvas.getBoundingClientRect(),r:ctx.boxes[0].getBoundingClientRect()};
    },
    async selected(n,expectedBins){
      await ctx.settled();
      const {selected,scene,bins}=ctx.state();
      if(ctx.drawn()!==ctx.state()||selected.length!==n||(expectedBins?JSON.stringify(bins)!==JSON.stringify(expectedBins):bins.reduce((a,b)=>a+b,0)!==n))
        throw Error('Draw mismatch '+JSON.stringify({n,bins,selected:selected.length}));
      return Array.from(selected,i=>scene.keys[i]).sort();
    }
  });
  await post(r);
}
const fail=e=>post({error:String(e.stack||e)});
mount(ctx=>run(ctx).catch(fail)).catch(fail);
}
