import * as path from "path";
import * as crypto from "crypto";
import type {
  ArticleMetadata,
  ConflictPolicy,
  ExportPathMode,
  LongNoteStrategy,
  PageLayoutPlan,
  ParsedFrontmatter,
  RemoteImageMatch,
} from "./types";

export const CSS_DPI = 96;
/** Safely under Chromium / PDF 1.7 200-inch (19,200px) single-page limit */
export const MAX_SAFE_HEIGHT_PX = 18800;
export const MIN_AUTO_SCALE = 0.25;
export const PLACEHOLDER_TRANSPARENT_GIF =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function decodeHtmlEntities(input: string): string {
  if (!input || !input.includes("&")) return input;
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos|#39);/g, (full, entity: string) => {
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
        const codePoint = entity.startsWith("#x") || entity.startsWith("#X")
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
        if (Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff) {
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

function unquoteYamlValue(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    const inner = trimmed.slice(1, -1);
    return trimmed.startsWith('"') ? inner.replace(/\\"/g, '"').replace(/\\\\/g, "\\") : inner.replace(/''/g, "'");
  }
  return trimmed;
}

export function stripWikiLinksToText(raw: string): string {
  return raw.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target: string, alias?: string) => {
    return (alias || target).trim();
  });
}

export function parseFrontmatter(markdown: string): ParsedFrontmatter {
  const normalized = markdown.replace(/^\uFEFF/, "");
  const match = normalized.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!match) {
    return { metadata: {}, body: normalized, hasFrontmatter: false };
  }

  const yamlBlock = match[1];
  const body = normalized.slice(match[0].length);
  const rawFields = new Map<string, string | string[]>();

  const lines = yamlBlock.split(/\r?\n/);
  let currentKey: string | null = null;
  let currentList: string[] | null = null;
  let currentBlockScalar = false;

  const commitList = () => {
    if (currentKey && currentList) {
      rawFields.set(currentKey, currentList);
    }
    currentList = null;
  };

  for (const line of lines) {
    if (/^\s*$/.test(line) || /^\s*#/.test(line)) continue;

    // Support both indented ("  - item") and zero-indent ("- item") YAML sequences under an active key
    const listMatch = line.match(/^\s*-\s+(.*)$/);
    if (listMatch && currentKey && !currentBlockScalar) {
      if (!currentList) currentList = [];
      const val = unquoteYamlValue(listMatch[1]);
      if (val) currentList.push(val);
      continue;
    }

    // Handle indented continuation lines of multiline scalars (including |, >, |-, >-)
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
        // YAML folded/literal block scalar marker; accumulate following indented lines
        currentBlockScalar = true;
        rawFields.set(currentKey, "");
      } else if (rest.startsWith("[") && rest.endsWith("]")) {
        const items = rest
          .slice(1, -1)
          .split(",")
          .map((s) => unquoteYamlValue(s))
          .filter(Boolean);
        rawFields.set(currentKey, items);
        currentKey = null;
      } else {
        rawFields.set(currentKey, unquoteYamlValue(rest));
      }
    }
  }
  commitList();

  const pickString = (...keys: string[]): string | undefined => {
    for (const k of keys) {
      const val = rawFields.get(k);
      if (typeof val === "string" && val.trim()) {
        return stripWikiLinksToText(val.trim());
      }
      if (Array.isArray(val) && val.length > 0) {
        const joined = val.map((v) => stripWikiLinksToText(v)).filter(Boolean).join("、");
        if (joined) return joined;
      }
    }
    return undefined;
  };

  const pickList = (...keys: string[]): string[] | undefined => {
    for (const k of keys) {
      const val = rawFields.get(k);
      if (Array.isArray(val) && val.length > 0) {
        return val.map((v) => stripWikiLinksToText(v)).filter(Boolean);
      }
      if (typeof val === "string" && val.trim()) {
        return val
          .split(/[,，]/)
          .map((s) => stripWikiLinksToText(s.trim()))
          .filter(Boolean);
      }
    }
    return undefined;
  };

  const metadata: ArticleMetadata = {
    title: pickString("title"),
    author: pickString("author", "authors", "creator"),
    source: pickString("source", "url", "link", "original_url"),
    published: pickString("published", "date", "created", "publish_date"),
    description: pickString("description", "summary", "excerpt"),
    tags: pickList("tags", "tag"),
  };

  return { metadata, body, hasFrontmatter: true };
}

