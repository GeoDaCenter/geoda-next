type Size={width:number;height:number};
export type Dimensions=Size & {dpi:number};
type Placement=Size & {x:number;y:number;scale:number};
type ImageOptions=Dimensions & Placement & {show:boolean;opacity?:number};
type Legend=Size & {body?:string};
type LegendStyle={background:string;colors:string[];outlines?:boolean;outline?:string;categoryOutlines?:(string|undefined)[]};
type Point=[number,number];
type Ring=Point[];
type ImageLayer={visible:boolean;active:boolean;epsg:number;opacity:number;meanCenters?:boolean;
  appearance?:{visible:boolean;outline:number[];fill:number[];radius?:number;boundary?:boolean}|null};
export type ImageSnapshot={
  name:string;selected:number[];extent:[number,number,number,number];
  project:{camera:[number,number,number];layers:ImageLayer[];mapOpacity?:number;mapLibreCoverage?:unknown;baseMap?:{source:string}|null};
  theme:{field?:string;mapStyle?:Partial<import('./map-palette.ts').MapStyle>};
  layers:{points:[number,number,number][];polygons:[number,Ring[]][];colors:number[][];edgeClasses?:number[]|null}[];
  links:[number,number,number,number,number,number,number,number][];
  tiles?:{palette?:Record<string,number[]>;land:Ring[][];rivers:Ring[];roads?:Ring[];borders?:Ring[];
    transport?:number[][];cities:[Point,string][]}|null;
  online?:{bounds:[number,number,number,number];png:string};
};
// Vol I §4.5.5. SVG remains vector all the way to disk. Raster output
// renders that same document at the requested pixel size and physical DPI.
import {selectionAlpha} from './map-palette.ts';
const n=(v:number)=>+v.toFixed(3);
const rgb=(c:number[])=>'rgb('+c.join(',')+')';
const esc=(text:unknown)=>String(text).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const box=(w:number,h:number,fill:string)=>'<rect width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
const type={png:'image/png',svg:'image/svg+xml',bmp:'image/bmp'};

export function dimensions({width:w,height:h,dpi}:Dimensions){
  return [w,h,dpi].every(Number.isInteger)&&w>=100&&h>=100&&w<=10000&&h<=10000&&w*h<=25e6&&dpi>=36&&dpi<=2400;
}
export function svg(w:number,h:number,body:string,dpi?:number){
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+
    '" font-family="Arial,sans-serif"'+(dpi?' data-dpi="'+dpi+'"':'')+'>'+body+'</svg>';
}
// Render the class preview without HTML controls. Text comes from local
// fields, so escape every string and restrict paints to plain RGB colors.
export function categoryScene(histogram:ReturnType<typeof import('./category-draft.ts').categoryHistogram>,
    legend:{color:string}[],selected:number[],field:string,background='#ffffff',frequency='Frequency'){
  const {widths,counts,ticks,maximum,edges}=histogram;
  const paint=(c:string)=>{
    if(!/^#[0-9a-f]{6}$/i.test(c))throw Error('Invalid class color');
    return c;
  };
  const [r=0,g=0,b=0]=paint(background).slice(1).match(/../g)!.map(x=>parseInt(x,16));
  const ink=r*30+g*59+b*11<14000?'#eff6ff':'#183347';
  const width=600,height=500;
  const baseline=398,y=(value:number)=>baseline-value/maximum*342;
  let x=80;
  const parts=['<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 600 500" fill="'+ink+'" font-size="13">',
    box(width,height,background),'<text x="300" y="26" text-anchor="middle">'+esc(field)+'</text>',
    '<text transform="translate(18 228) rotate(-90)" text-anchor="middle">'+esc(frequency)+'</text>',
    '<path d="M75 56V398H576" fill="none" stroke="'+ink+'"/>'];
  for(const value of ticks)parts.push('<text x="69" y="'+n(y(value)+4)+'" text-anchor="end">'+value+'</text>');
  let last=-Infinity;
  const label=(v:number,pos:number)=>{
    const value=Number.isInteger(v)?String(v):Number(v.toFixed(3))===v?v.toFixed(3):String(+v.toPrecision(7));
    parts.push('<text transform="translate('+n(pos+4)+' 408) rotate(-90)" text-anchor="end">'+esc(value)+'</text>');
    last=pos;
  };
  const rect=(count:number,w:number,color:string)=>'<rect x="'+n(x)+'" y="'+n(y(count))+'" width="'+n(w)+'" height="'+n(baseline-y(count))+'" fill="'+paint(color)+'"/>';
  counts.forEach((count,i)=>{
    const w=496*widths[i]!;
    if(count)parts.push(rect(count,w,legend[i]!.color));
    if(selected[i])parts.push(rect(selected[i],w,'#fe681a'));
    if((!i||edges.length===counts.length+1)&&x-last>=16&&x<=560)label(edges[i]!,x);
    x+=w;
  });
  label(edges.at(-1)!,576);
  return {width,height,body:parts.join('')+'</svg>'};
}
export const uri=(xml:string)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);

