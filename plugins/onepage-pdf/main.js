"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  CSS_DPI: () => CSS_DPI,
  DEFAULT_SETTINGS: () => DEFAULT_SETTINGS,
  ImageLocalizer: () => ImageLocalizer,
  MAX_SAFE_HEIGHT_PX: () => MAX_SAFE_HEIGHT_PX,
  MIN_AUTO_SCALE: () => MIN_AUTO_SCALE,
  PLACEHOLDER_TRANSPARENT_GIF: () => PLACEHOLDER_TRANSPARENT_GIF,
  WIDTH_PRESET_MAP: () => WIDTH_PRESET_MAP,
  buildArticleHeaderHtml: () => buildArticleHeaderHtml,
  buildAttachmentFileName: () => buildAttachmentFileName,
  buildRefererCandidates: () => buildRefererCandidates,
  buildStandaloneHtml: () => buildStandaloneHtml,
  computeDesiredPdfPath: () => computeDesiredPdfPath,
  computeSinglePageLayout: () => computeSinglePageLayout,
  createOfflineImagePlaceholderDataUri: () => createOfflineImagePlaceholderDataUri,
  decodeHtmlEntities: () => decodeHtmlEntities,
  decodeLocalFilesystemPath: () => decodeLocalFilesystemPath,
  deduplicateFiles: () => deduplicateFiles,
  default: () => OnePagePdfPlugin,
  detectImageMimeFromBytes: () => detectImageMimeFromBytes,
  escapeHtml: () => escapeHtml,
  extractRemoteImageUrlsFromMarkdown: () => extractRemoteImageUrlsFromMarkdown,
  findMarkdownCodeRanges: () => findMarkdownCodeRanges,
  findOnlineImageUrlsInHtml: () => findOnlineImageUrlsInHtml,
  formatEtaSeconds: () => formatEtaSeconds,
  getRecommendedPaddingX: () => getRecommendedPaddingX,
  getThemeBackgroundColor: () => getThemeBackgroundColor,
  guessMimeFromPathOrUrl: () => guessMimeFromPathOrUrl,
  isRemoteHttpUrl: () => isRemoteHttpUrl,
  isValidPdfBuffer: () => isValidPdfBuffer,
  mimeToExtension: () => mimeToExtension,
  neutralizeOnlineImagesInHtml: () => neutralizeOnlineImagesInHtml,
  normalizeRemoteImageUrl: () => normalizeRemoteImageUrl,
  parseFrontmatter: () => parseFrontmatter,
  resolveConflictPath: () => resolveConflictPath,
  resolveEffectiveWidth: () => resolveEffectiveWidth,
  runWithConcurrency: () => runWithConcurrency,
  sanitizeBatchSelections: () => sanitizeBatchSelections,
  sanitizeFileName: () => sanitizeFileName,
  sanitizeSettings: () => sanitizeSettings,
  stripWikiLinksToText: () => stripWikiLinksToText
});
module.exports = __toCommonJS(main_exports);
var import_obsidian4 = require("obsidian");
var fs3 = __toESM(require("fs"));
var path5 = __toESM(require("path"));

// src/settings.ts
var WIDTH_PRESET_MAP = {
  "iphone-430": 430,
  "reader-680": 680,
  "wide-760": 760
};
var DEFAULT_SETTINGS = {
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
  batchSelections: []
};
function clampNumber(value, fallback, min, max) {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}
function isOneOf(val, allowed) {
  return typeof val === "string" && allowed.includes(val);
}
function resolveEffectiveWidth(settings) {
  if (settings.widthPreset !== "custom" && settings.widthPreset in WIDTH_PRESET_MAP) {
    return WIDTH_PRESET_MAP[settings.widthPreset];
  }
  return Math.round(clampNumber(settings.customWidthPx, 680, 320, 1600));
}
function getRecommendedPaddingX(widthPx) {
  if (widthPx <= 480) return 22;
  if (widthPx <= 700) return 36;
  return 48;
}
function sanitizeBatchSelections(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = /* @__PURE__ */ new Set();
  const clean = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    const type = rec.type === "file" || rec.type === "folder" ? rec.type : null;
    const itemPath = typeof rec.path === "string" ? rec.path.trim() : "";
    if (!type) continue;
    if (type === "file" && !itemPath) continue;
    const key = `${type}:${itemPath}`;
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push({ type, path: itemPath });
  }
  return clean;
}
function sanitizeSettings(raw) {
  const obj = raw && typeof raw === "object" ? raw : {};
  const exportMode = isOneOf(obj.exportMode, ["same-dir", "custom-dir", "ask-each-time"]) ? obj.exportMode : DEFAULT_SETTINGS.exportMode;
  const conflictPolicy = isOneOf(obj.conflictPolicy, ["overwrite", "skip", "rename"]) ? obj.conflictPolicy : DEFAULT_SETTINGS.conflictPolicy;
  const widthPreset = isOneOf(obj.widthPreset, ["iphone-430", "reader-680", "wide-760", "custom"]) ? obj.widthPreset : DEFAULT_SETTINGS.widthPreset;
  const theme = isOneOf(obj.theme, ["safari-light", "warm-paper", "dark"]) ? obj.theme : DEFAULT_SETTINGS.theme;
  const longNoteStrategy = isOneOf(obj.longNoteStrategy, ["auto-scale", "smart-split"]) ? obj.longNoteStrategy : DEFAULT_SETTINGS.longNoteStrategy;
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
    showFrontmatterCard: typeof obj.showFrontmatterCard === "boolean" ? obj.showFrontmatterCard : DEFAULT_SETTINGS.showFrontmatterCard,
    longNoteStrategy,
    saveRemoteImagesToVault: typeof obj.saveRemoteImagesToVault === "boolean" ? obj.saveRemoteImagesToVault : DEFAULT_SETTINGS.saveRemoteImagesToVault,
    imageDownloadTimeoutSec: Math.round(clampNumber(obj.imageDownloadTimeoutSec, DEFAULT_SETTINGS.imageDownloadTimeoutSec, 5, 60)),
    imageDownloadRetries: Math.round(clampNumber(obj.imageDownloadRetries, DEFAULT_SETTINGS.imageDownloadRetries, 0, 5)),
    imageDownloadConcurrency: Math.round(
      clampNumber(obj.imageDownloadConcurrency, DEFAULT_SETTINGS.imageDownloadConcurrency, 1, 8)
    ),
    optimizeLargeImages: typeof obj.optimizeLargeImages === "boolean" ? obj.optimizeLargeImages : DEFAULT_SETTINGS.optimizeLargeImages,
    maxImageWidthPx: Math.round(clampNumber(obj.maxImageWidthPx, DEFAULT_SETTINGS.maxImageWidthPx, 600, 4e3)),
    imageJpegQuality: clampNumber(obj.imageJpegQuality, DEFAULT_SETTINGS.imageJpegQuality, 0.5, 0.98),
    exportTimeoutSec: Math.round(clampNumber(obj.exportTimeoutSec, DEFAULT_SETTINGS.exportTimeoutSec, 15, 180)),
    openPdfAfterSingleExport: typeof obj.openPdfAfterSingleExport === "boolean" ? obj.openPdfAfterSingleExport : DEFAULT_SETTINGS.openPdfAfterSingleExport,
    showProgress: typeof obj.showProgress === "boolean" ? obj.showProgress : DEFAULT_SETTINGS.showProgress,
    batchSelections: sanitizeBatchSelections(obj.batchSelections)
  };
}

