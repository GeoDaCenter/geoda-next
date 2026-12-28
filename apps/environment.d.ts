declare module '*.wgsl' {
  const source: string;
  export default source;
}

declare const GEODA_GPU_TIMING: boolean;
interface Window {
  geo: Record<string, (...args: any[]) => any>;
  geoTable: Record<string, (...args: any[]) => any>;
  study: Record<string, (...args: any[]) => any>;
  maplibregl: typeof import('maplibre-gl');
}
interface HTMLCanvasElement {
  geodaPixels?: () => Promise<{
    hash: number; orange: number; ink: number; width: number; height: number;
    device: number; primitives: number; uploads: number;
  }>;
  geodaLoseDevice?: () => void;
}
interface WindowEventMap {
  'geoda-map-options': CustomEvent<string>;
}
