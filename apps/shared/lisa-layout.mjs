import {periodLabel} from './time20.mjs';
import {dimensions,encodeImage,legendBox} from './image33.mjs';

export const layoutDefaults={width:1592,height:1130,dpi:300,show:true,transparent:true,x:.035,y:.04,scale:1};
export const tileCredit='OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors';

// Freeze only GeoDa's rendered SVG. The preview, saved document and tool
// response share one camera, geometry, selection and set of layer styles.
export function captureLayout(panel,type,t=s=>s){
  const element=panel.base?.canvas.current?.querySelector('svg');
  if(!element||panel.split)throw Error('Choose a single map.');
  if(panel.ready===false||panel.base.summary==='loading'||panel.stack?.ready===false||panel.graph?.summary.ready===false)
    throw Error('Wait for the map to finish drawing.');
  const body=freezeMap(element,panel.appearance?.summary.background??'#ffffff',panel.base.image);
  const entries=panel.view.legends[type];
  const legend=transparent=>legendBox({field:panel.result.fields.map(f=>periodLabel(panel.time,f)).join(' · ')},
    {background:transparent?'none':'#ffffff',colors:entries.map(e=>e.color)},
    entries.map(e=>t(e.label)+' ('+e.n+')'),'#16334d');
  return {body,legend};
}

export function freezeMap(element,background,creditVisible=false){
  if(!element)throw Error('Wait for the map to finish drawing.');
  const root=element.cloneNode(true);
  root.querySelectorAll('title,[data-brush],[data-zoom-box]').forEach(el=>el.remove());
  root.removeAttribute('style');
  root.setAttribute('width','100%');
  root.setAttribute('height','100%');
  root.setAttribute('overflow','hidden');
  root.querySelectorAll('image').forEach(el=>{
    if(!el.getAttribute('href')?.startsWith('data:image/png;base64,'))throw Error('Wait for the map to finish drawing.');
  });
  const markup=new XMLSerializer().serializeToString(root);
  return function body({width,height}){
    const px=Math.min(width/350,height/100);
    const credit=creditVisible?'<g transform="translate('+width+','+height+') scale('+px+')">'+
      '<rect x="-330" y="-16" width="330" height="16" fill="white" fill-opacity=".94"/>'+
      '<text x="-5" y="-5" text-anchor="end" font-size="11" fill="#213c54">'+tileCredit+'</text></g>':'';
    return '<rect width="100%" height="100%" fill="'+background+'"/>'+markup+credit;
  };
}

export function layoutImage(scene,settings,format='png'){
  const options={...layoutDefaults,...settings,opacity:1};
  if(!dimensions(options))throw Error('Check image size and resolution.');
  return encodeImage(scene.body(options),scene.legend(options.transparent),options,format);
}