// src/utils.ts
var path = __toESM(require("path"));
var crypto = __toESM(require("crypto"));
var CSS_DPI = 96;
var MAX_SAFE_HEIGHT_PX = 18800;
var MIN_AUTO_SCALE = 0.25;
var PLACEHOLDER_TRANSPARENT_GIF = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
function escapeHtml(input) {
  return input.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function decodeHtmlEntities(input) {
  if (!input || !input.includes("&")) return input;
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos|#39);/g, (full, entity) => {
    switch (entity) {
      case "amp":
        return "&";
      case "lt":
        return "<";
      case "gt":
        return ">";
      case "quot":
        return '"';
      case "apos":
      case "#39":
        return "'";
      default: {
        const codePoint = entity.startsWith("#x") || entity.startsWith("#X") ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
        if (Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 1114111) {
          try {
            return String.fromCodePoint(codePoint);
          } catch {
            return full;
          }
        }
        return full;
      }
    }
  });
}
function unquoteYamlValue(raw) {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2 || trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2) {
    const inner = trimmed.slice(1, -1);
    return trimmed.startsWith('"') ? inner.replace(/\\"/g, '"').replace(/\\\\/g, "\\") : inner.replace(/''/g, "'");
  }
  return trimmed;
}
function stripWikiLinksToText(raw) {
  return raw.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, alias) => {
    return (alias || target).trim();
  });
}
function parseFrontmatter(markdown) {
  const normalized = markdown.replace(/^\uFEFF/, "");
  const match = normalized.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!match) {
    return { metadata: {}, body: normalized, hasFrontmatter: false };
  }
  const yamlBlock = match[1];
  const body = normalized.slice(match[0].length);
  const rawFields = /* @__PURE__ */ new Map();
  const lines = yamlBlock.split(/\r?\n/);
  let currentKey = null;
  let currentList = null;
  let currentBlockScalar = false;
  const commitList = () => {
    if (currentKey && currentList) {
      rawFields.set(currentKey, currentList);
    }
    currentList = null;
  };
  for (const line of lines) {
    if (/^\s*$/.test(line) || /^\s*#/.test(line)) continue;
    const listMatch = line.match(/^\s*-\s+(.*)$/);
    if (listMatch && currentKey && !currentBlockScalar) {
      if (!currentList) currentList = [];
      const val = unquoteYamlValue(listMatch[1]);
      if (val) currentList.push(val);
      continue;
    }
    if (currentKey && /^\s+/.test(line) && !currentList) {
      const prev = rawFields.get(currentKey);
      const piece = line.trim();
      if (typeof prev === "string") {
        rawFields.set(currentKey, prev ? `${prev} ${piece}` : piece);
      } else {
        rawFields.set(currentKey, piece);
      }
      continue;
    }
    const kvMatch = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (kvMatch) {
      commitList();
      currentBlockScalar = false;
      currentKey = kvMatch[1].toLowerCase();
      const rest = kvMatch[2].trim();
      if (!rest) {
        currentList = [];
      } else if (/^[|>][+-]?$/.test(rest)) {
        currentBlockScalar = true;
        rawFields.set(currentKey, "");
      } else if (rest.startsWith("[") && rest.endsWith("]")) {
        const items = rest.slice(1, -1).split(",").map((s) => unquoteYamlValue(s)).filter(Boolean);
        rawFields.set(currentKey, items);
        currentKey = null;
      } else {
        rawFields.set(currentKey, unquoteYamlValue(rest));
      }
    }
  }
  commitList();
  const pickString = (...keys) => {
    for (const k of keys) {
      const val = rawFields.get(k);
      if (typeof val === "string" && val.trim()) {
        return stripWikiLinksToText(val.trim());
      }
      if (Array.isArray(val) && val.length > 0) {
        const joined = val.map((v) => stripWikiLinksToText(v)).filter(Boolean).join("\u3001");
        if (joined) return joined;
      }
    }
    return void 0;
  };
  const pickList = (...keys) => {
    for (const k of keys) {
      const val = rawFields.get(k);
      if (Array.isArray(val) && val.length > 0) {
        return val.map((v) => stripWikiLinksToText(v)).filter(Boolean);
      }
      if (typeof val === "string" && val.trim()) {
        return val.split(/[,，]/).map((s) => stripWikiLinksToText(s.trim())).filter(Boolean);
      }
    }
    return void 0;
  };
  const metadata = {
    title: pickString("title"),
    author: pickString("author", "authors", "creator"),
    source: pickString("source", "url", "link", "original_url"),
    published: pickString("published", "date", "created", "publish_date"),
    description: pickString("description", "summary", "excerpt"),
    tags: pickList("tags", "tag")
  };
  return { metadata, body, hasFrontmatter: true };
}
function normalizeRemoteImageUrl(rawUrl) {
  const trimmed = rawUrl.trim().replace(/^<|>$/g, "").trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//") && trimmed.length > 3) return `https:${trimmed}`;
  return null;
}
function isRemoteHttpUrl(rawUrl) {
  return normalizeRemoteImageUrl(rawUrl) !== null;
}
function findMarkdownCodeRanges(markdown) {
  const ranges = [];
  let i = 0;
  const n = markdown.length;
  while (i < n) {
    const atLineStart = i === 0 || markdown[i - 1] === "\n";
    if (atLineStart) {
      const fenceMatch = markdown.slice(i).match(/^[ \t]{0,3}(`{3,}|~{3,})([^\r\n]*)/);
      if (fenceMatch && (fenceMatch[1][0] !== "`" || !fenceMatch[2].includes("`"))) {
        const fenceChar = fenceMatch[1][0];
        const fenceLen = fenceMatch[1].length;
        const start = i;
        let lineEnd = markdown.indexOf("\n", i);
        if (lineEnd === -1) {
          ranges.push({ start, end: n });
          break;
        }
        i = lineEnd + 1;
        const closeRe = new RegExp(`^[ \\t]{0,3}${fenceChar}{${fenceLen},}[ \\t]*$`);
        let closed = false;
        while (i < n) {
          const nextNl = markdown.indexOf("\n", i);
          const line = nextNl === -1 ? markdown.slice(i) : markdown.slice(i, nextNl);
          const cleanLine = line.replace(/\r$/, "");
          if (closeRe.test(cleanLine)) {
            i = nextNl === -1 ? n : nextNl + 1;
            ranges.push({ start, end: i });
            closed = true;
            break;
          }
          i = nextNl === -1 ? n : nextNl + 1;
        }
        if (!closed) {
          ranges.push({ start, end: n });
        }
        continue;
      }
    }
    if (markdown[i] === "`") {
      const start = i;
      let tickCount = 0;
      while (i < n && markdown[i] === "`") {
        tickCount++;
        i++;
      }
      const closer = "`".repeat(tickCount);
      let searchPos = i;
      let found = -1;
      while (searchPos < n) {
        const idx = markdown.indexOf(closer, searchPos);
        if (idx === -1) break;
        const beforeOk = idx === 0 || markdown[idx - 1] !== "`";
        const afterPos = idx + tickCount;
        const afterOk = afterPos >= n || markdown[afterPos] !== "`";
        if (beforeOk && afterOk) {
          found = afterPos;
          break;
        }
        searchPos = idx + 1;
      }
      if (found !== -1) {
        ranges.push({ start, end: found });
        i = found;
        continue;
      }
      continue;
    }
    i++;
  }
  return ranges;
}
function isInsideRanges(pos, ranges) {
  for (const r of ranges) {
    if (pos >= r.start && pos < r.end) return true;
    if (r.start > pos) break;
  }
  return false;
}
function parseHtmlAttributes(tag) {
  const attrs = {};
  const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  const inner = tag.replace(/^<\s*img\b/i, "").replace(/\/?\s*>$/, "");
  let m;
  while ((m = attrRe.exec(inner)) !== null) {
    const name = m[1].toLowerCase();
    const rawVal = m[2] ?? m[3] ?? m[4] ?? "";
    attrs[name] = decodeHtmlEntities(rawVal);
  }
  return attrs;
}
function extractRemoteImageUrlsFromMarkdown(markdown) {
  const codeRanges = findMarkdownCodeRanges(markdown);
  const matches = [];
  const n = markdown.length;
  let i = 0;
  while (i < n) {
    if (markdown[i] === "!" && markdown[i + 1] === "[" && !isInsideRanges(i, codeRanges)) {
      const start = i;
      let j = i + 2;
      let bracketDepth = 1;
      while (j < n && bracketDepth > 0) {
        if (markdown[j] === "\\" && j + 1 < n) {
          j += 2;
          continue;
        }
        if (markdown[j] === "[") bracketDepth++;
        else if (markdown[j] === "]") bracketDepth--;
        j++;
      }
      if (bracketDepth === 0 && markdown[j] === "(") {
        const alt = markdown.slice(i + 2, j - 1);
        let k = j + 1;
        while (k < n && (markdown[k] === " " || markdown[k] === "	")) k++;
        let rawUrl = "";
        let title = "";
        let end = -1;
        if (markdown[k] === "<") {
          const closeAngle = markdown.indexOf(">", k + 1);
          if (closeAngle !== -1) {
            rawUrl = markdown.slice(k + 1, closeAngle).trim();
            k = closeAngle + 1;
          }
        } else {
          const urlStart = k;
          let parenDepth = 0;
          while (k < n) {
            const ch = markdown[k];
            if (ch === "\\" && k + 1 < n) {
              k += 2;
              continue;
            }
            if (ch === "(") {
              parenDepth++;
              k++;
              continue;
            }
            if (ch === ")") {
              if (parenDepth === 0) break;
              parenDepth--;
              k++;
              continue;
            }
            if (ch === " " || ch === "	" || ch === "\r" || ch === "\n") break;
            k++;
          }
          rawUrl = markdown.slice(urlStart, k);
        }
        while (k < n && (markdown[k] === " " || markdown[k] === "	")) k++;
        if (k < n && (markdown[k] === '"' || markdown[k] === "'")) {
          const quote = markdown[k];
          const tStart = k + 1;
          k++;
          while (k < n) {
            if (markdown[k] === "\\" && k + 1 < n) {
              k += 2;
              continue;
            }
            if (markdown[k] === quote) break;
            k++;
          }
          if (k < n && markdown[k] === quote) {
            title = markdown.slice(tStart, k);
            k++;
          }
        }
        while (k < n && (markdown[k] === " " || markdown[k] === "	")) k++;
        if (k < n && markdown[k] === ")") {
          end = k + 1;
        }
        if (end !== -1) {
          const normalized = normalizeRemoteImageUrl(rawUrl);
          if (normalized) {
            matches.push({
              fullMatch: markdown.slice(start, end),
              kind: "markdown",
              url: rawUrl,
              normalizedUrl: normalized,
              alt,
              title,
              start,
              end
            });
          }
          i = end;
          continue;
        }
      }
    }
    i++;
  }
  const imgTagRe = /<img\b[^>]*>/gi;
  let imgMatch;
  while ((imgMatch = imgTagRe.exec(markdown)) !== null) {
    const start = imgMatch.index;
    const end = start + imgMatch[0].length;
    if (isInsideRanges(start, codeRanges)) continue;
    if (matches.some((m) => start < m.end && end > m.start)) continue;
    const attrs = parseHtmlAttributes(imgMatch[0]);
    const lazyCandidates = [attrs["data-src"], attrs["data-original"], attrs["data-actualsrc"], attrs["data-lazy-src"]];
    let chosenUrl = null;
    let chosenRaw = "";
    for (const cand of lazyCandidates) {
      if (!cand) continue;
      const norm = normalizeRemoteImageUrl(cand);
      if (norm) {
        chosenUrl = norm;
        chosenRaw = cand;
        break;
      }
    }
    if (!chosenUrl && attrs.src) {
      const srcNorm = normalizeRemoteImageUrl(attrs.src);
      if (srcNorm) {
        chosenUrl = srcNorm;
        chosenRaw = attrs.src;
      }
    }
    if (chosenUrl) {
      matches.push({
        fullMatch: imgMatch[0],
        kind: "html",
        url: chosenRaw,
        normalizedUrl: chosenUrl,
        alt: attrs.alt || "",
        title: attrs.title || "",
        start,
        end
      });
    }
  }
  matches.sort((a, b) => a.start - b.start);
  return matches;
}
function detectImageMimeFromBytes(bytes, contentTypeHeader, url) {
  if (!bytes || bytes.length < 4) return null;
  if (bytes.length >= 8 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) {
    return "image/png";
  }
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    return "image/jpeg";
  }
  if (bytes[0] === 71 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 56) {
    return "image/gif";
  }
  if (bytes.length >= 12 && bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80) {
    return "image/webp";
  }
  if (bytes[0] === 66 && bytes[1] === 77) {
    return "image/bmp";
  }
  if (bytes[0] === 0 && bytes[1] === 0 && (bytes[2] === 1 || bytes[2] === 2) && bytes[3] === 0) {
    return "image/x-icon";
  }
  if (bytes[0] === 73 && bytes[1] === 73 && bytes[2] === 42 && bytes[3] === 0 || bytes[0] === 77 && bytes[1] === 77 && bytes[2] === 0 && bytes[3] === 42) {
    return "image/tiff";
  }
  if (bytes.length >= 12 && bytes[4] === 102 && bytes[5] === 116 && bytes[6] === 121 && bytes[7] === 112) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (brand === "avif" || brand === "avis") return "image/avif";
    if (brand === "heic" || brand === "heix" || brand === "hevc" || brand === "mif1") return "image/heic";
  }
  const headText = Buffer.from(bytes.subarray(0, Math.min(bytes.length, 1024))).toString("utf8").replace(/^\uFEFF/, "").trimStart();
  const withoutXmlPreamble = headText.replace(/^<\?xml\b[^>]*\?>\s*/i, "").replace(/^(?:<!--[\s\S]*?-->\s*)+/, "").replace(/^<!doctype\s+svg\b[^>]*>\s*/i, "").trimStart().toLowerCase();
  if (withoutXmlPreamble.startsWith("<svg")) {
    return "image/svg+xml";
  }
  return null;
}
function guessMimeFromPathOrUrl(pathOrUrl) {
  const clean = pathOrUrl.split("?")[0].split("#")[0].toLowerCase();
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".gif")) return "image/gif";
  if (clean.endsWith(".svg")) return "image/svg+xml";
  if (clean.endsWith(".avif")) return "image/avif";
  if (clean.endsWith(".bmp")) return "image/bmp";
  if (clean.endsWith(".ico")) return "image/x-icon";
  if (clean.endsWith(".tif") || clean.endsWith(".tiff")) return "image/tiff";
  return null;
}
function mimeToExtension(mime) {
  const map = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/svg+xml": "svg",
    "image/avif": "avif",
    "image/bmp": "bmp",
    "image/x-icon": "ico",
    "image/tiff": "tiff",
    "image/heic": "heic"
  };
  return map[mime.toLowerCase()] || "png";
}
function buildRefererCandidates(imageUrl, articleSourceUrl) {
  const candidates = [];
  const add = (val) => {
    if (!candidates.includes(val)) candidates.push(val);
  };
  let host = "";
  let imageOrigin;
  try {
    const parsed = new URL(imageUrl);
    host = parsed.hostname.toLowerCase();
    imageOrigin = `${parsed.origin}/`;
  } catch {
  }
  if (host.includes("qpic.cn") || host.includes("qlogo.cn") || host.includes("weixin.qq.com")) {
    add("https://mp.weixin.qq.com/");
    add(void 0);
  } else if (host.includes("zhimg.com")) {
    add("https://www.zhihu.com/");
    add(void 0);
  } else if (host.includes("hdslb.com")) {
    add("https://www.bilibili.com/");
    add(void 0);
  } else if (host.includes("byteimg.com") || host.includes("juejin.cn")) {
    add("https://juejin.cn/");
    add(void 0);
  } else if (host.includes("csdnimg.cn")) {
    add("https://blog.csdn.net/");
    add(void 0);
  } else if (host.includes("xhscdn.com")) {
    add("https://www.xiaohongshu.com/");
    add(void 0);
  } else if (host.includes("jianshu.io")) {
    add("https://www.jianshu.com/");
    add(void 0);
  }
  if (articleSourceUrl) {
    try {
      const srcParsed = new URL(articleSourceUrl);
      add(`${srcParsed.origin}/`);
    } catch {
    }
  }
  if (imageOrigin) add(imageOrigin);
  add(void 0);
  return candidates;
}
function buildAttachmentFileName(url, mime, index) {
  const ext = mimeToExtension(mime);
  const hash = crypto.createHash("md5").update(url).digest("hex").slice(0, 8);
  const now = /* @__PURE__ */ new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("");
  return `onepage_${stamp}_${String(index + 1).padStart(2, "0")}_${hash}.${ext}`;
}
function computeSinglePageLayout(rawWidthPx, rawHeightPx, strategy) {
  const layoutWidthPx = Math.max(320, Math.ceil(rawWidthPx));
  const contentHeightPx = Math.max(200, Math.ceil(rawHeightPx) + 4);
  if (contentHeightPx <= MAX_SAFE_HEIGHT_PX) {
    return {
      mode: "single",
      layoutWidthPx,
      contentHeightPx,
      pageWidthPx: layoutWidthPx,
      pageHeightPx: contentHeightPx,
      pageWidthIn: layoutWidthPx / CSS_DPI,
      pageHeightIn: contentHeightPx / CSS_DPI,
      scale: 1,
      estimatedPages: 1
    };
  }
  if (strategy === "auto-scale") {
    const rawScale = MAX_SAFE_HEIGHT_PX / contentHeightPx;
    if (rawScale >= MIN_AUTO_SCALE) {
      const scale = Math.max(MIN_AUTO_SCALE, Math.floor(rawScale * 1e5) / 1e5);
      const scaledWidthPx = Math.max(200, Math.ceil(layoutWidthPx * scale));
      const scaledHeightPx = Math.min(MAX_SAFE_HEIGHT_PX, Math.ceil(contentHeightPx * scale));
      return {
        mode: "auto-scale",
        layoutWidthPx,
        contentHeightPx,
        pageWidthPx: scaledWidthPx,
        pageHeightPx: scaledHeightPx,
        pageWidthIn: scaledWidthPx / CSS_DPI,
        pageHeightIn: scaledHeightPx / CSS_DPI,
        scale,
        estimatedPages: 1,
        warning: `\u6587\u7AE0\u603B\u9AD8\u5EA6 ${contentHeightPx}px \u8D85\u8FC7 PDF 200 \u82F1\u5BF8\u4E0A\u9650\uFF0C\u5DF2\u81EA\u52A8\u6309 ${Math.round(scale * 100)}% \u7B49\u6BD4\u77E2\u91CF\u5FAE\u7F29\u4EE5\u4FDD\u6301\u4E25\u683C\u5355\u9875\u3002`
      };
    }
    const pages = Math.ceil(contentHeightPx / MAX_SAFE_HEIGHT_PX);
    return {
      mode: "smart-split",
      layoutWidthPx,
      contentHeightPx,
      pageWidthPx: layoutWidthPx,
      pageHeightPx: MAX_SAFE_HEIGHT_PX,
      pageWidthIn: layoutWidthPx / CSS_DPI,
      pageHeightIn: MAX_SAFE_HEIGHT_PX / CSS_DPI,
      scale: 1,
      estimatedPages: pages,
      warning: `\u6587\u7AE0\u6781\u957F\uFF08${contentHeightPx}px\uFF09\uFF0C\u8D85\u51FA\u5355\u9875\u6781\u9650\uFF0C\u5DF2\u81EA\u52A8\u5207\u6362\u4E3A\u9632\u622A\u65AD\u957F\u9875\u5206\u6BB5\uFF08\u7EA6 ${pages} \u9875\uFF09\u3002`
    };
  }
  const estimatedPages = Math.ceil(contentHeightPx / MAX_SAFE_HEIGHT_PX);
  return {
    mode: "smart-split",
    layoutWidthPx,
    contentHeightPx,
    pageWidthPx: layoutWidthPx,
    pageHeightPx: MAX_SAFE_HEIGHT_PX,
    pageWidthIn: layoutWidthPx / CSS_DPI,
    pageHeightIn: MAX_SAFE_HEIGHT_PX / CSS_DPI,
    scale: 1,
    estimatedPages,
    warning: `\u6587\u7AE0\u603B\u9AD8\u5EA6 ${contentHeightPx}px \u8D85\u8FC7 195 \u82F1\u5BF8\uFF0C\u5DF2\u6309\u9632\u622A\u65AD\u6A21\u5F0F\u5206\u4E3A\u7EA6 ${estimatedPages} \u9875\u3002`
  };
}
function sanitizeFileName(name) {
  return name.replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").trim() || "untitled";
}
function computeDesiredPdfPath(input) {
  const safeBase = sanitizeFileName(input.noteBasename);
  const relDir = path.posix.dirname(input.noteRelativePath);
  const normalizedRelDir = relDir === "." ? "" : relDir;
  if (input.exportMode === "same-dir") {
    const dir = normalizedRelDir ? path.join(input.vaultBasePath, ...normalizedRelDir.split("/")) : input.vaultBasePath;
    return path.join(dir, `${safeBase}.pdf`);
  }
  const targetRoot = input.customExportDir || input.vaultBasePath;
  if (input.preserveStructure && normalizedRelDir) {
    return path.join(targetRoot, ...normalizedRelDir.split("/"), `${safeBase}.pdf`);
  }
  return path.join(targetRoot, `${safeBase}.pdf`);
}
function resolveConflictPath(desiredPath, policy, usedPaths, existsFn, caseInsensitive = process.platform === "darwin" || process.platform === "win32") {
  const toKey = (p) => caseInsensitive ? p.toLowerCase() : p;
  const initialKey = toKey(desiredPath);
  if (policy === "skip") {
    if (existsFn(desiredPath) || usedPaths.has(initialKey)) {
      return { action: "skip", path: desiredPath };
    }
    usedPaths.add(initialKey);
    return { action: "write", path: desiredPath };
  }
  if (policy === "overwrite") {
    if (!usedPaths.has(initialKey)) {
      usedPaths.add(initialKey);
      return { action: "write", path: desiredPath };
    }
  }
  const dir = path.dirname(desiredPath);
  const ext = path.extname(desiredPath);
  const base = path.basename(desiredPath, ext);
  if (policy === "rename" && !existsFn(desiredPath) && !usedPaths.has(initialKey)) {
    usedPaths.add(initialKey);
    return { action: "write", path: desiredPath };
  }
  let counter = 1;
  while (true) {
    const candidate = path.join(dir, `${base}_${counter}${ext}`);
    const candKey = toKey(candidate);
    const takenByDisk = policy === "rename" && existsFn(candidate);
    if (!usedPaths.has(candKey) && !takenByDisk) {
      usedPaths.add(candKey);
      return { action: "write", path: candidate };
    }
    counter++;
  }
}
function findOnlineImageUrlsInHtml(html) {
  const found = [];
  const mediaTagRe = /<(?:img|source)\b[^>]*>/gi;
  let m;
  while ((m = mediaTagRe.exec(html)) !== null) {
    const tag = m[0];
    const attrRe = /\b(src|srcset|data-src|data-original|data-actualsrc|data-lazy-src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
    let a;
    while ((a = attrRe.exec(tag)) !== null) {
      const val = (a[2] ?? a[3] ?? a[4] ?? "").trim();
      if (/^(?:https?:)?\/\//i.test(val)) {
        found.push(val);
      } else if (a[1].toLowerCase() === "srcset") {
        for (const part of val.split(",")) {
          const urlPart = part.trim().split(/\s+/)[0] || "";
          if (/^(?:https?:)?\/\//i.test(urlPart)) found.push(urlPart);
        }
      }
    }
  }
  const svgImageRe = /<image\b[^>]*>/gi;
  while ((m = svgImageRe.exec(html)) !== null) {
    const attrRe = /\b(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
    let a;
    while ((a = attrRe.exec(m[0])) !== null) {
      const val = (a[1] ?? a[2] ?? "").trim();
      if (/^(?:https?:)?\/\//i.test(val)) found.push(val);
    }
  }
  const cssUrlRe = /url\(\s*["']?((?:https?:)?\/\/[^"')]+)["']?\s*\)/gi;
  const styleAttrRe = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  while ((m = styleAttrRe.exec(html)) !== null) {
    const styleVal = m[1] ?? m[2] ?? "";
    let u;
    cssUrlRe.lastIndex = 0;
    while ((u = cssUrlRe.exec(styleVal)) !== null) {
      found.push(u[1].trim());
    }
  }
  const styleBlockRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  while ((m = styleBlockRe.exec(html)) !== null) {
    const cssText = m[1] || "";
    let u;
    cssUrlRe.lastIndex = 0;
    while ((u = cssUrlRe.exec(cssText)) !== null) {
      found.push(u[1].trim());
    }
  }
  return found;
}
function neutralizeOnlineImagesInHtml(html) {
  const neutralizedUrls = [];
  let out = html.replace(/<img\b[^>]*>/gi, (tag) => {
    const altMatch = tag.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const alt = decodeHtmlEntities(altMatch?.[1] ?? altMatch?.[2] ?? "");
    let nextTag = tag.replace(
      /\b(srcset|data-src|data-original|data-actualsrc|data-lazy-src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi,
      (full, attrName, v1, v2, v3) => {
        const val = (v1 ?? v2 ?? v3 ?? "").trim();
        if (attrName.toLowerCase() === "srcset") {
          let hasRemote = false;
          for (const part of val.split(",")) {
            const urlPart = part.trim().split(/\s+/)[0] || "";
            if (/^(?:https?:)?\/\//i.test(urlPart)) {
              neutralizedUrls.push(urlPart);
              hasRemote = true;
            }
          }
          return hasRemote ? "" : full;
        }
        if (/^(?:https?:)?\/\//i.test(val)) {
          neutralizedUrls.push(val);
          return "";
        }
        return full;
      }
    );
    nextTag = nextTag.replace(
      /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i,
      (full, v1, v2, v3) => {
        const val = (v1 ?? v2 ?? v3 ?? "").trim();
        if (/^(?:https?:)?\/\//i.test(val)) {
          neutralizedUrls.push(val);
          const placeholder = createOfflineImagePlaceholderDataUri(alt, decodeHtmlEntities(val));
          return `src="${placeholder}"`;
        }
        return full;
      }
    );
    return nextTag;
  });
  out = out.replace(
    /<source\b[^>]*>/gi,
    (tag) => tag.replace(
      /\b(src|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi,
      (full, attrName, v1, v2, v3) => {
        const val = (v1 ?? v2 ?? v3 ?? "").trim();
        if (attrName.toLowerCase() === "srcset") {
          let hasRemote = false;
          for (const part of val.split(",")) {
            const urlPart = part.trim().split(/\s+/)[0] || "";
            if (/^(?:https?:)?\/\//i.test(urlPart)) {
              neutralizedUrls.push(urlPart);
              hasRemote = true;
            }
          }
          return hasRemote ? "" : full;
        }
        if (/^(?:https?:)?\/\//i.test(val)) {
          neutralizedUrls.push(val);
          return "";
        }
        return full;
      }
    )
  );
  out = out.replace(
    /<image\b[^>]*>/gi,
    (tag) => tag.replace(
      /\b((?:xlink:)?href)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
      (full, attrName, v1, v2) => {
        const val = (v1 ?? v2 ?? "").trim();
        if (/^(?:https?:)?\/\//i.test(val)) {
          neutralizedUrls.push(val);
          const placeholder = createOfflineImagePlaceholderDataUri("SVG\u56FE\u7247", decodeHtmlEntities(val));
          return `${attrName}="${placeholder}"`;
        }
        return full;
      }
    )
  );
  const replaceCssUrls = (cssText) => cssText.replace(/url\(\s*["']?((?:https?:)?\/\/[^"')]+)["']?\s*\)/gi, (_, rawUrl) => {
    neutralizedUrls.push(rawUrl.trim());
    return "none";
  });
  out = out.replace(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (full, v1, v2) => {
    const quote = v1 !== void 0 ? '"' : "'";
    const val = v1 ?? v2 ?? "";
    const replaced = replaceCssUrls(val);
    return replaced === val ? full : `style=${quote}${replaced}${quote}`;
  });
  out = out.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (full, cssText) => {
    const replaced = replaceCssUrls(cssText);
    return replaced === cssText ? full : full.replace(cssText, replaced);
  });
  return { html: out, neutralizedUrls };
}
function createOfflineImagePlaceholderDataUri(alt, sourceUrl) {
  const shortAlt = (alt || "\u56FE\u7247\u672A\u80FD\u4E0B\u8F7D\u5230\u672C\u5730").slice(0, 48);
  let host = "\u5916\u90E8\u56FE\u7247";
  try {
    host = new URL(sourceUrl).hostname;
  } catch {
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="96" viewBox="0 0 560 96">
  <rect x="1" y="1" width="558" height="94" rx="8" fill="#f5f5f7" stroke="#d2d2d7" stroke-width="1.5" stroke-dasharray="5 4"/>
  <text x="280" y="40" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif" font-size="14" font-weight="600" fill="#6e6e73">\u79BB\u7EBF\u5360\u4F4D\uFF1A${escapeHtml(shortAlt)}</text>
  <text x="280" y="64" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif" font-size="12" fill="#86868b">\u539F\u5728\u7EBF\u56FE\u7247\u65E0\u6CD5\u672C\u5730\u5316\uFF08${escapeHtml(host)}\uFF09</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}
function isValidPdfBuffer(buf) {
  if (!buf || buf.length < 100) return false;
  return buf[0] === 37 && buf[1] === 80 && buf[2] === 68 && buf[3] === 70 && buf[4] === 45;
}
function formatEtaSeconds(processedCount, processedElapsedMs, remainingFiles) {
  if (processedCount <= 0 || remainingFiles <= 0) return "\u2014";
  const avgMs = processedElapsedMs / processedCount;
  const secs = Math.max(1, Math.ceil(avgMs * remainingFiles / 1e3));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}m ${rem}s`;
}
async function runWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  const limit = Math.max(1, Math.min(concurrency, items.length || 1));
  let cursor = 0;
  const runner = async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  };
  await Promise.all(Array.from({ length: limit }, () => runner()));
  return results;
}

// src/imageLocalizer.ts
var import_obsidian = require("obsidian");
var fs = __toESM(require("fs"));
var path2 = __toESM(require("path"));
var DEFAULT_USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
var IMAGE_EXTENSIONS = /* @__PURE__ */ new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "bmp", "ico", "avif", "tif", "tiff", "heic"]);
var ImageLocalizer = class {
  app;
  settings;
  remoteCache = /* @__PURE__ */ new Map();
  savedVaultFileCache = /* @__PURE__ */ new Map();
  constructor(app, settings) {
    this.app = app;
    this.settings = settings;
  }
  clearCache() {
    this.remoteCache.clear();
    this.savedVaultFileCache.clear();
  }
  /**
   * Phase 1 (Pre-Render): Scan Markdown for remote image URLs, download them with anti-hotlink handling,
   * optionally save to Vault and rewrite the source .md note, and produce an in-memory Markdown string
   * that contains ZERO online image URLs (uses tiny 1x1 data URI tokens resolved in Phase 2).
   */
  async localizeMarkdownBeforeRender(file, rawMarkdown, bodyMarkdown, metadata) {
    const stats = {
      localEmbedded: 0,
      remoteDownloaded: 0,
      savedToVault: 0,
      failedUrls: []
    };
    const tokenMap = /* @__PURE__ */ new Map();
    const matches = extractRemoteImageUrlsFromMarkdown(bodyMarkdown);
    if (matches.length === 0) {
      return { markdownForRender: bodyMarkdown, tokenMap, stats };
    }
    const uniqueUrls = Array.from(new Set(matches.map((m) => m.normalizedUrl)));
    await runWithConcurrency(uniqueUrls, this.settings.imageDownloadConcurrency, async (url) => {
      await this.downloadRemoteImage(url, metadata.source);
    });
    const vaultFileByUrl = /* @__PURE__ */ new Map();
    if (this.settings.saveRemoteImagesToVault) {
      let saveIdx = 0;
      for (const url of uniqueUrls) {
        const downloaded = this.remoteCache.get(url);
        if (!downloaded) continue;
        const cachedVaultFile = this.savedVaultFileCache.get(url);
        if (cachedVaultFile && this.app.vault.getAbstractFileByPath(cachedVaultFile.path) instanceof import_obsidian.TFile) {
          vaultFileByUrl.set(url, cachedVaultFile);
          continue;
        }
        try {
          const filename = buildAttachmentFileName(url, downloaded.mime, saveIdx++);
          const targetPath = await this.app.fileManager.getAvailablePathForAttachment(filename, file.path);
          const parentDir = path2.posix.dirname(targetPath);
          if (parentDir && parentDir !== "." && !this.app.vault.getAbstractFileByPath(parentDir)) {
            await this.app.vault.createFolder(parentDir).catch(() => {
            });
          }
          const copyBuf = new Uint8Array(downloaded.bytes).buffer;
          const created = await this.app.vault.createBinary(targetPath, copyBuf);
          vaultFileByUrl.set(url, created);
          this.savedVaultFileCache.set(url, created);
          stats.savedToVault++;
        } catch (err) {
          console.warn(`[OnePagePDF] \u4FDD\u5B58\u8FDC\u7A0B\u56FE\u7247\u5230 Vault \u5931\u8D25 (${url}):`, err);
        }
      }
      if (vaultFileByUrl.size > 0) {
        const frontmatterPrefix = rawMarkdown.slice(0, rawMarkdown.length - bodyMarkdown.length);
        let updatedBody = "";
        let lastPos2 = 0;
        let changed = false;
        for (const m of matches) {
          updatedBody += bodyMarkdown.slice(lastPos2, m.start);
          const savedFile = vaultFileByUrl.get(m.normalizedUrl);
          if (savedFile) {
            const generatedLink = this.app.fileManager.generateMarkdownLink(savedFile, file.path, void 0, m.alt || void 0);
            const embedLink = generatedLink.startsWith("!") ? generatedLink : `!${generatedLink}`;
            updatedBody += embedLink;
            changed = true;
          } else {
            updatedBody += m.fullMatch;
          }
          lastPos2 = m.end;
        }
        updatedBody += bodyMarkdown.slice(lastPos2);
        const updatedRaw = frontmatterPrefix + updatedBody;
        if (changed && updatedRaw !== rawMarkdown) {
          try {
            await this.app.vault.modify(file, updatedRaw);
          } catch (err) {
            console.warn(`[OnePagePDF] \u56DE\u5199\u672C\u5730\u56FE\u7247\u94FE\u63A5\u5230\u7B14\u8BB0\u5931\u8D25 (${file.path}):`, err);
          }
        }
      }
    }
    const countedSuccess = /* @__PURE__ */ new Set();
    const countedFailed = /* @__PURE__ */ new Set();
    let markdownForRender = "";
    let lastPos = 0;
    let tokenSeq = 0;
    for (const m of matches) {
      markdownForRender += bodyMarkdown.slice(lastPos, m.start);
      const downloaded = this.remoteCache.get(m.normalizedUrl) || null;
      const tokenId = `op${tokenSeq++}`;
      if (downloaded) {
        if (!countedSuccess.has(m.normalizedUrl)) {
          countedSuccess.add(m.normalizedUrl);
          stats.remoteDownloaded++;
        }
        tokenMap.set(tokenId, {
          dataUri: downloaded.dataUri,
          originalTitle: m.title,
          failed: false,
          sourceUrl: m.normalizedUrl
        });
      } else {
        if (!countedFailed.has(m.normalizedUrl)) {
          countedFailed.add(m.normalizedUrl);
          stats.failedUrls.push(m.normalizedUrl);
        }
        tokenMap.set(tokenId, {
          dataUri: createOfflineImagePlaceholderDataUri(m.alt, m.normalizedUrl),
          originalTitle: m.title,
          failed: true,
          sourceUrl: m.normalizedUrl
        });
      }
      const encodedTitle = encodeTokenTitle(tokenId, m.title);
      if (m.kind === "html") {
        const widthAttr = m.fullMatch.match(/\bwidth\s*=\s*(?:"([^"]+)"|'([^']+)'|(\d+))/i);
        const heightAttr = m.fullMatch.match(/\bheight\s*=\s*(?:"([^"]+)"|'([^']+)'|(\d+))/i);
        const sizeParts = [];
        if (widthAttr) sizeParts.push(`width="${escapeHtml(widthAttr[1] ?? widthAttr[2] ?? widthAttr[3])}"`);
        if (heightAttr) sizeParts.push(`height="${escapeHtml(heightAttr[1] ?? heightAttr[2] ?? heightAttr[3])}"`);
        const extra = sizeParts.length ? ` ${sizeParts.join(" ")}` : "";
        markdownForRender += `<img src="${PLACEHOLDER_TRANSPARENT_GIF}" alt="${escapeHtml(m.alt)}" title="${escapeHtml(encodedTitle)}"${extra} />`;
      } else {
        const safeTitle = encodedTitle.replace(/"/g, "&quot;");
        markdownForRender += `![${m.alt}](${PLACEHOLDER_TRANSPARENT_GIF} "${safeTitle}")`;
      }
      lastPos = m.end;
    }
    markdownForRender += bodyMarkdown.slice(lastPos);
    return { markdownForRender, tokenMap, stats };
  }
  /**
   * Phase 2 (Post-Render DOM): Swap placeholder tokens, embed ALL local Vault images as Base64 data URIs,
   * download any residual remote images (e.g. from transcluded ![[notes]]), strip remote <source srcset>,
   * localize SVG <image> and CSS background-image, and optionally downscale oversized raster images.
   */
  async localizeRenderedDom(rootEl, file, metadata, preResult) {
    const stats = {
      localEmbedded: preResult.stats.localEmbedded,
      remoteDownloaded: preResult.stats.remoteDownloaded,
      savedToVault: preResult.stats.savedToVault,
      failedUrls: [...preResult.stats.failedUrls]
    };
    const failedSet = new Set(stats.failedUrls);
    const embedSpans = Array.from(rootEl.querySelectorAll(".internal-embed"));
    for (const span of embedSpans) {
      const existingImg = span.querySelector("img");
      if (existingImg) continue;
      const rawSrc = span.getAttribute("src") || "";
      if (!rawSrc) continue;
      const linkpath = rawSrc.split("#")[0].trim();
      const target = this.app.metadataCache.getFirstLinkpathDest(linkpath, file.path);
      if (target instanceof import_obsidian.TFile && IMAGE_EXTENSIONS.has(target.extension.toLowerCase())) {
        const img = document.createElement("img");
        img.alt = span.getAttribute("alt") || target.basename;
        const w = span.getAttribute("width");
        const h = span.getAttribute("height");
        if (w) img.setAttribute("width", w);
        if (h) img.setAttribute("height", h);
        img.setAttribute("data-onepage-vault-path", target.path);
        span.textContent = "";
        span.appendChild(img);
      }
    }
    for (const sourceEl of Array.from(rootEl.querySelectorAll("picture source"))) {
      sourceEl.remove();
    }
    const imgEls = Array.from(rootEl.querySelectorAll("img"));
    await runWithConcurrency(imgEls, this.settings.imageDownloadConcurrency, async (img) => {
      const rawLazy = img.getAttribute("data-src") || img.getAttribute("data-original") || img.getAttribute("data-actualsrc") || img.getAttribute("data-lazy-src") || "";
      img.removeAttribute("srcset");
      img.removeAttribute("sizes");
      img.removeAttribute("loading");
      img.removeAttribute("decoding");
      img.removeAttribute("data-src");
      img.removeAttribute("data-original");
      img.removeAttribute("data-actualsrc");
      img.removeAttribute("data-lazy-src");
      const titleAttr = img.getAttribute("title") || "";
      const decoded = decodeTokenTitle(titleAttr);
      if (decoded) {
        const entry = preResult.tokenMap.get(decoded.tokenId);
        if (decoded.originalTitle) {
          img.setAttribute("title", decoded.originalTitle);
        } else {
          img.removeAttribute("title");
        }
        if (entry) {
          const finalUri = entry.failed ? entry.dataUri : await this.maybeOptimizeDataUri(entry.dataUri);
          img.src = finalUri;
          if (entry.failed) img.classList.add("onepage-pdf-img-placeholder");
          return;
        }
      }
      const explicitVaultPath = img.getAttribute("data-onepage-vault-path");
      if (explicitVaultPath) {
        img.removeAttribute("data-onepage-vault-path");
        const dataUri = await this.readVaultFileAsDataUri(explicitVaultPath);
        if (dataUri) {
          img.src = await this.maybeOptimizeDataUri(dataUri);
          stats.localEmbedded++;
          return;
        }
      }
      const rawSrc = (img.getAttribute("src") || "").trim();
      const normalizedLazy = normalizeRemoteImageUrl(rawLazy);
      const normalizedRawSrc = normalizeRemoteImageUrl(rawSrc);
      const effectiveSrc = normalizedLazy || rawSrc;
      if (!normalizedLazy && effectiveSrc.startsWith("data:image/")) {
        img.src = await this.maybeOptimizeDataUri(effectiveSrc);
        stats.localEmbedded++;
        return;
      }
      const normalizedRemote = normalizedLazy || normalizedRawSrc;
      if (normalizedRemote) {
        let downloaded = await this.downloadRemoteImage(normalizedRemote, metadata.source);
        if (!downloaded && normalizedLazy && normalizedRawSrc && normalizedRawSrc !== normalizedLazy) {
          downloaded = await this.downloadRemoteImage(normalizedRawSrc, metadata.source);
        }
        if (downloaded) {
          img.src = await this.maybeOptimizeDataUri(downloaded.dataUri);
          stats.remoteDownloaded++;
        } else {
          img.src = createOfflineImagePlaceholderDataUri(img.alt || "", normalizedRemote);
          img.classList.add("onepage-pdf-img-placeholder");
          if (!failedSet.has(normalizedRemote)) {
            failedSet.add(normalizedRemote);
            stats.failedUrls.push(normalizedRemote);
          }
        }
        return;
      }
      const parentEmbedSrc = img.closest(".internal-embed")?.getAttribute("src") || "";
      const localDataUri = await this.resolveLocalImageToDataUri(effectiveSrc, parentEmbedSrc, file);
      if (localDataUri) {
        img.src = await this.maybeOptimizeDataUri(localDataUri);
        stats.localEmbedded++;
      } else if (effectiveSrc) {
        img.src = createOfflineImagePlaceholderDataUri(img.alt || "\u672C\u5730\u56FE\u7247\u7F3A\u5931", effectiveSrc);
        img.classList.add("onepage-pdf-img-placeholder");
      }
    });
    const svgImages = Array.from(rootEl.querySelectorAll("svg image"));
    for (const svgImg of svgImages) {
      const href = svgImg.getAttribute("href") || svgImg.getAttribute("xlink:href") || "";
      const norm = normalizeRemoteImageUrl(href);
      if (!norm) continue;
      const downloaded = await this.downloadRemoteImage(norm, metadata.source);
      const replacement = downloaded ? downloaded.dataUri : createOfflineImagePlaceholderDataUri("SVG\u56FE\u7247", norm);
      if (!downloaded && !failedSet.has(norm)) {
        failedSet.add(norm);
        stats.failedUrls.push(norm);
      } else if (downloaded) {
        stats.remoteDownloaded++;
      }
      svgImg.setAttribute("href", replacement);
      if (svgImg.hasAttribute("xlink:href")) {
        svgImg.setAttribute("xlink:href", replacement);
      }
    }
    const styledEls = Array.from(rootEl.querySelectorAll("[style*='url(']"));
    for (const el of styledEls) {
      const styleAttr = el.getAttribute("style");
      if (!styleAttr) continue;
      const bgRe = /url\(\s*["']?((?:https?:)?\/\/[^"')]+)["']?\s*\)/gi;
      const urls = [];
      let m;
      while ((m = bgRe.exec(styleAttr)) !== null) {
        urls.push(m[1]);
      }
      if (urls.length === 0) continue;
      let nextStyle = styleAttr;
      for (const rawUrl of urls) {
        const norm = normalizeRemoteImageUrl(rawUrl);
        if (!norm) continue;
        const downloaded = await this.downloadRemoteImage(norm, metadata.source);
        if (downloaded) {
          nextStyle = nextStyle.split(rawUrl).join(downloaded.dataUri);
          stats.remoteDownloaded++;
        } else {
          nextStyle = nextStyle.replace(
            new RegExp(`url\\(\\s*["']?${escapeRegExp(rawUrl)}["']?\\s*\\)`, "g"),
            "none"
          );
          if (!failedSet.has(norm)) {
            failedSet.add(norm);
            stats.failedUrls.push(norm);
          }
        }
      }
      el.setAttribute("style", nextStyle);
    }
    await Promise.all(
      imgEls.map((img) => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise((resolve) => {
          const timer = setTimeout(resolve, 4e3);
          const done = () => {
            clearTimeout(timer);
            resolve();
          };
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        });
      })
    );
    return stats;
  }
  async downloadRemoteImage(rawUrl, articleSourceUrl) {
    const normalized = normalizeRemoteImageUrl(rawUrl);
    if (!normalized) return null;
    if (this.remoteCache.has(normalized)) {
      return this.remoteCache.get(normalized) ?? null;
    }
    const referers = buildRefererCandidates(normalized, articleSourceUrl);
    const maxAttempts = Math.max(1, this.settings.imageDownloadRetries + 1);
    const timeoutMs = Math.max(5e3, this.settings.imageDownloadTimeoutSec * 1e3);
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const referer = referers[Math.min(attempt, referers.length - 1)];
      try {
        const headers = {
          "User-Agent": DEFAULT_USER_AGENT,
          Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
          "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8"
        };
        if (referer) {
          headers.Referer = referer;
        }
        const resp = await withTimeout(
          (0, import_obsidian.requestUrl)({
            url: normalized,
            method: "GET",
            headers,
            throw: false
          }),
          timeoutMs,
          `\u4E0B\u8F7D\u56FE\u7247\u8D85\u65F6 (${Math.round(timeoutMs / 1e3)}s)`
        );
        if (resp.status >= 200 && resp.status < 300 && resp.arrayBuffer && resp.arrayBuffer.byteLength > 0) {
          const bytes = new Uint8Array(resp.arrayBuffer);
          const ctHeader = resp.headers?.["content-type"] || resp.headers?.["Content-Type"];
          const mime = detectImageMimeFromBytes(bytes, ctHeader, normalized);
          if (mime) {
            const b64 = Buffer.from(bytes).toString("base64");
            const result = {
              url: normalized,
              mime,
              bytes,
              dataUri: `data:${mime};base64,${b64}`
            };
            this.remoteCache.set(normalized, result);
            return result;
          }
        }
      } catch (err) {
        if (attempt === maxAttempts - 1) {
          console.warn(`[OnePagePDF] \u5728\u7EBF\u56FE\u7247\u4E0B\u8F7D\u5931\u8D25 (${normalized}):`, err);
        }
      }
    }
    this.remoteCache.set(normalized, null);
    return null;
  }
  async readVaultFileAsDataUri(vaultRelPath) {
    const abstract = this.app.vault.getAbstractFileByPath(vaultRelPath);
    if (!(abstract instanceof import_obsidian.TFile)) return null;
    try {
      const arrBuf = await this.app.vault.readBinary(abstract);
      const bytes = new Uint8Array(arrBuf);
      const mime = detectImageMimeFromBytes(bytes, void 0, abstract.path);
      if (!mime) return null;
      return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
    } catch (err) {
      console.warn(`[OnePagePDF] \u8BFB\u53D6\u672C\u5730 Vault \u56FE\u7247\u5931\u8D25 (${vaultRelPath}):`, err);
      return null;
    }
  }
  async resolveLocalImageToDataUri(imgSrc, parentEmbedSrc, sourceFile) {
    if (parentEmbedSrc) {
      const linkpath = parentEmbedSrc.split("#")[0].trim();
      const tfile = this.app.metadataCache.getFirstLinkpathDest(linkpath, sourceFile.path);
      if (tfile instanceof import_obsidian.TFile) {
        const uri = await this.readVaultFileAsDataUri(tfile.path);
        if (uri) return uri;
      }
    }
    if (imgSrc && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(imgSrc)) {
      const cleanRel = safeDecodeUri(imgSrc.split("?")[0].split("#")[0]);
      const tfile = this.app.metadataCache.getFirstLinkpathDest(cleanRel, sourceFile.path);
      if (tfile instanceof import_obsidian.TFile) {
        const uri = await this.readVaultFileAsDataUri(tfile.path);
        if (uri) return uri;
      }
      const noteDir = path2.posix.dirname(sourceFile.path);
      const joined = noteDir === "." ? cleanRel : path2.posix.normalize(path2.posix.join(noteDir, cleanRel));
      const directUri = await this.readVaultFileAsDataUri(joined.replace(/^\.\//, ""));
      if (directUri) return directUri;
    }
    const absPath = decodeLocalFilesystemPath(imgSrc);
    if (absPath && fs.existsSync(absPath)) {
      try {
        const buf = await fs.promises.readFile(absPath);
        const bytes = new Uint8Array(buf);
        const mime = detectImageMimeFromBytes(bytes, void 0, absPath);
        if (!mime) return null;
        return `data:${mime};base64,${buf.toString("base64")}`;
      } catch (err) {
        console.warn(`[OnePagePDF] \u8BFB\u53D6\u78C1\u76D8\u672C\u5730\u56FE\u7247\u5931\u8D25 (${absPath}):`, err);
      }
    }
    return null;
  }
  async maybeOptimizeDataUri(dataUri) {
    if (!this.settings.optimizeLargeImages) return dataUri;
    if (dataUri.startsWith("data:image/svg+xml") || dataUri.startsWith("data:image/gif") || dataUri.length < 6e4) {
      return dataUri;
    }
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("image decode failed"));
        img.src = dataUri;
      });
      const maxW = this.settings.maxImageWidthPx;
      if (img.naturalWidth <= maxW && dataUri.length < 3e5) {
        return dataUri;
      }
      const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
      const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetH = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return dataUri;
      const isPng = dataUri.startsWith("data:image/png");
      if (!isPng) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetW, targetH);
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const outMime = isPng ? "image/png" : "image/jpeg";
      const compressed = canvas.toDataURL(outMime, this.settings.imageJpegQuality);
      return compressed.length < dataUri.length ? compressed : dataUri;
    } catch {
      return dataUri;
    }
  }
};
function decodeLocalFilesystemPath(rawSrc) {
  if (!rawSrc) return null;
  const withoutQuery = rawSrc.split("?")[0].split("#")[0];
  if (/^file:\/\//i.test(withoutQuery)) {
    try {
      const u = new URL(withoutQuery);
      return safeDecodeUri(u.pathname);
    } catch {
      return safeDecodeUri(withoutQuery.replace(/^file:\/\//i, ""));
    }
  }
  const appMatch = withoutQuery.match(/^(?:app|capacitor):\/\/[^/]+(\/.*)$/i);
  if (appMatch) {
    let decoded = safeDecodeUri(appMatch[1]);
    if (/^\/[A-Za-z]:\//.test(decoded)) {
      decoded = decoded.slice(1);
    }
    return decoded;
  }
  if (path2.isAbsolute(withoutQuery)) {
    return safeDecodeUri(withoutQuery);
  }
  return null;
}
function safeDecodeUri(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
function encodeTokenTitle(tokenId, originalTitle) {
  return `onepage-img:${tokenId}|${originalTitle}`;
}
function decodeTokenTitle(raw) {
  if (!raw.startsWith("onepage-img:")) return null;
  const barIdx = raw.indexOf("|");
  if (barIdx === -1) return null;
  return {
    tokenId: raw.slice("onepage-img:".length, barIdx),
    originalTitle: raw.slice(barIdx + 1)
  };
}
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function withTimeout(promise, ms, errMsg) {
  let timer = null;
  return Promise.race([
    promise.finally(() => {
      if (timer !== null) clearTimeout(timer);
    }),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(errMsg)), ms);
    })
  ]);
}

