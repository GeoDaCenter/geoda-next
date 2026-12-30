// Suggested values in the classic dialog are rounded to six decimals.
function affinityChoices(n: number,p: number){
  return {
    neighbors:[...new Set([Math.ceil(Math.log10(n)),Math.ceil(Math.log(n))])].filter(v=>v>=1&&v<n),
    sigma:[1/Math.sqrt(Math.max(1,p)),Math.log10(n)+1,Math.log(n)+1].map(v=>+v.toFixed(6))
  };
}
function spectralDefaults(n: number,p: number){
  const choices=affinityChoices(n,p);
  return {neighbors:choices.neighbors[0]??1,sigma:choices.sigma[0]??1,iterations:300};
}
function spectralModeOptions(choice: string|undefined,affinity: unknown){
  return choice&&choice!=='standard'&&affinity!=='gaussian'?{modeDetails:true,singleProjection:choice==='single'}:{};
}
export {affinityChoices,spectralDefaults,spectralModeOptions};
