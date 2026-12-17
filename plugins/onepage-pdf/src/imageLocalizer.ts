import { App, TFile, requestUrl } from "obsidian";
import * as fs from "fs";
import * as path from "path";
import type { ArticleMetadata, ImageLocalizationStats, OnePagePdfSettings } from "./types";
import {
  PLACEHOLDER_TRANSPARENT_GIF,
  buildAttachmentFileName,
  buildRefererCandidates,
  createOfflineImagePlaceholderDataUri,
  detectImageMimeFromBytes,
  escapeHtml,
  extractRemoteImageUrlsFromMarkdown,
  normalizeRemoteImageUrl,
  runWithConcurrency,
} from "./utils";

export interface DownloadedImage {
  url: string;
  mime: string;
  bytes: Uint8Array;
  dataUri: string;
}

export interface PreRenderLocalizationResult {
  markdownForRender: string;
  tokenMap: Map<string, { dataUri: string; originalTitle: string; failed: boolean; sourceUrl: string }>;
  stats: ImageLocalizationStats;
}

const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "bmp", "ico", "avif", "tif", "tiff", "heic"]);

export class ImageLocalizer {
  private app: App;
  private settings: OnePagePdfSettings;
  private remoteCache = new Map<string, DownloadedImage | null>();
  private savedVaultFileCache = new Map<string, TFile>();

  constructor(app: App, settings: OnePagePdfSettings) {
    this.app = app;
    this.settings = settings;
  }

  clearCache(): void {
    this.remoteCache.clear();
    this.savedVaultFileCache.clear();
  }

