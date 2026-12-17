import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Module from "node:module";

// Minimal deterministic PNG header (8-byte signature + IHDR chunk)
const VALID_PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const VALID_WEBP_BYTES = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "binary");
const VALID_AVIF_BYTES = Buffer.from("\x00\x00\x00\x1cftypavif\x00\x00\x00\x00", "binary");
const VALID_SVG_BYTES = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>', "utf8");
const HTML_403_BYTES = Buffer.from("<!DOCTYPE html><html><body>403 Forbidden</body></html>", "utf8");

let mockRequestHandler = async () => ({ status: 404, headers: {}, arrayBuffer: new ArrayBuffer(0) });

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "obsidian") {
    class Dummy {}
    return {
      App: Dummy,
      Component: class {
        load() {}
        unload() {}
      },
      MarkdownRenderer: { async render() {} },
      Plugin: class {
        app = {};
        async loadData() {
          return {};
        }
        async saveData() {}
        registerEvent() {}
        addCommand() {}
        addRibbonIcon() {}
        addSettingTab() {}
      },
      PluginSettingTab: Dummy,
      Setting: Dummy,
      Modal: class {
        open() {}
        close() {}
      },
      Notice: class {
        setMessage() {}
        hide() {}
      },
      TFile: class {
        constructor(p) {
          this.path = p;
          this.extension = path.extname(p).replace(/^\./, "");
          this.basename = path.basename(p, path.extname(p));
        }
      },
      TFolder: Dummy,
      TAbstractFile: Dummy,
      Menu: Dummy,
      Platform: { isDesktop: true },
      requestUrl: (req) => mockRequestHandler(req),
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

const mod = await import("./main.js");
const {
  DEFAULT_SETTINGS,
  MAX_SAFE_HEIGHT_PX,
  parseFrontmatter,
  extractRemoteImageUrlsFromMarkdown,
  detectImageMimeFromBytes,
  buildRefererCandidates,
  decodeLocalFilesystemPath,
  computeSinglePageLayout,
  computeDesiredPdfPath,
  resolveConflictPath,
  findOnlineImageUrlsInHtml,
  buildStandaloneHtml,
  createOfflineImagePlaceholderDataUri,
  isValidPdfBuffer,
  sanitizeSettings,
  resolveEffectiveWidth,
  deduplicateFiles,
  ImageLocalizer,
  decodeHtmlEntities,
  neutralizeOnlineImagesInHtml,
  findMarkdownCodeRanges,
} = mod;
const OnePagePdfPlugin = typeof mod.default === "function" ? mod.default : mod.default?.default;

test("DEFAULT_SETTINGS honors user preferences (same-dir, 680px reader width, non-destructive image embed)", () => {
  assert.equal(DEFAULT_SETTINGS.exportMode, "same-dir");
  assert.equal(DEFAULT_SETTINGS.widthPreset, "reader-680");
  assert.equal(resolveEffectiveWidth(DEFAULT_SETTINGS), 680);
  assert.equal(DEFAULT_SETTINGS.saveRemoteImagesToVault, false);
});

test("parseFrontmatter extracts Web Clipper YAML fields, strips wikilinks, and removes YAML from body", () => {
  const md = [
    "---",
    'title: "深度解析：单页 PDF 排版"',
    "author:",
    '  - "[[张三|张工]]"',
    '  - "[[李四]]"',
    "source: https://mp.weixin.qq.com/s/abc123",
    "published: 2026-12-01",
    'description: "一份完整的剪藏测试文章"',
    "tags: [clippings, reading]",
    "---",
    "",
    "# 正文开始",
    "第一段内容。",
  ].join("\r\n");

  const parsed = parseFrontmatter(md);
  assert.equal(parsed.hasFrontmatter, true);
  assert.equal(parsed.metadata.title, "深度解析：单页 PDF 排版");
  assert.equal(parsed.metadata.author, "张工、李四");
  assert.equal(parsed.metadata.source, "https://mp.weixin.qq.com/s/abc123");
  assert.equal(parsed.metadata.published, "2026-12-01");
  assert.equal(parsed.metadata.description, "一份完整的剪藏测试文章");
  assert.deepEqual(parsed.metadata.tags, ["clippings", "reading"]);
  assert.ok(parsed.body.trim().startsWith("# 正文开始"));
  assert.ok(!parsed.body.includes("published: 2026-12-01"));
});

test("extractRemoteImageUrlsFromMarkdown handles markdown, parentheses, angle brackets, WeChat data-src, and ignores code blocks", () => {
  const md = [
    "![图1](https://example.com/path/img_(1).png \"标题\")",
    "![图2](<https://example.com/my photo.jpg>)",
    "![协议相对](//mmbiz.qpic.cn/mmbiz_png/abc/640?wx_fmt=png)",
    '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" data-src="https://mmbiz.qpic.cn/mmbiz_jpg/lazy/640" alt="微信懒加载" />',
    "![本地图](assets/local.png)",
    "行内代码 `![忽略1](https://ignored.example.com/inline.png)` 不应提取。",
    "```markdown",
    "![忽略2](https://ignored.example.com/fenced.png)",
    '<img src="https://ignored.example.com/fenced-html.jpg">',
    "```",
  ].join("\n");

  const matches = extractRemoteImageUrlsFromMarkdown(md);
  assert.equal(matches.length, 4);
  assert.equal(matches[0].normalizedUrl, "https://example.com/path/img_(1).png");
  assert.equal(matches[0].title, "标题");
  assert.equal(matches[1].normalizedUrl, "https://example.com/my photo.jpg");
  assert.equal(matches[2].normalizedUrl, "https://mmbiz.qpic.cn/mmbiz_png/abc/640?wx_fmt=png");
  assert.equal(matches[3].kind, "html");
  assert.equal(matches[3].normalizedUrl, "https://mmbiz.qpic.cn/mmbiz_jpg/lazy/640");
  assert.equal(matches[3].alt, "微信懒加载");
});

test("detectImageMimeFromBytes identifies real formats by magic bytes and rejects HTML/JSON error pages", () => {
  assert.equal(detectImageMimeFromBytes(VALID_PNG_BYTES, undefined, "https://mmbiz.qpic.cn/noext"), "image/png");
  assert.equal(detectImageMimeFromBytes(VALID_JPEG_BYTES), "image/jpeg");
  assert.equal(detectImageMimeFromBytes(VALID_WEBP_BYTES), "image/webp");
  assert.equal(detectImageMimeFromBytes(VALID_AVIF_BYTES), "image/avif");
  assert.equal(detectImageMimeFromBytes(VALID_SVG_BYTES), "image/svg+xml");

  // Even when URL ends in .png or header lies, HTML error page MUST be rejected
  assert.equal(detectImageMimeFromBytes(HTML_403_BYTES, "image/png", "https://example.com/fake.png"), null);
  assert.equal(
    detectImageMimeFromBytes(Buffer.from('{"code":403,"msg":"denied"}', "utf8"), "application/json", "a.jpg"),
    null
  );
});

test("buildRefererCandidates adapts anti-hotlink referers for WeChat, Zhihu, and article source", () => {
  const wxRefs = buildRefererCandidates("https://mmbiz.qpic.cn/mmbiz_png/123/640", "https://mp.weixin.qq.com/s/xyz");
  assert.equal(wxRefs[0], "https://mp.weixin.qq.com/");
  assert.ok(wxRefs.includes(undefined));

  const zhihuRefs = buildRefererCandidates("https://picx.zhimg.com/v2-abc.jpg");
  assert.equal(zhihuRefs[0], "https://www.zhihu.com/");

  const customRefs = buildRefererCandidates("https://cdn.foo.com/a.jpg", "https://blog.bar.com/post/1");
  assert.equal(customRefs[0], "https://blog.bar.com/");
});

test("decodeLocalFilesystemPath decodes Obsidian app:// and file:// URLs with Chinese/encoded names", () => {
  assert.equal(
    decodeLocalFilesystemPath("app://1234abcd/Users/fei/Documents/obsidian_note/assets/%E5%9B%BE%201.png?1734400000"),
    "/Users/fei/Documents/obsidian_note/assets/图 1.png"
  );
  assert.equal(
    decodeLocalFilesystemPath("file:///Users/fei/Documents/test%20image.jpg"),
    "/Users/fei/Documents/test image.jpg"
  );
});

test("computeSinglePageLayout keeps standard notes 1:1 and scales super-long notes strictly under 200 inches", () => {
  const normal = computeSinglePageLayout(680, 5200, "auto-scale");
  assert.equal(normal.mode, "single");
  assert.equal(normal.scale, 1);
  assert.equal(normal.estimatedPages, 1);
  assert.equal(normal.pageWidthPx, 680);
  assert.equal(normal.pageHeightPx, 5204);

  const superLongScaled = computeSinglePageLayout(680, 28000, "auto-scale");
  assert.equal(superLongScaled.mode, "auto-scale");
  assert.equal(superLongScaled.estimatedPages, 1);
  assert.ok(superLongScaled.scale < 1 && superLongScaled.scale > 0.5);
  assert.ok(superLongScaled.pageHeightPx <= MAX_SAFE_HEIGHT_PX);
  assert.ok(superLongScaled.pageHeightIn < 200);
  assert.ok(superLongScaled.warning);

  const superLongSplit = computeSinglePageLayout(680, 28000, "smart-split");
  assert.equal(superLongSplit.mode, "smart-split");
  assert.equal(superLongSplit.scale, 1);
  assert.equal(superLongSplit.pageHeightPx, MAX_SAFE_HEIGHT_PX);
  assert.equal(superLongSplit.estimatedPages, 2);

  // Extreme note (> 80,000px) gracefully falls back rather than exceeding 200in
  const extreme = computeSinglePageLayout(680, 90000, "auto-scale");
  assert.equal(extreme.mode, "smart-split");
  assert.ok(extreme.pageHeightIn < 200);
});

test("computeDesiredPdfPath defaults to same directory as source .md and respects custom-dir structure", () => {
  assert.equal(
    computeDesiredPdfPath({
      vaultBasePath: "/vault",
      noteRelativePath: "Clippings/2026/深度好文.md",
      noteBasename: "深度好文",
      exportMode: "same-dir",
      customExportDir: "/exports",
      preserveStructure: true,
    }),
    path.join("/vault", "Clippings", "2026", "深度好文.pdf")
  );

  assert.equal(
    computeDesiredPdfPath({
      vaultBasePath: "/vault",
      noteRelativePath: "README.md",
      noteBasename: "README",
      exportMode: "same-dir",
      customExportDir: "",
      preserveStructure: true,
    }),
    path.join("/vault", "README.pdf")
  );

  assert.equal(
    computeDesiredPdfPath({
      vaultBasePath: "/vault",
      noteRelativePath: "Clippings/2026/a.md",
      noteBasename: "a",
      exportMode: "custom-dir",
      customExportDir: "/exports",
      preserveStructure: true,
    }),
    path.join("/exports", "Clippings", "2026", "a.pdf")
  );

  assert.equal(
    computeDesiredPdfPath({
      vaultBasePath: "/vault",
      noteRelativePath: "Clippings/2026/a.md",
      noteBasename: "a",
      exportMode: "custom-dir",
      customExportDir: "/exports",
      preserveStructure: false,
    }),
    path.join("/exports", "a.pdf")
  );
});

test("resolveConflictPath enforces overwrite, skip, rename, and in-batch deduplication", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "onepage-pdf-test-"));
  try {
    const existing = path.join(tmpDir, "note.pdf");
    fs.writeFileSync(existing, "%PDF-1.4\n...");

    const usedSkip = new Set();
    const resSkip = resolveConflictPath(existing, "skip", usedSkip, (p) => fs.existsSync(p));
    assert.equal(resSkip.action, "skip");

    const usedRename = new Set();
    const resRename1 = resolveConflictPath(existing, "rename", usedRename, (p) => fs.existsSync(p));
    assert.equal(resRename1.action, "write");
    assert.equal(resRename1.path, path.join(tmpDir, "note_1.pdf"));
    const resRename2 = resolveConflictPath(existing, "rename", usedRename, (p) => fs.existsSync(p));
    assert.equal(resRename2.path, path.join(tmpDir, "note_2.pdf"));

    // Overwrite overwrites existing disk file, yet still prevents two notes in SAME batch colliding
    const usedOverwrite = new Set();
    const resOv1 = resolveConflictPath(existing, "overwrite", usedOverwrite, (p) => fs.existsSync(p));
    assert.equal(resOv1.path, existing);
    const resOv2 = resolveConflictPath(existing, "overwrite", usedOverwrite, (p) => fs.existsSync(p));
    assert.equal(resOv2.path, path.join(tmpDir, "note_1.pdf"));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("findOnlineImageUrlsInHtml and buildStandaloneHtml guarantee ZERO online image URLs in exported HTML", () => {
  const cleanBody = `<p>本地内嵌图：</p><img src="data:image/png;base64,AAAA" alt="ok" /><p><a href="https://example.com">原文外链可保留</a></p>`;
  const cleanBuilt = buildStandaloneHtml({
    title: "测试文章",
    metadata: { author: "测试者", source: "https://example.com/post", published: "2026-12-17" },
    renderedBodyHtml: cleanBody,
    bodyStartsWithSameH1: false,
    settings: DEFAULT_SETTINGS,
  });
  assert.equal(cleanBuilt.strippedResidualOnlineUrls.length, 0);
  assert.deepEqual(findOnlineImageUrlsInHtml(cleanBuilt.html), []);
  assert.ok(cleanBuilt.html.includes("测试文章"));
  assert.ok(cleanBuilt.html.includes("作者：测试者"));
  assert.ok(cleanBuilt.html.includes('href="https://example.com"'));

  // Residual online images must be caught & neutralized by the hard gate
  const leakyBody = `<img src="https://evil.example.com/a.jpg" /><div style="background-image:url(https://evil.example.com/bg.png)"></div>`;
  const leakyBuilt = buildStandaloneHtml({
    title: "兜底校验",
    metadata: {},
    renderedBodyHtml: leakyBody,
    bodyStartsWithSameH1: true,
    settings: DEFAULT_SETTINGS,
  });
  assert.equal(leakyBuilt.strippedResidualOnlineUrls.length, 2);
  assert.deepEqual(findOnlineImageUrlsInHtml(leakyBuilt.html), []);
  // Title should NOT be duplicated when bodyStartsWithSameH1 === true
  assert.ok(!leakyBuilt.html.includes('class="onepage-doc-title"'));
});

test("createOfflineImagePlaceholderDataUri and isValidPdfBuffer produce valid offline data & PDF checks", () => {
  const uri = createOfflineImagePlaceholderDataUri("封面图", "https://cdn.example.com/cover.png");
  assert.ok(uri.startsWith("data:image/svg+xml;base64,"));
  const decodedSvg = Buffer.from(uri.split(",")[1], "base64").toString("utf8");
  assert.ok(decodedSvg.includes("封面图"));
  assert.ok(decodedSvg.includes("cdn.example.com"));

  assert.equal(isValidPdfBuffer(Buffer.from("not a pdf")), false);
  assert.equal(isValidPdfBuffer(Buffer.from("%PDF-1.7")), false); // too short
  assert.equal(isValidPdfBuffer(Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(200, 0x20)])), true);
});

