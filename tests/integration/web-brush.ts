import type {BrowserContext} from '../../apps/web/app.tsx';
import { views, steps, config } from './brush-trajectory.cjs';

export async function replayBrush(ctx: BrowserContext, test: (label: string, action?: () => void) => Promise<void>, check: (condition: unknown, label: string) => void, records: Record<string, { bins: number[]; keys: string[] }>) {
  await ctx.analyze(config);
  await ctx.settled();
  const events = [];
  check(ctx.boxes.length === 6, 'spatial panels');
  for (const [i, kind] of views.entries()) {
    const el = ctx.boxes[i];
    for (const [phase, x = 0, y = 0, mode] of steps) {
      const r = el.getBoundingClientRect();
      const init = {
        bubbles: true,
        button: 0,
        cancelable: true,
        pointerId: 83,
        shiftKey: mode === 'add',
        clientX: r.x + Number(x) * r.width,
        clientY: r.y + Number(y) * r.height,
      };
      const e =
        phase === 'dismiss'
          ? new MouseEvent('contextmenu', init)
          : phase === 'clear'
          ? new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
          : new PointerEvent('pointer' + phase, init);
      el.dispatchEvent(e);
      await ctx.settled();
      const id: string = kind + ' ' + phase + ' ' + events.length;
      await test(id);
      const { bins, keys }: {bins: number[]; keys: string[]} = records[id];
      const overlay = el.querySelector('.brush');
      let box = null;
      if (overlay) {
        const b = overlay.getBoundingClientRect();
        check(
          getComputedStyle(overlay).borderTopWidth === '1px' && b.width > 0 && b.height > 0,
          id + ' missing outline'
        );
        box = [
          (b.left - r.left) / r.width,
          (b.top - r.top) / r.height,
          (b.right - r.left) / r.width,
          (b.bottom - r.top) / r.height,
        ];
      }
      events.push({
        kind,
        phase,
        box,
        active: el.dataset.brushing === 'true',
        keys,
        bins: Array.from(bins),
        table: [...document.querySelectorAll<HTMLElement>('.table-host tbody [aria-selected=true]')]
          .map((row) => row.dataset.key)
          .sort(),
      });
    }
  }
  return { passed: true, records: events, worker: ctx.workerInfo() };
}
