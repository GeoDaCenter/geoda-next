// Open IPC payloads must be narrowed before their fields are used.
export type LegacyRecord = Record<string, unknown>;

export type StudyGeometry =
  | {type: 'Point'; coordinates: number[]}
  | {type: 'Polygon'; coordinates: number[][][]}
  | {type: 'MultiPolygon'; coordinates: number[][][][]};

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
