const { BrowserWindow } = require('electron');
const path = require('node:path');

const uint = (n) => Number.isSafeInteger(n) && n >= 0;
const revision = (s) =>
  typeof s === 'string' && /^(0|[1-9]\d{0,19})$/.test(s) && BigInt(s) <= 0xffffffffffffffffn;
const modes = new Set(['replace', 'add', 'subtract', 'toggle']);

// Only forward table operations. A renderer cannot send raw lines or
// supply a filename, method name or a command intended for another window.
function tableCommand(message) {
  if (!message || typeof message !== 'object') return;
  const { op, epoch } = message;
  if (!revision(epoch)) return;
  if (op === 'tableview') {
    const {view}=message;
    if(!view||!uint(view.start)||!(view.sort===null||uint(view.sort))||typeof view.desc!=='boolean'||
      ![view.order,view.hidden].every(a=>Array.isArray(a)&&a.every(uint))||
      !view.widths||!Object.values(view.widths).every(uint)||JSON.stringify(view).length>262144)return;
    return {op,epoch,view};
  }
  if (op === 'page') {
    const { request, start, limit, sort, desc } = message;
    if (!uint(request) || !uint(start) || !uint(limit) || !limit || limit > 100) return;
    if ((sort !== null && !uint(sort)) || typeof desc !== 'boolean') return;
    const { front } = message;
    if (front !== undefined && (!revision(front) || sort !== null || desc)) return;
    return { op, epoch, request, start, limit, sort, desc, front };
  }
  if (op === 'rows' || op === 'flags') {
    const { base, mode, keys } = message;
    if (!Array.isArray(keys) || keys.length > 100) return;
    for (const key of keys)
      if (typeof key !== 'string' || !key.length || Buffer.byteLength(key) > 128) return;
    if (op === 'flags') {
      const { request, start } = message;
      if (!uint(request) || !uint(start)) return;
      return { op, epoch, request, start, keys };
    }
    if (!revision(base) || !modes.has(mode)) return;
    return { op, epoch, base, mode, keys };
  }
}

function createTable({ send, bounds, sustained }) {
  const table = new BrowserWindow({
    ...bounds,
    title: 'Table · GeoDa Next',
    minWidth: 450,
    minHeight: 240,
    backgroundColor: '#f7f8fa',
    webPreferences: {
      preload: path.join(__dirname, 'table-preload.cjs'),
      additionalArguments: sustained ? ['--verify-dom'] : [],
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  const contents = table.webContents;
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event) => event.preventDefault());
  // Scope the listener to this WebContents. Closing the window drops it too.
  contents.ipc.on('table-command', (event, message) => {
    if (event.senderFrame !== contents.mainFrame) return;
    const command = tableCommand(message);
    if (command) send(command);
  });
  table.loadFile(path.join(__dirname, 'table.html'));
  return table;
}

module.exports = { createTable };
