import {isRecord,isList,isInteger,isTriple,isShape} from './guards.ts';
// Typed cartogram recipes. Coordinates and neighbor lists never come from a
// file or tool call. The shared Rust solver regenerates them from source rows.
const styles={themeless:'Themeless',box15:'Box Map · 1.5',box30:'Box Map · 3.0',percentile:'Percentile Map',
  stddev:'Standard Deviation Map',unique:'Unique Values Map',
  geoquantile:'Quantile Map',geoequal:'Equal Intervals',geojenks:'Natural Breaks'};

const defaultIterations=100;
const improvements=[100,500,1000,5000,10000,20000];
const automaticLimit=defaultIterations+Math.max(...improvements);

function cartOptions(options: unknown){
  if(!isRecord(options))return null;
  const {status=true,shape='rectangle',style='box15',k=5,cartIterations=defaultIterations,linkedMap=false,showSettings=false,
    cartOrder=[],cartColors=[],cartCamera=[.5,.5,1]}=options;
  if(typeof status!=='boolean'||!isShape(shape)||typeof style!=='string'||(!Object.hasOwn(styles,style)&&!/^custom:.{1,128}$/.test(style))||!isInteger(k)||k<2||k>10||
    !isInteger(cartIterations)||cartIterations<1||cartIterations>4294967295||
    typeof linkedMap!=='boolean'||typeof showSettings!=='boolean'||
    !isTriple(cartCamera)||
    cartCamera.slice(0,2).some(v=>v< -1||v>2)||cartCamera[2]<1||cartCamera[2]>24||
    !isList(cartOrder)||cartOrder.length>66||new Set(cartOrder).size!==cartOrder.length||
    !cartOrder.every((i): i is number=>isInteger(i)&&i>=0&&i<cartOrder.length)||
    !isList(cartColors)||cartColors.length>66||
    !cartColors.every((c): c is string=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)))return null;
  const {naturalBreaks,syncFields}=options;
  if(syncFields!==undefined&&(!isList(syncFields)||syncFields.length!==2||
    !syncFields.every(flag=>typeof flag==='boolean')))return null;
  if(naturalBreaks!=null&&(style!=='geojenks'||naturalBreaks!=='classic'&&naturalBreaks!=='exact'))return null;
  return {style,k,...(syncFields?{syncFields:syncFields.slice()}:{}),...(naturalBreaks?{naturalBreaks}:{}),shape,status,cartIterations,cartCamera:cartCamera.slice(),linkedMap,showSettings,cartOrder:cartOrder.slice(),cartColors:cartColors.slice()};
}
function automaticCartogram(n: number,iterations: number){
  return n>=2&&n<=1000&&iterations<=automaticLimit&&iterations*n*n<=500000000;
}
type Classification = {style: string;k: number;naturalBreaks?: string|undefined};
function cartStyle<T extends {title: string;colors: string[]}>({style,k,naturalBreaks}: Classification,profiles: T[]=[]){
  if(style==='geojenks'&&naturalBreaks==='classic')return {style,k,naturalSeed:123456789};
  if(!style.startsWith('custom:'))return {style,k};
  const profile=profiles.find(p=>'custom:'+p.title===style);
  if(!profile)throw Error('Unknown custom classification. Choose a saved scheme or another map type.');
  return {style,k:profile.colors.length,profile};
}
// Selection follows the visible order. Saved field codes retain their original ids.
function cartClasses({classes,legend,coOrder}: {classes: number[];legend: unknown[];coOrder?: number[]}){
  const order=coOrder??legend.map((_,i)=>i);
  const ids: number[]=[];
  order.forEach((id,i)=>{ids[id]=i+1});
  return {categoryCount:order.length,categories:classes.map(id=>ids[id])};
}
export {cartClasses,defaultIterations,improvements,automaticLimit,cartStyle,cartOptions,styles,automaticCartogram};
