import {isRecord} from './guards.ts';
type GraphStyle = {
  showGraph: boolean; showNeighbors: boolean; hideMap: boolean;
  thickness: 'normal'|'light'|'strong';
  edgeColor: string; neighborFill: string; selectedOutline: string; selectedFill: string;
};
function connectivityDisplay(view: string,patch: unknown={}){
  if(!['graph','map'].includes(view)||!isRecord(patch))return null;
  const style: GraphStyle={showGraph:view==='graph',showNeighbors:view==='map',hideMap:false,
    thickness:'normal',edgeColor:'#373737',neighborFill:'#ffffff',selectedOutline:'#101820',selectedFill:'#359f56'};
  for(const [key,v] of Object.entries(patch)){
    if(!Object.hasOwn(style,key)||typeof v!==typeof style[key as keyof GraphStyle])return null;
    if(key==='thickness'?v!=='light'&&v!=='normal'&&v!=='strong':
      typeof v==='string'&&!/^#[0-9a-f]{6}$/i.test(v))return null;
    Object.assign(style,{[key]:v});
  }
  return style.hideMap&&!style.showGraph?null:style;
}

function normalizeMapGraph(g: unknown){
  if(!isRecord(g)||typeof g.matrix!=='string'||!g.matrix||g.matrix.length>1024)return null;
  const {matrix,...display}=g;
  if(!connectivityDisplay('graph',display)||display.hideMap&&!display.showGraph)return null;
  return {matrix,...display as Partial<GraphStyle>};
}

export {connectivityDisplay,normalizeMapGraph};