test("sanitizeSettings clamps invalid inputs and deduplicateFiles preserves order while removing duplicates", () => {
  const sanitized = sanitizeSettings({
    exportMode: "bogus",
    widthPreset: "iphone-430",
    fontSizePx: 999,
    lineHeight: 0.1,
    batchSelections: [
      { type: "folder", path: "Clippings" },
      { type: "folder", path: "Clippings" },
      { type: "file", path: "" },
      { type: "file", path: "a.md" },
    ],
  });
  assert.equal(sanitized.exportMode, "same-dir");
  assert.equal(sanitized.widthPreset, "iphone-430");
  assert.equal(resolveEffectiveWidth(sanitized), 430);
  assert.equal(sanitized.fontSizePx, 24);
  assert.equal(sanitized.lineHeight, 1.3);
  assert.deepEqual(sanitized.batchSelections, [
    { type: "folder", path: "Clippings" },
    { type: "file", path: "a.md" },
  ]);

  const deduped = deduplicateFiles([{ path: "a.md" }, { path: "b.md" }, { path: "a.md" }]);
  assert.deepEqual(
    deduped.map((f) => f.path),
    ["a.md", "b.md"]
  );
});

test("ImageLocalizer downloads & deduplicates remote images, rejects 403 HTML, and supports optional vault writeback preserving frontmatter", async () => {
  let requestCount = 0;
  mockRequestHandler = async (req) => {
    requestCount++;
    if (req.url.includes("good.png")) {
      return {
        status: 200,
        headers: { "content-type": "image/png" },
        arrayBuffer: VALID_PNG_BYTES.buffer.slice(
          VALID_PNG_BYTES.byteOffset,
          VALID_PNG_BYTES.byteOffset + VALID_PNG_BYTES.byteLength
        ),
      };
    }
    // Anti-hotlink HTML error page masquerading as image
    return {
      status: 200,
      headers: { "content-type": "text/html" },
      arrayBuffer: HTML_403_BYTES.buffer.slice(
        HTML_403_BYTES.byteOffset,
        HTML_403_BYTES.byteOffset + HTML_403_BYTES.byteLength
      ),
    };
  };

  const savedBinaries = [];
  let modifiedNoteContent = null;
  const mockApp = {
    vault: {
      getAbstractFileByPath: () => null,
      createFolder: async () => {},
      createBinary: async (p, buf) => {
        savedBinaries.push({ path: p, size: buf.byteLength });
        return { path: p };
      },
      modify: async (_file, content) => {
        modifiedNoteContent = content;
      },
    },
    fileManager: {
      getAvailablePathForAttachment: async (name) => `assets/${name}`,
      generateMarkdownLink: (savedFile) => `[[${savedFile.path}]]`,
    },
  };

  const rawMd = [
    "---",
    'title: "测试剪藏"',
    "source: https://mp.weixin.qq.com/s/test",
    "---",
    "",
    "![图一](https://mmbiz.qpic.cn/good.png)",
    "![图一重复](https://mmbiz.qpic.cn/good.png)",
    '<img data-src="https://mmbiz.qpic.cn/blocked.png" alt="被拦截图" />',
  ].join("\n");

  const parsed = parseFrontmatter(rawMd);
  const fakeFile = { path: "Clippings/test.md", basename: "test", extension: "md" };

  // Mode 1: Default (saveRemoteImagesToVault: false) -> must NOT modify source .md
  const localizerNoWrite = new ImageLocalizer(mockApp, {
    ...DEFAULT_SETTINGS,
    saveRemoteImagesToVault: false,
    imageDownloadRetries: 0,
  });
  const pre1 = await localizerNoWrite.localizeMarkdownBeforeRender(fakeFile, rawMd, parsed.body, parsed.metadata);
  assert.equal(pre1.stats.remoteDownloaded, 1);
  assert.equal(pre1.stats.savedToVault, 0);
  assert.deepEqual(pre1.stats.failedUrls, ["https://mmbiz.qpic.cn/blocked.png"]);
  assert.equal(modifiedNoteContent, null);
  assert.equal(savedBinaries.length, 0);
  // Zero raw https:// image URLs left in markdownForRender!
  assert.ok(!pre1.markdownForRender.includes("https://mmbiz.qpic.cn/good.png"));
  assert.ok(!pre1.markdownForRender.includes("https://mmbiz.qpic.cn/blocked.png"));
  assert.equal(requestCount, 2); // Deduplicated good.png + 1 attempt for blocked.png

  // Mode 2: Optional writeback (saveRemoteImagesToVault: true) -> saves binary & updates .md keeping YAML frontmatter intact
  const localizerWrite = new ImageLocalizer(mockApp, {
    ...DEFAULT_SETTINGS,
    saveRemoteImagesToVault: true,
    imageDownloadRetries: 0,
  });
  const pre2 = await localizerWrite.localizeMarkdownBeforeRender(fakeFile, rawMd, parsed.body, parsed.metadata);
  assert.equal(pre2.stats.savedToVault, 1);
  assert.equal(savedBinaries.length, 1);
  assert.ok(savedBinaries[0].path.startsWith("assets/onepage_"));
  assert.ok(savedBinaries[0].path.endsWith(".png"));
  assert.ok(modifiedNoteContent);
  assert.ok(modifiedNoteContent.startsWith("---\ntitle: \"测试剪藏\""));
  assert.ok(modifiedNoteContent.includes(`![[${savedBinaries[0].path}]]`));
  // Failed image keeps original tag in .md rather than breaking it
  assert.ok(modifiedNoteContent.includes("https://mmbiz.qpic.cn/blocked.png"));
});

