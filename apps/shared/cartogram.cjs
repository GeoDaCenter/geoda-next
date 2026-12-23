// Typed cartogram recipes. Coordinates and neighbor lists never come from a
// file or tool call. The shared Rust solver regenerates them from source rows.
const styles={themeless:'Themeless',box15:'Box Map · 1.5',box30:'Box Map · 3.0',percentile:'Percentile Map',
  stddev:'Standard Deviation Map',unique:'Unique Values Map',
  geoquantile:'Quantile Map',geoequal:'Equal Intervals',geojenks:'Natural Breaks'};

const defaultIterations=100;
const improvements=[100,500,1000,5000,10000,20000];
const automaticLimit=defaultIterations+Math.max(...improvements);

function cartOptions(options){
  const {status=true,shape='rectangle',style='box15',k=5,cartIterations=defaultIterations,linkedMap=false,showSettings=false,
    cartOrder=[],cartColors=[],cartCamera=[.5,.5,1]}=options;
  if(typeof status!=='boolean'||!['rectangle','circle','line'].includes(shape)||typeof style!=='string'||(!Object.hasOwn(styles,style)&&!/^custom:.{1,128}$/.test(style))||!Number.isInteger(k)||k<2||k>10||
    !Number.isSafeInteger(cartIterations)||cartIterations<1||cartIterations>4294967295||
    typeof linkedMap!=='boolean'||typeof showSettings!=='boolean'||
    !Array.isArray(cartCamera)||cartCamera.length!==3||!cartCamera.every(Number.isFinite)||
    cartCamera.slice(0,2).some(v=>v< -1||v>2)||cartCamera[2]<1||cartCamera[2]>24||
    !Array.isArray(cartOrder)||cartOrder.length>66||new Set(cartOrder).size!==cartOrder.length||
    !cartOrder.every(i=>Number.isInteger(i)&&i>=0&&i<cartOrder.length)||
    !Array.isArray(cartColors)||cartColors.length>66||
    !cartColors.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)))return null;
  const {naturalBreaks,syncFields}=options;
  if(syncFields!==undefined&&(!Array.isArray(syncFields)||syncFields.length!==2||
    !syncFields.every(flag=>typeof flag==='boolean')))return null;
  if(naturalBreaks!=null&&(style!=='geojenks'||!['classic','exact'].includes(naturalBreaks)))return null;
  return {style,k,...(syncFields?{syncFields:syncFields.slice()}:{}),...(naturalBreaks?{naturalBreaks}:{}),shape,status,cartIterations,cartCamera:cartCamera.slice(),linkedMap,showSettings,cartOrder:cartOrder.slice(),cartColors:cartColors.slice()};
}
function automaticCartogram(n,iterations){
  return n>=2&&n<=1000&&iterations<=automaticLimit&&iterations*n*n<=500000000;
}
function cartStyle({style,k,naturalBreaks},profiles=[]){
  if(style==='geojenks'&&naturalBreaks==='classic')return {style,k,naturalSeed:123456789};
  if(!style.startsWith('custom:'))return {style,k};
  const profile=profiles.find(p=>'custom:'+p.title===style);
  if(!profile)throw Error('Unknown custom classification. Choose a saved scheme or another map type.');
  return {style,k:profile.colors.length,profile};
}
// Selection follows the visible order. Saved field codes retain their original ids.
function cartClasses({classes,legend,coOrder}){
  const order=coOrder??legend.map((_,i)=>i);
  const ids=[];
  order.forEach((id,i)=>{ids[id]=i+1});
  return {categoryCount:order.length,categories:classes.map(id=>ids[id])};
}
module.exports={cartClasses,defaultIterations,improvements,automaticLimit,cartStyle,cartOptions,styles,automaticCartogram};
