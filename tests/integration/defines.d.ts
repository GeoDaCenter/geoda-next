// Test bundle defines supplied by chrome.cjs
declare const REGION_GUIDE: boolean;
declare const EXTENDED_GUIDE: boolean;
declare const ADVANCED_GUIDE: boolean;
declare const ADVANCED_PLAN: Record<string, unknown>;
declare const SENSITIVITY: boolean;
declare const DENSE_PLOTS: boolean;
declare const GEODA_DATA15: boolean;
declare const GEODA_SELECTION16: boolean;
declare const GEODA_LARGE15: boolean;
declare const GEODA_DATA14: boolean;
declare const GEODA_SQL13: boolean;
declare const GEODA_BRUSH12: boolean;
declare const GEODA_MAP_PIXELS: boolean;
declare const GEODA_M3: boolean;
declare const GEODA_FRAMES: number;
declare const GEODA_MULTI: boolean;
declare const GEODA_LISA_MAP: string;
declare const GEODA_LESSON_CYCLES: number;
declare const GEODA_RAPID: boolean;
declare const GEODA_TEST_TILES: boolean;
declare const GEODA_HETERO: boolean;
declare const GEODA_M9: boolean;
declare const GEODA_PIXEL_CHECK: boolean;
declare const GEODA_OCCLUDED: boolean;
interface Screen {
  availLeft: number;
  availTop: number;
}
interface PointerEvent {
  geodaTag?: number;
}
interface Document {
  modelContext?: {
    getTools(): Promise<{name:string}[]>;
    executeTool(tool:{name:string}, args:unknown): Promise<string>;
    registerTool(tool: unknown): void;
    unregisterTool(name: string): void;
  };
}