test("Regression #2 & #8: HTML entities (&amp;) decoded and data-src preferred over remote placeholder src", () => {
  const md = [
    '<img src="https://cdn.example.com/grey-placeholder.gif" data-src="https://mmbiz.qpic.cn/mmbiz_png/abc/640?wx_fmt=png&amp;from=appmsg&amp;tp=webp" alt="A &amp; B" />',
    '<img src="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" data-original="https://oss.example.com/img.jpg?sig=1&amp;exp=999" alt="signed" />',
  ].join("\n");

  const matches = extractRemoteImageUrlsFromMarkdown(md);
  assert.equal(matches.length, 2);
  assert.equal(
    matches[0].normalizedUrl,
    "https://mmbiz.qpic.cn/mmbiz_png/abc/640?wx_fmt=png&from=appmsg&tp=webp"
  );
  assert.equal(matches[0].alt, "A & B");
  assert.equal(matches[1].normalizedUrl, "https://oss.example.com/img.jpg?sig=1&exp=999");
  assert.equal(decodeHtmlEntities("a&amp;b&lt;c&gt;&quot;d&#39;e&#x2F;"), "a&b<c>\"d'e/");
});

test("Regression #3: detectImageMimeFromBytes rejects XML/plain-text 403 responses even with .png URL/header, yet accepts BOM/comment SVG", () => {
  const xmlDenied = Buffer.from('<?xml version="1.0" encoding="UTF-8"?><Error><Code>AccessDenied</Code></Error>', "utf8");
  const plainDenied = Buffer.from("403 Forbidden: Hotlink denied", "utf8");
  const bomSvg = Buffer.from('\uFEFF<?xml version="1.0"?><!-- banner --><svg xmlns="http://www.w3.org/2000/svg"></svg>', "utf8");

  assert.equal(detectImageMimeFromBytes(xmlDenied, "image/png", "https://oss.example.com/a.png"), null);
  assert.equal(detectImageMimeFromBytes(plainDenied, "image/jpeg", "https://cdn.example.com/b.jpg"), null);
  assert.equal(detectImageMimeFromBytes(bomSvg), "image/svg+xml");
});

