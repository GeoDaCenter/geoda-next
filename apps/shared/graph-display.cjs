function connectivityDisplay(view,patch={}){
  if(!['graph','map'].includes(view)||!patch||typeof patch!=='object'||Array.isArray(patch))return null;
  const style={showGraph:view==='graph',showNeighbors:view==='map',hideMap:false,
    thickness:'normal',edgeColor:'#373737',neighborFill:'#ffffff',selectedOutline:'#101820',selectedFill:'#359f56'};
  for(const [key,v] of Object.entries(patch)){
    if(!Object.hasOwn(style,key)||typeof v!==typeof style[key])return null;
    if(key==='thickness'?!['light','normal','strong'].includes(v):
      typeof v==='string'&&!/^#[0-9a-f]{6}$/i.test(v))return null;
    style[key]=v;
  }
  return style.hideMap&&!style.showGraph?null:style;
}

function normalizeMapGraph(g){
  if(!g||Array.isArray(g)||typeof g.matrix!=='string'||!g.matrix||g.matrix.length>1024)return null;
  const {matrix,...display}=g;
  if(!connectivityDisplay('graph',display)||display.hideMap&&!display.showGraph)return null;
  return {matrix,...display};
}

module.exports={connectivityDisplay,normalizeMapGraph};
