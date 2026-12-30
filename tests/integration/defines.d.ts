// Test bundle defines supplied by chrome.mts
declare const REGION_GUIDE: boolean;
declare const EXTENDED_GUIDE: boolean;
declare const ADVANCED_GUIDE: boolean;
declare const ADVANCED_PLAN: Record<string, unknown>;
declare const SENSITIVITY: boolean;
declare const DENSE_PLOTS: boolean;
declare const GEODA_SPATIAL_OPERATIONS: boolean;
declare const GEODA_SELECTION_TOOLS: boolean;
declare const GEODA_LARGE_LAYER: boolean;
declare const GEODA_DATA_MANAGER: boolean;
declare const GEODA_SQL: boolean;
declare const GEODA_BRUSH_GESTURES: boolean;
declare const GEODA_MAP_PIXELS: boolean;
declare const GEODA_LAYER_ROUNDTRIP: boolean;
declare const GEODA_FRAMES: number;
declare const GEODA_MULTI: boolean;
declare const GEODA_LISA_MAP: string;
declare const GEODA_LESSON_CYCLES: number;
declare const GEODA_RAPID: boolean;
declare const GEODA_TEST_TILES: boolean;
declare const GEODA_HETERO: boolean;
declare const GEODA_BOX_LESSON: boolean;
declare const GEODA_PIXEL_CHECK: boolean;
declare const GEODA_OCCLUDED: boolean;
interface Screen {
  availLeft: number;
  availTop: number;
}
interface Document {
  modelContext?: {
    getTools(): Promise<{name:string}[]>;
    executeTool(tool:{name:string}, args:unknown): Promise<string>;
    registerTool(tool: unknown): void;
    unregisterTool(name: string): void;
  };
}
