export type ExportPathMode = "same-dir" | "custom-dir" | "ask-each-time";
export type ConflictPolicy = "overwrite" | "skip" | "rename";
export type WidthPreset = "iphone-430" | "reader-680" | "wide-760" | "custom";
export type ThemePreset = "safari-light" | "warm-paper" | "dark";
export type LongNoteStrategy = "auto-scale" | "smart-split";

export interface BatchSelectionItem {
  type: "file" | "folder";
  path: string;
}

export interface OnePagePdfSettings {
  exportMode: ExportPathMode;
  customExportPath: string;
  preserveStructure: boolean;
  conflictPolicy: ConflictPolicy;
  includeSubfolders: boolean;

  widthPreset: WidthPreset;
  customWidthPx: number;
  paddingX: number;
  paddingY: number;
  fontSizePx: number;
  lineHeight: number;
  theme: ThemePreset;
  showTitle: boolean;
  showFrontmatterCard: boolean;
  longNoteStrategy: LongNoteStrategy;

  saveRemoteImagesToVault: boolean;
  imageDownloadTimeoutSec: number;
  imageDownloadRetries: number;
  imageDownloadConcurrency: number;
  optimizeLargeImages: boolean;
  maxImageWidthPx: number;
  imageJpegQuality: number;

  exportTimeoutSec: number;
  openPdfAfterSingleExport: boolean;
  showProgress: boolean;

  batchSelections: BatchSelectionItem[];
}

export interface ArticleMetadata {
  title?: string;
  author?: string;
  source?: string;
  published?: string;
  description?: string;
  tags?: string[];
}

export interface ParsedFrontmatter {
  metadata: ArticleMetadata;
  body: string;
  hasFrontmatter: boolean;
}

export interface RemoteImageMatch {
  fullMatch: string;
  kind: "markdown" | "html";
  url: string;
  normalizedUrl: string;
  alt: string;
  title: string;
  start: number;
  end: number;
}

export interface ImageLocalizationStats {
  localEmbedded: number;
  remoteDownloaded: number;
  savedToVault: number;
  failedUrls: string[];
}

export interface PageLayoutPlan {
  mode: "single" | "auto-scale" | "smart-split";
  layoutWidthPx: number;
  contentHeightPx: number;
  pageWidthPx: number;
  pageHeightPx: number;
  pageWidthIn: number;
  pageHeightIn: number;
  scale: number;
  estimatedPages: number;
  warning?: string;
}

export interface SingleExportResult {
  filePath: string;
  outputPath: string;
  status: "success" | "skipped" | "failed";
  pageWidthPx: number;
  pageHeightPx: number;
  scale: number;
  estimatedPages: number;
  imageStats: ImageLocalizationStats;
  warnings: string[];
  error?: string;
}

export interface BatchExportProgress {
  running: boolean;
  current: number;
  total: number;
  currentFilePath: string;
  stage: string;
  etaText: string;
}

export interface BatchExportSummary {
  total: number;
  succeeded: number;
  skipped: number;
  failed: number;
  cancelled: boolean;
  elapsedMs: number;
  results: SingleExportResult[];
  lastOutputDir: string;
}