// src/htmlBuilder.ts
var THEME_TOKENS = {
  "safari-light": {
    bg: "#ffffff",
    fg: "#1d1d1f",
    muted: "#6e6e73",
    subtleBg: "#f5f5f7",
    codeBg: "#f6f7f9",
    border: "#e5e5ea",
    link: "#0066cc",
    quoteBorder: "#c7c7cc",
    quoteText: "#48484a",
    markBg: "#fff3a8",
    tableHeaderBg: "#f5f5f7",
    tableZebraBg: "#fafafa",
    cardBg: "#f8f8fa",
    hrColor: "#e5e5ea"
  },
  "warm-paper": {
    bg: "#fbf9f5",
    fg: "#2c2825",
    muted: "#736a60",
    subtleBg: "#f3efe7",
    codeBg: "#f2ede4",
    border: "#e5ddd0",
    link: "#8f4e1b",
    quoteBorder: "#c8b9a6",
    quoteText: "#574e45",
    markBg: "#f9e79f",
    tableHeaderBg: "#f2ede4",
    tableZebraBg: "#f8f5ef",
    cardBg: "#f4efe6",
    hrColor: "#e2d9cb"
  },
  dark: {
    bg: "#161618",
    fg: "#f0f0f3",
    muted: "#98989f",
    subtleBg: "#222226",
    codeBg: "#1e1f24",
    border: "#323238",
    link: "#64b5f6",
    quoteBorder: "#52525b",
    quoteText: "#c4c4cc",
    markBg: "#5c4d14",
    tableHeaderBg: "#222228",
    tableZebraBg: "#1b1b20",
    cardBg: "#1f1f24",
    hrColor: "#2e2e34"
  }
};
function getThemeBackgroundColor(theme) {
  return THEME_TOKENS[theme]?.bg || "#ffffff";
}
function cleanRenderedDomForPdf(bodyEl) {
  const removeSelectors = [
    ".copy-code-button",
    ".edit-block-button",
    ".collapse-indicator",
    ".callout-fold",
    ".frontmatter-container",
    ".metadata-container",
    ".markdown-embed-link",
    "button.clickable-icon",
    "script",
    "noscript",
    "iframe"
  ];
  for (const sel of removeSelectors) {
    for (const el of Array.from(bodyEl.querySelectorAll(sel))) {
      el.remove();
    }
  }
  for (const a of Array.from(bodyEl.querySelectorAll("a.internal-link"))) {
    const span = document.createElement("span");
    span.className = "onepage-internal-link";
    span.innerHTML = a.innerHTML;
    a.replaceWith(span);
  }
  for (const a of Array.from(bodyEl.querySelectorAll("a[href]"))) {
    const href = (a.getAttribute("href") || "").trim();
    if (!/^(?:https?:|mailto:|#)/i.test(href)) {
      a.removeAttribute("href");
    }
  }
  for (const p of Array.from(bodyEl.querySelectorAll("p"))) {
    if (!p.textContent?.trim() && p.children.length === 0) {
      p.remove();
    }
  }
}
function buildArticleHeaderHtml(title, metadata, settings, bodyStartsWithSameH1) {
  const parts = [];
  if (settings.showTitle && title && !bodyStartsWithSameH1) {
    parts.push(`<h1 class="onepage-doc-title">${escapeHtml(title)}</h1>`);
  }
  if (settings.showFrontmatterCard) {
    const metaItems = [];
    if (metadata.author) {
      metaItems.push(`<span class="onepage-meta-item">\u4F5C\u8005\uFF1A${escapeHtml(metadata.author)}</span>`);
    }
    if (metadata.published) {
      metaItems.push(`<span class="onepage-meta-item">\u65E5\u671F\uFF1A${escapeHtml(metadata.published)}</span>`);
    }
    if (metadata.source && /^https?:\/\//i.test(metadata.source)) {
      let label = metadata.source;
      try {
        const u = new URL(metadata.source);
        label = u.hostname.replace(/^www\./, "");
      } catch {
      }
      metaItems.push(
        `<span class="onepage-meta-item">\u6765\u6E90\uFF1A<a class="onepage-source-link" href="${escapeHtml(metadata.source)}">${escapeHtml(label)}</a></span>`
      );
    }
    const tagsHtml = metadata.tags && metadata.tags.length > 0 ? `<div class="onepage-meta-tags">${metadata.tags.slice(0, 8).map((t) => `<span class="onepage-tag">#${escapeHtml(t.replace(/^#/, ""))}</span>`).join("")}</div>` : "";
    const descHtml = metadata.description ? `<p class="onepage-meta-desc">${escapeHtml(metadata.description)}</p>` : "";
    if (metaItems.length > 0 || descHtml || tagsHtml) {
      parts.push(
        `<div class="onepage-meta-card">` + (metaItems.length > 0 ? `<div class="onepage-meta-row">${metaItems.join('<span class="onepage-meta-sep">\xB7</span>')}</div>` : "") + descHtml + tagsHtml + `</div>`
      );
    }
  }
  if (parts.length === 0) return "";
  return `<header class="onepage-doc-header">${parts.join("\n")}</header>`;
}
function bodyStartsWithMatchingHeading(bodyEl, expectedTitle) {
  const firstEl = bodyEl.firstElementChild;
  if (!firstEl || firstEl.tagName.toLowerCase() !== "h1") return false;
  const normalize = (s) => s.replace(/\s+/g, "").toLowerCase();
  return normalize(firstEl.textContent || "") === normalize(expectedTitle);
}
function buildStandaloneHtml(options) {
  const { title, metadata, renderedBodyHtml, bodyStartsWithSameH1, settings } = options;
  const widthPx = resolveEffectiveWidth(settings);
  const isCompact = widthPx <= 480;
  const padX = Math.min(settings.paddingX, Math.floor(widthPx * 0.2));
  const padY = settings.paddingY;
  const fontSize = settings.fontSizePx;
  const lineHeight = settings.lineHeight;
  const t = THEME_TOKENS[settings.theme] || THEME_TOKENS["safari-light"];
  const headerHtml = buildArticleHeaderHtml(title, metadata, settings, bodyStartsWithSameH1);
  const h1Size = isCompact ? Math.round(fontSize * 1.48) : Math.round(fontSize * 1.65);
  const h2Size = isCompact ? Math.round(fontSize * 1.26) : Math.round(fontSize * 1.35);
  const h3Size = isCompact ? Math.round(fontSize * 1.12) : Math.round(fontSize * 1.18);
  const codeFontSize = Math.max(12, Math.round(fontSize * 0.86));
  const css = `
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: ${t.bg};
      color: ${t.fg};
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      text-rendering: optimizeLegibility;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    #onepage-viewport {
      width: ${widthPx}px;
      margin: 0;
      padding: 0;
      background: ${t.bg};
    }
    #onepage-scaler {
      width: ${widthPx}px;
      background: ${t.bg};
    }
    .onepage-pdf-page {
      width: ${widthPx}px;
      padding: ${padY}px ${padX}px ${padY + 8}px;
      background: ${t.bg};
      color: ${t.fg};
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif;
      font-size: ${fontSize}px;
      line-height: ${lineHeight};
      word-wrap: break-word;
      overflow-wrap: break-word;
    }

    /* Header & Frontmatter Card */
    .onepage-doc-header {
      margin-bottom: ${isCompact ? 20 : 26}px;
    }
    .onepage-doc-title {
      font-size: ${h1Size}px;
      font-weight: 700;
      line-height: 1.32;
      letter-spacing: -0.015em;
      margin: 0 0 14px;
      color: ${t.fg};
    }
    .onepage-meta-card {
      background: ${t.cardBg};
      border: 1px solid ${t.border};
      border-radius: 10px;
      padding: ${isCompact ? "10px 12px" : "12px 16px"};
      font-size: ${Math.max(12, fontSize - 3)}px;
      line-height: 1.55;
      color: ${t.muted};
    }
    .onepage-meta-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 6px;
    }
    .onepage-meta-sep {
      opacity: 0.55;
    }
    .onepage-source-link {
      color: ${t.link};
      text-decoration: none;
    }
    .onepage-meta-desc {
      margin: 8px 0 0;
      padding-top: 8px;
      border-top: 1px solid ${t.border};
      color: ${t.quoteText};
      font-size: ${Math.max(12, fontSize - 2.5)}px;
    }
    .onepage-meta-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .onepage-tag {
      display: inline-block;
      padding: 1px 7px;
      border-radius: 999px;
      background: ${t.subtleBg};
      border: 1px solid ${t.border};
      color: ${t.muted};
      font-size: ${Math.max(11, fontSize - 4)}px;
    }

    /* Headings */
    .onepage-body h1,
    .onepage-body h2,
    .onepage-body h3,
    .onepage-body h4,
    .onepage-body h5,
    .onepage-body h6 {
      color: ${t.fg};
      font-weight: 700;
      line-height: 1.35;
      margin: 1.5em 0 0.65em;
      letter-spacing: -0.01em;
    }
    .onepage-body > :first-child { margin-top: 0; }
    .onepage-body h1 { font-size: ${h1Size}px; }
    .onepage-body h2 {
      font-size: ${h2Size}px;
      padding-bottom: 0.28em;
      border-bottom: 1px solid ${t.border};
    }
    .onepage-body h3 { font-size: ${h3Size}px; }
    .onepage-body h4 { font-size: ${Math.round(fontSize * 1.06)}px; }
    .onepage-body h5, .onepage-body h6 { font-size: ${fontSize}px; color: ${t.muted}; }

    /* Paragraphs & inline text */
    .onepage-body p {
      margin: 0 0 1em;
      text-align: left;
    }
    .onepage-body strong, .onepage-body b { font-weight: 600; color: ${t.fg}; }
    .onepage-body a {
      color: ${t.link};
      text-decoration: underline;
      text-decoration-thickness: 1px;
      text-underline-offset: 2px;
      word-break: break-word;
    }
    .onepage-internal-link {
      color: ${t.link};
      font-weight: 500;
    }
    .onepage-body mark {
      background: ${t.markBg};
      color: inherit;
      padding: 1px 4px;
      border-radius: 3px;
    }
    .onepage-body hr {
      border: 0;
      border-top: 1px solid ${t.hrColor};
      margin: 24px 0;
    }

    /* Lists & Task Lists */
    .onepage-body ul, .onepage-body ol {
      margin: 0 0 1em;
      padding-left: ${isCompact ? "1.35em" : "1.6em"};
    }
    .onepage-body li {
      margin: 0.35em 0;
    }
    .onepage-body li > p {
      margin: 0.25em 0;
    }
    .onepage-body ul.contains-task-list {
      list-style: none;
      padding-left: 0.2em;
    }
    .onepage-body input[type="checkbox"].task-list-item-checkbox {
      margin-right: 7px;
      vertical-align: middle;
      accent-color: ${t.link};
    }

    /* Images & Figures */
    .onepage-body img {
      display: block;
      max-width: 100%;
      height: auto;
      margin: 16px auto;
      border-radius: 8px;
    }
    .onepage-body p > img:only-child {
      margin: 16px auto;
    }
    .onepage-body .internal-embed.image-embed,
    .onepage-body .internal-embed.media-embed {
      display: block;
      margin: 14px 0;
    }
    .onepage-body figure {
      margin: 18px 0;
      text-align: center;
    }
    .onepage-body figcaption {
      font-size: ${Math.max(12, fontSize - 3)}px;
      color: ${t.muted};
      margin-top: 6px;
      line-height: 1.5;
    }
    .onepage-pdf-img-placeholder {
      border-radius: 8px;
      max-width: 100%;
    }

    /* Blockquotes */
    .onepage-body blockquote {
      margin: 16px 0;
      padding: 8px 16px;
      border-left: 3.5px solid ${t.quoteBorder};
      background: ${t.subtleBg};
      border-radius: 0 8px 8px 0;
      color: ${t.quoteText};
    }
    .onepage-body blockquote > :first-child { margin-top: 0; }
    .onepage-body blockquote > :last-child { margin-bottom: 0; }

    /* Obsidian Callouts */
    .onepage-body .callout {
      margin: 16px 0;
      padding: 12px 15px;
      border-radius: 10px;
      border-left: 4px solid #3b82f6;
      background: ${settings.theme === "dark" ? "rgba(59, 130, 246, 0.14)" : "rgba(59, 130, 246, 0.08)"};
    }
    .onepage-body .callout[data-callout="tip"],
    .onepage-body .callout[data-callout="hint"],
    .onepage-body .callout[data-callout="important"] {
      border-left-color: #14b8a6;
      background: ${settings.theme === "dark" ? "rgba(20, 184, 166, 0.14)" : "rgba(20, 184, 166, 0.08)"};
    }
    .onepage-body .callout[data-callout="success"],
    .onepage-body .callout[data-callout="check"],
    .onepage-body .callout[data-callout="done"] {
      border-left-color: #22c55e;
      background: ${settings.theme === "dark" ? "rgba(34, 197, 94, 0.14)" : "rgba(34, 197, 94, 0.08)"};
    }
    .onepage-body .callout[data-callout="warning"],
    .onepage-body .callout[data-callout="caution"],
    .onepage-body .callout[data-callout="attention"],
    .onepage-body .callout[data-callout="question"],
    .onepage-body .callout[data-callout="faq"] {
      border-left-color: #f59e0b;
      background: ${settings.theme === "dark" ? "rgba(245, 158, 11, 0.14)" : "rgba(245, 158, 11, 0.09)"};
    }
    .onepage-body .callout[data-callout="danger"],
    .onepage-body .callout[data-callout="error"],
    .onepage-body .callout[data-callout="failure"],
    .onepage-body .callout[data-callout="bug"] {
      border-left-color: #ef4444;
      background: ${settings.theme === "dark" ? "rgba(239, 68, 68, 0.14)" : "rgba(239, 68, 68, 0.08)"};
    }
    .onepage-body .callout[data-callout="example"] {
      border-left-color: #8b5cf6;
      background: ${settings.theme === "dark" ? "rgba(139, 92, 246, 0.14)" : "rgba(139, 92, 246, 0.08)"};
    }
    .onepage-body .callout[data-callout="quote"],
    .onepage-body .callout[data-callout="cite"] {
      border-left-color: ${t.quoteBorder};
      background: ${t.subtleBg};
    }
    .onepage-body .callout-title {
      display: flex;
      align-items: center;
      gap: 7px;
      font-weight: 600;
      margin-bottom: 6px;
      color: ${t.fg};
    }
    .onepage-body .callout-icon {
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
    }
    .onepage-body .callout-icon svg {
      width: 16px;
      height: 16px;
    }
    .onepage-body .callout-content > :first-child { margin-top: 0; }
    .onepage-body .callout-content > :last-child { margin-bottom: 0; }

    /* Code & Syntax Highlighting */
    .onepage-body code {
      font-family: ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace;
      font-size: ${codeFontSize}px;
      background: ${t.codeBg};
      padding: 2px 5px;
      border-radius: 5px;
      word-break: break-word;
    }
    .onepage-body pre {
      margin: 16px 0;
      padding: ${isCompact ? "12px 13px" : "14px 16px"};
      background: ${t.codeBg};
      border: 1px solid ${t.border};
      border-radius: 10px;
      white-space: pre-wrap;
      word-break: break-word;
      overflow-x: visible;
      line-height: 1.6;
    }
    .onepage-body pre code {
      background: transparent;
      padding: 0;
      border-radius: 0;
      font-size: ${codeFontSize}px;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .token.comment, .token.prolog, .token.doctype, .token.cdata { color: #708090; font-style: italic; }
    .token.punctuation { color: ${settings.theme === "dark" ? "#a1a1aa" : "#5c6370"}; }
    .token.property, .token.tag, .token.boolean, .token.number, .token.constant, .token.symbol { color: ${settings.theme === "dark" ? "#f472b6" : "#b42318"}; }
    .token.selector, .token.attr-name, .token.string, .token.char, .token.builtin { color: ${settings.theme === "dark" ? "#86efac" : "#16794b"}; }
    .token.operator, .token.entity, .token.url { color: ${settings.theme === "dark" ? "#93c5fd" : "#9a6700"}; }
    .token.atrule, .token.attr-value, .token.keyword { color: ${settings.theme === "dark" ? "#c084fc" : "#7c3aed"}; }
    .token.function, .token.class-name { color: ${settings.theme === "dark" ? "#60a5fa" : "#0550ae"}; }

    /* Tables */
    .onepage-body table {
      width: 100%;
      border-collapse: collapse;
      margin: 16px 0;
      font-size: ${Math.max(12, fontSize - 2)}px;
      line-height: 1.55;
      table-layout: auto;
    }
    .onepage-body th, .onepage-body td {
      border: 1px solid ${t.border};
      padding: ${isCompact ? "6px 8px" : "8px 11px"};
      text-align: left;
      vertical-align: top;
      word-break: break-word;
      overflow-wrap: anywhere;
    }
    .onepage-body th {
      background: ${t.tableHeaderBg};
      font-weight: 600;
    }
    .onepage-body tbody tr:nth-child(even) {
      background: ${t.tableZebraBg};
    }

    /* MathJax & Mermaid & Embedded Notes */
    .onepage-body mjx-container {
      max-width: 100%;
      overflow-x: visible;
    }
    .onepage-body mjx-container svg {
      max-width: 100%;
      height: auto;
    }
    .onepage-body .mermaid {
      text-align: center;
      margin: 16px 0;
    }
    .onepage-body .mermaid svg {
      max-width: 100%;
      height: auto;
    }
    .onepage-body .markdown-embed {
      border-left: 3px solid ${t.border};
      padding-left: 14px;
      margin: 14px 0;
    }

    /* Footnotes */
    .onepage-body .footnotes {
      margin-top: 28px;
      padding-top: 14px;
      border-top: 1px solid ${t.border};
      font-size: ${Math.max(12, fontSize - 2.5)}px;
      color: ${t.muted};
    }
  `;
  const { html: safeBodyHtml, neutralizedUrls: residualUrls } = neutralizeOnlineImagesInHtml(renderedBodyHtml);
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=${widthPx}, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>${css}</style>
</head>
<body>
  <div id="onepage-viewport">
    <div id="onepage-scaler">
      <article class="onepage-pdf-page">
        ${headerHtml}
        <div class="onepage-body">${safeBodyHtml}</div>
      </article>
    </div>
  </div>
</body>
</html>`;
  return { html, strippedResidualOnlineUrls: residualUrls };
}

// src/pdfEngine.ts
var fs2 = __toESM(require("fs"));
var os = __toESM(require("os"));
var path3 = __toESM(require("path"));
var crypto2 = __toESM(require("crypto"));
var import_url = require("url");
function resolveElectronApis() {
  let electronMod = null;
  try {
    electronMod = window.electron || window.require?.("electron") || require("electron");
  } catch {
    electronMod = null;
  }
  let remote = electronMod?.remote;
  if (!remote) {
    try {
      remote = window.require?.("@electron/remote") || require("@electron/remote");
    } catch {
      remote = null;
    }
  }
  const shell = remote?.shell || electronMod?.shell || null;
  const dialog = remote?.dialog || electronMod?.dialog || null;
  return { remote, shell, dialog };
}
var MEASURE_HEIGHT_SCRIPT = `
(async () => {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready.catch(() => {});
  }
  const imgs = Array.from(document.images || []);
  await Promise.all(imgs.map((img) => {
    if (img.complete) {
      return typeof img.decode === "function" ? img.decode().catch(() => {}) : Promise.resolve();
    }
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, 4000);
      const done = () => { clearTimeout(timer); resolve(); };
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
    });
  }));
  void document.body.offsetHeight;
  await Promise.race([
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    new Promise((r) => setTimeout(r, 120)),
  ]);
  const page = document.querySelector(".onepage-pdf-page");
  const h = page
    ? Math.max(page.scrollHeight || 0, Math.ceil(page.getBoundingClientRect().height || 0))
    : Math.max(document.body.scrollHeight || 0, document.documentElement.scrollHeight || 0);
  return { height: Math.ceil(h) };
})();
`;
function buildApplyLayoutScript(plan) {
  const dynamicCss = plan.mode === "smart-split" ? `
        @page { size: ${plan.pageWidthPx}px ${plan.pageHeightPx}px; margin: 0; }
        html, body { width: ${plan.pageWidthPx}px; margin: 0; padding: 0; overflow: visible !important; }
        .onepage-body img,
        .onepage-body figure,
        .onepage-body pre,
        .onepage-body blockquote,
        .onepage-body table,
        .onepage-body tr,
        .onepage-body .callout,
        .onepage-body .mermaid,
        .onepage-body mjx-container {
          break-inside: avoid;
          page-break-inside: avoid;
        }
        .onepage-body h1,
        .onepage-body h2,
        .onepage-body h3,
        .onepage-body h4 {
          break-after: avoid;
          page-break-after: avoid;
        }
      ` : plan.mode === "auto-scale" ? `
        @page { size: ${plan.pageWidthPx}px ${plan.pageHeightPx}px; margin: 0; }
        html, body {
          width: ${plan.pageWidthPx}px !important;
          height: ${plan.pageHeightPx}px !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: hidden !important;
        }
        #onepage-viewport {
          width: ${plan.pageWidthPx}px !important;
          height: ${plan.pageHeightPx}px !important;
          overflow: hidden !important;
        }
        #onepage-scaler {
          width: ${plan.layoutWidthPx}px !important;
          transform: scale(${plan.scale});
          transform-origin: top left;
        }
      ` : `
        @page { size: ${plan.pageWidthPx}px ${plan.pageHeightPx}px; margin: 0; }
        html, body {
          width: ${plan.pageWidthPx}px !important;
          height: ${plan.pageHeightPx}px !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: hidden !important;
        }
        #onepage-viewport {
          width: ${plan.pageWidthPx}px !important;
          height: ${plan.pageHeightPx}px !important;
          overflow: hidden !important;
        }
      `;
  return `