export function sceneImage(snapshot:ImageSnapshot,width:number,height:number){
  const {project,theme,selected,layers,extent,tiles,links}=snapshot;
  const [cx,cy,z]=project.camera;
  const [, ,dx,dy]=extent;
  const scale=Math.min(width/dx,height/dy)*.94*z;
  const x=(u:number)=>n(width/2+(u-cx)*scale*dx),y=(v:number)=>n(height/2+(v-cy)*scale*dy);
  const path=(rings:Ring[])=>rings.map(ring=>'M'+ring.map(([a,b])=>x(a)+','+y(b)).join('L')+'Z').join('');
  const chosen=new Set(selected);
  const style=theme.mapStyle;
  const [selectedAlpha,otherAlpha]=selectionAlpha(style);
  const color=(key:string,fallback:string)=>tiles?.palette?.[key]?rgb(tiles.palette[key]):fallback;
  const unit=Math.min(width,height)/600;
  const out=['<title>'+esc(snapshot.name+' · '+theme.field)+'</title>',
    box(width,height,tiles?color('water','#c1dded'):style?.map_background||'#ffffff')];
  if(tiles){
    out.push('<g fill="'+color('land','#f6f6e6')+'" fill-rule="evenodd">');
    for(const rings of tiles.land)out.push('<path d="'+path(rings)+'"/>');
    if(tiles.transport)for(const [i,paths] of [tiles.roads,tiles.borders].entries()){
      out.push('</g><g fill="none" stroke="'+rgb(tiles.transport[i]!)+'" stroke-width="'+unit+'">');
      for(const line of paths||[])out.push('<path d="'+path([line]).slice(0,-1)+'"/>');
    }
    out.push('</g><g fill="none" stroke="'+color('river','#68add2')+'" stroke-width="'+unit+'">');
    for(const river of tiles.rivers)out.push('<path d="'+path([river]).slice(0,-1)+'"/>');
    out.push('</g><g font-size="'+12*unit+'" fill="#253c51">');
    for(const [[a,b],label] of tiles.cities)
      out.push('<text x="'+x(a)+'" y="'+y(b)+'">'+esc(label)+'</text>');
    out.push('</g>');
  }
  if(snapshot.online){
    const {bounds:[a,b,w,h],png}=snapshot.online;
    out.push('<image preserveAspectRatio="none" x="'+x(a)+'" y="'+y(b)+'" width="'+n(x(w)-x(0))+
      '" height="'+n(y(h)-y(0))+'" href="'+png+'"/>');
  }
  const selectedShapes=[];
  for(const [i,l] of project.layers.entries()){
    if(!l.visible||!l.epsg)continue;
    const {points,polygons,colors,edgeClasses}=layers[i]!;
    const a=l.active?null:l.appearance;
    const show=l.active?(style?.outlines??true):a?.visible??true;
    const edge=l.active?style?.outline:a?rgb(a.outline):null;
    const boundary=l.active?style?.boundary:a?.boundary;
    const category=(j:number)=>l.active&&show&&style?.categoryOutlines?.[edgeClasses?.[j]??-1];
    const stroke=edge||'#f7faff';
    const opacity=l.active?project.mapOpacity??l.opacity:l.opacity;
    const selection=(j:number)=>l.active&&chosen.size?(chosen.has(j)?selectedAlpha:otherAlpha)/255:1;
    const alpha=(j:number)=>n(opacity*selection(j));
    const fill=(j:number)=>rgb(a?.fill||colors[j]!);
    out.push('<g fill-rule="evenodd" stroke-width="'+unit+'" stroke-linejoin="round">');
    if(!a?.boundary)for(const [slot,rings] of polygons){
      const d=path(rings);
      out.push('<path d="'+d+'" fill="'+fill(slot)+'" fill-opacity="'+alpha(slot)+
        '" stroke="'+(show?category(slot)||stroke:'none')+'" stroke-opacity="'+(l.active?(project.layers.length>1?n(selection(slot)):alpha(slot)):1)+'"/>');
    }
    if(boundary&&polygons.length){
      // Erode the combined fill once to isolate the outside boundary,
      // with a binary alpha threshold to suppress internal seams.
      const id='boundary'+i;
      out.push('<filter id="'+id+'" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceAlpha" result="shape"><feFuncA type="discrete" tableValues="0 1 1 1"/></feComponentTransfer>'+
        '<feMorphology in="shape" operator="erode" radius="'+Math.max(1,n(unit))+'" result="inside"/>'+
        '<feComposite in="shape" in2="inside" operator="out" result="border"/><feFlood flood-color="'+stroke+'"/>'+
        '<feComposite in2="border" operator="in"/></filter><g filter="url(#'+id+')">');
      for(const [,rings] of polygons)out.push('<path d="'+path(rings)+'"/>');
      out.push('</g>');
    }
    const radius=unit*(a?.radius??(points.length<1000?3.8:1.6));
    for(const [slot,u,v] of points){
      const attrs=' cx="'+x(u)+'" cy="'+y(v)+'" r="'+n(radius)+'"';
      const symbol='<circle'+attrs+' stroke="'+(category(slot)||(l.appearance?.visible&&(!l.active||l.meanCenters)?rgb(l.appearance.outline):'none'))+'" fill="'+fill(slot)+'" stroke-opacity="'+(l.active?alpha(slot):1)+'" fill-opacity="'+alpha(slot)+'"/>';
      if(l.active&&opacity&&chosen.has(slot))selectedShapes.push(symbol);
      else out.push(symbol);
    }
    out.push('</g>');
  }
  if(selectedShapes.length)out.push('<g>',selectedShapes.join(''),'</g>');
  for(const [a,b,c,d,r,g,j,w] of links){
    const stroke=rgb([r,g,j].map(v=>Math.round(v*255)));
    out.push('<path d="M'+x(a)+','+y(b)+'L'+x(c)+','+y(d)+'" stroke="'+stroke+
      '" stroke-linecap="round" stroke-width="'+n(2*unit*w)+'"/>');
  }
  if(tiles){
    const source=snapshot.online?'OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors':
      project.mapLibreCoverage!=null&&project.baseMap?.source!=='maplibre'?'Natural Earth':'MapLibre · Natural Earth';
    out.push('<text x="8" y="'+(height-7)+'" font-size="'+10*unit+'" stroke="white" stroke-width="3" paint-order="stroke">'+source+'</text>');
  }
  return out.join('');
}

