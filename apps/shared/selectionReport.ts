const actions=['new','sub','append','invert','clear','missing'] as const;
type SelectionAction=typeof actions[number];

// Mirror RangeSelectionDlg::OnSelRangeClick. Missing always starts a new
// selection. Select From Current with no highlight starts from all rows.
export function combineSelection(rows: number,current: readonly number[],hits: readonly number[],mode: SelectionAction) {
  return selectionReport(rows,current,hits,mode).slots;
}

export function selectionReport(rows: number,current: readonly number[],hits: readonly number[],mode: SelectionAction) {
  if (!Number.isSafeInteger(rows) || rows<0 || rows>8000000 ||
      !actions.includes(mode))
    throw Error('Invalid selection request.');
  const state = new Uint8Array(rows);
  function mark(slots: readonly number[],bit: number) {
    if (!Array.isArray(slots)) throw Error('Expected selection slots.');
    for (const i of slots) {
      if (!Number.isSafeInteger(i) || i<0 || i>=rows)
        throw Error('Selection no longer belongs to this layer.');
      state[i] = state[i]! | bit;
    }
  }
  mark(current,1);
  mark(hits,2);
  const slots=[];
  let before=0,kept=0,matched=0;
  for (let i=0;i<rows;i++) {
    const flags=state[i]!, was=flags&1, match=flags&2;
    if(was)before++;
    if(match)matched++;
    if (mode==='invert' ? !was :
        mode==='clear' ? false :
        mode==='append' ? was || match :
        mode==='sub' && current.length ? was && match : match) {
      slots.push(i);
      if(was)kept++;
    }
  }
  return {slots,before,matched,kept,added:slots.length-kept,removed:before-kept,total:slots.length};
}
