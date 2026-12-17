import type { ArticleMetadata, OnePagePdfSettings, ThemePreset } from "./types";
import { resolveEffectiveWidth } from "./settings";
import { escapeHtml, neutralizeOnlineImagesInHtml } from "./utils";

interface ThemeTokens {
  bg: string;
  fg: string;
  muted: string;
  subtleBg: string;
  codeBg: string;
  border: string;
  link: string;
  quoteBorder: string;
  quoteText: string;
  markBg: string;
  tableHeaderBg: string;
  tableZebraBg: string;
  cardBg: string;
  hrColor: string;
}

export const THEME_TOKENS: Record<ThemePreset, ThemeTokens> = {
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
    hrColor: "#e5e5ea",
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
    hrColor: "#e2d9cb",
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
    hrColor: "#2e2e34",
  },
};

export function getThemeBackgroundColor(theme: ThemePreset): string {
  return THEME_TOKENS[theme]?.bg || "#ffffff";
}

/**
 * Strip Obsidian interactive controls and clean internal links before serializing rendered DOM to PDF HTML.
 */
export function cleanRenderedDomForPdf(bodyEl: HTMLElement): void {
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
    "iframe",
  ];

  for (const sel of removeSelectors) {
    for (const el of Array.from(bodyEl.querySelectorAll(sel))) {
      el.remove();
    }
  }

  // Convert Obsidian internal wiki links into clean styled spans (avoid dead app:// links in PDF)
  for (const a of Array.from(bodyEl.querySelectorAll<HTMLAnchorElement>("a.internal-link"))) {
    const span = document.createElement("span");
    span.className = "onepage-internal-link";
    span.innerHTML = a.innerHTML;
    a.replaceWith(span);
  }

  // Ensure external links keep crisp http/https hrefs only
  for (const a of Array.from(bodyEl.querySelectorAll<HTMLAnchorElement>("a[href]"))) {
    const href = (a.getAttribute("href") || "").trim();
    if (!/^(?:https?:|mailto:|#)/i.test(href)) {
      a.removeAttribute("href");
    }
  }

  // Flatten empty paragraphs that sometimes remain after frontmatter or comment blocks
  for (const p of Array.from(bodyEl.querySelectorAll("p"))) {
    if (!p.textContent?.trim() && p.children.length === 0) {
      p.remove();
    }
  }
}

export function buildArticleHeaderHtml(
  title: string,
  metadata: ArticleMetadata,
  settings: OnePagePdfSettings,
  bodyStartsWithSameH1: boolean
): string {
  const parts: string[] = [];

  if (settings.showTitle && title && !bodyStartsWithSameH1) {
    parts.push(`<h1 class="onepage-doc-title">${escapeHtml(title)}</h1>`);
  }

  if (settings.showFrontmatterCard) {
    const metaItems: string[] = [];
    if (metadata.author) {
      metaItems.push(`<span class="onepage-meta-item">作者：${escapeHtml(metadata.author)}</span>`);
    }
    if (metadata.published) {
      metaItems.push(`<span class="onepage-meta-item">日期：${escapeHtml(metadata.published)}</span>`);
    }
    if (metadata.source && /^https?:\/\//i.test(metadata.source)) {
      let label = metadata.source;
      try {
        const u = new URL(metadata.source);
        label = u.hostname.replace(/^www\./, "");
      } catch {
        // keep raw
      }
      metaItems.push(
        `<span class="onepage-meta-item">来源：<a class="onepage-source-link" href="${escapeHtml(metadata.source)}">${escapeHtml(label)}</a></span>`
      );
    }

    const tagsHtml =
      metadata.tags && metadata.tags.length > 0
        ? `<div class="onepage-meta-tags">${metadata.tags
            .slice(0, 8)
            .map((t) => `<span class="onepage-tag">#${escapeHtml(t.replace(/^#/, ""))}</span>`)
            .join("")}</div>`
        : "";

    const descHtml = metadata.description
      ? `<p class="onepage-meta-desc">${escapeHtml(metadata.description)}</p>`
      : "";

    if (metaItems.length > 0 || descHtml || tagsHtml) {
      parts.push(
        `<div class="onepage-meta-card">` +
          (metaItems.length > 0 ? `<div class="onepage-meta-row">${metaItems.join('<span class="onepage-meta-sep">·</span>')}</div>` : "") +
          descHtml +
          tagsHtml +
          `</div>`
      );
    }
  }

  if (parts.length === 0) return "";
  return `<header class="onepage-doc-header">${parts.join("\n")}</header>`;
}

export function bodyStartsWithMatchingHeading(bodyEl: HTMLElement, expectedTitle: string): boolean {
  const firstEl = bodyEl.firstElementChild;
  if (!firstEl || firstEl.tagName.toLowerCase() !== "h1") return false;
  const normalize = (s: string) => s.replace(/\s+/g, "").toLowerCase();
  return normalize(firstEl.textContent || "") === normalize(expectedTitle);
}

export function buildStandaloneHtml(options: {
  title: string;
  metadata: ArticleMetadata;
  renderedBodyHtml: string;
  bodyStartsWithSameH1: boolean;
  settings: OnePagePdfSettings;
}): { html: string; strippedResidualOnlineUrls: string[] } {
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
