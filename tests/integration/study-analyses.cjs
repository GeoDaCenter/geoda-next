// Volume 1 rates and volume 2 multivariate views. Compare actual renderer
// rows against independent table keys, not just the requested settings.
module.exports=async(h,invoke)=>{
  await h.load('Guerry',85);
  const {epoch}=await invoke('geoda_workspace_state',{});
  const cmd=(tool,options)=>invoke('geoda_'+tool,{epoch,...options});
  const out={};
  const fields=['Crm_prs','Crm_prp','Litercy'];
  const check=(ok,why)=>{if(!ok)throw Error(why)};
  const knn=await cmd('weights',{action:'preview',kind:'knn',k:4,metric:'euclidean',limit:5});
  check(knn.rows.every(r=>r.neighbors===4),'KNN');
  await cmd('weights',{action:'create',kind:'rook',name:'Rook'});
  let first;
  for(const [kind,preset] of [
    ['pca',{solver:'Eigen',axes:[0,2]}],['mds',{algorithm:'smacof',maxIterations:75}],
    ['pam',{k:4,distance:'manhattan'}],['spectral',{neighborCount:6,k:3,starts:5}],
    ['tsne',{perplexity:9,maxIterations:300,seed:14}],
    ['rate',{}],['risk',{}],['eb',{}],['spatialrate',{weightsName:'Rook'}],['spatialeb',{weightsName:'Rook'}]
  ]){
    const cluster=['pam','spectral'].includes(kind);
    const embedding=['pca','mds','tsne'].includes(kind);
    try{
      let {view}=await cmd('view_open',{kind,fields:cluster||embedding?fields:['COUNT','Crm_prs'],...preset});
      if(h.attached)await h.attached(kind);
      const read=()=>cmd(cluster?'cluster_rows':'analysis_rows',{id:view.id});
      const result=await read();
      check(result.rows.length===85&&result.rows[0].key===knn.rows[0].key,'Source IDs');
      if(embedding)check(result.rows.every(r=>r.coordinates.length===2&&r.coordinates.every(Number.isFinite)),'Scores');
      else if(cluster)check(new Set(result.rows.map(r=>r.cluster)).size===preset.k,'Cluster count');
      else check(result.rows.every(r=>Number.isFinite(r.value)),'Rate');
      if(kind==='pca'){
        first=result.rows[0].coordinates;
        view=(await cmd('view_update',{id:view.id,reverse:true})).view;
        const flipped=(await read()).rows[0].coordinates;
        check(first[0]===flipped[0]&&first[1]===-flipped[1],'Reverse PC axis');
      }
      if(['pam','pca','spatialrate'].includes(kind))await h.capture('flow-'+kind);
      out[kind]=[result.rows.length,cluster?result.rows.map(r=>r.cluster):result.rows.slice(0,3).map(r=>{
        const a=embedding?r.coordinates:[r.value];return a.map(x=>+x.toFixed(5));
      })];
      await cmd('view_close',{id:view.id});
    }catch(e){throw Error(kind+' '+e.message)}
  }
  return out;
};
