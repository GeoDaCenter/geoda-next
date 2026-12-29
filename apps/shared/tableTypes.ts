import type {LegacyRecord} from './types.ts';

export type TableWeightsResult = {
  catalog: import('./Lag22.tsx').Lag22Catalog;
  lagdetail: import('./Lag69.tsx').Lag69Data;
  selectionCount: import('./SelectionTool.tsx').SelectionToolPreview;
};

export type TableWeights = <Action extends keyof TableWeightsResult>(request: {
  epoch: string | number;
  options: LegacyRecord & {action: Action};
}) => Promise<TableWeightsResult[Action]>;

export type ApplyTableEdit = (
  request: LegacyRecord & {epoch: string | number}
) => Promise<string | number | void>;
export type SelectTableSlots = (request: {
  epoch: string | number;
  base: string | number;
  mode: string;
  slots: number[];
}) => void;

export type TableSqlRequest = {
  epoch: string | number;
  op: 'query' | 'close' | 'cancel' | 'tools' | 'import';
  sql?: string;
  files?: {name: string; bytes: Uint8Array}[];
  request?: LegacyRecord;
};
