// Data-only allowlist for a portable set of independently linked windows.
// Never replay commands or external resources from a project file.
const counts={SCATTER:2,HISTOGRAM:1,box:1,compare:2,mapView:1};
const styles=['','box15','box30','quartiles','geoquantile','sextiles','octiles','geoequal','geojenks','stddev','percentile'];
function viewState(kind,fields,options={},rect){
  if(typeof kind!=='string'||!Object.hasOwn(counts,kind)||!Array.isArray(fields)||fields.length!==counts[kind]||
     fields.some(f=>typeof f!=='string'||!f||f.length>1024)||!options||typeof options!=='object')return null;
  const view={kind,fields,options:{}};
  const flags=kind==='SCATTER'?['fixed','regimes','statistics','origin','status','linear','lowess','standard']:
    kind==='compare'?['bars','descending']:[];
  for(const k of flags)if(typeof options[k]==='boolean')view.options[k]=options[k];
  if(kind==='SCATTER'){
    for(const k of ['point','line','background'])if(typeof options[k]==='string'&&/^#[0-9a-f]{6}$/i.test(options[k]))view.options[k]=options[k];
    if(['rectangle','circle','line'].includes(options.shape))view.options.shape=options.shape;
    for(const [k,min,max] of [['span',.01,1],['delta',0,1],['digits',0,10],['axisDigits',0,10],['iterations',0,10]]){
      const v=options[k];
      if(Number.isFinite(v)&&v>=min&&v<=max&&(['span','delta'].includes(k)||Number.isInteger(v)))view.options[k]=v;
    }
  }
  if(kind==='mapView'&&options.colors){
    view.options.colors=Object.fromEntries(Object.entries(options.colors).filter(([k,v])=>/^[0-9]$/.test(k)&&typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)));
  }
  if(kind==='compare'||kind==='mapView')for(const k of ['style','secondary'])if(styles.includes(options[k])&&(k==='secondary'||options[k]))view.options[k]=options[k];
  if(kind==='box'&&[1.5,3].includes(options.hinge))view.options.hinge=options.hinge;
  if(kind==='HISTOGRAM'){
    if(['histogram','unique'].includes(options.method)||typeof options.method==='string'&&/^custom:.{1,128}$/.test(options.method))
      view.options.method=options.method;
    if(Number.isInteger(options.intervals)&&options.intervals>=1&&options.intervals<=200)view.options.intervals=options.intervals;
  }
  if(rect&&['x','y','width','height'].every(k=>Number.isFinite(rect[k])&&Math.abs(rect[k])<=32768)
    &&rect.width>=280&&rect.height>=180){
    const {x,y,width,height}=rect;
    view.rect={x,y,width,height};
  }
  return view;
}
function checkedViews(list){
  if(!Array.isArray(list)||list.length>16)throw Error('A project can restore up to 16 comparison windows.');
  return list.map(v=>{
    const valid=v&&viewState(v.kind,v.fields,v.options,v.rect);
    if(!valid)throw Error('Invalid comparison window in project.');
    return valid;
  });
}
module.exports={viewState,checkedViews};