export function legendBox(theme:{field?:string},colors:LegendStyle,labels:string[],ink:string,halo=false){
  // A transparent legend can straddle light land and dark margins.
  const text=halo?'<text stroke="white" stroke-width="3" stroke-linejoin="round" paint-order="stroke"':'<text';
  const width=Math.max(180,...[theme.field??'',...labels].map(s=>s.length*8+50)),height=44+22*labels.length;
  const out=[box(width,height,colors.background),
    '<g fill="'+ink+'" font-size="14">'+text+' font-weight="bold" x="13" y="23">'+esc(theme.field??'')+'</text>'];
  for(const [i,s] of labels.entries()){
    const y=i*22+34;
    out.push('<rect x="13" y="'+y+'" width="15" height="14" fill="'+colors.colors[i]+
      '" stroke="'+(colors.outlines?colors.categoryOutlines?.[i]||colors.outline:'none')+'"/>'+text+' x="37" y="'+(y+12)+'">'+esc(s)+'</text>');
  }
  return {width,height,body:out.join('')+'</g>'};
}

export function placeLegend(box:Size,{width,height,x,y,scale}:Placement){
  const factor=Math.min(.95*width/box.width,.95*height/box.height,
    Math.min(width,height)*scale/600);
  const w=box.width*factor,h=box.height*factor;
  return {w,h,left:x*(width-w),top:y*(height-h),factor};
}

