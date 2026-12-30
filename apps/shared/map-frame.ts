import {isRecord,isList,isInteger,isTriple,isShape} from './guards.ts';
// Persist only display settings. Geometry, classifications and row keys stay with the source.
type Options = Record<string,unknown>;
type Appearance = {
  selectionAlpha?: number[]; categoryOutlines?: string[]; outline?: string; background?: string;
  map_background?: string; outlines?: boolean; scientific?: boolean; boundary?: boolean; precision?: number;
};
type Legend = {legendWidth?: number; legendPosition?: number[]};
function mapCamera(options: Options){
  const c=options.camera??[.5,.5,1];
  if(!isTriple(c)||c[0]<-1||c[0]>2||c[1]<-1||c[1]>2||c[2]<1||c[2]>24)return null;
  return {camera:[...c]};
}
function legendLayout(options: Options){
  const frame: Legend={};
  const {legendPosition:p,legendWidth}=options;
  if(legendWidth!=null&&legendWidth!==0){
    if(!isInteger(legendWidth)||legendWidth<140||legendWidth>480)return null;
    frame.legendWidth=legendWidth;
  }
  if(p!=null){
    if(!isList(p)||p.length!==2||!p.every(x=>typeof x==='number'&&x>=0&&x<=1))return null;
    frame.legendPosition=p.map(Number);
  }
  return frame;
}
function mapAppearance(options: Options,kind: string){
  const frame: {appearance?: Appearance}={};
  const a=options.appearance;
  if(a){
    if(!isRecord(a))return null;
    const style: Appearance={};
    if(a.selectionAlpha!=null){
      const pair=a.selectionAlpha;
      if(!isList(pair)||pair.length!==2||!Array.from(pair).every(v=>isInteger(v)&&v>=0&&v<=255))return null;
      style.selectionAlpha=pair.map(Number);
    }
    if(a.categoryOutlines!=null){
      const list=a.categoryOutlines;
      if(!isList(list)||list.length>66||!list.every((v): v is string=>typeof v==='string'&&(!v||/^#[0-9a-f]{6}$/i.test(v))))return null;
      if(list.some(Boolean))style.categoryOutlines=list.slice();
    }
    for(const key of ['outline','background','map_background'] as const)
      if(typeof a[key]==='string'&&/^#[0-9a-f]{6}$/i.test(a[key]))style[key]=a[key];
    for(const key of ['outlines','scientific'] as const)if(typeof a[key]==='boolean')style[key]=a[key];
    if(kind==='mapView'&&a.boundary!=null){
      if(typeof a.boundary!=='boolean'||a.boundary&&style.outlines!==false)return null;
      style.boundary=a.boundary;
    }
    if(isInteger(a.precision)&&a.precision>=0&&a.precision<=15)style.precision=a.precision;
    if(Object.keys(style).length)frame.appearance=style;
  }
  return frame;
}
function outlineOptions(options: unknown={}){
  if(!isRecord(options))return null;
  const {shape='rectangle'}=options;
  if(!isShape(shape))return null;
  const camera=mapCamera(options),legend=legendLayout(options),appearance=mapAppearance(options,'outline');
  if(!camera||!legend||!appearance)return null;
  const result: {shape: typeof shape;camera: number[];colors?: string[];appearance?: Appearance}&Legend={shape,...camera,...legend,...appearance};
  if(options.colors!=null){
    const colors=options.colors;
    if(!isList(colors)||colors.length>66||!Array.from(colors).every(v=>typeof v==='string'&&(!v||/^#[a-f0-9]{6}$/i.test(v))))return null;
    result.colors=colors.map(String);
  }
  return result;
}
export {mapCamera,legendLayout,mapAppearance,outlineOptions};
