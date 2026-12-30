import type {LegacyRecord} from './types.ts';

export type TableWeightsResult = {
  catalog: import('./SpatialLag.tsx').SpatialLagCatalog;
  lagdetail: import('./SpatialLagDetails.tsx').SpatialLagDetailsData;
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

export type TableSqlRequest = import('./sql-client.ts').SqlRequest;