(async () => {
  let styleEl = document.getElementById("onepage-dynamic-page");
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "onepage-dynamic-page";
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = ${JSON.stringify(dynamicCss)};
  void document.body.offsetHeight;
  await Promise.race([
    new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    new Promise((r) => setTimeout(r, 120)),
  ]);
  return true;
})();
`;
}
async function writePdfAtomically(outputPath, pdfData) {
  const dir = path3.dirname(outputPath);
  await fs2.promises.mkdir(dir, { recursive: true });
  const tmpPath = path3.join(dir, `.onepage_tmp_${process.pid}_${crypto2.randomBytes(4).toString("hex")}.pdf`);
  try {
    await fs2.promises.writeFile(tmpPath, pdfData);
    await fs2.promises.rename(tmpPath, outputPath);
  } catch (err) {
    try {
      await fs2.promises.unlink(tmpPath);
    } catch {
    }
    await fs2.promises.writeFile(outputPath, pdfData);
  }
}
async function callPrintToPdf(target, plan) {
  const baseOptions = {
    printBackground: true,
    preferCSSPageSize: true,
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    pageSize: {
      width: plan.pageWidthIn,
      height: plan.pageHeightIn
    },
    scale: 1
  };
  let raw;
  try {
    raw = await target.printToPDF({
      ...baseOptions,
      generateDocumentOutline: true
    });
  } catch {
    raw = await target.printToPDF(baseOptions);
  }
  const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
  if (!isValidPdfBuffer(buf)) {
    throw new Error("Electron printToPDF \u8FD4\u56DE\u4E86\u65E0\u6548\u6216\u7A7A\u7684 PDF \u6570\u636E");
  }
  return buf;
}
async function renderHtmlToSinglePagePdf(options) {
  const { html, outputPath, settings } = options;
  const layoutWidthPx = resolveEffectiveWidth(settings);
  const bgColor = getThemeBackgroundColor(settings.theme);
  const timeoutMs = Math.max(15e3, settings.exportTimeoutSec * 1e3);
  const tmpHtmlPath = path3.join(
    os.tmpdir(),
    `onepage-pdf-${Date.now()}-${crypto2.randomBytes(6).toString("hex")}.html`
  );
  await fs2.promises.writeFile(tmpHtmlPath, html, "utf8");
  try {
    const { remote } = resolveElectronApis();
    const BrowserWindowCtor = remote?.BrowserWindow;
    if (typeof BrowserWindowCtor === "function") {
      try {
        return await renderWithBrowserWindow({
          BrowserWindowCtor,
          tmpHtmlPath,
          outputPath,
          layoutWidthPx,
          bgColor,
          strategy: settings.longNoteStrategy,
          timeoutMs
        });
      } catch (bwErr) {
        console.warn("[OnePagePDF] BrowserWindow \u5F15\u64CE\u5931\u8D25\uFF0C\u5C1D\u8BD5\u964D\u7EA7\u5230 Webview \u5F15\u64CE:", bwErr);
      }
    }
    return await renderWithWebview({
      tmpHtmlPath,
      outputPath,
      layoutWidthPx,
      strategy: settings.longNoteStrategy,
      timeoutMs
    });
  } finally {
    await fs2.promises.unlink(tmpHtmlPath).catch(() => {
    });
  }
}
async function renderWithBrowserWindow(params) {
  const { BrowserWindowCtor, tmpHtmlPath, outputPath, layoutWidthPx, bgColor, strategy, timeoutMs } = params;
  const win = new BrowserWindowCtor({
    show: false,
    width: layoutWidthPx,
    height: 900,
    frame: false,
    useContentSize: true,
    backgroundColor: bgColor,
    webPreferences: {
      javascript: true,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      backgroundThrottling: false
    }
  });
  const destroyWin = () => {
    try {
      if (!win.isDestroyed()) win.destroy();
    } catch {
    }
  };
  try {
    return await withTimeout2(
      (async () => {
        await win.loadFile(tmpHtmlPath);
        const measured = await win.webContents.executeJavaScript(MEASURE_HEIGHT_SCRIPT);
        const plan = computeSinglePageLayout(layoutWidthPx, measured?.height || 900, strategy);
        await win.webContents.executeJavaScript(buildApplyLayoutScript(plan));
        const pdfBuffer = await callPrintToPdf(win.webContents, plan);
        await writePdfAtomically(outputPath, pdfBuffer);
        return {
          outputPath,
          layoutPlan: plan,
          engineUsed: "browser-window"
        };
      })(),
      timeoutMs,
      `\u5355\u9875 PDF \u6E32\u67D3\u8D85\u65F6 (${Math.round(timeoutMs / 1e3)}s)`,
      destroyWin
    );
  } finally {
    destroyWin();
  }
}
async function renderWithWebview(params) {
  const { tmpHtmlPath, outputPath, layoutWidthPx, strategy, timeoutMs } = params;
  const webview = document.createElement("webview");
  webview.style.cssText = `position:fixed;left:-99999px;top:0;width:${layoutWidthPx}px;height:900px;opacity:0;pointer-events:none;`;
  webview.setAttribute("webpreferences", "javascript=yes,contextIsolation=yes,backgroundThrottling=no");
  webview.setAttribute("src", (0, import_url.pathToFileURL)(tmpHtmlPath).toString());
  document.body.appendChild(webview);
  const removeWebview = () => {
    try {
      webview.remove();
    } catch {
    }
  };
  try {
    return await withTimeout2(
      (async () => {
        await new Promise((resolve, reject) => {
          const onReady = () => {
            cleanup();
            resolve();
          };
          const onFail = (ev) => {
            cleanup();
            reject(new Error(`Webview \u52A0\u8F7D\u5931\u8D25: ${ev?.errorDescription || "unknown"}`));
          };
          const cleanup = () => {
            webview.removeEventListener("dom-ready", onReady);
            webview.removeEventListener("did-fail-load", onFail);
          };
          webview.addEventListener("dom-ready", onReady);
          webview.addEventListener("did-fail-load", onFail);
        });
        if (typeof webview.printToPDF !== "function") {
          throw new Error("\u5F53\u524D Electron \u73AF\u5883\u65E2\u4E0D\u652F\u6301 remote.BrowserWindow \u4E5F\u4E0D\u652F\u6301 webview.printToPDF");
        }
        const measured = await webview.executeJavaScript(MEASURE_HEIGHT_SCRIPT);
        const plan = computeSinglePageLayout(layoutWidthPx, measured?.height || 900, strategy);
        await webview.executeJavaScript(buildApplyLayoutScript(plan));
        const pdfBuffer = await callPrintToPdf(webview, plan);
        await writePdfAtomically(outputPath, pdfBuffer);
        return {
          outputPath,
          layoutPlan: plan,
          engineUsed: "webview"
        };
      })(),
      timeoutMs,
      `\u5355\u9875 PDF \u6E32\u67D3\u8D85\u65F6 (${Math.round(timeoutMs / 1e3)}s)`,
      removeWebview
    );
  } finally {
    removeWebview();
  }
}
async function printHtmlViaDialog(html, layoutWidthPx, strategy) {
  const iframe = document.createElement("iframe");
  iframe.style.cssText = `position:fixed;left:-99999px;top:0;width:${layoutWidthPx}px;height:900px;border:0;`;
  document.body.appendChild(iframe);
  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    iframe.remove();
    throw new Error("\u65E0\u6CD5\u521B\u5EFA\u6253\u5370\u9884\u89C8 iframe");
  }
  try {
    doc.open();
    doc.write(html);
    doc.close();
    const imgs = Array.from(doc.images || []);
    await Promise.all(
      imgs.map(
        (img) => img.complete ? Promise.resolve() : new Promise((r) => {
          const t = setTimeout(r, 4e3);
          img.onload = img.onerror = () => {
            clearTimeout(t);
            r();
          };
        })
      )
    );
    await Promise.race([
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      new Promise((r) => setTimeout(r, 120))
    ]);
    const pageEl = doc.querySelector(".onepage-pdf-page");
    const rawHeight = pageEl ? Math.ceil(Math.max(pageEl.scrollHeight || 0, pageEl.getBoundingClientRect().height || 0)) : Math.ceil(doc.documentElement.scrollHeight || 900);
    const plan = computeSinglePageLayout(layoutWidthPx, rawHeight, strategy);
    const styleEl = doc.createElement("style");
    styleEl.textContent = plan.mode === "auto-scale" ? `@page { size: ${plan.pageWidthPx}px ${plan.pageHeightPx}px; margin: 0; }
         html, body, #onepage-viewport { width: ${plan.pageWidthPx}px; height: ${plan.pageHeightPx}px; overflow: hidden; }
         #onepage-scaler { width: ${plan.layoutWidthPx}px; transform: scale(${plan.scale}); transform-origin: top left; }` : `@page { size: ${plan.pageWidthPx}px ${plan.pageHeightPx}px; margin: 0; }`;
    doc.head.appendChild(styleEl);
    await Promise.race([
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      new Promise((r) => setTimeout(r, 120))
    ]);
    win.focus();
    win.print();
    setTimeout(() => iframe.remove(), 6e4);
    return plan;
  } catch (err) {
    iframe.remove();
    throw err;
  }
}
function withTimeout2(promise, ms, errMsg, onTimeout) {
  let timer = null;
  return Promise.race([
    promise.finally(() => {
      if (timer !== null) clearTimeout(timer);
    }),
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        if (onTimeout) {
          try {
            onTimeout();
          } catch {
          }
        }
        reject(new Error(errMsg));
      }, ms);
    })
  ]);
}

