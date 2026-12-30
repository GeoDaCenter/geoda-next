import {kernelOptions} from './kernel-weights.ts';

// Only the fitted window supplies coordinates. Raw axes are never public tool inputs.
type Embedding = {keys: string[]; points: number[][]; source: string};
type WeightSettings = import('./kernel-weights.ts').KernelSettings & {
  kind: string; power?: number; ties?: string; tieSeed?: number; idField?: string; name?: string;
};
export function embeddingRequest({keys,points,source}: Embedding,
  {kind,threshold,k,power,ties,tieSeed,kernel,bandwidth,diagonal,idField,name}: WeightSettings){
  const fixed=kind==='band'||kind==='kernel'&&bandwidth==='manual';
  if(!['band','knn','kernel'].includes(kind)||fixed&&k!=null||!fixed&&threshold!=null||
    (kind==='kernel'?power!=null:[kernel,bandwidth,diagonal].some(x=>x!=null)))
    throw Error('Choose a distance band, nearest neighbors or kernel with compatible options.');
  if(ties!=null&&kind!=='knn'||tieSeed!=null&&ties!=='random')throw Error('Choose a KNN tie policy before assigning a seed.');
  if(power!=null&&(!Number.isInteger(power)||power<1||power>10))throw Error('Use a power between 1 and 10.');
  const options=kind==='kernel'?kernelOptions(keys.length,{kernel,bandwidth,k,threshold,diagonal}):
    {...(fixed?{method:'band',threshold}:{method:'knn',k:k??Math.min(4,keys.length-1),ties,tieSeed}),...(power?{family:'inverse',power}:{})};
  return {kind:options.family?'advanced':'distance',name:name?.trim()||'Preview',id:idField??'__geoda_id',
    params:{...options,embedding:{keys,points},embeddingLabel:source}};
}