export function normalizeRemoteImageUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim().replace(/^<|>$/g, "").trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//") && trimmed.length > 3) return `https:${trimmed}`;
  return null;
}

export function isRemoteHttpUrl(rawUrl: string): boolean {
  return normalizeRemoteImageUrl(rawUrl) !== null;
}

interface CodeRange {
  start: number;
  end: number;
}

/** Find ranges of fenced code blocks and inline code spans so we never rewrite images inside code */
export function findMarkdownCodeRanges(markdown: string): CodeRange[] {
  const ranges: CodeRange[] = [];
  let i = 0;
  const n = markdown.length;

  while (i < n) {
    // Check fenced code block at start of line (CommonMark §4.5: backtick fence info string cannot contain backticks)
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

    // Check inline code span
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

function isInsideRanges(pos: number, ranges: CodeRange[]): boolean {
  for (const r of ranges) {
    if (pos >= r.start && pos < r.end) return true;
    if (r.start > pos) break;
  }
  return false;
}

function parseHtmlAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  // Skip `<img`
  const inner = tag.replace(/^<\s*img\b/i, "").replace(/\/?\s*>$/, "");
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(inner)) !== null) {
    const name = m[1].toLowerCase();
    const rawVal = m[2] ?? m[3] ?? m[4] ?? "";
    attrs[name] = decodeHtmlEntities(rawVal);
  }
  return attrs;
}

/**
 * Extract remote image references from Markdown (both `![alt](url)` and `<img ...>`),
 * skipping fenced code blocks and inline code spans.
 */
export function extractRemoteImageUrlsFromMarkdown(markdown: string): RemoteImageMatch[] {
  const codeRanges = findMarkdownCodeRanges(markdown);
  const matches: RemoteImageMatch[] = [];
  const n = markdown.length;

  // 1. Scan Markdown image syntax ![alt](dest "title") with balanced parentheses support
  let i = 0;
  while (i < n) {
    if (markdown[i] === "!" && markdown[i + 1] === "[" && !isInsideRanges(i, codeRanges)) {
      const start = i;
      // Parse alt (allow one level of nested brackets)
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
        while (k < n && (markdown[k] === " " || markdown[k] === "\t")) k++;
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
            if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") break;
            k++;
          }
          rawUrl = markdown.slice(urlStart, k);
        }

        // Parse optional title before closing `)`
        while (k < n && (markdown[k] === " " || markdown[k] === "\t")) k++;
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
        while (k < n && (markdown[k] === " " || markdown[k] === "\t")) k++;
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
              end,
            });
          }
          i = end;
          continue;
        }
      }
    }
    i++;
  }

  // 2. Scan HTML <img ...> tags (including lazy-loaded data-src / data-original attributes)
  const imgTagRe = /<img\b[^>]*>/gi;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgTagRe.exec(markdown)) !== null) {
    const start = imgMatch.index;
    const end = start + imgMatch[0].length;
    if (isInsideRanges(start, codeRanges)) continue;
    // Skip if already overlapped by a markdown match
    if (matches.some((m) => start < m.end && end > m.start)) continue;

    const attrs = parseHtmlAttributes(imgMatch[0]);
    const lazyCandidates = [attrs["data-src"], attrs["data-original"], attrs["data-actualsrc"], attrs["data-lazy-src"]];
    let chosenUrl: string | null = null;
    let chosenRaw = "";

    // Always prefer real lazy-load URLs (data-src / data-original / etc.) over placeholder src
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
        end,
      });
    }
  }

  matches.sort((a, b) => a.start - b.start);
  return matches;
}

/**
 * Inspect magic bytes first to verify payload is genuinely an image (never an HTML 403 error page!).
 */