export function compose(body:string,legend:Legend,options:ImageOptions){
  const {width,height,dpi,show,opacity}=options;
  const {left,top,factor}=placeLegend(legend,options);
  const stamp=show?'<g transform="translate('+n(left)+' '+n(top)+') scale('+n(factor)+')" opacity="'+opacity+'">'+legend.body+'</g>':'';
  return svg(width,height,body+stamp,dpi);
}

// Chromium writes PNGs at a fixed default density. Replace any pHYs chunk
// and write pixels/metre before IDAT, including the chunk-specific CRC32.
export function density(bytes:Uint8Array<ArrayBuffer>,dpi:number){
  const p=new Uint8Array(21),v=new DataView(p.buffer);
  v.setUint32(0,9);
  p.set([112,72,89,115],4);
  v.setUint32(8,Math.round(dpi/.0254));
  v.setUint32(12,Math.round(dpi/.0254));
  p[16]=1;
  let crc=0xffffffff;
  for(const byte of p.subarray(4,17)){
    crc^=byte;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  v.setUint32(17,~crc);
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const chunks=[bytes.subarray(0,33),p];
  for(let i=33;i<bytes.length;){
    const next=i+12+d.getUint32(i);
    if(d.getUint32(i+4)!==0x70485973)chunks.push(bytes.subarray(i,next));
    i=next;
  }
  return new Blob(chunks,{type:type.png});
}
export function bitmap({width,height,data}:Pick<ImageData,'width'|'height'|'data'>,dpi:number){
  const stride=(width*3+3)&~3;
  const out=new Uint8Array(54+stride*height),d=new DataView(out.buffer);
  const put=(offset:number,n:number)=>d.setUint32(offset,n,true);
  out.set([66,77]);
  put(2,out.length);put(10,54);put(14,40);put(18,width);put(22,height);
  out[26]=1;out[28]=24;put(34,stride*height);
  put(38,Math.round(dpi/.0254));put(42,Math.round(dpi/.0254));
  for(let i=0;i<height;i++){
    let at=54+(height-i-1)*stride;
    for(let j=i*width*4;j<(i+1)*width*4;j+=4){
      out[at++]=data[j+2]!;out[at++]=data[j+1]!;out[at++]=data[j]!;
    }
  }
  return new Blob([out],{type:type.bmp});
}

export async function encodeImage(body:string,legend:Legend,options:ImageOptions,format:string){
  if(!dimensions(options))throw Error('Check image size and resolution.');
  const xml=compose(body,legend,options);
  if(format==='svg')return new Blob([xml],{type:type.svg});
  const img=new Image();
  img.src=uri(xml);
  await img.decode();
  const canvas=document.createElement('canvas');
  const {width,height,dpi}=options;
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Image canvas unavailable.');
  ctx.drawImage(img,0,0,width,height);
  if(format==='bmp')return bitmap(ctx.getImageData(0,0,width,height),dpi);
  const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG encoding failed.'))));
  return density(new Uint8Array(await png.arrayBuffer()),dpi);
}
