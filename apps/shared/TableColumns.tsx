import React, { useLayoutEffect, useRef } from 'react';

type TableColumnsStart = {
  pointer: number;
  offset: number;
};


// The resize handle can be operated without a mouse. Double click to fit.
export function WidthHandle({name, resize}: { name: string; resize: (width: number | null) => void }) {
  const start = useRef<TableColumnsStart>(null);
  const width = (el: HTMLElement) => el.parentElement!.getBoundingClientRect().width;
  return (
    <span className="grid-resize" role="separator" tabIndex={0} aria-orientation="vertical"
      aria-label={'Resize '+name} title="Drag or use arrow keys to resize · Double-click to fit"
      onDoubleClick={()=>resize(null)}
      onPointerDown={e=>{
        if (e.button !== 0) return;
        e.preventDefault();
        const el=e.currentTarget;
        el.setPointerCapture(e.pointerId);
        start.current = {pointer:e.pointerId, offset:width(el)-e.clientX};
      }}
      onPointerMove={e=>{
        if (start.current?.pointer === e.pointerId) resize(e.clientX + start.current.offset);
      }}
      onLostPointerCapture={()=>{ start.current=null; }}
      onKeyDown={e=>{
        if (e.key === 'Home') resize(null);
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
          resize(width(e.currentTarget) + (e.key === 'ArrowLeft' ? -16 : 16));
        else return;
        e.preventDefault();
      }}/>
  );
}

export function ColumnDialog({names, sourceColumns, properties, all, shown, widths, move, resize, toggle, reset, close, focus}: {
  names: string[];
  sourceColumns: number;
  properties: (index: number) => void;
  all: number[];
  shown: number[];
  widths: Record<number, number>;
  move: (index: number, destination: number) => void;
  resize: (index: number, width: number | null) => void;
  toggle: (index: number) => void;
  reset: () => void;
  close: () => void;
  focus: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    el.querySelector<HTMLElement>('[data-field-index="'+focus+'"] input')?.focus();
    return ()=>el.close();
  },[]);
  return (
    <dialog className="grid-columns" aria-labelledby="grid-columns-title" ref={dialog}
      onCancel={e=>{e.preventDefault();close();}}>
      <div className="grid-column-title">
        <h1 id="grid-columns-title">Columns</h1>
        <span>{shown.length} of {all.length} visible</span>
      </div>
      <div className="grid-column-list">
        {all.map((index, position)=>{
          const name=names[index];
          const visible=shown.includes(index);
          return <div key={index} data-field-index={index}>
            <label>
              <input type="checkbox" checked={visible} disabled={visible && shown.length===1}
                onChange={()=>toggle(index)} />
              <span title={name}>{name}</span>
            </label>
            <button disabled={!widths[index]} title={'Fit '+name} aria-label={'Fit '+name}
              onClick={()=>resize(index,null)}>{widths[index] ? widths[index]+' px ↺' : 'Auto'}</button>
            {index<sourceColumns && <button aria-label={'Properties of '+name} title="Edit Variable Properties"
              onClick={()=>properties(index)}>Edit</button>}
            <button disabled={!position} aria-label={'Move '+name+' left'} title="Move left"
              onClick={()=>move(index,all[position-1])}>←</button>
            <button disabled={position+1===all.length} aria-label={'Move '+name+' right'} title="Move right"
              onClick={()=>move(index,all[position+1])}>→</button>
          </div>;
        })}
      </div>
      <div className="grid-column-actions">
        <button id="grid-reset-columns" onClick={reset}>Reset Columns</button>
        <button id="grid-done" onClick={close}>Done</button>
      </div>
    </dialog>
  );
}