export function detectImageMimeFromBytes(
  bytes: Uint8Array,
  contentTypeHeader?: string,
  url?: string
): string | null {
  if (!bytes || bytes.length < 4) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // GIF: GIF87a / GIF89a
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return "image/gif";
  }
  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return "image/bmp";
  }
  // ICO / CUR: 00 00 01 00 or 00 00 02 00
  if (bytes[0] === 0x00 && bytes[1] === 0x00 && (bytes[2] === 0x01 || bytes[2] === 0x02) && bytes[3] === 0x00) {
    return "image/x-icon";
  }
  // TIFF
  if (
    (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
    (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a)
  ) {
    return "image/tiff";
  }
  // ISO BMFF (AVIF / HEIC): offset 4..8 == "ftyp"
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (brand === "avif" || brand === "avis") return "image/avif";
    if (brand === "heic" || brand === "heix" || brand === "hevc" || brand === "mif1") return "image/heic";
  }

  // Strictly check SVG text format (allowing optional UTF-8 BOM, XML declaration, and leading XML comments)
  const headText = Buffer.from(bytes.subarray(0, Math.min(bytes.length, 1024)))
    .toString("utf8")
    .replace(/^\uFEFF/, "")
    .trimStart();
  const withoutXmlPreamble = headText
    .replace(/^<\?xml\b[^>]*\?>\s*/i, "")
    .replace(/^(?:<!--[\s\S]*?-->\s*)+/, "")
    .replace(/^<!doctype\s+svg\b[^>]*>\s*/i, "")
    .trimStart()
    .toLowerCase();

  if (withoutXmlPreamble.startsWith("<svg")) {
    return "image/svg+xml";
  }

  // Strictly reject any unrecognized binary, XML error (<Error>AccessDenied</Error>), HTML 403, JSON, or plain text
  void contentTypeHeader;
  void url;
  return null;
}

export function guessMimeFromPathOrUrl(pathOrUrl: string): string | null {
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

export function mimeToExtension(mime: string): string {
  const map: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/svg+xml": "svg",
    "image/avif": "avif",
    "image/bmp": "bmp",
    "image/x-icon": "ico",
    "image/tiff": "tiff",
    "image/heic": "heic",
  };
  return map[mime.toLowerCase()] || "png";
}

export function buildRefererCandidates(imageUrl: string, articleSourceUrl?: string): Array<string | undefined> {
  const candidates: Array<string | undefined> = [];
  const add = (val: string | undefined) => {
    if (!candidates.includes(val)) candidates.push(val);
  };

  let host = "";
  let imageOrigin: string | undefined;
  try {
    const parsed = new URL(imageUrl);
    host = parsed.hostname.toLowerCase();
    imageOrigin = `${parsed.origin}/`;
  } catch {
    // ignore malformed URL
  }

  if (host.includes("qpic.cn") || host.includes("qlogo.cn") || host.includes("weixin.qq.com")) {
    add("https://mp.weixin.qq.com/");
    add(undefined);
  } else if (host.includes("zhimg.com")) {
    add("https://www.zhihu.com/");
    add(undefined);
  } else if (host.includes("hdslb.com")) {
    add("https://www.bilibili.com/");
    add(undefined);
  } else if (host.includes("byteimg.com") || host.includes("juejin.cn")) {
    add("https://juejin.cn/");
    add(undefined);
  } else if (host.includes("csdnimg.cn")) {
    add("https://blog.csdn.net/");
    add(undefined);
  } else if (host.includes("xhscdn.com")) {
    add("https://www.xiaohongshu.com/");
    add(undefined);
  } else if (host.includes("jianshu.io")) {
    add("https://www.jianshu.com/");
    add(undefined);
  }

  if (articleSourceUrl) {
    try {
      const srcParsed = new URL(articleSourceUrl);
      add(`${srcParsed.origin}/`);
    } catch {
      // ignore invalid source URL
    }
  }

  if (imageOrigin) add(imageOrigin);
  add(undefined);

  return candidates;
}

export function buildAttachmentFileName(url: string, mime: string, index: number): string {
  const ext = mimeToExtension(mime);
  const hash = crypto.createHash("md5").update(url).digest("hex").slice(0, 8);
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("");
  return `onepage_${stamp}_${String(index + 1).padStart(2, "0")}_${hash}.${ext}`;
}

export function computeSinglePageLayout(
  rawWidthPx: number,
  rawHeightPx: number,
  strategy: LongNoteStrategy
): PageLayoutPlan {
  const layoutWidthPx = Math.max(320, Math.ceil(rawWidthPx));
  // Add small safety buffer to prevent 0.5px subpixel rounding from spilling onto an empty 2nd page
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
      estimatedPages: 1,
    };
  }

  if (strategy === "auto-scale") {
    const rawScale = MAX_SAFE_HEIGHT_PX / contentHeightPx;
    if (rawScale >= MIN_AUTO_SCALE) {
      // Round slightly down so IEEE-754 precision never pushes scaledHeightPx past MAX_SAFE_HEIGHT_PX
      const scale = Math.max(MIN_AUTO_SCALE, Math.floor(rawScale * 100000) / 100000);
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
        warning: `文章总高度 ${contentHeightPx}px 超过 PDF 200 英寸上限，已自动按 ${Math.round(scale * 100)}% 等比矢量微缩以保持严格单页。`,
      };
    }

    // Extreme length (> 75,200px): even at 0.25x it exceeds 200 inches, fallback to smart-split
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
      warning: `文章极长（${contentHeightPx}px），超出单页极限，已自动切换为防截断长页分段（约 ${pages} 页）。`,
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
    warning: `文章总高度 ${contentHeightPx}px 超过 195 英寸，已按防截断模式分为约 ${estimatedPages} 页。`,
  };
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").trim() || "untitled";
}

