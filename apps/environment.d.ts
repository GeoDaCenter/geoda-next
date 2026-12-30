interface PointerEvent {
  geodaTag?: number;
}
declare const GEODA_GPU_TIMING: boolean;
type DesktopMessage = import('./shared/types.ts').LegacyRecord;
type ReceiveMessage = (message: DesktopMessage) => void;
type Unsubscribe = () => void;

interface WindowEventMap {
  'geoda-map-options': CustomEvent<string>;
}

interface Window {
  geo: {
    rememberLesson?(index: number): void;
    resumeLesson?(): Promise<number | undefined>;
    action(name: string, epoch: unknown, base?: unknown, fileType?: string): void;
    close(): void;
    init(): Promise<DesktopMessage | null>;
    mapAlpha(value: unknown): void;
    tableDigits(value: number | null): void;
    mapLanguage(code: string): void;
    appearance?(choice: string): void;
    ready(): void;
    committed(revision: unknown, selected: unknown): void;
    theme(epoch: unknown, settings: DesktopMessage): void;
    openStudy(kind: string, facet?: unknown): void;
    connect(entry: unknown): void;
    projectInfo(epoch: unknown): Promise<DesktopMessage>;
    onConnect(callback: (entry: boolean) => void): void;
    onSelection(callback: (snapshot:import('./desktop/toolbar.tsx').ToolbarSnapshot)=>void): void;
    onColors(callback: () => void): void;
    onSaving(callback: (busy: boolean) => void): void;
    onSaved(callback: () => void): void;
    onProgress(callback: (progress: number) => void): void;
    onAnalysis(callback: ReceiveMessage): void;
    onTiles(callback: (epoch: number) => void): void;
    runAnalysis(epoch: unknown, config: DesktopMessage): Promise<DesktopMessage>;
    spatial(epoch: unknown, op: string, config?: DesktopMessage): void;
    layer(epoch: unknown, edit: DesktopMessage): void;
    legendAction(action: string, rank?: unknown): void;
    mapFrame(...args: unknown[]): void;
    mapImage(epoch: unknown): Promise<DesktopMessage>;
    copyImage(bytes: Uint8Array): Promise<void>;
    saveImage(options: DesktopMessage): Promise<string>;
    imageDialog(epoch: unknown, view: DesktopMessage): void;
    sample(name: string, epoch: unknown): void;
    drop?(file: File, epoch: unknown): void;
    browse(epoch: unknown, type: string, pending: boolean): Promise<{name: string; bytes: Uint8Array<ArrayBuffer>}[] | undefined>;
    file(epoch: unknown, type: unknown, layer?: string): void;
    practice(name: string, epoch: unknown): Promise<DesktopMessage | ArrayBuffer> | void;
    recent(epoch: unknown, action: string, id?: string): Promise<DesktopMessage[]>;
    readDatabase(epoch: unknown, input: DesktopMessage): Promise<DesktopMessage>;
    postgisTable(epoch: unknown, bytes: BlobPart): Promise<void>;
    webFile(epoch: unknown, bytes: BlobPart, classic?: DesktopMessage): Promise<void>;
    packageFile(epoch: unknown, bytes: BlobPart, layer: string | null, kind: string): Promise<void>;
    readSheet(sheet: unknown): Promise<DesktopMessage>;
    confirmCsv(options: DesktopMessage | null): void;
  };
  geoTable: import('./shared/Grid.tsx').GridClient & {
    onTool(callback: (id: string | import('./shared/Grid.tsx').GridId) => void): Unsubscribe;
    shapeOutput(request: {epoch: string|number; shape: NonNullable<import('./shared/DataExport.tsx').DataExportInitial['shape']>; epsg: number}): Promise<DesktopMessage>;
    gridInit(): Promise<DesktopMessage | null>;
    closeGrid(): void;
    onReview(callback: typeof import('./shared/table-preview.ts').readTablePreview): void;
    onStats(callback: (snapshot:import('./desktop/table.tsx').TableSnapshot)=>void): Unsubscribe;
    onPage(callback: ReceiveMessage): Unsubscribe;
    send(message: DesktopMessage): void;
    verify: boolean;
    readDatabase(epoch: unknown, input: DesktopMessage): Promise<DesktopMessage>;
    saveExport?(message: DesktopMessage): Promise<string>;
    createTable(message: DesktopMessage): Promise<import('./shared/database-input.ts').CreatedTable>;
  };
  study: {
    subscribe(callback: (snapshot:import('./desktop/study.tsx').StudySnapshot)=>void): void;
    onInference(callback: (action: string) => unknown): Unsubscribe;
    onLisaMap(callback: ReceiveMessage): void;
    sourceMap(epoch: unknown, version: number, field: string): void;
    mapWindow(epoch: unknown, version: number, role: string, model: DesktopMessage, reopen: boolean): void;
    mapReady(epoch: unknown, version: number): void;
    infer(epoch: unknown, version: number, action: string): Promise<DesktopMessage>;
    query(epoch: unknown, spec: DesktopMessage): Promise<DesktopMessage>;
    brush(epoch: unknown, brush: unknown): void;
    record(epoch: unknown, version: number, fields: string[] | null, options: DesktopMessage | null, summary?: DesktopMessage | null): void;
    copyImage(bytes: Uint8Array): Promise<void>;
    encodeTime(options: DesktopMessage): Promise<DesktopMessage>;
    saveClassification(options: DesktopMessage): Promise<string>;
    saveLisa(options: DesktopMessage): Promise<string>;
    savePairCsv(options: DesktopMessage): Promise<string>;
    savePlot(options: DesktopMessage): Promise<string>;
    saveReport(options: DesktopMessage): Promise<string>;
    saveShape(options: DesktopMessage): Promise<string>;
    saveTime(options: DesktopMessage): Promise<string>;
    createTimeTable(options: DesktopMessage): Promise<import('./shared/database-input.ts').CreatedTable>;
  };
  maplibregl: typeof import('maplibre-gl');
}
interface HTMLCanvasElement {
  geodaPixels?: Awaited<ReturnType<typeof import('./shared/plot-gpu.ts').plotGPU>>['read'];
  geodaLoseDevice?: () => void;
}
interface WindowEventMap {
  'geoda-map-options': CustomEvent<string>;
}
