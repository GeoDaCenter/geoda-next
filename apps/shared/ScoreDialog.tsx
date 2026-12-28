import React from 'react';

export function ScoreDialog({title,children,busy,close}: {
  title: string;
  children: React.ReactNode;
  busy: boolean;
  close: () => void;
}){
  const ref=React.useRef<HTMLDialogElement>(null);
  React.useLayoutEffect(()=>{
    const el=ref.current!;
    el.showModal();
    el.querySelector<HTMLInputElement>('input[type=text], input:not([type])')?.select();
    return ()=>el.close();
  },[]);
  return <dialog ref={ref} aria-label={title} data-score-dialog="" data-pca-dialog={title==="PCA"?"":undefined} style={{color:'inherit',border:'1px solid #8c9fac',borderRadius:9,width:390,maxWidth:'92%',maxHeight:'85%'}}
    onCancel={e=>{e.preventDefault();if(!busy)close()}} onContextMenu={e=>e.stopPropagation()}>
    <fieldset disabled={busy}>{children}</fieldset>
  </dialog>;
}
