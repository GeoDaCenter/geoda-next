// GeoDa CatClassifData::ExchangeLabels: the color swatches occupy fixed
// positions, categories and their observation counts swap places. Backing
// category IDs never change, so linked brushes keep using their original keys.
export function legendOrder(theme){
  return theme.mapStyle?.order ?? theme.legend.map((_,i)=>i);
}
export function transpose(order,colors,from,to) {
  const a=order.indexOf(from),b=order.indexOf(to);
  if(a<0||b<0||a===b)return null;
  const next=order.slice(),paint=colors.slice();
  [next[a],next[b]]=[next[b],next[a]];
  [paint[from],paint[to]]=[paint[to],paint[from]];
  return {order:next,colors:paint};
}
export function moveCategory(ref,index,order,swap){
  return {
    draggable:true,
    'aria-keyshortcuts':'Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight',
    onDragStart(e){
      ref.current=index;
      e.dataTransfer.effectAllowed='move';
      e.dataTransfer.setData('text/plain',String(index));
    },
    onDragOver(e){if(ref.current!=null){e.preventDefault();e.dataTransfer.dropEffect='move'}},
    onDrop(e){
      if(ref.current==null)return;
      e.preventDefault();
      swap(ref.current,index);
      ref.current=null;
    },
    onDragEnd(){ref.current=null},
    onKeyDown(e){
      if(!e.altKey)return;
      const delta={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];
      if(delta){
        e.preventDefault();
        const to=order[order.indexOf(index)+delta];
        if(to!=null)swap(index,to);
      }
    },
  };
}
