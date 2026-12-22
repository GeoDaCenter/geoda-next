// GeoDa uses the rounded-up cube root for kernel k, independently of KNN's 4.
export const kernelNames={
  uniform:'Uniform',triangular:'Triangular',epanechnikov:'Epanechnikov',quartic:'Quartic',gaussian:'Gaussian'
};
export const bandwidthNames={manual:'Specify bandwidth',adaptive:'Adaptive bandwidth',maximum:'Use max KNN distance as bandwidth'};
export function kernelOptions(n,{kernel='uniform',bandwidth='maximum',diagonal=false,k,threshold}={}){
  const fixed=bandwidth==='manual';
  return {family:'kernel',method:fixed?'band':'knn',kernel,bandwidth,diagonal,
    ...(fixed?{threshold}:{k:k??Math.min(n-1,Math.ceil(Math.cbrt(n)))})};
}
