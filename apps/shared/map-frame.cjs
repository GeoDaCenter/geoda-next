// Persist only display settings. Geometry, classifications and row keys stay with the source.
function mapCamera(options){
  const frame={};
  const c=options.camera??[.5,.5,1];
  if(!Array.isArray(c)||c.length!==3||!c.every(Number.isFinite)||c[0]<-1||c[0]>2||c[1]<-1||c[1]>2||c[2]<1||c[2]>24)return null;
  frame.camera=c.slice();
  return frame;
}
function legendLayout(options){
  const frame={};
  const {legendPosition:p,legendWidth}=options;
  if(legendWidth!=null&&legendWidth!==0){
    if(!Number.isInteger(legendWidth)||legendWidth<140||legendWidth>480)return null;
    frame.legendWidth=legendWidth;
  }
  if(p!=null){
    if(!Array.isArray(p)||p.length!==2||!p.every(x=>Number.isFinite(x)&&x>=0&&x<=1))return null;
    frame.legendPosition=p.slice();
  }
  return frame;
}
function mapAppearance(options,kind){
  const frame={};
  const a=options.appearance;
  if(a){
    const style={};
    if(a.selectionAlpha!=null){
      const pair=a.selectionAlpha;
      if(!Array.isArray(pair)||pair.length!==2||!Array.from(pair).every(v=>Number.isInteger(v)&&v>=0&&v<=255))return null;
      style.selectionAlpha=pair.slice();
    }
    if(a.categoryOutlines!=null){
      const list=a.categoryOutlines;
      if(!Array.isArray(list)||list.length>66||!list.every(v=>typeof v==='string'&&(!v||/^#[0-9a-f]{6}$/i.test(v))))return null;
      if(list.some(Boolean))style.categoryOutlines=list.slice();
    }
    for(const key of ['outline','background','map_background'])
      if(/^#[0-9a-f]{6}$/i.test(a[key]))style[key]=a[key];
    for(const key of ['outlines','scientific'])if(typeof a[key]==='boolean')style[key]=a[key];
    if(kind==='mapView'&&a.boundary!=null){
      if(typeof a.boundary!=='boolean'||a.boundary&&style.outlines!==false)return null;
      style.boundary=a.boundary;
    }
    if(Number.isInteger(a.precision)&&a.precision>=0&&a.precision<=15)style.precision=a.precision;
    if(Object.keys(style).length)frame.appearance=style;
  }
  return frame;
}
function outlineOptions(options={}){
  if(!options||typeof options!=='object'||Array.isArray(options))return null;
  const {shape='rectangle'}=options;
  if(!['rectangle','circle','line'].includes(shape))return null;
  const camera=mapCamera(options),legend=legendLayout(options),appearance=mapAppearance(options,'outline');
  if(!camera||!legend||!appearance)return null;
  const result={shape,...camera,...legend,...appearance};
  if(options.colors!=null){
    const colors=options.colors;
    if(!Array.isArray(colors)||colors.length>66||!Array.from(colors).every(v=>typeof v==='string'&&(!v||/^#[a-f0-9]{6}$/i.test(v))))return null;
    result.colors=colors.slice();
  }
  return result;
}
module.exports={mapCamera,legendLayout,mapAppearance,outlineOptions};