  /**
   * Phase 1 (Pre-Render): Scan Markdown for remote image URLs, download them with anti-hotlink handling,
   * optionally save to Vault and rewrite the source .md note, and produce an in-memory Markdown string
   * that contains ZERO online image URLs (uses tiny 1x1 data URI tokens resolved in Phase 2).
   */
  async localizeMarkdownBeforeRender(
    file: TFile,
    rawMarkdown: string,
    bodyMarkdown: string,
    metadata: ArticleMetadata
  ): Promise<PreRenderLocalizationResult> {
    const stats: ImageLocalizationStats = {
      localEmbedded: 0,
      remoteDownloaded: 0,
      savedToVault: 0,
      failedUrls: [],
    };
    const tokenMap = new Map<string, { dataUri: string; originalTitle: string; failed: boolean; sourceUrl: string }>();

    const matches = extractRemoteImageUrlsFromMarkdown(bodyMarkdown);
    if (matches.length === 0) {
      return { markdownForRender: bodyMarkdown, tokenMap, stats };
    }

    // Deduplicate remote URLs to download once
    const uniqueUrls = Array.from(new Set(matches.map((m) => m.normalizedUrl)));
    await runWithConcurrency(uniqueUrls, this.settings.imageDownloadConcurrency, async (url) => {
      await this.downloadRemoteImage(url, metadata.source);
    });

    // Optional: persist downloaded remote images into Vault & rewrite source .md note
    const vaultFileByUrl = new Map<string, TFile>();
    if (this.settings.saveRemoteImagesToVault) {
      let saveIdx = 0;
      for (const url of uniqueUrls) {
        const downloaded = this.remoteCache.get(url);
        if (!downloaded) continue;
        const cachedVaultFile = this.savedVaultFileCache.get(url);
        if (cachedVaultFile && this.app.vault.getAbstractFileByPath(cachedVaultFile.path) instanceof TFile) {
          vaultFileByUrl.set(url, cachedVaultFile);
          continue;
        }
        try {
          const filename = buildAttachmentFileName(url, downloaded.mime, saveIdx++);
          const targetPath = await this.app.fileManager.getAvailablePathForAttachment(filename, file.path);
          const parentDir = path.posix.dirname(targetPath);
          if (parentDir && parentDir !== "." && !this.app.vault.getAbstractFileByPath(parentDir)) {
            await this.app.vault.createFolder(parentDir).catch(() => {});
          }
          const copyBuf = new Uint8Array(downloaded.bytes).buffer;
          const created = await this.app.vault.createBinary(targetPath, copyBuf);
          vaultFileByUrl.set(url, created);
          this.savedVaultFileCache.set(url, created);
          stats.savedToVault++;
        } catch (err) {
          console.warn(`[OnePagePDF] 保存远程图片到 Vault 失败 (${url}):`, err);
        }
      }

      if (vaultFileByUrl.size > 0) {
        const frontmatterPrefix = rawMarkdown.slice(0, rawMarkdown.length - bodyMarkdown.length);
        let updatedBody = "";
        let lastPos = 0;
        let changed = false;
        for (const m of matches) {
          updatedBody += bodyMarkdown.slice(lastPos, m.start);
          const savedFile = vaultFileByUrl.get(m.normalizedUrl);
          if (savedFile) {
            const generatedLink = this.app.fileManager.generateMarkdownLink(savedFile, file.path, undefined, m.alt || undefined);
            const embedLink = generatedLink.startsWith("!") ? generatedLink : `!${generatedLink}`;
            updatedBody += embedLink;
            changed = true;
          } else {
            updatedBody += m.fullMatch;
          }
          lastPos = m.end;
        }
        updatedBody += bodyMarkdown.slice(lastPos);
        const updatedRaw = frontmatterPrefix + updatedBody;
        if (changed && updatedRaw !== rawMarkdown) {
          try {
            await this.app.vault.modify(file, updatedRaw);
          } catch (err) {
            console.warn(`[OnePagePDF] 回写本地图片链接到笔记失败 (${file.path}):`, err);
          }
        }
      }
    }

    // Build zero-online-URL in-memory Markdown for Obsidian's MarkdownRenderer
    const countedSuccess = new Set<string>();
    const countedFailed = new Set<string>();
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
          sourceUrl: m.normalizedUrl,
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
          sourceUrl: m.normalizedUrl,
        });
      }

      const encodedTitle = encodeTokenTitle(tokenId, m.title);
      if (m.kind === "html") {
        // Preserve optional explicit width/height from original HTML <img> tag
        const widthAttr = m.fullMatch.match(/\bwidth\s*=\s*(?:"([^"]+)"|'([^']+)'|(\d+))/i);
        const heightAttr = m.fullMatch.match(/\bheight\s*=\s*(?:"([^"]+)"|'([^']+)'|(\d+))/i);
        const sizeParts: string[] = [];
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
  async localizeRenderedDom(
    rootEl: HTMLElement,
    file: TFile,
    metadata: ArticleMetadata,
    preResult: PreRenderLocalizationResult
  ): Promise<ImageLocalizationStats> {
    const stats: ImageLocalizationStats = {
      localEmbedded: preResult.stats.localEmbedded,
      remoteDownloaded: preResult.stats.remoteDownloaded,
      savedToVault: preResult.stats.savedToVault,
      failedUrls: [...preResult.stats.failedUrls],
    };
    const failedSet = new Set(stats.failedUrls);

    // 1. Ensure Obsidian .internal-embed image embeds have actual <img> elements even if offscreen
    const embedSpans = Array.from(rootEl.querySelectorAll<HTMLElement>(".internal-embed"));
    for (const span of embedSpans) {
      const existingImg = span.querySelector("img");
      if (existingImg) continue;
      const rawSrc = span.getAttribute("src") || "";
      if (!rawSrc) continue;
      const linkpath = rawSrc.split("#")[0].trim();
      const target = this.app.metadataCache.getFirstLinkpathDest(linkpath, file.path);
      if (target instanceof TFile && IMAGE_EXTENSIONS.has(target.extension.toLowerCase())) {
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

    // 2. Remove <source> elements inside <picture> so remote srcset never overrides localized <img>
    for (const sourceEl of Array.from(rootEl.querySelectorAll("picture source"))) {
      sourceEl.remove();
    }

    // 3. Process every <img> element
    const imgEls = Array.from(rootEl.querySelectorAll<HTMLImageElement>("img"));
    await runWithConcurrency(imgEls, this.settings.imageDownloadConcurrency, async (img) => {
      // Strip lazy-loading and alternate remote attributes immediately
      const rawLazy =
        img.getAttribute("data-src") ||
        img.getAttribute("data-original") ||
        img.getAttribute("data-actualsrc") ||
        img.getAttribute("data-lazy-src") ||
        "";
      img.removeAttribute("srcset");
      img.removeAttribute("sizes");
      img.removeAttribute("loading");
      img.removeAttribute("decoding");
      img.removeAttribute("data-src");
      img.removeAttribute("data-original");
      img.removeAttribute("data-actualsrc");
      img.removeAttribute("data-lazy-src");

      // Case A: Pre-downloaded placeholder token from Phase 1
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
          const finalUri = entry.failed
            ? entry.dataUri
            : await this.maybeOptimizeDataUri(entry.dataUri);
          img.src = finalUri;
          if (entry.failed) img.classList.add("onepage-pdf-img-placeholder");
          return;
        }
      }

      // Case B: Direct vault path injected from unresolved .internal-embed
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
      // Prefer valid remote lazy-load attribute (data-src / data-original / etc.) before placeholder src
      const effectiveSrc = normalizedLazy || rawSrc;

      // Case C: Already inline data URI (and no remote lazy data-src overriding it)
      if (!normalizedLazy && effectiveSrc.startsWith("data:image/")) {
        img.src = await this.maybeOptimizeDataUri(effectiveSrc);
        stats.localEmbedded++;
        return;
      }

      // Case D: Residual remote HTTP/HTTPS URL (e.g. from transcluded ![[note]] or raw HTML)
      const normalizedRemote = normalizedLazy || normalizedRawSrc;
      if (normalizedRemote) {
        let downloaded = await this.downloadRemoteImage(normalizedRemote, metadata.source);
        // If lazy URL failed and original src is a distinct remote URL, try original src as fallback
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

      // Case E: Local attachment (app://, capacitor://, file://, or relative Vault path)
      const parentEmbedSrc = img.closest(".internal-embed")?.getAttribute("src") || "";
      const localDataUri = await this.resolveLocalImageToDataUri(effectiveSrc, parentEmbedSrc, file);
      if (localDataUri) {
        img.src = await this.maybeOptimizeDataUri(localDataUri);
        stats.localEmbedded++;
      } else if (effectiveSrc) {
        img.src = createOfflineImagePlaceholderDataUri(img.alt || "本地图片缺失", effectiveSrc);
        img.classList.add("onepage-pdf-img-placeholder");
      }
    });

    // 4. Localize SVG <image href|xlink:href="...">
    const svgImages = Array.from(rootEl.querySelectorAll("svg image"));
    for (const svgImg of svgImages) {
      const href = svgImg.getAttribute("href") || svgImg.getAttribute("xlink:href") || "";
      const norm = normalizeRemoteImageUrl(href);
      if (!norm) continue;
      const downloaded = await this.downloadRemoteImage(norm, metadata.source);
      const replacement = downloaded
        ? downloaded.dataUri
        : createOfflineImagePlaceholderDataUri("SVG图片", norm);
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

    // 5. Localize inline style background-image: url(...)
    const styledEls = Array.from(rootEl.querySelectorAll<HTMLElement>("[style*='url(']"));
    for (const el of styledEls) {
      const styleAttr = el.getAttribute("style");
      if (!styleAttr) continue;
      const bgRe = /url\(\s*["']?((?:https?:)?\/\/[^"')]+)["']?\s*\)/gi;
      const urls: string[] = [];
      let m: RegExpExecArray | null;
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
          // Remove broken remote background image cleanly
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

    // 6. Wait for all <img> elements to decode cleanly
    await Promise.all(
      imgEls.map((img) => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 4000);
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

  async downloadRemoteImage(rawUrl: string, articleSourceUrl?: string): Promise<DownloadedImage | null> {
    const normalized = normalizeRemoteImageUrl(rawUrl);
    if (!normalized) return null;

    if (this.remoteCache.has(normalized)) {
      return this.remoteCache.get(normalized) ?? null;
    }

    const referers = buildRefererCandidates(normalized, articleSourceUrl);
    const maxAttempts = Math.max(1, this.settings.imageDownloadRetries + 1);
    const timeoutMs = Math.max(5000, this.settings.imageDownloadTimeoutSec * 1000);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const referer = referers[Math.min(attempt, referers.length - 1)];
      try {
        const headers: Record<string, string> = {
          "User-Agent": DEFAULT_USER_AGENT,
          Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
          "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        };
        if (referer) {
          headers.Referer = referer;
        }

        const resp = await withTimeout(
          requestUrl({
            url: normalized,
            method: "GET",
            headers,
            throw: false,
          }),
          timeoutMs,
          `下载图片超时 (${Math.round(timeoutMs / 1000)}s)`
        );

        if (resp.status >= 200 && resp.status < 300 && resp.arrayBuffer && resp.arrayBuffer.byteLength > 0) {
          const bytes = new Uint8Array(resp.arrayBuffer);
          const ctHeader = resp.headers?.["content-type"] || resp.headers?.["Content-Type"];
          const mime = detectImageMimeFromBytes(bytes, ctHeader, normalized);
          if (mime) {
            const b64 = Buffer.from(bytes).toString("base64");
            const result: DownloadedImage = {
              url: normalized,
              mime,
              bytes,
              dataUri: `data:${mime};base64,${b64}`,
            };
            this.remoteCache.set(normalized, result);
            return result;
          }
        }
      } catch (err) {
        if (attempt === maxAttempts - 1) {
          console.warn(`[OnePagePDF] 在线图片下载失败 (${normalized}):`, err);
        }
      }
    }

    this.remoteCache.set(normalized, null);
    return null;
  }

  private async readVaultFileAsDataUri(vaultRelPath: string): Promise<string | null> {
    const abstract = this.app.vault.getAbstractFileByPath(vaultRelPath);
    if (!(abstract instanceof TFile)) return null;
    try {
      const arrBuf = await this.app.vault.readBinary(abstract);
      const bytes = new Uint8Array(arrBuf);
      const mime = detectImageMimeFromBytes(bytes, undefined, abstract.path);
      if (!mime) return null;
      return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
    } catch (err) {
      console.warn(`[OnePagePDF] 读取本地 Vault 图片失败 (${vaultRelPath}):`, err);
      return null;
    }
  }

  private async resolveLocalImageToDataUri(
    imgSrc: string,
    parentEmbedSrc: string,
    sourceFile: TFile
  ): Promise<string | null> {
    // 1. Resolve via parent .internal-embed[src]
    if (parentEmbedSrc) {
      const linkpath = parentEmbedSrc.split("#")[0].trim();
      const tfile = this.app.metadataCache.getFirstLinkpathDest(linkpath, sourceFile.path);
      if (tfile instanceof TFile) {
        const uri = await this.readVaultFileAsDataUri(tfile.path);
        if (uri) return uri;
      }
    }

    // 2. Resolve relative path via Obsidian metadataCache
    if (imgSrc && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(imgSrc)) {
      const cleanRel = safeDecodeUri(imgSrc.split("?")[0].split("#")[0]);
      const tfile = this.app.metadataCache.getFirstLinkpathDest(cleanRel, sourceFile.path);
      if (tfile instanceof TFile) {
        const uri = await this.readVaultFileAsDataUri(tfile.path);
        if (uri) return uri;
      }
      // Try joining relative to current note's parent folder
      const noteDir = path.posix.dirname(sourceFile.path);
      const joined = noteDir === "." ? cleanRel : path.posix.normalize(path.posix.join(noteDir, cleanRel));
      const directUri = await this.readVaultFileAsDataUri(joined.replace(/^\.\//, ""));
      if (directUri) return directUri;
    }

    // 3. Decode Obsidian app:// / capacitor:// / file:// absolute filesystem URL
    const absPath = decodeLocalFilesystemPath(imgSrc);
    if (absPath && fs.existsSync(absPath)) {
      try {
        const buf = await fs.promises.readFile(absPath);
        const bytes = new Uint8Array(buf);
        const mime = detectImageMimeFromBytes(bytes, undefined, absPath);
        if (!mime) return null;
        return `data:${mime};base64,${buf.toString("base64")}`;
      } catch (err) {
        console.warn(`[OnePagePDF] 读取磁盘本地图片失败 (${absPath}):`, err);
      }
    }

    return null;
  }

  private async maybeOptimizeDataUri(dataUri: string): Promise<string> {
    if (!this.settings.optimizeLargeImages) return dataUri;
    // Skip SVG, GIF (keep vector/animation crisp) and tiny placeholders
    if (
      dataUri.startsWith("data:image/svg+xml") ||
      dataUri.startsWith("data:image/gif") ||
      dataUri.length < 60_000
    ) {
      return dataUri;
    }

    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("image decode failed"));
        img.src = dataUri;
      });

      const maxW = this.settings.maxImageWidthPx;
      if (img.naturalWidth <= maxW && dataUri.length < 300_000) {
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

      // Keep PNG if it has transparency; otherwise JPEG saves significant space
      const outMime = isPng ? "image/png" : "image/jpeg";
      const compressed = canvas.toDataURL(outMime, this.settings.imageJpegQuality);
      return compressed.length < dataUri.length ? compressed : dataUri;
    } catch {
      return dataUri;
    }
  }
}

export function decodeLocalFilesystemPath(rawSrc: string): string | null {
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

  // Obsidian desktop uses app://<vault-hash>/<absolute-path>
  const appMatch = withoutQuery.match(/^(?:app|capacitor):\/\/[^/]+(\/.*)$/i);
  if (appMatch) {
    let decoded = safeDecodeUri(appMatch[1]);
    // Windows drive letter like /C:/Users/...
    if (/^\/[A-Za-z]:\//.test(decoded)) {
      decoded = decoded.slice(1);
    }
    return decoded;
  }

  if (path.isAbsolute(withoutQuery)) {
    return safeDecodeUri(withoutQuery);
  }

  return null;
}

function safeDecodeUri(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function encodeTokenTitle(tokenId: string, originalTitle: string): string {
  return `onepage-img:${tokenId}|${originalTitle}`;
}

function decodeTokenTitle(raw: string): { tokenId: string; originalTitle: string } | null {
  if (!raw.startsWith("onepage-img:")) return null;
  const barIdx = raw.indexOf("|");
  if (barIdx === -1) return null;
  return {
    tokenId: raw.slice("onepage-img:".length, barIdx),
    originalTitle: raw.slice(barIdx + 1),
  };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function withTimeout<T>(promise: Promise<T>, ms: number, errMsg: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return Promise.race([
    promise.finally(() => {
      if (timer !== null) clearTimeout(timer);
    }),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(errMsg)), ms);
    }),
  ]);
}
