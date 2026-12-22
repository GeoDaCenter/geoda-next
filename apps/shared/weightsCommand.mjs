import {matrixOperation} from './matrixOps.mjs';
import {kernelOptions} from './kernel22.mjs';

// Only expose the weights operations used by the manager. Preview is read-only.
export async function weightsCommand(args,host,current){
  const {epoch,action,name,kind,idField,order,includeLower,k,metric,offset=0,limit=100,isolates=false,key}=args;
  const query=async options=>{
    const result=await host.query(epoch,{model:'weights22',options});
    current();
    return result;
  };
  const create=action==='preview'||action==='create';
  const kernel=kind==='kernel',metricKind=kernel||kind==='band'||kind==='knn';
  const {fields,transform,threshold,bandwidth,diagonal}=args;
  if(create!==!!kind||(!create&&[idField,order,includeLower].some(v=>v!==undefined))||
      (!metricKind&&[fields,transform,k,metric,threshold].some(v=>v!==undefined))||
      (!kernel&&[args.kernel,bandwidth,diagonal].some(v=>v!==undefined)))
    throw Error('Choose a method only for preview or creation');
  const combine=['intersection','union','inclusive','mutual','average'].includes(kind);
  if(combine!==(args.matrices!==undefined)||combine&&[order,includeLower,idField].some(v=>v!==undefined))
    throw Error('Choose only the source matrices for weights operations.');
  const fixed=kind==='band'||kernel&&bandwidth==='manual';
  if(metricKind&&(order!==undefined||includeLower!==undefined||
     kind==='knn'&&!k||(fixed?k!==undefined:threshold!==undefined)||
     transform&&!fields||fields&&new Set(fields).size!==fields.length))
    throw Error('Choose distinct fields, k for nearest neighbors or a threshold for a fixed band.');
  const edit=['create','activate'].includes(action);
  if(edit&&(!name?.trim()||[args.offset,args.limit,args.isolates,key,args.includeNeighbors].some(v=>v!==undefined)))
    throw Error('Use a weights name without read filters');
  if(key!=null&&(args.includeNeighbors||isolates||args.offset!==undefined||args.limit!==undefined))
    throw Error('Choose a single ID without paging or isolate filters');
  const params=!create?undefined:metricKind?{
    ...(kernel?kernelOptions(current().rows,args):fixed?{method:'band',threshold}:{method:'knn',k}),
    ...(fields&&{fields,transform:transform??'raw'}),metric:metric??'euclidean'
  }:{order:order??1,includeLower:includeLower??false};
  const request=create?{action,id:idField??'__geoda_id',kind:kernel?'advanced':metricKind?'distance':kind,params,name:name?.trim()||'Preview'}:
    {action,name:name??current().project?.activeWeights};
  if(combine){
    const {entries}=await query({action:'catalog'});
    Object.assign(request,matrixOperation(kind,args.matrices,entries));
  }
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
    return {epoch,entry,key,count:neighbors.length,neighbors:neighbors.slice(0,1000).map(j=>ids[j]),
      ...(matrix.values&&{values:matrix.values[i].slice(0,1000)})};
  }
  const rows=[];
  let matches=0,budget=1000;
  for(const [i,row] of matrix.neighbors.entries()){
    if(isolates&&row.some(j=>j!==i))continue;
    if(matches++>=offset&&rows.length<limit){
      const item={key:ids[i],neighbors:row.length};
      if(args.includeNeighbors){
        if(row.length>budget)throw Error('Use a smaller page or query one weights ID.');
        item.ids=row.map(j=>ids[j]);
        budget-=row.length;
      }
      rows.push(item);
    }
  }
  return {epoch,entry,matches,offset,rows};
}
