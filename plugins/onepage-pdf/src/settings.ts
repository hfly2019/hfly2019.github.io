import type {
  BatchSelectionItem,
  ConflictPolicy,
  ExportPathMode,
  LongNoteStrategy,
  OnePagePdfSettings,
  ThemePreset,
  WidthPreset,
} from "./types";

export const WIDTH_PRESET_MAP: Record<Exclude<WidthPreset, "custom">, number> = {
  "iphone-430": 430,
  "reader-680": 680,
  "wide-760": 760,
};

export const DEFAULT_SETTINGS: OnePagePdfSettings = {
  exportMode: "same-dir",
  customExportPath: "",
  preserveStructure: true,
  conflictPolicy: "overwrite",
  includeSubfolders: true,

  widthPreset: "reader-680",
  customWidthPx: 680,
  paddingX: 36,
  paddingY: 40,
  fontSizePx: 16,
  lineHeight: 1.8,
  theme: "safari-light",
  showTitle: true,
  showFrontmatterCard: true,
  longNoteStrategy: "auto-scale",

  saveRemoteImagesToVault: false,
  imageDownloadTimeoutSec: 15,
  imageDownloadRetries: 2,
  imageDownloadConcurrency: 4,
  optimizeLargeImages: false,
  maxImageWidthPx: 1600,
  imageJpegQuality: 0.88,

  exportTimeoutSec: 45,
  openPdfAfterSingleExport: false,
  showProgress: true,

  batchSelections: [],
};

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function isOneOf<T extends string>(val: unknown, allowed: readonly T[]): val is T {
  return typeof val === "string" && (allowed as readonly string[]).includes(val);
}

export function resolveEffectiveWidth(settings: Pick<OnePagePdfSettings, "widthPreset" | "customWidthPx">): number {
  if (settings.widthPreset !== "custom" && settings.widthPreset in WIDTH_PRESET_MAP) {
    return WIDTH_PRESET_MAP[settings.widthPreset];
  }
  return Math.round(clampNumber(settings.customWidthPx, 680, 320, 1600));
}

export function getRecommendedPaddingX(widthPx: number): number {
  if (widthPx <= 480) return 22;
  if (widthPx <= 700) return 36;
  return 48;
}

export function sanitizeBatchSelections(raw: unknown): BatchSelectionItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const clean: BatchSelectionItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const type = rec.type === "file" || rec.type === "folder" ? rec.type : null;
    const itemPath = typeof rec.path === "string" ? rec.path.trim() : "";
    if (!type) continue;
    // Root folder can have empty string "" in Obsidian vault
    if (type === "file" && !itemPath) continue;
    const key = `${type}:${itemPath}`;
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push({ type, path: itemPath });
  }
  return clean;
}

export function sanitizeSettings(raw: unknown): OnePagePdfSettings {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const exportMode: ExportPathMode = isOneOf(obj.exportMode, ["same-dir", "custom-dir", "ask-each-time"] as const)
    ? obj.exportMode
    : DEFAULT_SETTINGS.exportMode;
  const conflictPolicy: ConflictPolicy = isOneOf(obj.conflictPolicy, ["overwrite", "skip", "rename"] as const)
    ? obj.conflictPolicy
    : DEFAULT_SETTINGS.conflictPolicy;
  const widthPreset: WidthPreset = isOneOf(obj.widthPreset, ["iphone-430", "reader-680", "wide-760", "custom"] as const)
    ? obj.widthPreset
    : DEFAULT_SETTINGS.widthPreset;
  const theme: ThemePreset = isOneOf(obj.theme, ["safari-light", "warm-paper", "dark"] as const)
    ? obj.theme
    : DEFAULT_SETTINGS.theme;
  const longNoteStrategy: LongNoteStrategy = isOneOf(obj.longNoteStrategy, ["auto-scale", "smart-split"] as const)
    ? obj.longNoteStrategy
    : DEFAULT_SETTINGS.longNoteStrategy;

  return {
    exportMode,
    customExportPath: typeof obj.customExportPath === "string" ? obj.customExportPath.trim() : DEFAULT_SETTINGS.customExportPath,
    preserveStructure: typeof obj.preserveStructure === "boolean" ? obj.preserveStructure : DEFAULT_SETTINGS.preserveStructure,
    conflictPolicy,
    includeSubfolders: typeof obj.includeSubfolders === "boolean" ? obj.includeSubfolders : DEFAULT_SETTINGS.includeSubfolders,

    widthPreset,
    customWidthPx: Math.round(clampNumber(obj.customWidthPx, DEFAULT_SETTINGS.customWidthPx, 320, 1600)),
    paddingX: Math.round(clampNumber(obj.paddingX, DEFAULT_SETTINGS.paddingX, 12, 120)),
    paddingY: Math.round(clampNumber(obj.paddingY, DEFAULT_SETTINGS.paddingY, 16, 120)),
    fontSizePx: clampNumber(obj.fontSizePx, DEFAULT_SETTINGS.fontSizePx, 12, 24),
    lineHeight: clampNumber(obj.lineHeight, DEFAULT_SETTINGS.lineHeight, 1.3, 2.4),
    theme,
    showTitle: typeof obj.showTitle === "boolean" ? obj.showTitle : DEFAULT_SETTINGS.showTitle,
    showFrontmatterCard:
      typeof obj.showFrontmatterCard === "boolean" ? obj.showFrontmatterCard : DEFAULT_SETTINGS.showFrontmatterCard,
    longNoteStrategy,

    saveRemoteImagesToVault:
      typeof obj.saveRemoteImagesToVault === "boolean"
        ? obj.saveRemoteImagesToVault
        : DEFAULT_SETTINGS.saveRemoteImagesToVault,
    imageDownloadTimeoutSec: Math.round(clampNumber(obj.imageDownloadTimeoutSec, DEFAULT_SETTINGS.imageDownloadTimeoutSec, 5, 60)),
    imageDownloadRetries: Math.round(clampNumber(obj.imageDownloadRetries, DEFAULT_SETTINGS.imageDownloadRetries, 0, 5)),
    imageDownloadConcurrency: Math.round(
      clampNumber(obj.imageDownloadConcurrency, DEFAULT_SETTINGS.imageDownloadConcurrency, 1, 8)
    ),
    optimizeLargeImages:
      typeof obj.optimizeLargeImages === "boolean" ? obj.optimizeLargeImages : DEFAULT_SETTINGS.optimizeLargeImages,
    maxImageWidthPx: Math.round(clampNumber(obj.maxImageWidthPx, DEFAULT_SETTINGS.maxImageWidthPx, 600, 4000)),
    imageJpegQuality: clampNumber(obj.imageJpegQuality, DEFAULT_SETTINGS.imageJpegQuality, 0.5, 0.98),

    exportTimeoutSec: Math.round(clampNumber(obj.exportTimeoutSec, DEFAULT_SETTINGS.exportTimeoutSec, 15, 180)),
    openPdfAfterSingleExport:
      typeof obj.openPdfAfterSingleExport === "boolean"
        ? obj.openPdfAfterSingleExport
        : DEFAULT_SETTINGS.openPdfAfterSingleExport,
    showProgress: typeof obj.showProgress === "boolean" ? obj.showProgress : DEFAULT_SETTINGS.showProgress,

    batchSelections: sanitizeBatchSelections(obj.batchSelections),
  };
}
