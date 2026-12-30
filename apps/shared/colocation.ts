import {isList,isRecord} from './guards.ts';
// GeoDa ColocationSelectDlg, GenUtils.cpp and CatClassification::PickColorSet.
// These are styles for existing integer codes. They never recompute a LISA
// statistic or quantiles from the selected variables.
type Scheme = {title: string;colors: string[];labels?: string[]};
type LegendOptions = {coScheme?: string;coOrder?: string[];coColors?: string[];excludeCodes?: number[]};
const schemes={
  unique:{"title":"Unique Values","colors":["#a6cee3","#1f78b4","#b2df8a","#33a02c","#fb9a99","#e31a1c","#fdbf6f","#ff7f00","#6a3d9a","#ffff99","#b15928","#ffffb3","#bebada","#fb8072","#80b1d3","#b3de69","#fccde5","#d9d9d9","#bc80bd","#ccebc5"]},
  lisa:{"title":"LISA Map","colors":["#f0f0f0","#ff0000","#0000ff","#9696ff","#ff9696"],"labels":["Not Significant","High-High","Low-Low","Low-High","High-Low"]},
  localG:{"title":"Local G Map","colors":["#f0f0f0","#ff0000","#0000ff"],"labels":["Not Significant","High-High","Low-Low"]},
  joinCount:{"title":"Local Join Count","colors":["#f0f0f0","#ff0000"],"labels":["Not Significant","High-High"]},
  geary:{"title":"Local Geary Map","colors":["#f0f0f0","#b2182b","#ef8a62","#fddbc7","#67adc7"],"labels":["Not Significant","High-High","Low-Low","Other Pos","Negative"]},
  multiGeary:{"title":"Multi-Local Geary","colors":["#f0f0f0","#336ea1"],"labels":["Not Significant","Positive"]},
  quantile2:{"title":"Quantile/Natural Breaks Map (2)","colors":["#f0f0f0","#fec44f","#d95f0e"]},
  quantile3:{"title":"Quantile/Natural Breaks Map (3)","colors":["#f0f0f0","#fff7bc","#fec44f","#d95f0e"]},
  quantile4:{"title":"Quantile/Natural Breaks Map (4)","colors":["#f0f0f0","#ffffd4","#fed98e","#fe9929","#cc4c02"]},
  quantile5:{"title":"Quantile/Natural Breaks Map (5)","colors":["#f0f0f0","#ffffd4","#fed98e","#fe9929","#d95f0e","#993404"]},
  quantile6:{"title":"Quantile/Natural Breaks Map (6)","colors":["#f0f0f0","#ffffd4","#fee391","#fec44f","#fe9929","#d95f0e","#993404"]},
  quantile7:{"title":"Quantile/Natural Breaks Map (7)","colors":["#f0f0f0","#ffffd4","#fee391","#fec44f","#fe9929","#ec7014","#cc4c02","#8c2d04"]},
  quantile8:{"title":"Quantile/Natural Breaks Map (8)","colors":["#f0f0f0","#ffffe5","#fff7bc","#fee391","#fec44f","#fe9929","#ec7014","#cc4c02","#8c2d04"]},
  quantile9:{"title":"Quantile/Natural Breaks Map (9)","colors":["#f0f0f0","#ffffe5","#fff7bc","#fee391","#fec44f","#fe9929","#ec7014","#cc4c02","#993404","#662506"]},
  quantile10:{"title":"Quantile/Natural Breaks Map (10)","colors":["#f0f0f0","#ffffe5","#fff7bc","#fee391","#fec44f","#fe9929","#ec7014","#cc4c02","#993404","#662506","#501105"]},
  percentile:{"title":"Percentile Map","colors":["#f0f0f0","#2166ac","#67a9cf","#d1e5f0","#fddbc7","#ef8a62","#b2182b"]},
  box:{"title":"Box Map","colors":["#f0f0f0","#2166ac","#67a9cf","#d1e5f0","#fddbc7","#ef8a62","#b2182b"]},
  stddev:{"title":"Std-dev Map","colors":["#f0f0f0","#2166ac","#67a9cf","#d1e5f0","#fddbc7","#ef8a62","#b2182b"]}
} satisfies Record<string,Scheme>;
const binary=(v: unknown)=>typeof v==='boolean';
const key=(s: unknown): s is string=>typeof s==='string'&&(s==='Others'||s==='No data'||
  (Number.isSafeInteger(Number(s))&&String(Number(s))===s));
const distinct=<T>(list: unknown,max: number,valid: (value: unknown)=>value is T): list is T[]=>isList(list)&&list.length<=max&&
  new Set(list).size===list.length&&list.every(valid);

function coOptions(fields: string[],options: unknown){
  if(!isRecord(options))return null;
  const {coScheme='unique',excludeCodes=[],coOrder=[],coColors=[],showSettings=false}=options;
  if(fields.length<2||!distinct(fields,16,(v): v is string=>typeof v==='string'&&!!v)||!binary(showSettings)||
    typeof coScheme!=='string'||!Object.hasOwn(schemes,coScheme)||
    !distinct(excludeCodes,63,(v): v is number=>Number.isSafeInteger(v))||!distinct(coOrder,66,key)||
    !isList(coColors)||(coColors.length&&coColors.length!==coOrder.length)||
    !coColors.every((c): c is string=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)))return null;
  return {coScheme,excludeCodes,coOrder,coColors,showSettings};
}

// Persist the full domain so hidden matches keep their swatches. After an
// external data edit, fall back to the scheme if the codes no longer match.
function coLegend(data: {labels: string[];counts: number[]},options: LegendOptions={},strict=false){
  const {coScheme='unique',coOrder=[],coColors=[],excludeCodes=[]}=options;
  const scheme: Scheme=schemes[coScheme as keyof typeof schemes];
  if(!scheme||!Object.hasOwn(schemes,coScheme))throw Error('Unknown co-location color scheme');
  const keys=data.labels.map(k=>k==='Mismatch'?'Others':k);
  const valid=coOrder.length===keys.length&&keys.every(k=>coOrder.includes(k));
  if(strict&&coOrder.length&&!valid)throw Error('Include each code, Others and any No data entry exactly once');
  const order=valid?coOrder.map(k=>keys.indexOf(k)):
    [keys.indexOf('Others'),...keys.flatMap((k,i)=>k==='Others'?[]:[i])];
  const legend=keys.map((key,i)=>{
    const code=Number(key),missing=key==='No data';
    const index=coScheme==='unique'?i:code;
    const color=missing?'#767e8a':index>=0&&key!=='Others'?
      scheme.colors[index%scheme.colors.length]!:'#f0f0f0';
    return {key,label:scheme.labels?.[code]??key,color:valid&&coColors.length?coColors[order.indexOf(i)]??color:color,
      count:data.counts[i]??0,hidden:excludeCodes.includes(code)};
  });
  return {legend,order};
}
// Match statmaps19::run on the native and Wasm hosts.
const coLimit=50000,coField='CO_I';
export {schemes,coOptions,coLegend,coLimit,coField};