export interface OutputPathInput {
  vaultBasePath: string;
  noteRelativePath: string; // Vault-relative path like "Clippings/tech/post.md"
  noteBasename: string;
  exportMode: ExportPathMode;
  customExportDir: string;
  preserveStructure: boolean;
}

export function computeDesiredPdfPath(input: OutputPathInput): string {
  const safeBase = sanitizeFileName(input.noteBasename);
  const relDir = path.posix.dirname(input.noteRelativePath);
  const normalizedRelDir = relDir === "." ? "" : relDir;

  if (input.exportMode === "same-dir") {
    const dir = normalizedRelDir
      ? path.join(input.vaultBasePath, ...normalizedRelDir.split("/"))
      : input.vaultBasePath;
    return path.join(dir, `${safeBase}.pdf`);
  }

  const targetRoot = input.customExportDir || input.vaultBasePath;
  if (input.preserveStructure && normalizedRelDir) {
    return path.join(targetRoot, ...normalizedRelDir.split("/"), `${safeBase}.pdf`);
  }
  return path.join(targetRoot, `${safeBase}.pdf`);
}

export function resolveConflictPath(
  desiredPath: string,
  policy: ConflictPolicy,
  usedPaths: Set<string>,
  existsFn: (p: string) => boolean,
  caseInsensitive = process.platform === "darwin" || process.platform === "win32"
): { action: "write" | "skip"; path: string } {
  const toKey = (p: string) => (caseInsensitive ? p.toLowerCase() : p);
  const initialKey = toKey(desiredPath);

  if (policy === "skip") {
    if (existsFn(desiredPath) || usedPaths.has(initialKey)) {
      return { action: "skip", path: desiredPath };
    }
    usedPaths.add(initialKey);
    return { action: "write", path: desiredPath };
  }

  if (policy === "overwrite") {
    // Still disambiguate colliding paths within the SAME batch (e.g. flat custom-dir with duplicate basenames)
    if (!usedPaths.has(initialKey)) {
      usedPaths.add(initialKey);
      return { action: "write", path: desiredPath };
    }
  }

  // Rename policy (or same-batch filename collision in overwrite mode)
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

/**
 * Deterministic gate: inspect generated standalone HTML and return any remaining online image URLs.
 * Restricts CSS url(...) scanning strictly to style="..." attributes and <style> blocks
 * so code blocks / prose mentioning url(https://...) are never falsely flagged.
 */
export function findOnlineImageUrlsInHtml(html: string): string[] {
  const found: string[] = [];

  // 1. <img ... src|srcset|data-src|data-original="..."> and <source ... srcset|src="...">
  const mediaTagRe = /<(?:img|source)\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = mediaTagRe.exec(html)) !== null) {
    const tag = m[0];
    const attrRe = /\b(src|srcset|data-src|data-original|data-actualsrc|data-lazy-src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
    let a: RegExpExecArray | null;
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

  // 2. <image href|xlink:href="http..."> inside SVG
  const svgImageRe = /<image\b[^>]*>/gi;
  while ((m = svgImageRe.exec(html)) !== null) {
    const attrRe = /\b(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
    let a: RegExpExecArray | null;
    while ((a = attrRe.exec(m[0])) !== null) {
      const val = (a[1] ?? a[2] ?? "").trim();
      if (/^(?:https?:)?\/\//i.test(val)) found.push(val);
    }
  }

  // 3. CSS url("http...") ONLY inside inline style="..." attributes and <style>...</style> blocks
  const cssUrlRe = /url\(\s*["']?((?:https?:)?\/\/[^"')]+)["']?\s*\)/gi;
  const styleAttrRe = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  while ((m = styleAttrRe.exec(html)) !== null) {
    const styleVal = m[1] ?? m[2] ?? "";
    let u: RegExpExecArray | null;
    cssUrlRe.lastIndex = 0;
    while ((u = cssUrlRe.exec(styleVal)) !== null) {
      found.push(u[1].trim());
    }
  }

  const styleBlockRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  while ((m = styleBlockRe.exec(html)) !== null) {
    const cssText = m[1] || "";
    let u: RegExpExecArray | null;
    cssUrlRe.lastIndex = 0;
    while ((u = cssUrlRe.exec(cssText)) !== null) {
      found.push(u[1].trim());
    }
  }

  return found;
}

/**
 * Tag/attribute-scoped hard gate: replaces any residual online image URL in HTML with offline SVG placeholders
 * (or CSS `none`) without touching prose, `<a href>`, or `<pre><code>` blocks.
 */
export function neutralizeOnlineImagesInHtml(html: string): { html: string; neutralizedUrls: string[] } {
  const neutralizedUrls: string[] = [];

  // 1. Neutralize <img> tags with any remote src/srcset/data-* attributes
  let out = html.replace(/<img\b[^>]*>/gi, (tag) => {
    const altMatch = tag.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const alt = decodeHtmlEntities(altMatch?.[1] ?? altMatch?.[2] ?? "");

    let nextTag = tag.replace(
      /\b(srcset|data-src|data-original|data-actualsrc|data-lazy-src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi,
      (full, attrName: string, v1: string, v2: string, v3: string) => {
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
      (full, v1: string, v2: string, v3: string) => {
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

  // 2. Neutralize <source> tags with remote src/srcset
  out = out.replace(/<source\b[^>]*>/gi, (tag) =>
    tag.replace(
      /\b(src|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi,
      (full, attrName: string, v1: string, v2: string, v3: string) => {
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

  // 3. Neutralize SVG <image href|xlink:href="http...">
  out = out.replace(/<image\b[^>]*>/gi, (tag) =>
    tag.replace(
      /\b((?:xlink:)?href)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
      (full, attrName: string, v1: string, v2: string) => {
        const val = (v1 ?? v2 ?? "").trim();
        if (/^(?:https?:)?\/\//i.test(val)) {
          neutralizedUrls.push(val);
          const placeholder = createOfflineImagePlaceholderDataUri("SVG图片", decodeHtmlEntities(val));
          return `${attrName}="${placeholder}"`;
        }
        return full;
      }
    )
  );

  // 4. Neutralize CSS url(http...) inside style="..." attributes and <style> blocks only
  const replaceCssUrls = (cssText: string) =>
    cssText.replace(/url\(\s*["']?((?:https?:)?\/\/[^"')]+)["']?\s*\)/gi, (_, rawUrl: string) => {
      neutralizedUrls.push(rawUrl.trim());
      return "none";
    });

  out = out.replace(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (full, v1: string, v2: string) => {
    const quote = v1 !== undefined ? '"' : "'";
    const val = v1 ?? v2 ?? "";
    const replaced = replaceCssUrls(val);
    return replaced === val ? full : `style=${quote}${replaced}${quote}`;
  });

  out = out.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (full, cssText: string) => {
    const replaced = replaceCssUrls(cssText);
    return replaced === cssText ? full : full.replace(cssText, replaced);
  });

  return { html: out, neutralizedUrls };
}

export function createOfflineImagePlaceholderDataUri(alt: string, sourceUrl: string): string {
  const shortAlt = (alt || "图片未能下载到本地").slice(0, 48);
  let host = "外部图片";
  try {
    host = new URL(sourceUrl).hostname;
  } catch {
    // ignore
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="560" height="96" viewBox="0 0 560 96">
  <rect x="1" y="1" width="558" height="94" rx="8" fill="#f5f5f7" stroke="#d2d2d7" stroke-width="1.5" stroke-dasharray="5 4"/>
  <text x="280" y="40" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif" font-size="14" font-weight="600" fill="#6e6e73">离线占位：${escapeHtml(shortAlt)}</text>
  <text x="280" y="64" text-anchor="middle" font-family="-apple-system,PingFang SC,sans-serif" font-size="12" fill="#86868b">原在线图片无法本地化（${escapeHtml(host)}）</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

export function isValidPdfBuffer(buf: Uint8Array | Buffer | null | undefined): boolean {
  if (!buf || buf.length < 100) return false;
  // %PDF-
  return buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46 && buf[4] === 0x2d;
}

export function formatEtaSeconds(processedCount: number, processedElapsedMs: number, remainingFiles: number): string {
  if (processedCount <= 0 || remainingFiles <= 0) return "—";
  const avgMs = processedElapsedMs / processedCount;
  const secs = Math.max(1, Math.ceil((avgMs * remainingFiles) / 1000));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}m ${rem}s`;
}

export async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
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
