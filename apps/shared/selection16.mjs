// Mirror RangeSelectionDlg::OnSelRangeClick. Missing always starts a new
// selection. Select From Current with no highlight starts from all rows.
export function combineSelection(rows,current,hits,mode) {
  if (!Number.isSafeInteger(rows) || rows<0 || rows>8000000 ||
      !['new','sub','append','invert','clear','missing'].includes(mode))
    throw Error('Invalid selection request.');
  const state = new Uint8Array(rows);
  function mark(slots,bit) {
    if (!Array.isArray(slots)) throw Error('Expected selection slots.');
    for (const i of slots) {
      if (!Number.isSafeInteger(i) || i<0 || i>=rows)
        throw Error('Selection no longer belongs to this layer.');
      state[i] |= bit;
    }
  }
  mark(current,1);
  mark(hits,2);
  const slots=[];
  for (let i=0;i<rows;i++) {
    const was=state[i]&1, match=state[i]&2;
    if (mode==='invert' ? !was :
        mode==='clear' ? false :
        mode==='append' ? was || match :
        mode==='sub' && current.length ? was && match : match) slots.push(i);
  }
  return slots;
}