test("Regression #5: computeSinglePageLayout IEEE-754 sweep stays strictly single-page across 18801..75000px", () => {
  const trickyHeights = [18801, 24000, 32768, 37595, 37599, 50000, 65536, 75000, 75190];
  for (const h of trickyHeights) {
    const plan = computeSinglePageLayout(680, h, "auto-scale");
    assert.equal(plan.mode, "auto-scale", `Expected auto-scale for height ${h}`);
    assert.equal(plan.estimatedPages, 1, `Expected 1 page for height ${h}`);
    assert.ok(plan.pageHeightPx <= MAX_SAFE_HEIGHT_PX, `Height ${plan.pageHeightPx} exceeded max for raw ${h}`);
    assert.ok(plan.pageHeightIn < 200, `Inches ${plan.pageHeightIn} >= 200 for raw ${h}`);
  }
});

test("Regression #7: HTML online-image hard gate preserves code/prose url(...) and replaces leaky <img> with SVG placeholder", () => {
  const bodyWithCodeAndLeak = [
    '<pre><code>.bg { background-image: url("https://docs.example.com/demo.png"); }</code></pre>',
    '<p>参考链接：<a href="https://example.com/article">原文</a></p>',
    '<img src="https://leak.example.com/pic.jpg" alt="漏网图片" srcset="https://leak.example.com/pic2x.jpg 2x" />',
    '<div style="background-image: url(https://leak.example.com/bg.png)">box</div>',
  ].join("\n");

  const built = buildStandaloneHtml({
    title: "门禁回归测试",
    metadata: {},
    renderedBodyHtml: bodyWithCodeAndLeak,
    bodyStartsWithSameH1: false,
    settings: DEFAULT_SETTINGS,
  });

  // Code block CSS example and <a href> MUST remain completely intact!
  assert.ok(built.html.includes('url("https://docs.example.com/demo.png")'));
  assert.ok(built.html.includes('href="https://example.com/article"'));

  // Leaky <img> must be replaced with an offline SVG placeholder (NOT src="") and srcset stripped
  assert.ok(!built.html.includes('src=""'));
  assert.ok(built.html.includes("data:image/svg+xml;base64,"));
  assert.ok(!built.html.includes("https://leak.example.com/pic.jpg"));
  assert.ok(!built.html.includes("https://leak.example.com/pic2x.jpg"));
  assert.ok(!built.html.includes("https://leak.example.com/bg.png"));
  assert.ok(built.html.includes('style="background-image: none"'));
  assert.deepEqual(findOnlineImageUrlsInHtml(built.html), []);

  // Direct unit check on neutralizeOnlineImagesInHtml
  const direct = neutralizeOnlineImagesInHtml('<p>Keep url(https://text.example.com/x.png)</p>');
  assert.equal(direct.neutralizedUrls.length, 0);
  assert.equal(direct.html, '<p>Keep url(https://text.example.com/x.png)</p>');
});