// src/pickerModals.ts
var import_obsidian2 = require("obsidian");
var path4 = __toESM(require("path"));
var MAX_RENDERED_FILE_ROWS = 300;
var FolderPickerModal = class extends import_obsidian2.Modal {
  plugin;
  selectedPaths;
  onConfirm;
  query = "";
  listEl = null;
  confirmBtn = null;
  allFolders = [];
  constructor(app, plugin, initialSelectedPaths, onConfirm) {
    super(app);
    this.plugin = plugin;
    this.selectedPaths = new Set(initialSelectedPaths);
    this.onConfirm = onConfirm;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass("onepage-pdf-modal");
    contentEl.createEl("h3", { text: "\u9009\u62E9\u8981\u6279\u91CF\u5BFC\u51FA\u7684\u6587\u4EF6\u5939\uFF08\u53EF\u591A\u9009\uFF09", cls: "onepage-pdf-modal-title" });
    this.allFolders = this.plugin.getAllVaultFolders().map((folder) => {
      const mdCount = this.plugin.collectMarkdownFilesFromFolder(folder).length;
      return {
        folder,
        path: folder.path,
        label: folder.path === "" ? "/\uFF08\u5E93\u6839\u76EE\u5F55\uFF09" : folder.path,
        mdCount
      };
    }).sort((a, b) => a.path.localeCompare(b.path, "zh-CN"));
    const toolbar = contentEl.createDiv({ cls: "onepage-pdf-picker-toolbar" });
    const searchInput = toolbar.createEl("input", {
      type: "search",
      placeholder: "\u641C\u7D22\u6587\u4EF6\u5939\u8DEF\u5F84\u2026",
      cls: "onepage-pdf-search-input"
    });
    searchInput.addEventListener("input", () => {
      this.query = searchInput.value.trim().toLowerCase();
      this.renderList();
    });
    const selectAllBtn = toolbar.createEl("button", { text: "\u5168\u9009\u5F53\u524D", cls: "onepage-pdf-btn" });
    selectAllBtn.addEventListener("click", () => {
      for (const item of this.getFilteredFolders()) {
        if (item.mdCount > 0) this.selectedPaths.add(item.path);
      }
      this.renderList();
    });
    const clearBtn = toolbar.createEl("button", { text: "\u6E05\u7A7A", cls: "onepage-pdf-btn" });
    clearBtn.addEventListener("click", () => {
      this.selectedPaths.clear();
      this.renderList();
    });
    this.listEl = contentEl.createDiv({ cls: "onepage-pdf-picker-list" });
    this.renderList();
    const footer = contentEl.createDiv({ cls: "onepage-pdf-modal-footer" });
    const cancelBtn = footer.createEl("button", { text: "\u53D6\u6D88", cls: "onepage-pdf-btn" });
    cancelBtn.addEventListener("click", () => this.close());
    this.confirmBtn = footer.createEl("button", { text: "\u786E\u8BA4", cls: "mod-cta onepage-pdf-btn" });
    this.confirmBtn.addEventListener("click", async () => {
      const result = Array.from(this.selectedPaths);
      this.close();
      await this.onConfirm(result);
    });
    this.updateConfirmText();
    searchInput.focus();
  }
  getFilteredFolders() {
    if (!this.query) return this.allFolders;
    return this.allFolders.filter((f) => f.label.toLowerCase().includes(this.query));
  }
  updateConfirmText() {
    if (this.confirmBtn) {
      this.confirmBtn.setText(`\u786E\u8BA4\u9009\u62E9 (${this.selectedPaths.size} \u4E2A\u6587\u4EF6\u5939)`);
    }
  }
  renderList() {
    if (!this.listEl) return;
    this.listEl.empty();
    const filtered = this.getFilteredFolders();
    if (filtered.length === 0) {
      this.listEl.createDiv({ text: "\u6CA1\u6709\u5339\u914D\u7684\u6587\u4EF6\u5939", cls: "onepage-pdf-empty-hint" });
      this.updateConfirmText();
      return;
    }
    for (const item of filtered) {
      const row = this.listEl.createEl("label", { cls: "onepage-pdf-picker-row" });
      const cb = row.createEl("input", { type: "checkbox" });
      cb.checked = this.selectedPaths.has(item.path);
      cb.addEventListener("change", () => {
        if (cb.checked) this.selectedPaths.add(item.path);
        else this.selectedPaths.delete(item.path);
        this.updateConfirmText();
      });
      const nameSpan = row.createSpan({ text: `\u{1F4C1} ${item.label}`, cls: "onepage-pdf-picker-name" });
      nameSpan.title = item.label;
      row.createSpan({ text: `${item.mdCount} \u7BC7`, cls: "onepage-pdf-badge" });
    }
    this.updateConfirmText();
  }
  onClose() {
    this.contentEl.empty();
  }
};
var FilePickerModal = class extends import_obsidian2.Modal {
  plugin;
  selectedPaths;
  onConfirm;
  query = "";
  folderFilter = "__ALL__";
  sortMode = "mtime";
  listEl = null;
  hintEl = null;
  confirmBtn = null;
  allFiles = [];
  constructor(app, plugin, initialSelectedPaths, onConfirm) {
    super(app);
    this.plugin = plugin;
    this.selectedPaths = new Set(initialSelectedPaths);
    this.onConfirm = onConfirm;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass("onepage-pdf-modal");
    contentEl.createEl("h3", { text: "\u9009\u62E9\u8981\u6279\u91CF\u5BFC\u51FA\u7684 Markdown \u7B14\u8BB0\uFF08\u53EF\u591A\u9009\uFF09", cls: "onepage-pdf-modal-title" });
    this.allFiles = this.app.vault.getMarkdownFiles();
    const toolbar = contentEl.createDiv({ cls: "onepage-pdf-picker-toolbar" });
    const searchInput = toolbar.createEl("input", {
      type: "search",
      placeholder: "\u641C\u7D22\u7B14\u8BB0\u6587\u4EF6\u540D\u6216\u8DEF\u5F84\u2026",
      cls: "onepage-pdf-search-input"
    });
    searchInput.addEventListener("input", () => {
      this.query = searchInput.value.trim().toLowerCase();
      this.renderList();
    });
    const folderSelect = toolbar.createEl("select", { cls: "dropdown onepage-pdf-select" });
    folderSelect.createEl("option", { value: "__ALL__", text: "\u5168\u90E8\u6587\u4EF6\u5939" });
    const folders = this.plugin.getAllVaultFolders().map((f) => f.path).sort((a, b) => a.localeCompare(b, "zh-CN"));
    for (const fp of folders) {
      folderSelect.createEl("option", { value: fp, text: fp === "" ? "/\uFF08\u6839\u76EE\u5F55\uFF09" : fp });
    }
    folderSelect.addEventListener("change", () => {
      this.folderFilter = folderSelect.value;
      this.renderList();
    });
    const sortSelect = toolbar.createEl("select", { cls: "dropdown onepage-pdf-select" });
    sortSelect.createEl("option", { value: "mtime", text: "\u6309\u6700\u8FD1\u4FEE\u6539" });
    sortSelect.createEl("option", { value: "path", text: "\u6309\u8DEF\u5F84\u6392\u5E8F" });
    sortSelect.addEventListener("change", () => {
      this.sortMode = sortSelect.value === "path" ? "path" : "mtime";
      this.renderList();
    });
    const subBar = contentEl.createDiv({ cls: "onepage-pdf-picker-subbar" });
    const selectAllBtn = subBar.createEl("button", { text: "\u5168\u9009\u5F53\u524D\u7B5B\u9009", cls: "onepage-pdf-btn" });
    selectAllBtn.addEventListener("click", () => {
      for (const f of this.getFilteredFiles()) {
        this.selectedPaths.add(f.path);
      }
      this.renderList();
    });
    const invertBtn = subBar.createEl("button", { text: "\u53CD\u9009", cls: "onepage-pdf-btn" });
    invertBtn.addEventListener("click", () => {
      for (const f of this.getFilteredFiles()) {
        if (this.selectedPaths.has(f.path)) this.selectedPaths.delete(f.path);
        else this.selectedPaths.add(f.path);
      }
      this.renderList();
    });
    const clearBtn = subBar.createEl("button", { text: "\u6E05\u7A7A\u9009\u62E9", cls: "onepage-pdf-btn" });
    clearBtn.addEventListener("click", () => {
      this.selectedPaths.clear();
      this.renderList();
    });
    this.hintEl = subBar.createSpan({ cls: "onepage-pdf-subtle-hint" });
    this.listEl = contentEl.createDiv({ cls: "onepage-pdf-picker-list" });
    this.renderList();
    const footer = contentEl.createDiv({ cls: "onepage-pdf-modal-footer" });
    const cancelBtn = footer.createEl("button", { text: "\u53D6\u6D88", cls: "onepage-pdf-btn" });
    cancelBtn.addEventListener("click", () => this.close());
    this.confirmBtn = footer.createEl("button", { text: "\u786E\u8BA4", cls: "mod-cta onepage-pdf-btn" });
    this.confirmBtn.addEventListener("click", async () => {
      const result = Array.from(this.selectedPaths);
      this.close();
      await this.onConfirm(result);
    });
    this.updateConfirmText();
    searchInput.focus();
  }
  getFilteredFiles() {
    let files = this.allFiles.filter((f) => {
      if (this.folderFilter !== "__ALL__") {
        const parentPath = f.parent?.path || "";
        if (this.folderFilter === "") {
          if (parentPath !== "") return false;
        } else if (parentPath !== this.folderFilter && !parentPath.startsWith(`${this.folderFilter}/`)) {
          return false;
        }
      }
      if (this.query) {
        return f.path.toLowerCase().includes(this.query) || f.basename.toLowerCase().includes(this.query);
      }
      return true;
    });
    if (this.sortMode === "mtime") {
      files = [...files].sort((a, b) => b.stat.mtime - a.stat.mtime);
    } else {
      files = [...files].sort((a, b) => a.path.localeCompare(b.path, "zh-CN"));
    }
    return files;
  }
  updateConfirmText() {
    if (this.confirmBtn) {
      this.confirmBtn.setText(`\u786E\u8BA4\u9009\u62E9 (${this.selectedPaths.size} \u7BC7\u7B14\u8BB0)`);
    }
  }
  renderList() {
    if (!this.listEl) return;
    this.listEl.empty();
    const filtered = this.getFilteredFiles();
    if (this.hintEl) {
      this.hintEl.setText(
        filtered.length > MAX_RENDERED_FILE_ROWS ? `\u5171\u5339\u914D ${filtered.length} \u7BC7\uFF08\u5F53\u524D\u5C55\u793A\u524D ${MAX_RENDERED_FILE_ROWS} \u7BC7\uFF0C\u53EF\u8F93\u5165\u5173\u952E\u8BCD\u7B5B\u9009\uFF09` : `\u5171\u5339\u914D ${filtered.length} \u7BC7`
      );
    }
    if (filtered.length === 0) {
      this.listEl.createDiv({ text: "\u6CA1\u6709\u5339\u914D\u7684 Markdown \u7B14\u8BB0", cls: "onepage-pdf-empty-hint" });
      this.updateConfirmText();
      return;
    }
    const slice = filtered.slice(0, MAX_RENDERED_FILE_ROWS);
    for (const file of slice) {
      const row = this.listEl.createEl("label", { cls: "onepage-pdf-picker-row" });
      const cb = row.createEl("input", { type: "checkbox" });
      cb.checked = this.selectedPaths.has(file.path);
      cb.addEventListener("change", () => {
        if (cb.checked) this.selectedPaths.add(file.path);
        else this.selectedPaths.delete(file.path);
        this.updateConfirmText();
      });
      const info = row.createDiv({ cls: "onepage-pdf-picker-file-info" });
      info.createSpan({ text: `\u{1F4C4} ${file.basename}`, cls: "onepage-pdf-picker-name" });
      const dirText = file.parent?.path || "/";
      info.createSpan({ text: dirText, cls: "onepage-pdf-picker-subpath" });
    }
    this.updateConfirmText();
  }
  onClose() {
    this.contentEl.empty();
  }
};
var BatchExportModal = class extends import_obsidian2.Modal {
  plugin;
  selections;
  saveToSettings = true;
  chipsEl = null;
  exportBtn = null;
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
    this.selections = [...plugin.settings.batchSelections];
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass("onepage-pdf-modal");
    contentEl.createEl("h3", { text: "\u6279\u91CF\u5BFC\u51FA\u5355\u9875\u957F\u6761 PDF", cls: "onepage-pdf-modal-title" });
    contentEl.createDiv({
      text: "\u53EF\u540C\u65F6\u6DFB\u52A0\u591A\u4E2A\u6587\u4EF6\u5939\u4E0E\u591A\u7BC7\u7B14\u8BB0\uFF0C\u5185\u7F6E\u56FE\u7247\u5C06\u81EA\u52A8 100% \u672C\u5730\u5316\u540E\u9759\u9ED8\u751F\u6210\u5355\u9875 PDF\u3002",
      cls: "onepage-pdf-modal-desc"
    });
    const actionRow = contentEl.createDiv({ cls: "onepage-pdf-action-row" });
    const addFolderBtn = actionRow.createEl("button", { text: "+ \u9009\u62E9\u6587\u4EF6\u5939", cls: "onepage-pdf-btn" });
    addFolderBtn.addEventListener("click", () => {
      const existing = this.selections.filter((s) => s.type === "folder").map((s) => s.path);
      new FolderPickerModal(this.app, this.plugin, existing, (chosenFolders) => {
        const files = this.selections.filter((s) => s.type === "file");
        this.selections = [
          ...chosenFolders.map((p) => ({ type: "folder", path: p })),
          ...files
        ];
        this.renderSelections();
      }).open();
    });
    const addFilesBtn = actionRow.createEl("button", { text: "+ \u9009\u62E9\u591A\u7BC7\u7B14\u8BB0", cls: "onepage-pdf-btn" });
    addFilesBtn.addEventListener("click", () => {
      const existing = this.selections.filter((s) => s.type === "file").map((s) => s.path);
      new FilePickerModal(this.app, this.plugin, existing, (chosenFiles) => {
        const folders = this.selections.filter((s) => s.type === "folder");
        this.selections = [
          ...folders,
          ...chosenFiles.map((p) => ({ type: "file", path: p }))
        ];
        this.renderSelections();
      }).open();
    });
    const clearBtn = actionRow.createEl("button", { text: "\u6E05\u7A7A\u961F\u5217", cls: "onepage-pdf-btn" });
    clearBtn.addEventListener("click", () => {
      this.selections = [];
      this.renderSelections();
    });
    this.chipsEl = contentEl.createDiv({ cls: "onepage-pdf-selection-box" });
    const optionRow = contentEl.createDiv({ cls: "onepage-pdf-modal-options" });
    const subLabel = optionRow.createEl("label", { cls: "onepage-pdf-inline-check" });
    const subCb = subLabel.createEl("input", { type: "checkbox" });
    subCb.checked = this.plugin.settings.includeSubfolders;
    subCb.addEventListener("change", async () => {
      this.plugin.settings.includeSubfolders = subCb.checked;
      await this.plugin.saveSettings();
      this.renderSelections();
    });
    subLabel.createSpan({ text: "\u5305\u542B\u5B50\u6587\u4EF6\u5939\u4E2D\u7684\u7B14\u8BB0" });
    const rememberLabel = optionRow.createEl("label", { cls: "onepage-pdf-inline-check" });
    const rememberCb = rememberLabel.createEl("input", { type: "checkbox" });
    rememberCb.checked = this.saveToSettings;
    rememberCb.addEventListener("change", () => {
      this.saveToSettings = rememberCb.checked;
    });
    rememberLabel.createSpan({ text: "\u8BB0\u4F4F\u672C\u6B21\u9009\u62E9\u961F\u5217" });
    const pathInfo = contentEl.createDiv({ cls: "onepage-pdf-path-hint" });
    pathInfo.setText(this.describeExportMode());
    const footer = contentEl.createDiv({ cls: "onepage-pdf-modal-footer" });
    const cancelBtn = footer.createEl("button", { text: "\u5173\u95ED", cls: "onepage-pdf-btn" });
    cancelBtn.addEventListener("click", () => this.close());
    this.exportBtn = footer.createEl("button", { text: "\u5F00\u59CB\u6279\u91CF\u5BFC\u51FA", cls: "mod-cta onepage-pdf-btn" });
    this.exportBtn.addEventListener("click", async () => {
      const files = this.plugin.resolveSelectionItemsToFiles(this.selections);
      if (files.length === 0) {
        new import_obsidian2.Notice("\u26A0\uFE0F \u8BF7\u5148\u6DFB\u52A0\u81F3\u5C11\u4E00\u4E2A\u5305\u542B Markdown \u7B14\u8BB0\u7684\u6587\u4EF6\u6216\u6587\u4EF6\u5939");
        return;
      }
      if (this.saveToSettings) {
        this.plugin.settings.batchSelections = [...this.selections];
        await this.plugin.saveSettings();
      }
      this.close();
      await this.plugin.exportFilesBatch(files);
    });
    this.renderSelections();
  }
  describeExportMode() {
    const { exportMode, customExportPath } = this.plugin.settings;
    if (exportMode === "same-dir") return "\u8F93\u51FA\u4F4D\u7F6E\uFF1A\u4E0E\u6E90 Markdown \u6587\u4EF6\u540C\u76EE\u5F55\uFF08\u9ED8\u8BA4\uFF09";
    if (exportMode === "custom-dir") return `\u8F93\u51FA\u4F4D\u7F6E\uFF1A\u56FA\u5B9A\u76EE\u5F55 ${customExportPath || "\uFF08\u672A\u914D\u7F6E\uFF0C\u5C06\u63D0\u793A\u9009\u62E9\uFF09"}`;
    return "\u8F93\u51FA\u4F4D\u7F6E\uFF1A\u5F00\u59CB\u5BFC\u51FA\u524D\u5F39\u7A97\u9009\u62E9\u76EE\u5F55";
  }
  renderSelections() {
    if (!this.chipsEl) return;
    this.chipsEl.empty();
    if (this.selections.length === 0) {
      this.chipsEl.createDiv({
        text: "\u5F53\u524D\u5BFC\u51FA\u961F\u5217\u4E3A\u7A7A\uFF0C\u8BF7\u70B9\u51FB\u4E0A\u65B9\u6309\u94AE\u9009\u62E9\u6587\u4EF6\u5939\u6216\u7B14\u8BB0\u6587\u4EF6\u3002",
        cls: "onepage-pdf-empty-hint"
      });
    } else {
      for (const item of this.selections) {
        const chip = this.chipsEl.createDiv({ cls: "onepage-pdf-chip" });
        const icon = item.type === "folder" ? "\u{1F4C1}" : "\u{1F4C4}";
        const displayPath = item.type === "folder" && item.path === "" ? "/\uFF08\u5E93\u6839\u76EE\u5F55\uFF09" : item.path;
        let countText = "";
        if (item.type === "folder") {
          const folder = this.plugin.resolveFolderByPath(item.path);
          if (folder) {
            countText = ` (${this.plugin.collectMarkdownFilesFromFolder(folder).length} \u7BC7)`;
          } else {
            countText = " (\u4E0D\u5B58\u5728)";
          }
        }
        chip.createSpan({ text: `${icon} ${displayPath}${countText}`, cls: "onepage-pdf-chip-label" });
        const del = chip.createEl("button", { text: "\xD7", cls: "onepage-pdf-chip-remove" });
        del.setAttribute("aria-label", "\u79FB\u9664");
        del.addEventListener("click", () => {
          this.selections = this.selections.filter((s) => !(s.type === item.type && s.path === item.path));
          this.renderSelections();
        });
      }
    }
    const resolvedFiles = this.plugin.resolveSelectionItemsToFiles(this.selections);
    if (this.exportBtn) {
      this.exportBtn.setText(`\u{1F680} \u5F00\u59CB\u6279\u91CF\u5BFC\u51FA (${resolvedFiles.length} \u7BC7)`);
      this.exportBtn.disabled = resolvedFiles.length === 0 || this.plugin.isExportingNow();
    }
  }
  onClose() {
    this.contentEl.empty();
  }
};
var ExportSummaryModal = class extends import_obsidian2.Modal {
  summary;
  constructor(app, summary) {
    super(app);
    this.summary = summary;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass("onepage-pdf-modal");
    const title = this.summary.cancelled ? "\u6279\u91CF\u5BFC\u51FA\u5DF2\u4E2D\u6B62" : "\u5355\u9875\u957F\u6761 PDF \u6279\u91CF\u5BFC\u51FA\u62A5\u544A";
    contentEl.createEl("h3", { text: title, cls: "onepage-pdf-modal-title" });
    const secs = (this.summary.elapsedMs / 1e3).toFixed(1);
    const statsGrid = contentEl.createDiv({ cls: "onepage-pdf-summary-grid" });
    statsGrid.createDiv({ text: `\u2705 \u6210\u529F\uFF1A${this.summary.succeeded}`, cls: "onepage-pdf-stat-pill is-ok" });
    statsGrid.createDiv({ text: `\u23ED\uFE0F \u8DF3\u8FC7\uFF1A${this.summary.skipped}`, cls: "onepage-pdf-stat-pill" });
    statsGrid.createDiv({
      text: `\u274C \u5931\u8D25\uFF1A${this.summary.failed}`,
      cls: `onepage-pdf-stat-pill${this.summary.failed > 0 ? " is-err" : ""}`
    });
    statsGrid.createDiv({ text: `\u23F1 \u8017\u65F6\uFF1A${secs}s`, cls: "onepage-pdf-stat-pill" });
    const totalLocalImgs = this.summary.results.reduce((acc, r) => acc + r.imageStats.localEmbedded, 0);
    const totalRemoteImgs = this.summary.results.reduce((acc, r) => acc + r.imageStats.remoteDownloaded, 0);
    const totalSavedImgs = this.summary.results.reduce((acc, r) => acc + r.imageStats.savedToVault, 0);
    const failedImgItems = this.summary.results.filter((r) => r.imageStats.failedUrls.length > 0);
    const failedNotes = this.summary.results.filter((r) => r.status === "failed");
    const warningNotes = this.summary.results.filter((r) => r.warnings.length > 0);
    contentEl.createDiv({
      text: `\u{1F5BC}\uFE0F \u56FE\u7247\u672C\u5730\u5316\u7EDF\u8BA1\uFF1A\u5185\u5D4C\u672C\u5730\u56FE ${totalLocalImgs} \u5F20\uFF0C\u4E0B\u8F7D\u5E76\u5185\u5D4C\u5728\u7EBF\u56FE ${totalRemoteImgs} \u5F20${totalSavedImgs > 0 ? `\uFF0C\u540C\u6B65\u4FDD\u5B58\u81F3\u672C\u5730\u9644\u4EF6 ${totalSavedImgs} \u5F20` : ""}\u3002`,
      cls: "onepage-pdf-modal-desc"
    });
    if (failedNotes.length > 0) {
      contentEl.createEl("h4", { text: "\u5BFC\u51FA\u5931\u8D25\u7684\u7B14\u8BB0" });
      const box = contentEl.createDiv({ cls: "onepage-pdf-log-list" });
      for (const item of failedNotes) {
        box.createDiv({
          text: `\u2022 ${item.filePath}\uFF1A${item.error || "\u672A\u77E5\u9519\u8BEF"}`,
          cls: "onepage-pdf-log-err"
        });
      }
    }
    if (failedImgItems.length > 0) {
      contentEl.createEl("h4", { text: "\u90E8\u5206\u5728\u7EBF\u56FE\u7247\u65E0\u6CD5\u4E0B\u8F7D\uFF08\u5DF2\u66FF\u6362\u4E3A\u79BB\u7EBF\u5360\u4F4D\uFF09" });
      const box = contentEl.createDiv({ cls: "onepage-pdf-log-list" });
      for (const item of failedImgItems) {
        box.createDiv({
          text: `\u2022 ${item.filePath}\uFF08${item.imageStats.failedUrls.length} \u5F20\uFF09\uFF1A${item.imageStats.failedUrls.slice(0, 3).join(" , ")}`,
          cls: "onepage-pdf-log-warn"
        });
      }
    }
    if (warningNotes.length > 0) {
      contentEl.createEl("h4", { text: "\u6392\u7248\u63D0\u793A" });
      const box = contentEl.createDiv({ cls: "onepage-pdf-log-list" });
      for (const item of warningNotes) {
        box.createDiv({
          text: `\u2022 ${path4.basename(item.filePath)}\uFF1A${item.warnings.join("\uFF1B")}`,
          cls: "onepage-pdf-log-warn"
        });
      }
    }
    const footer = contentEl.createDiv({ cls: "onepage-pdf-modal-footer" });
    if (this.summary.lastOutputDir) {
      const openDirBtn = footer.createEl("button", { text: "\u{1F4C2} \u6253\u5F00\u8F93\u51FA\u76EE\u5F55", cls: "onepage-pdf-btn" });
      openDirBtn.addEventListener("click", async () => {
        const { shell } = resolveElectronApis();
        if (shell?.openPath) {
          await shell.openPath(this.summary.lastOutputDir);
        }
      });
    }
    const closeBtn = footer.createEl("button", { text: "\u5B8C\u6210", cls: "mod-cta onepage-pdf-btn" });
    closeBtn.addEventListener("click", () => this.close());
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/settingTab.ts
var import_obsidian3 = require("obsidian");
var OnePagePdfSettingTab = class extends import_obsidian3.PluginSettingTab {
  plugin;
  unsubscribeProgress = null;
  progressContainerEl = null;
  batchExportBtn = null;
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  hide() {
    if (this.unsubscribeProgress) {
      this.unsubscribeProgress();
      this.unsubscribeProgress = null;
    }
    super.hide();
  }
  display() {
    if (this.unsubscribeProgress) {
      this.unsubscribeProgress();
      this.unsubscribeProgress = null;
    }
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("onepage-pdf-settings");
    new import_obsidian3.Setting(containerEl).setName("\u5355\u9875\u957F\u6761 PDF \u5BFC\u51FA (OnePage PDF)").setDesc("\u50CF iPhone \u624B\u673A\u6D4F\u89C8\u5668\u4E00\u6837\u5C06\u526A\u85CF\u6587\u7AE0\u4E0E\u7B14\u8BB0\u5BFC\u51FA\u4E3A\u4E00\u9875\u8FDE\u7EED PDF\uFF08\u96F6\u5206\u9875\u65AD\u5C42\uFF09\uFF0C\u6240\u6709\u5185\u7F6E\u56FE\u7247\u5F3A\u5236 100% \u672C\u5730\u5316\u3002").setHeading();
    new import_obsidian3.Setting(containerEl).setName("\u{1F4E6} \u6279\u91CF\u5BFC\u51FA\u5DE5\u4F5C\u53F0\uFF08\u591A\u9009\u6587\u4EF6 / \u6587\u4EF6\u5939\uFF09").setDesc("\u5728\u6B64\u81EA\u7531\u6DFB\u52A0\u591A\u4E2A\u6587\u4EF6\u5939\u6216\u591A\u4E2A Markdown \u7B14\u8BB0\uFF0C\u4E00\u952E\u9759\u9ED8\u6279\u91CF\u5BFC\u51FA\u4E3A\u5355\u9875\u957F\u6761 PDF\u3002").setHeading();
    const workbench = containerEl.createDiv({ cls: "onepage-pdf-workbench" });
    const toolbar = workbench.createDiv({ cls: "onepage-pdf-action-row" });
    const addFolderBtn = toolbar.createEl("button", { text: "+ \u6DFB\u52A0\u6587\u4EF6\u5939", cls: "onepage-pdf-btn" });
    addFolderBtn.addEventListener("click", () => {
      const existing = this.plugin.settings.batchSelections.filter((s) => s.type === "folder").map((s) => s.path);
      new FolderPickerModal(this.app, this.plugin, existing, async (chosenFolders) => {
        const files = this.plugin.settings.batchSelections.filter((s) => s.type === "file");
        this.plugin.settings.batchSelections = [
          ...chosenFolders.map((p) => ({ type: "folder", path: p })),
          ...files
        ];
        await this.plugin.saveSettings();
        this.display();
      }).open();
    });
    const addFileBtn = toolbar.createEl("button", { text: "+ \u6DFB\u52A0\u591A\u4E2A\u7B14\u8BB0", cls: "onepage-pdf-btn" });
    addFileBtn.addEventListener("click", () => {
      const existing = this.plugin.settings.batchSelections.filter((s) => s.type === "file").map((s) => s.path);
      new FilePickerModal(this.app, this.plugin, existing, async (chosenFiles) => {
        const folders = this.plugin.settings.batchSelections.filter((s) => s.type === "folder");
        this.plugin.settings.batchSelections = [
          ...folders,
          ...chosenFiles.map((p) => ({ type: "file", path: p }))
        ];
        await this.plugin.saveSettings();
        this.display();
      }).open();
    });
    const clearBtn = toolbar.createEl("button", { text: "\u6E05\u7A7A\u961F\u5217", cls: "onepage-pdf-btn" });
    clearBtn.disabled = this.plugin.settings.batchSelections.length === 0;
    clearBtn.addEventListener("click", async () => {
      this.plugin.settings.batchSelections = [];
      await this.plugin.saveSettings();
      this.display();
    });
    const resolvedFiles = this.plugin.resolveSelectionItemsToFiles(this.plugin.settings.batchSelections);
    this.batchExportBtn = toolbar.createEl("button", {
      text: `\u{1F680} \u5F00\u59CB\u6279\u91CF\u5BFC\u51FA (${resolvedFiles.length} \u7BC7)`,
      cls: "mod-cta onepage-pdf-btn onepage-pdf-btn-primary"
    });
    this.batchExportBtn.disabled = resolvedFiles.length === 0 || this.plugin.isExportingNow();
    this.batchExportBtn.addEventListener("click", async () => {
      const files = this.plugin.resolveSelectionItemsToFiles(this.plugin.settings.batchSelections);
      if (files.length === 0) {
        new import_obsidian3.Notice("\u26A0\uFE0F \u5F53\u524D\u961F\u5217\u6CA1\u6709\u53EF\u5BFC\u51FA\u7684 Markdown \u6587\u4EF6");
        return;
      }
      await this.plugin.exportFilesBatch(files);
    });
    const chipBox = workbench.createDiv({ cls: "onepage-pdf-selection-box" });
    if (this.plugin.settings.batchSelections.length === 0) {
      chipBox.createDiv({
        text: "\u6682\u672A\u9009\u62E9\u6587\u4EF6\u6216\u6587\u4EF6\u5939\u3002\u70B9\u51FB\u4E0A\u65B9\u300C+ \u6DFB\u52A0\u6587\u4EF6\u5939\u300D\u6216\u300C+ \u6DFB\u52A0\u591A\u4E2A\u7B14\u8BB0\u300D\uFF0C\u6216\u5728\u6587\u4EF6\u5217\u8868\u4E2D\u53F3\u952E\u591A\u9009\u5BFC\u51FA\u3002",
        cls: "onepage-pdf-empty-hint"
      });
    } else {
      for (const item of this.plugin.settings.batchSelections) {
        const chip = chipBox.createDiv({ cls: "onepage-pdf-chip" });
        const icon = item.type === "folder" ? "\u{1F4C1}" : "\u{1F4C4}";
        const labelPath = item.type === "folder" && item.path === "" ? "/\uFF08\u5E93\u6839\u76EE\u5F55\uFF09" : item.path;
        let suffix = "";
        if (item.type === "folder") {
          const folder = this.plugin.resolveFolderByPath(item.path);
          suffix = folder ? ` (${this.plugin.collectMarkdownFilesFromFolder(folder).length} \u7BC7)` : " (\u5DF2\u5931\u6548)";
        } else if (!this.app.vault.getAbstractFileByPath(item.path)) {
          suffix = " (\u6587\u4EF6\u5DF2\u79FB\u52A8\u6216\u5220\u9664)";
        }
        chip.createSpan({ text: `${icon} ${labelPath}${suffix}`, cls: "onepage-pdf-chip-label" });
        const rmBtn = chip.createEl("button", { text: "\xD7", cls: "onepage-pdf-chip-remove" });
        rmBtn.setAttribute("aria-label", "\u79FB\u9664\u6B64\u9879");
        rmBtn.addEventListener("click", async () => {
          this.plugin.settings.batchSelections = this.plugin.settings.batchSelections.filter(
            (s) => !(s.type === item.type && s.path === item.path)
          );
          await this.plugin.saveSettings();
          this.display();
        });
      }
    }
    this.progressContainerEl = workbench.createDiv({ cls: "onepage-pdf-inline-progress" });
    this.renderProgressBar(this.plugin.getCurrentProgress());
    this.unsubscribeProgress = this.plugin.onProgressChange((progress) => {
      this.renderProgressBar(progress);
      if (this.batchExportBtn) {
        const count = this.plugin.resolveSelectionItemsToFiles(this.plugin.settings.batchSelections).length;
        this.batchExportBtn.disabled = count === 0 || progress.running;
      }
    });
    new import_obsidian3.Setting(containerEl).setName("\u9012\u5F52\u5305\u542B\u5B50\u6587\u4EF6\u5939").setDesc("\u9009\u62E9\u6587\u4EF6\u5939\u5BFC\u51FA\u65F6\uFF0C\u81EA\u52A8\u5305\u542B\u5176\u4E0B\u6240\u6709\u5B50\u6587\u4EF6\u5939\u5185\u7684 Markdown \u7B14\u8BB0\u3002").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.includeSubfolders).onChange(async (val) => {
        this.plugin.settings.includeSubfolders = val;
        await this.plugin.saveSettings();
        this.display();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u{1F4C1} \u5BFC\u51FA\u8DEF\u5F84\u4E0E\u6587\u4EF6\u7B56\u7565").setHeading();
    new import_obsidian3.Setting(containerEl).setName("\u5BFC\u51FA\u5730\u5740\u6A21\u5F0F").setDesc("\u9ED8\u8BA4\u76F4\u63A5\u4FDD\u5B58\u5728\u6BCF\u7BC7 Markdown \u7B14\u8BB0\u7684\u540C\u7EA7\u76EE\u5F55\u4E0B\uFF0C\u4E5F\u53EF\u6539\u4E3A\u56FA\u5B9A\u76EE\u5F55\u6216\u6BCF\u6B21\u5F39\u7A97\u9009\u62E9\u3002").addDropdown(
      (drop) => drop.addOptions({
        "same-dir": "\u4E0E\u6E90 MD \u6587\u4EF6\u540C\u76EE\u5F55\uFF08\u9ED8\u8BA4\uFF09",
        "custom-dir": "\u6307\u5B9A\u56FA\u5B9A\u4FDD\u5B58\u76EE\u5F55",
        "ask-each-time": "\u6BCF\u6B21\u5BFC\u51FA\u524D\u8BE2\u95EE\u4FDD\u5B58\u76EE\u5F55"
      }).setValue(this.plugin.settings.exportMode).onChange(async (val) => {
        this.plugin.settings.exportMode = val;
        await this.plugin.saveSettings();
        this.display();
      })
    );
    if (this.plugin.settings.exportMode === "custom-dir") {
      new import_obsidian3.Setting(containerEl).setName("\u56FA\u5B9A\u5BFC\u51FA\u76EE\u5F55\u8DEF\u5F84").setDesc("\u586B\u5199\u6216\u6D4F\u89C8\u9009\u62E9\u4FDD\u5B58 PDF \u7684\u672C\u673A\u6587\u4EF6\u5939\u7EDD\u5BF9\u8DEF\u5F84\u3002").addText(
        (txt) => txt.setPlaceholder("/Users/fei/Documents/PDFs").setValue(this.plugin.settings.customExportPath).onChange(async (val) => {
          this.plugin.settings.customExportPath = val.trim();
          await this.plugin.saveSettings();
        })
      ).addButton(
        (btn) => btn.setButtonText("\u6D4F\u89C8\u9009\u62E9\u2026").setIcon("folder").onClick(async () => {
          const picked = await this.plugin.selectDirectoryDialog();
          if (picked) {
            this.plugin.settings.customExportPath = picked;
            await this.plugin.saveSettings();
            this.display();
          }
        })
      );
    }
    if (this.plugin.settings.exportMode !== "same-dir") {
      new import_obsidian3.Setting(containerEl).setName("\u4FDD\u6301\u539F\u59CB\u6587\u4EF6\u5939\u5C42\u7EA7\u7ED3\u6784").setDesc("\u5F00\u542F\u540E\uFF0C\u4F1A\u5728\u76EE\u6807\u76EE\u5F55\u4E2D\u6309\u7B14\u8BB0\u5728 Vault \u91CC\u7684\u76F8\u5BF9\u8DEF\u5F84\u81EA\u52A8\u5EFA\u7ACB\u5B50\u6587\u4EF6\u5939\u3002").addToggle(
        (toggle) => toggle.setValue(this.plugin.settings.preserveStructure).onChange(async (val) => {
          this.plugin.settings.preserveStructure = val;
          await this.plugin.saveSettings();
        })
      );
    }
    new import_obsidian3.Setting(containerEl).setName("\u540C\u540D PDF \u51B2\u7A81\u5904\u7406").setDesc("\u76EE\u6807\u76EE\u5F55\u5DF2\u5B58\u5728\u540C\u540D PDF \u65F6\u7684\u5904\u7406\u65B9\u5F0F\u3002").addDropdown(
      (drop) => drop.addOptions({
        overwrite: "\u8986\u76D6\u539F PDF\uFF08\u9ED8\u8BA4\uFF09",
        skip: "\u8DF3\u8FC7\u5DF2\u5B58\u5728\u7684 PDF\uFF08\u589E\u91CF\u5BFC\u51FA\uFF09",
        rename: "\u81EA\u52A8\u7F16\u53F7\u91CD\u547D\u540D\uFF08xxx_1.pdf\uFF09"
      }).setValue(this.plugin.settings.conflictPolicy).onChange(async (val) => {
        this.plugin.settings.conflictPolicy = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u5355\u7BC7\u5BFC\u51FA\u540E\u81EA\u52A8\u6253\u5F00 PDF").setDesc("\u4EC5\u5728\u5BFC\u51FA\u5355\u7BC7\u5F53\u524D\u7B14\u8BB0\u65F6\u751F\u6548\uFF1B\u6279\u91CF\u5BFC\u51FA\u65F6\u59CB\u7EC8\u9759\u9ED8\u4FDD\u5B58\u4E0D\u5F39\u7A97\u3002").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.openPdfAfterSingleExport).onChange(async (val) => {
        this.plugin.settings.openPdfAfterSingleExport = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u{1F4F1} \u5355\u9875\u6392\u7248\u4E0E iPhone \u6D4F\u89C8\u5668\u9605\u8BFB\u98CE\u683C").setHeading();
    new import_obsidian3.Setting(containerEl).setName("\u9875\u9762\u5BBD\u5EA6\u9884\u8BBE").setDesc("\u63A7\u5236\u5355\u9875\u957F\u6761 PDF \u7684\u7248\u9762\u5BBD\u5EA6\uFF08\u5207\u6362\u9884\u8BBE\u65F6\u81EA\u52A8\u5339\u914D\u63A8\u8350\u5DE6\u53F3\u8FB9\u8DDD\uFF09\u3002").addDropdown(
      (drop) => drop.addOptions({
        "iphone-430": "iPhone \u624B\u673A\u89C6\u56FE (430px \u2014 \u8FD8\u539F Safari \u6574\u9875 PDF)",
        "reader-680": "\u7CBE\u8BFB\u957F\u6587\u5BBD\u5EA6 (680px \u2014 \u517C\u987E Mac \u4E0E\u624B\u673A\uFF0C\u9ED8\u8BA4)",
        "wide-760": "\u7ECF\u5178\u5BBD\u5C4F\u6587\u6863 (760px \u2014 \u9002\u5408\u5BBD\u8868\u683C/\u4EE3\u7801)",
        custom: "\u81EA\u5B9A\u4E49\u5BBD\u5EA6 (px)"
      }).setValue(this.plugin.settings.widthPreset).onChange(async (val) => {
        this.plugin.settings.widthPreset = val;
        const effectiveW = resolveEffectiveWidth(this.plugin.settings);
        this.plugin.settings.paddingX = getRecommendedPaddingX(effectiveW);
        await this.plugin.saveSettings();
        this.display();
      })
    );
    if (this.plugin.settings.widthPreset === "custom") {
      new import_obsidian3.Setting(containerEl).setName("\u81EA\u5B9A\u4E49\u9875\u9762\u5BBD\u5EA6 (px)").setDesc("\u8303\u56F4 320\u20131600 px\uFF0C\u63A8\u8350 430\uFF08\u624B\u673A\uFF09\u6216 680\uFF08\u957F\u6587\uFF09\u3002").addText(
        (txt) => txt.setPlaceholder("680").setValue(String(this.plugin.settings.customWidthPx)).onChange(async (val) => {
          const num = parseInt(val, 10);
          if (Number.isFinite(num) && num >= 320 && num <= 1600) {
            this.plugin.settings.customWidthPx = num;
            await this.plugin.saveSettings();
          }
        })
      );
    }
    new import_obsidian3.Setting(containerEl).setName("\u89C6\u89C9\u4E3B\u9898").setDesc("\u5185\u7F6E\u9488\u5BF9 PDF \u77E2\u91CF\u6392\u7248\u4F18\u5316\u7684\u9605\u8BFB\u914D\u8272\u3002").addDropdown(
      (drop) => drop.addOptions({
        "safari-light": "Safari \u6781\u7B80\u767D\uFF08\u63A8\u8350\uFF09",
        "warm-paper": "\u6696\u7EB8\u62A4\u773C\u7C73\u767D",
        dark: "\u591C\u95F4\u6DF1\u8272"
      }).setValue(this.plugin.settings.theme).onChange(async (val) => {
        this.plugin.settings.theme = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u6B63\u6587\u5B57\u53F7 (px)").setDesc(`\u5F53\u524D\uFF1A${this.plugin.settings.fontSizePx}px\uFF08\u63A8\u8350 15\u201317px\uFF09`).addSlider(
      (slider) => slider.setLimits(12, 22, 1).setValue(this.plugin.settings.fontSizePx).setDynamicTooltip().onChange(async (val) => {
        this.plugin.settings.fontSizePx = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u884C\u9AD8\u500D\u6570").setDesc(`\u5F53\u524D\uFF1A${this.plugin.settings.lineHeight.toFixed(2)}\uFF08\u63A8\u8350 1.75\u20131.85\uFF09`).addSlider(
      (slider) => slider.setLimits(1.4, 2.2, 0.05).setValue(this.plugin.settings.lineHeight).setDynamicTooltip().onChange(async (val) => {
        this.plugin.settings.lineHeight = Number(val.toFixed(2));
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u5DE6\u53F3\u7559\u767D / \u4E0A\u4E0B\u7559\u767D (px)").setDesc("\u63A7\u5236\u5355\u9875\u5185\u5BB9\u533A\u56DB\u5468\u5185\u8FB9\u8DDD\u3002").addText(
      (txt) => txt.setPlaceholder("\u5DE6\u53F3(\u598236)").setValue(String(this.plugin.settings.paddingX)).onChange(async (val) => {
        const num = parseInt(val, 10);
        if (Number.isFinite(num) && num >= 12 && num <= 120) {
          this.plugin.settings.paddingX = num;
          await this.plugin.saveSettings();
        }
      })
    ).addText(
      (txt) => txt.setPlaceholder("\u4E0A\u4E0B(\u598240)").setValue(String(this.plugin.settings.paddingY)).onChange(async (val) => {
        const num = parseInt(val, 10);
        if (Number.isFinite(num) && num >= 16 && num <= 120) {
          this.plugin.settings.paddingY = num;
          await this.plugin.saveSettings();
        }
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u663E\u793A\u6587\u6863\u6807\u9898").setDesc("\u5728\u9875\u9762\u9876\u90E8\u5C55\u793A Frontmatter title \u6216\u6587\u4EF6\u540D\uFF08\u82E5\u6B63\u6587\u9996\u884C\u5DF2\u542B\u76F8\u540C H1 \u5219\u81EA\u52A8\u53BB\u91CD\uFF09\u3002").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.showTitle).onChange(async (val) => {
        this.plugin.settings.showTitle = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u663E\u793A\u526A\u85CF\u5143\u4FE1\u606F\u5934\u90E8\u5361\u7247").setDesc("\u81EA\u52A8\u5265\u79BB\u539F\u59CB YAML \u5C5E\u6027\uFF0C\u5C06\u4F5C\u8005\u3001\u53D1\u5E03\u65E5\u671F\u3001\u539F\u6587\u94FE\u63A5\u3001\u7B80\u4ECB\u4E0E\u6807\u7B7E\u6392\u7248\u4E3A\u6E05\u723D\u7684 Safari \u5934\u90E8\u5361\u7247\u3002").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.showFrontmatterCard).onChange(async (val) => {
        this.plugin.settings.showFrontmatterCard = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u8D85\u957F\u6587\u7AE0\u7B56\u7565\uFF08\u8D85\u8FC7 PDF 200 \u82F1\u5BF8\u9AD8\u5EA6\u4E0A\u9650\u65F6\uFF09").setDesc("PDF \u89C4\u8303\u5355\u9875\u6700\u9AD8 200 \u82F1\u5BF8\uFF08\u7EA6 19,200px\uFF09\u3002\u63A8\u8350\u81EA\u52A8\u7B49\u6BD4\u77E2\u91CF\u5FAE\u7F29\u4EE5\u4E25\u683C\u4FDD\u6301 1 \u9875\u4E0D\u5206\u9875\u3002").addDropdown(
      (drop) => drop.addOptions({
        "auto-scale": "\u81EA\u52A8\u7B49\u6BD4\u77E2\u91CF\u5FAE\u7F29\uFF0C\u4E25\u683C\u4FDD\u6301\u5355\u9875\uFF08\u63A8\u8350\uFF09",
        "smart-split": "\u6309 195 \u82F1\u5BF8\u667A\u80FD\u5206\u6BB5\uFF08\u9632\u56FE\u7247/\u4EE3\u7801\u5757\u622A\u65AD\uFF09"
      }).setValue(this.plugin.settings.longNoteStrategy).onChange(async (val) => {
        this.plugin.settings.longNoteStrategy = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u{1F5BC}\uFE0F \u56FE\u7247 100% \u672C\u5730\u5316\u8BBE\u7F6E").setDesc("\u6240\u6709\u672C\u5730\u4E0E\u5728\u7EBF\u56FE\u7247\u5728\u6E32\u67D3 PDF \u524D\u5747\u5F3A\u5236\u4E0B\u8F7D\u5E76\u5185\u5D4C\u4E3A\u672C\u5730\u6570\u636E\uFF0C\u5BFC\u51FA HTML \u4E25\u683C\u96F6\u5916\u94FE\u3002").setHeading();
    new import_obsidian3.Setting(containerEl).setName("\u540C\u65F6\u5C06\u5728\u7EBF\u56FE\u7247\u4FDD\u5B58\u5230\u672C\u5730\u9644\u4EF6\u76EE\u5F55\u5E76\u66F4\u65B0\u539F MD \u7B14\u8BB0").setDesc("\u9ED8\u8BA4\u5173\u95ED\uFF08\u4EC5\u5185\u5D4C\u5230 PDF\uFF0C\u4E0D\u6539\u52A8\u539F .md \u6587\u4EF6\uFF09\u3002\u5F00\u542F\u540E\uFF0C\u4F1A\u628A\u526A\u85CF\u91CC\u6B8B\u7559\u7684\u5728\u7EBF\u56FE\u987A\u4FBF\u4E0B\u8F7D\u8FDB Vault \u9644\u4EF6\u76EE\u5F55\u5E76\u6539\u5199\u7B14\u8BB0\u94FE\u63A5\u3002").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.saveRemoteImagesToVault).onChange(async (val) => {
        this.plugin.settings.saveRemoteImagesToVault = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u5728\u7EBF\u56FE\u7247\u4E0B\u8F7D\u5E76\u53D1\u6570 / \u8D85\u65F6(\u79D2) / \u91CD\u8BD5\u6B21\u6570").setDesc("\u9488\u5BF9\u5FAE\u4FE1\u516C\u4F17\u53F7\u3001\u77E5\u4E4E\u7B49\u7AD9\u70B9\u81EA\u52A8\u5339\u914D Referer \u9632\u76D7\u94FE\u5E76\u6821\u68C0\u6587\u4EF6\u5934\u9B54\u6570\u3002").addDropdown(
      (drop) => drop.addOptions({ "2": "2 \u5E76\u53D1", "4": "4 \u5E76\u53D1\uFF08\u9ED8\u8BA4\uFF09", "6": "6 \u5E76\u53D1", "8": "8 \u5E76\u53D1" }).setValue(String(this.plugin.settings.imageDownloadConcurrency)).onChange(async (val) => {
        this.plugin.settings.imageDownloadConcurrency = parseInt(val, 10) || 4;
        await this.plugin.saveSettings();
      })
    ).addText(
      (txt) => txt.setPlaceholder("\u8D85\u65F6\u79D2").setValue(String(this.plugin.settings.imageDownloadTimeoutSec)).onChange(async (val) => {
        const num = parseInt(val, 10);
        if (Number.isFinite(num) && num >= 5 && num <= 60) {
          this.plugin.settings.imageDownloadTimeoutSec = num;
          await this.plugin.saveSettings();
        }
      })
    ).addText(
      (txt) => txt.setPlaceholder("\u91CD\u8BD5\u6B21\u6570").setValue(String(this.plugin.settings.imageDownloadRetries)).onChange(async (val) => {
        const num = parseInt(val, 10);
        if (Number.isFinite(num) && num >= 0 && num <= 5) {
          this.plugin.settings.imageDownloadRetries = num;
          await this.plugin.saveSettings();
        }
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u5F00\u542F\u8D85\u5927\u56FE\u7247\u5C3A\u5BF8\u4F18\u5316\u538B\u7F29").setDesc("\u9ED8\u8BA4\u5173\u95ED\uFF08\u4FDD\u7559 100% \u539F\u56FE\u753B\u8D28\uFF09\u3002\u82E5\u6587\u7AE0\u542B\u5927\u91CF 4K \u622A\u56FE\u5BFC\u81F4 PDF \u4F53\u79EF\u8FC7\u5927\uFF0C\u53EF\u5F00\u542F\u81EA\u52A8\u7F29\u653E\u538B\u7F29\u3002").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.optimizeLargeImages).onChange(async (val) => {
        this.plugin.settings.optimizeLargeImages = val;
        await this.plugin.saveSettings();
        this.display();
      })
    );
    if (this.plugin.settings.optimizeLargeImages) {
      new import_obsidian3.Setting(containerEl).setName("\u6700\u5927\u56FE\u7247\u5BBD\u5EA6 (px) \u4E0E JPEG \u538B\u7F29\u8D28\u91CF").setDesc("\u4EC5\u7F29\u653E\u5BBD\u5EA6\u8D85\u8FC7\u9608\u503C\u7684\u4F4D\u56FE\uFF08\u8DF3\u8FC7 SVG/GIF\uFF09\u3002").addText(
        (txt) => txt.setPlaceholder("1600").setValue(String(this.plugin.settings.maxImageWidthPx)).onChange(async (val) => {
          const num = parseInt(val, 10);
          if (Number.isFinite(num) && num >= 600 && num <= 4e3) {
            this.plugin.settings.maxImageWidthPx = num;
            await this.plugin.saveSettings();
          }
        })
      ).addSlider(
        (slider) => slider.setLimits(0.5, 0.98, 0.02).setValue(this.plugin.settings.imageJpegQuality).setDynamicTooltip().onChange(async (val) => {
          this.plugin.settings.imageJpegQuality = Number(val.toFixed(2));
          await this.plugin.saveSettings();
        })
      );
    }
    new import_obsidian3.Setting(containerEl).setName("\u2699\uFE0F \u9AD8\u7EA7\u9009\u9879").setHeading();
    new import_obsidian3.Setting(containerEl).setName("\u5355\u7BC7\u6E32\u67D3\u8D85\u65F6\u4E0A\u9650 (\u79D2)").setDesc("\u8D85\u957F\u56FE\u6587\u7B14\u8BB0\u6E32\u67D3\u8D85\u65F6\u4FDD\u62A4\uFF08\u9ED8\u8BA4 45 \u79D2\uFF09\u3002").addText(
      (txt) => txt.setPlaceholder("45").setValue(String(this.plugin.settings.exportTimeoutSec)).onChange(async (val) => {
        const num = parseInt(val, 10);
        if (Number.isFinite(num) && num >= 15 && num <= 180) {
          this.plugin.settings.exportTimeoutSec = num;
          await this.plugin.saveSettings();
        }
      })
    );
    new import_obsidian3.Setting(containerEl).setName("\u663E\u793A\u6D6E\u52A8\u8FDB\u5EA6\u901A\u77E5").setDesc("\u5BFC\u51FA\u8FC7\u7A0B\u4E2D\u5728\u53F3\u4E0A\u89D2\u663E\u793A\u5B9E\u65F6\u8FDB\u5EA6\u4E0E\u53D6\u6D88\u6309\u94AE\u3002").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.showProgress).onChange(async (val) => {
        this.plugin.settings.showProgress = val;
        await this.plugin.saveSettings();
      })
    );
  }
  renderProgressBar(progress) {
    if (!this.progressContainerEl) return;
    this.progressContainerEl.empty();
    if (!progress.running) {
      this.progressContainerEl.style.display = "none";
      return;
    }
    this.progressContainerEl.style.display = "block";
    const pct = progress.total > 0 ? Math.min(100, Math.round(progress.current / progress.total * 100)) : 0;
    const header = this.progressContainerEl.createDiv({ cls: "onepage-pdf-progress-header" });
    header.createSpan({
      text: `\u6B63\u5728\u5BFC\u51FA (${progress.current}/${progress.total}) \xB7 ${pct}% \xB7 \u9884\u8BA1\u5269\u4F59 ${progress.etaText}`
    });
    const cancelBtn = header.createEl("button", { text: "\u23F9 \u53D6\u6D88\u5BFC\u51FA", cls: "onepage-pdf-btn onepage-pdf-btn-danger" });
    cancelBtn.addEventListener("click", () => {
      this.plugin.cancelActiveBatch();
      cancelBtn.disabled = true;
      cancelBtn.setText("\u6B63\u5728\u4E2D\u6B62\u2026");
    });
    const track = this.progressContainerEl.createDiv({ cls: "onepage-pdf-progress-track" });
    const fill = track.createDiv({ cls: "onepage-pdf-progress-fill" });
    fill.style.width = `${pct}%`;
    this.progressContainerEl.createDiv({
      text: `${progress.stage}\uFF1A${progress.currentFilePath}`,
      cls: "onepage-pdf-progress-sub"
    });
  }
};

// src/main.ts
var OnePagePdfPlugin = class extends import_obsidian4.Plugin {
  settings = { ...DEFAULT_SETTINGS, batchSelections: [] };
  isExporting = false;
  isCancelled = false;
  progressNotice = null;
  progressTextEl = null;
  progressListeners = /* @__PURE__ */ new Set();
  currentProgress = {
    running: false,
    current: 0,
    total: 0,
    currentFilePath: "",
    stage: "",
    etaText: "\u2014"
  };
  async onload() {
    await this.loadSettings();
    this.addRibbonIcon("file-down", "\u5BFC\u51FA\u5F53\u524D\u7B14\u8BB0\u4E3A\u5355\u9875\u957F\u6761 PDF", () => {
      void this.exportCurrentNote();
    });
    this.registerCommands();
    this.registerFileMenus();
    this.addSettingTab(new OnePagePdfSettingTab(this.app, this));
  }
  onunload() {
    this.isCancelled = true;
    this.hideProgressNotice();
    this.progressListeners.clear();
  }
  async loadSettings() {
    const raw = await this.loadData();
    this.settings = sanitizeSettings(raw);
  }
  async saveSettings() {
    this.settings = sanitizeSettings(this.settings);
    await this.saveData(this.settings);
  }
  isExportingNow() {
    return this.isExporting;
  }
  getCurrentProgress() {
    return { ...this.currentProgress };
  }
  onProgressChange(listener) {
    this.progressListeners.add(listener);
    return () => {
      this.progressListeners.delete(listener);
    };
  }
  cancelActiveBatch() {
    this.isCancelled = true;
  }
  // ─── Commands & Context Menus ──────────────────────────────────────────────
  registerCommands() {
    this.addCommand({
      id: "export-onepage-pdf",
      name: "\u5BFC\u51FA\u5F53\u524D\u7B14\u8BB0\u4E3A\u5355\u9875\u957F\u6761 PDF\uFF08\u9759\u9ED8\u4FDD\u5B58\uFF09",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") return false;
        if (!checking) void this.exportCurrentNote();
        return true;
      }
    });
    this.addCommand({
      id: "batch-export-picker-onepage-pdf",
      name: "\u6279\u91CF\u9009\u62E9\u6587\u4EF6/\u6587\u4EF6\u5939\u5BFC\u51FA\u5355\u9875\u957F\u6761 PDF",
      callback: () => {
        new BatchExportModal(this.app, this).open();
      }
    });
    this.addCommand({
      id: "export-saved-queue-onepage-pdf",
      name: "\u4E00\u952E\u5BFC\u51FA\u8BBE\u7F6E\u9875\u5DF2\u4FDD\u5B58\u7684\u6279\u91CF\u961F\u5217",
      callback: async () => {
        const files = this.resolveSelectionItemsToFiles(this.settings.batchSelections);
        if (files.length === 0) {
          new import_obsidian4.Notice("\u26A0\uFE0F \u8BBE\u7F6E\u9875\u6279\u91CF\u961F\u5217\u4E3A\u7A7A\uFF0C\u6B63\u5728\u6253\u5F00\u9009\u62E9\u5668\u2026");
          new BatchExportModal(this.app, this).open();
          return;
        }
        await this.exportFilesBatch(files);
      }
    });
    this.addCommand({
      id: "export-selected-explorer-onepage-pdf",
      name: "\u6279\u91CF\u5BFC\u51FA\u6587\u4EF6\u5217\u8868\u4E2D\u9009\u4E2D\u7684\u6587\u4EF6/\u6587\u4EF6\u5939\u4E3A\u5355\u9875 PDF",
      checkCallback: (checking) => {
        const items = this.getCurrentlySelectedExplorerItems();
        if (items.length === 0) return false;
        if (!checking) {
          const files = this.resolveAbstractFilesToMarkdown(items);
          if (files.length === 0) {
            new import_obsidian4.Notice("\u26A0\uFE0F \u9009\u4E2D\u9879\u76EE\u4E2D\u4E0D\u5305\u542B Markdown \u7B14\u8BB0");
          } else {
            void this.exportFilesBatch(files);
          }
        }
        return true;
      }
    });
    this.addCommand({
      id: "export-current-print-dialog",
      name: "\u4F7F\u7528\u7CFB\u7EDF\u6253\u5370\u9884\u89C8\u5BFC\u51FA\u5F53\u524D\u7B14\u8BB0\uFF08\u5907\u7528\uFF09",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") return false;
        if (!checking) void this.exportCurrentNoteViaDialog();
        return true;
      }
    });
  }
  registerFileMenus() {
    this.registerEvent(
      this.app.workspace.on("files-menu", (menu, files) => {
        const mdFiles = this.resolveAbstractFilesToMarkdown(files);
        if (mdFiles.length === 0) return;
        menu.addSeparator();
        menu.addItem(
          (item) => item.setTitle(`\u{1F4F1} \u6279\u91CF\u5BFC\u51FA\u9009\u4E2D\u7684 ${mdFiles.length} \u7BC7\u4E3A\u5355\u9875\u957F\u6761 PDF`).setIcon("file-down").onClick(() => void this.exportFilesBatch(mdFiles))
        );
      })
    );
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (file instanceof import_obsidian4.TFolder) {
          const folderFiles = this.collectMarkdownFilesFromFolder(file);
          menu.addSeparator();
          menu.addItem(
            (item) => item.setTitle(`\u{1F4C1} \u6279\u91CF\u5BFC\u51FA\u6B64\u6587\u4EF6\u5939\u4E3A\u5355\u9875\u957F\u6761 PDF (${folderFiles.length} \u7BC7)`).setIcon("folder-down").onClick(() => {
              if (folderFiles.length === 0) {
                new import_obsidian4.Notice("\u26A0\uFE0F \u8BE5\u6587\u4EF6\u5939\u4E2D\u6CA1\u6709 Markdown \u7B14\u8BB0");
                return;
              }
              void this.exportFilesBatch(folderFiles);
            })
          );
          return;
        }
        if (file instanceof import_obsidian4.TFile && file.extension === "md") {
          menu.addSeparator();
          menu.addItem(
            (item) => item.setTitle("\u{1F4F1} \u5BFC\u51FA\u4E3A\u5355\u9875\u957F\u6761 PDF").setIcon("file-down").onClick(() => void this.exportFilesBatch([file]))
          );
        }
      })
    );
  }
  // ─── Core Export Flows ─────────────────────────────────────────────────────
  async exportCurrentNote() {
    const file = this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") {
      new import_obsidian4.Notice("\u26A0\uFE0F \u8BF7\u5148\u6253\u5F00\u4E00\u7BC7 Markdown \u7B14\u8BB0");
      return;
    }
    await this.exportFilesBatch([file]);
  }
  async exportCurrentNoteViaDialog() {
    const file = this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") {
      new import_obsidian4.Notice("\u26A0\uFE0F \u8BF7\u5148\u6253\u5F00\u4E00\u7BC7 Markdown \u7B14\u8BB0");
      return;
    }
    const notice = new import_obsidian4.Notice("\u6B63\u5728\u672C\u5730\u5316\u56FE\u7247\u5E76\u51C6\u5907\u6253\u5370\u9884\u89C8\u2026", 0);
    const localizer = new ImageLocalizer(this.app, this.settings);
    try {
      const built = await this.prepareStandaloneHtmlForFile(file, localizer);
      notice.hide();
      const plan = await printHtmlViaDialog(
        built.html,
        resolveEffectiveWidth(this.settings),
        this.settings.longNoteStrategy
      );
      new import_obsidian4.Notice(
        `\u5355\u9875\u5C3A\u5BF8 ${plan.pageWidthPx} \xD7 ${plan.pageHeightPx}px\uFF0C\u8BF7\u5728\u6253\u5370\u5BF9\u8BDD\u6846\u9009\u62E9\u300C\u53E6\u5B58\u4E3A PDF\u300D\u4E14\u8FB9\u8DDD\u9009\u300C\u65E0\u300D`,
        6e3
      );
    } catch (err) {
      notice.hide();
      console.error("[OnePagePDF] \u6253\u5370\u9884\u89C8\u5BFC\u51FA\u5931\u8D25:", err);
      new import_obsidian4.Notice(`\u274C \u6253\u5370\u9884\u89C8\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      localizer.clearCache();
    }
  }
  async exportFilesBatch(files) {
    if (!import_obsidian4.Platform.isDesktop) {
      new import_obsidian4.Notice("\u274C \u5355\u9875\u957F\u6761 PDF \u9759\u9ED8\u5BFC\u51FA\u4EC5\u652F\u6301 Obsidian \u684C\u9762\u7248");
      return null;
    }
    if (this.isExporting) {
      new import_obsidian4.Notice("\u23F3 \u5DF2\u6709\u5BFC\u51FA\u4EFB\u52A1\u6B63\u5728\u8FDB\u884C\uFF0C\u8BF7\u7A0D\u5019\u6216\u5148\u53D6\u6D88\u5F53\u524D\u4EFB\u52A1");
      return null;
    }
    const uniqueFiles = deduplicateFiles(files);
    if (uniqueFiles.length === 0) {
      new import_obsidian4.Notice("\u26A0\uFE0F \u672A\u627E\u5230\u53EF\u5BFC\u51FA\u7684 Markdown \u7B14\u8BB0");
      return null;
    }
    const vaultBasePath = this.getVaultBasePath();
    if (!vaultBasePath) {
      new import_obsidian4.Notice("\u274C \u65E0\u6CD5\u83B7\u53D6\u5F53\u524D Vault \u7684\u672C\u5730\u7EDD\u5BF9\u8DEF\u5F84");
      return null;
    }
    let resolvedCustomDir = this.settings.customExportPath;
    if (this.settings.exportMode === "ask-each-time") {
      const picked = await this.selectDirectoryDialog();
      if (!picked) return null;
      resolvedCustomDir = picked;
    } else if (this.settings.exportMode === "custom-dir" && !resolvedCustomDir) {
      const picked = await this.selectDirectoryDialog();
      if (!picked) return null;
      resolvedCustomDir = picked;
      this.settings.customExportPath = picked;
      await this.saveSettings();
    }
    this.isExporting = true;
    this.isCancelled = false;
    const startTime = Date.now();
    let processedTimeMs = 0;
    let processedCount = 0;
    const results = [];
    const usedOutputPaths = /* @__PURE__ */ new Set();
    const localizer = new ImageLocalizer(this.app, this.settings);
    let lastOutputDir = "";
    try {
      for (let i = 0; i < uniqueFiles.length; i++) {
        if (this.isCancelled) break;
        const file = uniqueFiles[i];
        const etaText = formatEtaSeconds(processedCount, processedTimeMs, uniqueFiles.length - i);
        this.emitProgress({
          running: true,
          current: i + 1,
          total: uniqueFiles.length,
          currentFilePath: file.path,
          stage: "\u672C\u5730\u5316\u56FE\u7247\u4E0E\u6392\u7248",
          etaText
        });
        const desiredPath = computeDesiredPdfPath({
          vaultBasePath,
          noteRelativePath: file.path,
          noteBasename: file.basename,
          exportMode: this.settings.exportMode,
          customExportDir: resolvedCustomDir,
          preserveStructure: this.settings.preserveStructure
        });
        const conflict = resolveConflictPath(
          desiredPath,
          this.settings.conflictPolicy,
          usedOutputPaths,
          (p) => fs3.existsSync(p)
        );
        if (conflict.action === "skip") {
          results.push({
            filePath: file.path,
            outputPath: conflict.path,
            status: "skipped",
            pageWidthPx: 0,
            pageHeightPx: 0,
            scale: 1,
            estimatedPages: 0,
            imageStats: { localEmbedded: 0, remoteDownloaded: 0, savedToVault: 0, failedUrls: [] },
            warnings: []
          });
          continue;
        }
        const itemStart = Date.now();
        try {
          const built = await this.prepareStandaloneHtmlForFile(file, localizer);
          if (this.isCancelled) break;
          this.emitProgress({
            running: true,
            current: i + 1,
            total: uniqueFiles.length,
            currentFilePath: file.path,
            stage: "\u751F\u6210\u5355\u9875 PDF",
            etaText
          });
          const rendered = await renderHtmlToSinglePagePdf({
            html: built.html,
            outputPath: conflict.path,
            settings: this.settings
          });
          const warnings = [...built.warnings];
          if (rendered.layoutPlan.warning) warnings.push(rendered.layoutPlan.warning);
          lastOutputDir = path5.dirname(rendered.outputPath);
          results.push({
            filePath: file.path,
            outputPath: rendered.outputPath,
            status: "success",
            pageWidthPx: rendered.layoutPlan.pageWidthPx,
            pageHeightPx: rendered.layoutPlan.pageHeightPx,
            scale: rendered.layoutPlan.scale,
            estimatedPages: rendered.layoutPlan.estimatedPages,
            imageStats: built.imageStats,
            warnings
          });
        } catch (err) {
          console.error(`[OnePagePDF] \u5BFC\u51FA\u5931\u8D25 [${file.path}]:`, err);
          results.push({
            filePath: file.path,
            outputPath: conflict.path,
            status: "failed",
            pageWidthPx: 0,
            pageHeightPx: 0,
            scale: 1,
            estimatedPages: 0,
            imageStats: { localEmbedded: 0, remoteDownloaded: 0, savedToVault: 0, failedUrls: [] },
            warnings: [],
            error: err instanceof Error ? err.message : String(err)
          });
        } finally {
          processedTimeMs += Date.now() - itemStart;
          processedCount++;
        }
      }
      const summary = {
        total: uniqueFiles.length,
        succeeded: results.filter((r) => r.status === "success").length,
        skipped: results.filter((r) => r.status === "skipped").length,
        failed: results.filter((r) => r.status === "failed").length,
        cancelled: this.isCancelled,
        elapsedMs: Date.now() - startTime,
        results,
        lastOutputDir
      };
      this.presentExportFeedback(summary);
      return summary;
    } finally {
      localizer.clearCache();
      this.isExporting = false;
      this.isCancelled = false;
      this.emitProgress({
        running: false,
        current: 0,
        total: 0,
        currentFilePath: "",
        stage: "",
        etaText: "\u2014"
      });
      this.hideProgressNotice();
    }
  }
  async prepareStandaloneHtmlForFile(file, localizer) {
    const rawMd = await this.app.vault.read(file);
    const parsed = parseFrontmatter(rawMd);
    const displayTitle = parsed.metadata.title || file.basename;
    const widthPx = resolveEffectiveWidth(this.settings);
    const preResult = await localizer.localizeMarkdownBeforeRender(file, rawMd, parsed.body, parsed.metadata);
    const host = document.createElement("div");
    host.className = "onepage-pdf-offscreen-host";
    host.style.cssText = `position:fixed;left:-99999px;top:0;width:${widthPx}px;visibility:hidden;pointer-events:none;`;
    document.body.appendChild(host);
    const bodyEl = document.createElement("div");
    bodyEl.className = "markdown-rendered";
    host.appendChild(bodyEl);
    const renderComp = new import_obsidian4.Component();
    renderComp.load();
    try {
      await import_obsidian4.MarkdownRenderer.render(this.app, preResult.markdownForRender, bodyEl, file.path, renderComp);
      await waitForAsyncMarkdownBlocks(bodyEl);
      const imageStats = await localizer.localizeRenderedDom(bodyEl, file, parsed.metadata, preResult);
      cleanRenderedDomForPdf(bodyEl);
      const sameH1 = bodyStartsWithMatchingHeading(bodyEl, displayTitle);
      const { html, strippedResidualOnlineUrls } = buildStandaloneHtml({
        title: displayTitle,
        metadata: parsed.metadata,
        renderedBodyHtml: bodyEl.innerHTML,
        bodyStartsWithSameH1: sameH1,
        settings: this.settings
      });
      const warnings = [];
      if (strippedResidualOnlineUrls.length > 0) {
        warnings.push(`\u5DF2\u5F3A\u5236\u62E6\u622A ${strippedResidualOnlineUrls.length} \u6761\u6B8B\u7559\u5728\u7EBF\u56FE\u7247\u94FE\u63A5`);
      }
      return { html, imageStats, warnings };
    } finally {
      renderComp.unload();
      host.remove();
    }
  }
  presentExportFeedback(summary) {
    const isSingle = summary.total === 1 && !summary.cancelled;
    if (isSingle && summary.results.length === 1) {
      const r = summary.results[0];
      if (r.status === "success") {
        const imgNote = r.imageStats.localEmbedded + r.imageStats.remoteDownloaded > 0 ? `\uFF0C\u5DF2\u672C\u5730\u5316\u56FE\u7247 ${r.imageStats.localEmbedded + r.imageStats.remoteDownloaded} \u5F20` : "";
        const failImgNote = r.imageStats.failedUrls.length > 0 ? `\uFF08${r.imageStats.failedUrls.length} \u5F20\u5728\u7EBF\u56FE\u4E0B\u8F7D\u5931\u8D25\u5DF2\u5360\u4F4D\uFF09` : "";
        new import_obsidian4.Notice(
          `\u2705 \u5355\u9875 PDF \u5DF2\u4FDD\u5B58\uFF1A${path5.basename(r.outputPath)} (${r.pageWidthPx}\xD7${r.pageHeightPx}px${imgNote})${failImgNote}`,
          6e3
        );
        if (r.warnings.length > 0) {
          new import_obsidian4.Notice(`\u2139\uFE0F ${r.warnings.join("\uFF1B")}`, 6e3);
        }
        if (this.settings.openPdfAfterSingleExport) {
          const { shell } = resolveElectronApis();
          if (shell?.openPath) {
            void shell.openPath(r.outputPath);
          }
        }
        return;
      }
      if (r.status === "skipped") {
        new import_obsidian4.Notice(`\u23ED\uFE0F \u5DF2\u8DF3\u8FC7\u540C\u540D PDF\uFF1A${path5.basename(r.outputPath)}`, 4e3);
        return;
      }
      new import_obsidian4.Notice(`\u274C \u5BFC\u51FA\u5931\u8D25\uFF1A${r.error || "\u672A\u77E5\u9519\u8BEF"}`, 7e3);
      return;
    }
    const statusLabel = summary.cancelled ? "\u23F9 \u6279\u91CF\u5BFC\u51FA\u5DF2\u4E2D\u6B62" : "\u2705 \u6279\u91CF\u5BFC\u51FA\u5B8C\u6210";
    new import_obsidian4.Notice(
      `${statusLabel}\uFF1A\u6210\u529F ${summary.succeeded} / \u8DF3\u8FC7 ${summary.skipped} / \u5931\u8D25 ${summary.failed}`,
      5e3
    );
    new ExportSummaryModal(this.app, summary).open();
  }
  // ─── Vault & Selection Utilities ───────────────────────────────────────────
  getVaultBasePath() {
    const adapter = this.app.vault.adapter;
    if (typeof adapter.getBasePath === "function") {
      return adapter.getBasePath();
    }
    return adapter.basePath || "";
  }
  getAllVaultFolders() {
    const folders = [];
    const walk = (folder) => {
      folders.push(folder);
      for (const child of folder.children) {
        if (child instanceof import_obsidian4.TFolder) walk(child);
      }
    };
    walk(this.app.vault.getRoot());
    return folders;
  }
  collectMarkdownFilesFromFolder(folder) {
    const results = [];
    const walk = (f) => {
      for (const child of f.children) {
        if (child instanceof import_obsidian4.TFile && child.extension === "md") {
          results.push(child);
        } else if (child instanceof import_obsidian4.TFolder && this.settings.includeSubfolders) {
          walk(child);
        }
      }
    };
    walk(folder);
    return results.sort((a, b) => a.path.localeCompare(b.path, "zh-CN"));
  }
  resolveAbstractFilesToMarkdown(items) {
    const collected = [];
    for (const item of items) {
      if (item instanceof import_obsidian4.TFile && item.extension === "md") {
        collected.push(item);
      } else if (item instanceof import_obsidian4.TFolder) {
        collected.push(...this.collectMarkdownFilesFromFolder(item));
      }
    }
    return deduplicateFiles(collected);
  }
  resolveFolderByPath(folderPath) {
    if (folderPath === "" || folderPath === "/") {
      return this.app.vault.getRoot();
    }
    const af = this.app.vault.getAbstractFileByPath(folderPath);
    return af instanceof import_obsidian4.TFolder ? af : null;
  }
  resolveSelectionItemsToFiles(selections) {
    const abstractItems = [];
    for (const sel of selections) {
      const af = sel.type === "folder" ? this.resolveFolderByPath(sel.path) : this.app.vault.getAbstractFileByPath(sel.path);
      if (af) abstractItems.push(af);
    }
    return this.resolveAbstractFilesToMarkdown(abstractItems);
  }
  getCurrentlySelectedExplorerItems() {
    const items = [];
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (leaf.view.getViewType() === "file-explorer") {
        const view = leaf.view;
        const selectedDoms = view.tree?.selectedDoms;
        if (selectedDoms && typeof selectedDoms[Symbol.iterator] === "function") {
          for (const dom of selectedDoms) {
            const candidate = dom?.file;
            if (candidate instanceof import_obsidian4.TAbstractFile) {
              items.push(candidate);
            } else if (typeof candidate?.path === "string") {
              const af = this.app.vault.getAbstractFileByPath(candidate.path);
              if (af) items.push(af);
            }
          }
        }
        const selection = view.selectedFiles || view.selectedItems || view.selection || [];
        if (selection && typeof selection[Symbol.iterator] === "function") {
          for (const it of selection) {
            const itemPath = it?.path || (it instanceof import_obsidian4.TAbstractFile ? it.path : null);
            if (typeof itemPath === "string") {
              const af = this.app.vault.getAbstractFileByPath(itemPath);
              if (af) items.push(af);
            }
          }
        }
      }
    });
    const map = /* @__PURE__ */ new Map();
    for (const it of items) map.set(it.path, it);
    return Array.from(map.values());
  }
  async selectDirectoryDialog() {
    if (!import_obsidian4.Platform.isDesktop) return this.getVaultBasePath();
    try {
      const { dialog } = resolveElectronApis();
      const defaultPath = this.settings.customExportPath || this.getVaultBasePath();
      if (dialog && typeof dialog.showOpenDialog === "function") {
        const result = await dialog.showOpenDialog({
          title: "\u9009\u62E9\u5355\u9875 PDF \u5BFC\u51FA\u76EE\u5F55",
          defaultPath,
          properties: ["openDirectory", "createDirectory", "dontAddToRecent"],
          buttonLabel: "\u5BFC\u51FA\u5230\u6B64\u76EE\u5F55"
        });
        if (result && !result.canceled && result.filePaths?.length > 0) {
          return result.filePaths[0];
        }
        return null;
      }
      if (dialog && typeof dialog.showOpenDialogSync === "function") {
        const paths = dialog.showOpenDialogSync({
          title: "\u9009\u62E9\u5355\u9875 PDF \u5BFC\u51FA\u76EE\u5F55",
          defaultPath,
          properties: ["openDirectory", "createDirectory", "dontAddToRecent"],
          buttonLabel: "\u5BFC\u51FA\u5230\u6B64\u76EE\u5F55"
        });
        if (Array.isArray(paths) && paths.length > 0) return paths[0];
        return null;
      }
      new import_obsidian4.Notice("\u274C \u65E0\u6CD5\u8C03\u8D77\u7CFB\u7EDF\u6587\u4EF6\u5939\u9009\u62E9\u7A97\u53E3\uFF0C\u8BF7\u76F4\u63A5\u5728\u8BBE\u7F6E\u4E2D\u586B\u5199\u8DEF\u5F84");
      return null;
    } catch (err) {
      console.error("[OnePagePDF] \u76EE\u5F55\u9009\u62E9\u5BF9\u8BDD\u6846\u51FA\u9519:", err);
      new import_obsidian4.Notice("\u274C \u6253\u5F00\u6587\u4EF6\u5939\u9009\u62E9\u7A97\u53E3\u5931\u8D25");
      return null;
    }
  }
  // ─── Progress Reporting ────────────────────────────────────────────────────
  emitProgress(progress) {
    this.currentProgress = progress;
    for (const fn of this.progressListeners) {
      try {
        fn(progress);
      } catch {
      }
    }
    if (progress.running && this.settings.showProgress) {
      this.showProgressNotice(progress);
    }
  }
  showProgressNotice(progress) {
    const pct = progress.total > 0 ? Math.min(100, Math.round(progress.current / progress.total * 100)) : 0;
    const filled = Math.round(pct / 10);
    const bar = "\u2588".repeat(filled) + "\u2591".repeat(10 - filled);
    const shortName = path5.basename(progress.currentFilePath);
    const text = progress.total > 1 ? `\u{1F4F1} \u5355\u9875 PDF [${bar}] ${pct}% (${progress.current}/${progress.total})
${progress.stage}\uFF1A${shortName}
\u9884\u8BA1\u5269\u4F59\uFF1A${progress.etaText}` : `\u{1F4F1} \u5355\u9875 PDF\uFF1A${progress.stage}
${shortName}`;
    if (this.progressNotice && this.progressTextEl) {
      this.progressTextEl.setText(text);
      return;
    }
    this.progressNotice = new import_obsidian4.Notice("", 0);
    const container = this.progressNotice.noticeEl;
    if (!container) {
      this.progressNotice.setMessage(text);
      return;
    }
    container.empty();
    this.progressTextEl = container.createDiv({ text });
    this.progressTextEl.style.whiteSpace = "pre-line";
    if (progress.total > 1) {
      const btnWrap = container.createDiv({ cls: "onepage-pdf-notice-actions" });
      const cancelBtn = btnWrap.createEl("button", { text: "\u23F9 \u53D6\u6D88\u5BFC\u51FA" });
      cancelBtn.addEventListener("click", () => {
        this.cancelActiveBatch();
        cancelBtn.disabled = true;
        cancelBtn.setText("\u6B63\u5728\u53D6\u6D88\u2026");
      });
    }
  }
  hideProgressNotice() {
    if (this.progressNotice) {
      this.progressNotice.hide();
      this.progressNotice = null;
    }
    this.progressTextEl = null;
  }
};
function deduplicateFiles(files) {
  const seen = /* @__PURE__ */ new Set();
  const unique = [];
  for (const f of files) {
    if (!seen.has(f.path)) {
      seen.add(f.path);
      unique.push(f);
    }
  }
  return unique;
}
async function waitForAsyncMarkdownBlocks(rootEl) {
  const hasAsyncBlocks = () => {
    const pendingMermaid = Array.from(rootEl.querySelectorAll(".mermaid")).some((el) => !el.querySelector("svg"));
    const pendingEmbeds = Array.from(rootEl.querySelectorAll(".internal-embed")).some(
      (el) => !el.classList.contains("is-loaded") && el.childElementCount === 0
    );
    return pendingMermaid || pendingEmbeds;
  };
  if (!hasAsyncBlocks()) {
    await sleep(40);
    return;
  }
  const deadline = Date.now() + 2500;
  while (Date.now() < deadline && hasAsyncBlocks()) {
    await sleep(80);
  }
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  CSS_DPI,
  DEFAULT_SETTINGS,
  ImageLocalizer,
  MAX_SAFE_HEIGHT_PX,
  MIN_AUTO_SCALE,
  PLACEHOLDER_TRANSPARENT_GIF,
  WIDTH_PRESET_MAP,
  buildArticleHeaderHtml,
  buildAttachmentFileName,
  buildRefererCandidates,
  buildStandaloneHtml,
  computeDesiredPdfPath,
  computeSinglePageLayout,
  createOfflineImagePlaceholderDataUri,
  decodeHtmlEntities,
  decodeLocalFilesystemPath,
  deduplicateFiles,
  detectImageMimeFromBytes,
  escapeHtml,
  extractRemoteImageUrlsFromMarkdown,
  findMarkdownCodeRanges,
  findOnlineImageUrlsInHtml,
  formatEtaSeconds,
  getRecommendedPaddingX,
  getThemeBackgroundColor,
  guessMimeFromPathOrUrl,
  isRemoteHttpUrl,
  isValidPdfBuffer,
  mimeToExtension,
  neutralizeOnlineImagesInHtml,
  normalizeRemoteImageUrl,
  parseFrontmatter,
  resolveConflictPath,
  resolveEffectiveWidth,
  runWithConcurrency,
  sanitizeBatchSelections,
  sanitizeFileName,
  sanitizeSettings,
  stripWikiLinksToText
});
