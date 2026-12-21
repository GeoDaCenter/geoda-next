// Typed cartogram recipes. Coordinates and neighbor lists never come from a
// file or tool call. The shared Rust solver regenerates them from source rows.
const styles={themeless:'Themeless',box15:'Box Map · 1.5',box30:'Box Map · 3.0',percentile:'Percentile Map',
  stddev:'Standard Deviation Map',unique:'Unique Values Map',
  geoquantile:'Quantile Map',geoequal:'Equal Intervals',geojenks:'Natural Breaks'};

function cartOptions(options){
  const {style='box15',k=5,cartIterations=100,linkedMap=false,showSettings=false,
    cartOrder=[],cartColors=[],cartCamera=[.5,.5,1]}=options;
  if(!Object.hasOwn(styles,style)||typeof style!=='string'||!Number.isInteger(k)||k<2||k>10||
    !Number.isSafeInteger(cartIterations)||cartIterations<1||cartIterations>4294967295||
    typeof linkedMap!=='boolean'||typeof showSettings!=='boolean'||
    !Array.isArray(cartCamera)||cartCamera.length!==3||!cartCamera.every(Number.isFinite)||
    cartCamera.slice(0,2).some(v=>v< -1||v>2)||cartCamera[2]<1||cartCamera[2]>24||
    !Array.isArray(cartOrder)||cartOrder.length>66||new Set(cartOrder).size!==cartOrder.length||
    !cartOrder.every(i=>Number.isInteger(i)&&i>=0&&i<cartOrder.length)||
    !Array.isArray(cartColors)||cartColors.length>66||
    !cartColors.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)))return null;
  return {style,k,cartIterations,cartCamera:cartCamera.slice(),linkedMap,showSettings,cartOrder:cartOrder.slice(),cartColors:cartColors.slice()};
}
function automaticCartogram(n,iterations){
  return n>=2&&n<=1000&&iterations<=20000&&iterations*n*n<=500000000;
}
module.exports={cartOptions,styles,automaticCartogram};
