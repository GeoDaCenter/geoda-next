// Existing untyped view state, helpers and IPC messages. New analysis results
// belong in modelResults.ts, where responses are tied to specific requests.
export interface LegacyRecord {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tracked individually by check-typescript.cjs
  [field: string]: any;
}

export interface StudyData extends LegacyRecord {
  keys: string[];
  columns: Record<string, number[]>;
  name: string;
  hasWeights: boolean;
}

export type SelectSlots = (slots: number[], mode: string, preview?: boolean) => void;
export type SelectionMode = (event: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>) => string;
export type RunModel = (request: LegacyRecord) => Promise<LegacyRecord>;

// A cleared view has no fields or settings. Live views can include their
// calculated statistics for the desktop and browser inspectors.
export type RecordView = (...args:
  | [fields: null, settings: null]
  | [fields: string[], settings: LegacyRecord, statistics?: LegacyRecord | null]
) => void;
