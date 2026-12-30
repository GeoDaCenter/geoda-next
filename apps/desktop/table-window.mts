import {BrowserWindow,type Rectangle} from 'electron';
import path from 'node:path';
import type {GridMessage} from '../shared/gridMessages.ts';
import {tableCommand} from './table-command.mts';

export function createTable({send,bounds,sustained}: {
  send: (command: GridMessage<string>)=>void;
  bounds: Rectangle;
  sustained: boolean;
}) {
  const table = new BrowserWindow({
    ...bounds,
    title: 'Table · GeoDa Next',
    minWidth: 450,
    minHeight: 240,
    backgroundColor: '#f7f8fa',
    webPreferences: {
      preload: path.join(import.meta.dirname, '../../dist/desktop/table-preload.cjs'),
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
  table.loadFile(path.join(import.meta.dirname, 'table.html'));
  return table;
}
