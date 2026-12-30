// Exercise an open lesson without creating a new workspace between operations.
// Only the optional #141 test path uses this. Both hosts start on sample data.
export {cycles} from '../../apps/shared/visit.ts';
import {errorMessage} from '../../apps/shared/errorMessage.ts';
type Driver={load(name:string,rows:number,mode?:string):unknown;selected(count:number):unknown};
type Reply={epoch:string;layers:{name:string;active:boolean;index:number;layerId:number}[];
  windows:{id:string;kind:string;ready:boolean;fields:string[];options:{reference:string;angles:number[];projectTo:number[]};
    summary:{fitted:number;maps:{counts:number[]}[]}}[];
  rows:{key:string;values:unknown[];selected:boolean}[];revision:string;selectedKeys:string[];selectedCount:number};
type Invoke=(name:string,args:Record<string,unknown>)=>Promise<Reply>;
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
export async function repeatLesson(h:Driver,invoke:Invoke,count:number,log:(message:string)=>unknown=console.log,dwell=1000,firstStep=0){
  if(!count)return;
  const fields=['p_CAR00','p_CAR10','p_CAR20'];
  const other=['Crm_prs','Crm_prp','Litercy'];
  function check(ok:unknown,what:string):asserts ok{if(!ok)throw Error(what)};
  const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
  let epoch:string|undefined,requests=0;
  function call(key:string,args?:Record<string,unknown>,stale?:false):Promise<Reply>;
  function call(key:string,args:Record<string,unknown>,stale:true):Promise<undefined>;
  async function call(key:string,args:Record<string,unknown>={},stale=false):Promise<Reply|undefined>{
    let response;
    requests++;
    try{response=await invoke('geoda_'+key,key==='workspace_state'?args:{epoch,...args})}
    catch(e){if(stale&&/stale|closed/i.test(errorMessage(e)))return;throw Error(key+' (epoch '+epoch+'): '+errorMessage(e))}
    check(!stale&&response.epoch,'Unexpected '+key+' success');
    epoch=response.epoch;
    return response;
  }
  const state=()=>call('workspace_state');
  const open=(kind:string,fields:string[],settings:object)=>call('view_open',{kind,fields,...settings});
  const rows=(offset:number,limit:number)=>call('table_read',{offset,limit,fields:['p_PJOB00']});
  // Inspect the actual settled display again after an idle paint interval.
  // A successful command alone cannot detect late replies from old windows.
  async function display(layer:string,kinds:string[]){
    await delay(dwell);
    const expected=epoch;
    let s=await call('workspace_state',{epoch:expected});
    check(s.epoch===expected,'Unexpected layer version '+s.epoch+' after '+expected);
    const ready=()=>s.layers.some(l=>l.name===layer&&l.active)&&s.windows.length===kinds.length&&
      kinds.every(kind=>s.windows.some(w=>w.kind===kind&&w.ready&&w.summary));
    if(!ready()){
      const start=Date.now();
      let polls=0;
      while(!ready()&&Date.now()-start<9000){
        await delay(100);
        // Additional readiness probes are diagnostic, outside the fixed
        // cross-host command sequence. They must not hide an epoch change.
        s=await invoke('geoda_workspace_state',{epoch:expected});
        check(s.epoch===epoch,'Layer changed while waiting for a display');
        polls++;
      }
      await log('Readiness after request '+requests+' required '+polls+' extra probes in '+(Date.now()-start)+'ms');
    }
    check(ready(),'Unsettled '+layer+' '+JSON.stringify({layers:s.layers,windows:s.windows.map(v=>[v.kind,v.ready,!!v.summary])}));
    return s;
  }
  const activate=(s:Reply,name:string)=>{
    const layer=s.layers.find(l=>l.name===name);
    check(layer,'Missing '+name);
    return call('layer_activate',{index:layer.index,layerId:layer.layerId});
  };
  await h.load('Oaxaca',570);
  await state();
  await call('time_group',{name:'Vehicles',fields,labels:['2000','2010','2020']});
  await open('mapView',[fields[0]!],{sync:true,reference:fields[0]!});
  await open('pcp',fields,{standard:true,theme:'geoquantile',k:4});
  await h.load('Guerry',85,'add');
  await state();
  await open('bubble',other,{theme:'box15',scale:1.1});
  await open('3d',other,{angles:[5,10],projectTo:[2]});
  const charts=['bubble','3d'],timeline=['mapView','pcp'];
  const result={cycles:count,selectedRows:0,tableUndos:0,restores:0,periods:0,rejected:0};
  const signatures:number[][]=[];
  let guerry=await display('Guerry',charts);
  // Targeted replays keep the original angle, field order and row offsets.
  // The request count always measures work actually performed in this run.
  for(let step=firstStep;step<firstStep+count;step++){
    try{
      const angle=[step*17%360,step%75];
      const cube=guerry.windows.find(v=>v.kind==='3d')!;
      await call('view_update',{id:cube.id,angles:angle,projectTo:[step%3]});
      guerry=await display('Guerry',charts);
      await activate(guerry,'Oaxaca');
      let s=await display('Oaxaca',timeline);
      result.restores++;
      await call('view_close',{id:cube.id},true);
      result.rejected++;
      const axes=s.windows.find(w=>w.kind==='pcp')!;
      const order=step%2===0?[...fields].reverse():fields;
      await call('view_update',{id:axes.id,fields:order,showStats:step%2===0});
      const n=1+step%9,offset=step*37%(570-n);
      const before=await rows(offset,n);
      const keys=before.rows.map(r=>r.key);
      const pick={keys,revision:before.revision,mode:'replace'};
      await call('selection',pick);
      await call('selection',{...pick,keys:[]},true);
      result.rejected++;
      result.selectedRows+=n;
      for(const index of [1,2,0]){
        await call('time_seek',{index});
        s=await display('Oaxaca',timeline);
        const {fields:visible,summary,options}=s.windows.find(w=>w.kind==='mapView')!;
        check(visible[0]===fields[index]&&options.reference===fields[0]!,'Time map settings');
        const counts=summary.maps[0]!.counts;
        signatures[index]??=counts;
        check(same(signatures[index],counts)&&counts.reduce((a,b)=>a+b,0)===570,'Time class drift');
        if(index===2)check(same(counts,[3,18,49,105,395]),'Fixed breaks');
        check(same(s.windows.find(w=>w.kind==='pcp')!.fields,order),'Changed PCP axis order');
        check(same((await h.selected(n)),[...keys].sort()),'Painted selection');
        result.periods++;
      }
      const old=epoch;
      const input=(1000.25+step).toString();
      const edit={field:'p_PJOB00',key:keys[0],input};
      await call('table_cell',edit);
      s=await display('Oaxaca',timeline);
      check(s.selectedCount===n&&(await rows(offset,1)).rows[0]!.values[0]===Number(input),'Edit');
      await call('table_cell',{...edit,epoch:old},true);
      result.rejected++;
      await call('table_history',{action:'undo'});
      s=await display('Oaxaca',timeline);
      const after=(await rows(offset,n)).rows;
      check(after.length===n&&after.every((r,i)=>r.key===keys[i]&&same(r.values,before.rows[i]!.values)),'Undo changed row keys or values');
      check(after.every(r=>r.selected)&&same(s.selectedKeys,keys),'Undo changed selection');
      result.tableUndos++;
      await open('matrix',fields,{lowess:step%5===0});
      s=await display('Oaxaca',[...timeline,'matrix']);
      const matrix=s.windows.find(w=>w.kind==='matrix')!;
      check(matrix.summary.fitted===6,'Matrix fit');
      await call('view_close',{id:matrix.id});
      s=await display('Oaxaca',timeline);
      await activate(s,'Guerry');
      guerry=await display('Guerry',charts);
      result.restores++;
      const restored=guerry.windows.find(v=>v.kind==='3d')!;
      check(same(restored.options.angles,angle)&&restored.options.projectTo[0]===step%3&&
        restored.id!==cube.id&&guerry.selectedCount===0,'Leaked layer state');
      if((step+1)%5===0)await log('Verified linked lesson cycle '+(step+1)+' at request '+requests);
    }catch(e){throw Error('Lesson cycle '+(step+1)+' at request '+requests+': '+errorMessage(e))}
  }
  return {...result,requests,signatures};
}
