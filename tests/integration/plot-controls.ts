
type PlotControlsRoot = HTMLElement;

// Exercise the shared React controls with the real canvas mounted. These
// interactions may alter display geometry but must leave brush state intact.
export async function checkControls(root: PlotControlsRoot, kind: string) {
  if (!['conditional', '3d'].includes(kind)) return;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-explore] canvas')!;
  const { anchor, selected, visible } = canvas.dataset;
  const revision = root.dataset.revision;
  const check = (value: unknown, reason: string) => {
    if (!value) throw Error(kind + ' ' + reason);
  };
  const settle = async (f: () => unknown, label: string) => {
    for (let t = 0; t < 120; t++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (f()) return;
    }
    throw Error(kind + ' failed to update ' + label);
  };
  const sameRows = () => {
    check(selected === canvas.dataset.selected, 'changed highlighted count');
    check(visible === canvas.dataset.visible, 'changed available records on complete data');
    check(root.dataset.revision === revision, 'published an unintended brush transaction');
  };
  if (kind === 'conditional') {
    const select = root.querySelector<HTMLSelectElement>('select[aria-label="Plot"]')!;
    check(select.value === 'scatter', 'expected scatter view');
    let previous = anchor;
    for (const type of ['box', 'histogram', 'scatter']) {
      select.value = type;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await settle(() => canvas.dataset.anchor !== previous, type);
      check(Boolean(root.querySelector('select[aria-label="Hinge"]')) === (type === 'box'), 'hinge control');
      check(
        Boolean(root.querySelector('select[aria-label="Y"]')) === (type === 'scatter'),
        'scatter control'
      );
      sameRows();
      previous = canvas.dataset.anchor;
    }
    await settle(() => canvas.dataset.anchor === anchor, 'restoring scatter');
    return;
  }
  const button = (label: string) => Array.from<HTMLButtonElement>(root.querySelectorAll('button')).find((b) => b.textContent === label);
  button('Rotate')!.click();
  await settle(() => button('Rotate')!.getAttribute('aria-pressed') === 'true', 'rotation mode');
  const rect = canvas.getBoundingClientRect();
  for (const [event, dx, dy] of [
    ['down', 0, 0],
    ['move', 44, 18],
    ['up', 87, 49],
  ] as const) {
    canvas.dispatchEvent(
      new PointerEvent('pointer' + event, {
        pointerId: 7,
        bubbles: true,
        button: 0,
        buttons: event === 'up' ? 0 : 1,
        clientX: rect.left + rect.width / 2 + dx,
        clientY: rect.top + rect.height / 2 + dy,
      })
    );
  }
  await settle(() => canvas.dataset.anchor !== anchor, 'perspective rotation');
  sameRows();
  button('Reset view')!.click();
  button('Brush')!.click();
  await settle(
    () => canvas.dataset.anchor === anchor && button('Brush')!.getAttribute('aria-pressed') === 'true',
    'restoring camera'
  );
  sameRows();
}
