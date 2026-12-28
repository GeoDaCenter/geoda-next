// Desktop IPC and the Wasm worker return model-specific fields alongside
// common metadata. Narrow those fields at the point where the model is known.
export interface ModelResult {
  [field: string]: any;
}

export interface StudyData extends ModelResult {
  keys: string[];
  columns: Record<string, number[]>;
  name: string;
  hasWeights: boolean;
}

export type SelectSlots = (slots: number[], mode: string, preview?: boolean) => void;
export type SelectionMode = (event: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>) => string;
export type RunModel = (request: ModelResult) => Promise<ModelResult>;

// A cleared view has no fields or settings. Live views can include their
// calculated statistics for the desktop and browser inspectors.
export type RecordView = (...args:
  | [fields: null, settings: null]
  | [fields: string[], settings: ModelResult, statistics?: ModelResult | null]
) => void;