test("Regression #9 & #10: line-start triple-backtick inline code does not swallow images, and YAML zero-indent lists + block scalars parse cleanly", () => {
  const mdWithInlineTicks = [
    "```inline code at line start```",
    "",
    "![真实图片](https://example.com/after-inline.png)",
  ].join("\n");
  const ranges = findMarkdownCodeRanges(mdWithInlineTicks);
  assert.equal(ranges.length, 1);
  assert.equal(ranges[0].end, "```inline code at line start```".length);
  const extracted = extractRemoteImageUrlsFromMarkdown(mdWithInlineTicks);
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].normalizedUrl, "https://example.com/after-inline.png");

  const yamlNote = [
    "---",
    "title: 剪藏测试",
    "description: >-",
    "  第一行摘要内容",
    "  第二行继续摘要",
    "tags:",
    "- clippings",
    "- tech",
    "---",
    "正文内容",
  ].join("\n");
  const parsed = parseFrontmatter(yamlNote);
  assert.equal(parsed.metadata.description, "第一行摘要内容 第二行继续摘要");
  assert.ok(!parsed.metadata.description.includes(">-"));
  assert.deepEqual(parsed.metadata.tags, ["clippings", "tech"]);
});

test("Regression #6 & #11: CommonJS default export is valid Plugin class, resolveFolderByPath handles Vault root '', and getCurrentlySelectedExplorerItems reads tree.selectedDoms", () => {
  const cjsRequire = Module.createRequire(import.meta.url);
  const cjsLoaded = cjsRequire("./main.js");
  assert.equal(typeof cjsLoaded.default, "function");
  assert.equal(cjsLoaded.default, OnePagePdfPlugin);

  const plugin = new OnePagePdfPlugin();
  const rootFolder = { path: "", children: [] };
  const fileA = { path: "Clippings/a.md", extension: "md" };
  plugin.app = {
    vault: {
      getRoot: () => rootFolder,
      getAbstractFileByPath: (p) => (p === "Clippings/a.md" ? fileA : null),
    },
    workspace: {
      iterateAllLeaves: (cb) => {
        cb({
          view: {
            getViewType: () => "file-explorer",
            tree: {
              selectedDoms: new Set([{ file: fileA }]),
            },
          },
        });
      },
    },
  };

  assert.equal(plugin.resolveFolderByPath(""), rootFolder);
  assert.equal(plugin.resolveFolderByPath("/"), rootFolder);
  const selected = plugin.getCurrentlySelectedExplorerItems();
  assert.equal(selected.length, 1);
  assert.equal(selected[0].path, "Clippings/a.md");
});
