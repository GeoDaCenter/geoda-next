// Only expose the weights operations used by the manager. Preview is read-only.
export async function weightsCommand(args,host,current){
  const {epoch,action,name,kind,idField,order,includeLower,k,metric,offset=0,limit=100,isolates=false,key}=args;
  const query=async options=>{
    const result=await host.query(epoch,{model:'weights22',options});
    current();
    return result;
  };
  const create=action==='preview'||action==='create';
  if(create!==!!kind||(!create&&[idField,order,includeLower,k,metric].some(v=>v!==undefined)))
    throw Error('Choose a method only for preview or creation');
  if(create&&kind==='knn'&&(!k||order!==undefined||includeLower!==undefined)||
    create&&kind!=='knn'&&(k!==undefined||metric!==undefined))
    throw Error('Choose order for contiguity or k and metric for nearest neighbors');
  const edit=['create','activate'].includes(action);
  if(edit&&(!name?.trim()||[args.offset,args.limit,args.isolates,key].some(v=>v!==undefined)))
    throw Error('Use a weights name without read filters');
  if(key!=null&&(isolates||args.offset!==undefined||args.limit!==undefined))
    throw Error('Choose a single ID without paging or isolate filters');
  const params=create?kind==='knn'?{method:'knn',k,metric:metric??'euclidean'}:
    {order:order??1,includeLower:includeLower??false}:undefined;
  const request=create?{action,id:idField??'__geoda_id',kind:kind==='knn'?'distance':kind,params,name:name?.trim()||'Preview'}:
    {action,name:name??current().project?.activeWeights};
  if(!request.name)throw Error('Choose a named matrix or activate one first');
  if(edit){
    await host.weights(epoch,request);
    current();
    return {epoch,active:request.name};
  }
  const {entry,matrix,ids}=await query(request);
  if(key!=null){
    const i=ids.indexOf(key);
    if(i<0)throw Error('Unknown weights ID');
    const neighbors=matrix.neighbors[i];
    return {epoch,entry,key,count:neighbors.length,neighbors:neighbors.slice(0,1000).map(j=>ids[j])};
  }
  const rows=[];
  let matches=0;
  for(const [i,row] of matrix.neighbors.entries()){
    if(isolates&&row.some(j=>j!==i))continue;
    if(matches++>=offset&&rows.length<limit)rows.push({key:ids[i],neighbors:row.length});
  }
  return {epoch,entry,matches,offset,rows};
}
