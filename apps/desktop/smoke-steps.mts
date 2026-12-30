import assert from 'node:assert/strict';
type Frame = {selectionRev: string|number; selected: number; calls: number; rows: number};

// Native notifications include layout changes and subscriptions. A React
// acknowledgement for those frames does not complete a brush or menu action.
export function smokeSteps() {
  let previous: Frame | undefined, binCount = 0, phase = 0;
  return (state: Frame|undefined, selected: number) => {
    assert(state, 'Unknown React acknowledgement');
    const {selectionRev, calls, rows} = state;
    assert.equal(rows, 100000);
    assert.equal(state.selected, selected);
    if (previous && selectionRev === previous.selectionRev && calls === previous.calls) {
      assert.equal(selected, previous.selected);
      return;
    }
    const last = previous;
    previous = state;
    switch (++phase) {
      case 1:
        assert.equal(selected, 0);
        return 'TEST_BIN';
      case 2:
        assert(last && calls > last.calls && selected > 0 && selected < rows, 'Empty histogram brush');
        binCount = selected;
        return 'INVERT';
      case 3:
        assert.equal(selected, rows - binCount);
        return 'CLEAR';
      case 4:
        assert.equal(selected, 0);
        return 'TEST_MAP';
      case 5:
        assert(last && calls > last.calls && selected > 0 && selected < rows, 'Empty map brush');
        return 'TEST_SCATTER';
      case 6:
        assert(last && calls > last.calls && selected > 0 && selected < rows, 'Empty scatter brush');
        assert.notEqual(selected, last.selected);
        return 'SCATTER';
      default:
        assert.fail('Unexpected selection after scatter');
    }
  };
};
