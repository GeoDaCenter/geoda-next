// Vol. I, sections 20.3–20.5. The zero group is selectable but never counted as a cluster.
async function densityMap({call,toolbar,menu,drive,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  async function wait(f){
    for(let i=0;i<600;i++){const value=await f();if(value)return value;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.kind,w.fields,w.ready])));
  }
  const totals={};
  for(const [method,field,expected] of [['dbscan','CL270',[70,110,19,16,14,11,11,10]],
      ['star','CL271',[149,100,12]],['hdbscan','CL272',[69,67,41,22,20,19,13,10]]]){
    const hdb=method==='hdbscan';
    const {view}=await call('geoda_view_open',{epoch,kind:hdb?'hdbscan30':'dbscan30',fields:['XKM','YKM'],
      transform:'raw',minPts:10,minSize:10,...(hdb?{tieOrder:'classic'}:{method,radius:50})});
    const id=view.id;
    const members=[];
    for(let offset=0;offset<261;offset+=100)members.push(...(await call('geoda_cluster_rows',{epoch,id,offset,limit:100})).rows);
    let fields=[field];
    if(method==='star'){
      await drive('study',async()=>{
        const q=s=>[...document.querySelectorAll('.region21')].at(-1)?.querySelector(s);
        for(let i=0;i<350&&!q('[data-db-save]');i++)await new Promise(r=>setTimeout(r,25));
        q('[data-db-save]').click();
        const input=q('[data-density-field=CL]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'CL271');
        input.dispatchEvent(new Event('input',{bubbles:true}));
        await new Promise(requestAnimationFrame);
        if(!q('.d30-save').open||!q('[data-cut="50"]'))throw Error('DBSCAN* tree');
        q('[data-density-save]').click();
      },'densityMap270');
      if(menu)await drive('study',()=>true,'map');
      else await wait(()=>toolbar(()=>!!document.querySelector('[data-panel="CL271"]')));
    }else{
      if(hdb){
        let refused=false;
        try{await call('geoda_cluster_save',{epoch,id,coreField:'Core272',openMap:true})}catch{refused=true}
        if(!refused||(await state()).epoch!==epoch)throw Error('Attempted to map a measure');
      }
      const saved=await call('geoda_cluster_save',{epoch,id,field,openMap:true,...(hdb?
        {coreField:'Core272',membershipField:'Prob272',outlierField:'Out272'}:{})});
      if(!saved.mapId)throw Error(JSON.stringify(saved));
      fields=saved.fields;
    }
    const map=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.kind==='mapView'&&w.fields[0]===field));
    epoch=(await state()).epoch;
    const counts=map.summary.maps[0].counts;
    if(counts.join()!==expected.join()||map.options.colors[0]!=='#a6cee3'||!!map.options.star!==(method==='star'))
      throw Error(JSON.stringify({field,counts,options:map.options}));
    for(let offset=0;offset<261;offset+=100){
      const {rows}=await call('geoda_table_read',{epoch,fields,offset,limit:100});
      for(const [j,r] of rows.entries()){
        const m=members[offset+j],expected=hdb?[m.cluster,m.coreDistance,m.membership,m.outlier]:[m.cluster];
        if(r.values.length!==expected.length||r.values.some((v,i)=>Math.abs(v-expected[i])>1e-10))throw Error('Labels '+(offset+j));
      }
    }
    const header=await drive('study',async step=>{
      const field=step.split(':')[1];
      const root=document.querySelector('[data-panel="'+field+'"]').closest('.stat-view');
      const noise=root.querySelector('[data-bin="0"]');
      const title=root.querySelector('h3').textContent;
      if(!noise.innerText.includes(window.study?'未聚类':'Not Clustered'))throw Error(title+' '+noise.innerText);
      noise.click();
      return title;
    },'map:'+field);
    if(!header.includes('('+(expected.length-1)+' ')||header.includes('*')!==(method==='star'))throw Error(header);
    await wait(async()=>(await state()).selectedCount===expected[0]);
    if(capture&&hdb)await capture('density-map','[data-panel="CL272"]');
    totals[method]={counts,header,fields};
  }
  return totals;
}
module.exports={densityMap};
