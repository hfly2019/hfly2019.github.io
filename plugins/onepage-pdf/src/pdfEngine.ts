import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as crypto from "crypto";
import { pathToFileURL } from "url";
import type { LongNoteStrategy, OnePagePdfSettings, PageLayoutPlan } from "./types";
import { resolveEffectiveWidth } from "./settings";
import { computeSinglePageLayout, isValidPdfBuffer } from "./utils";
import { getThemeBackgroundColor } from "./htmlBuilder";

export interface PdfRenderResult {
  outputPath: string;
  layoutPlan: PageLayoutPlan;
  engineUsed: "browser-window" | "webview";
}

interface ElectronBundle {
  remote: any;
  shell: any;
  dialog: any;
}

export function resolveElectronApis(): ElectronBundle {
  let electronMod: any = null;
  try {
    electronMod = (window as any).electron || (window as any).require?.("electron") || require("electron");
  } catch {
    electronMod = null;
  }

  let remote: any = electronMod?.remote;
  if (!remote) {
    try {
      remote = (window as any).require?.("@electron/remote") || require("@electron/remote");
    } catch {
      remote = null;
    }
  }

  const shell = remote?.shell || electronMod?.shell || null;
  const dialog = remote?.dialog || electronMod?.dialog || null;
  return { remote, shell, dialog };
}

const MEASURE_HEIGHT_SCRIPT = `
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

function buildApplyLayoutScript(plan: PageLayoutPlan): string {
  const dynamicCss =
    plan.mode === "smart-split"
      ? `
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
      `
      : plan.mode === "auto-scale"
      ? `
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
      `
      : `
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

async function writePdfAtomically(outputPath: string, pdfData: Uint8Array | Buffer): Promise<void> {
  const dir = path.dirname(outputPath);
  await fs.promises.mkdir(dir, { recursive: true });
  const tmpPath = path.join(dir, `.onepage_tmp_${process.pid}_${crypto.randomBytes(4).toString("hex")}.pdf`);
  try {
    await fs.promises.writeFile(tmpPath, pdfData);
    await fs.promises.rename(tmpPath, outputPath);
  } catch (err) {
    // Fallback if rename fails across filesystem boundary
    try {
      await fs.promises.unlink(tmpPath);
    } catch {
      // ignore
    }
    await fs.promises.writeFile(outputPath, pdfData);
  }
}

async function callPrintToPdf(
  target: { printToPDF: (opts: Record<string, unknown>) => Promise<Uint8Array | Buffer> },
  plan: PageLayoutPlan
): Promise<Buffer> {
  const baseOptions: Record<string, unknown> = {
    printBackground: true,
    preferCSSPageSize: true,
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    pageSize: {
      width: plan.pageWidthIn,
      height: plan.pageHeightIn,
    },
    scale: 1,
  };

  let raw: Uint8Array | Buffer;
  try {
    raw = await target.printToPDF({
      ...baseOptions,
      generateDocumentOutline: true,
    });
  } catch {
    // Retry without optional generateDocumentOutline on older Electron runtimes
    raw = await target.printToPDF(baseOptions);
  }

  const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
  if (!isValidPdfBuffer(buf)) {
    throw new Error("Electron printToPDF 返回了无效或空的 PDF 数据");
  }
  return buf;
}

export async function renderHtmlToSinglePagePdf(options: {
  html: string;
  outputPath: string;
  settings: OnePagePdfSettings;
}): Promise<PdfRenderResult> {
  const { html, outputPath, settings } = options;
  const layoutWidthPx = resolveEffectiveWidth(settings);
  const bgColor = getThemeBackgroundColor(settings.theme);
  const timeoutMs = Math.max(15_000, settings.exportTimeoutSec * 1000);

  const tmpHtmlPath = path.join(
    os.tmpdir(),
    `onepage-pdf-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.html`
  );
  await fs.promises.writeFile(tmpHtmlPath, html, "utf8");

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
          timeoutMs,
        });
      } catch (bwErr) {
        console.warn("[OnePagePDF] BrowserWindow 引擎失败，尝试降级到 Webview 引擎:", bwErr);
      }
    }

    return await renderWithWebview({
      tmpHtmlPath,
      outputPath,
      layoutWidthPx,
      strategy: settings.longNoteStrategy,
      timeoutMs,
    });
  } finally {
    await fs.promises.unlink(tmpHtmlPath).catch(() => {});
  }
}

async function renderWithBrowserWindow(params: {
  BrowserWindowCtor: any;
  tmpHtmlPath: string;
  outputPath: string;
  layoutWidthPx: number;
  bgColor: string;
  strategy: LongNoteStrategy;
  timeoutMs: number;
}): Promise<PdfRenderResult> {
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
      backgroundThrottling: false,
    },
  });

  const destroyWin = () => {
    try {
      if (!win.isDestroyed()) win.destroy();
    } catch {
      // ignore destroy errors
    }
  };

  try {
    return await withTimeout(
      (async () => {
        await win.loadFile(tmpHtmlPath);
        const measured: { height: number } = await win.webContents.executeJavaScript(MEASURE_HEIGHT_SCRIPT);
        const plan = computeSinglePageLayout(layoutWidthPx, measured?.height || 900, strategy);
        await win.webContents.executeJavaScript(buildApplyLayoutScript(plan));
        const pdfBuffer = await callPrintToPdf(win.webContents, plan);
        await writePdfAtomically(outputPath, pdfBuffer);
        return {
          outputPath,
          layoutPlan: plan,
          engineUsed: "browser-window" as const,
        };
      })(),
      timeoutMs,
      `单页 PDF 渲染超时 (${Math.round(timeoutMs / 1000)}s)`,
      destroyWin
    );
  } finally {
    destroyWin();
  }
}

async function renderWithWebview(params: {
  tmpHtmlPath: string;
  outputPath: string;
  layoutWidthPx: number;
  strategy: LongNoteStrategy;
  timeoutMs: number;
}): Promise<PdfRenderResult> {
  const { tmpHtmlPath, outputPath, layoutWidthPx, strategy, timeoutMs } = params;

  const webview = document.createElement("webview") as any;
  webview.style.cssText = `position:fixed;left:-99999px;top:0;width:${layoutWidthPx}px;height:900px;opacity:0;pointer-events:none;`;
  webview.setAttribute("webpreferences", "javascript=yes,contextIsolation=yes,backgroundThrottling=no");
  webview.setAttribute("src", pathToFileURL(tmpHtmlPath).toString());
  document.body.appendChild(webview);

  const removeWebview = () => {
    try {
      webview.remove();
    } catch {
      // ignore
    }
  };

  try {
    return await withTimeout(
      (async () => {
        await new Promise<void>((resolve, reject) => {
          const onReady = () => {
            cleanup();
            resolve();
          };
          const onFail = (ev: any) => {
            cleanup();
            reject(new Error(`Webview 加载失败: ${ev?.errorDescription || "unknown"}`));
          };
          const cleanup = () => {
            webview.removeEventListener("dom-ready", onReady);
            webview.removeEventListener("did-fail-load", onFail);
          };
          webview.addEventListener("dom-ready", onReady);
          webview.addEventListener("did-fail-load", onFail);
        });

        if (typeof webview.printToPDF !== "function") {
          throw new Error("当前 Electron 环境既不支持 remote.BrowserWindow 也不支持 webview.printToPDF");
        }

        const measured: { height: number } = await webview.executeJavaScript(MEASURE_HEIGHT_SCRIPT);
        const plan = computeSinglePageLayout(layoutWidthPx, measured?.height || 900, strategy);
        await webview.executeJavaScript(buildApplyLayoutScript(plan));
        const pdfBuffer = await callPrintToPdf(webview, plan);
        await writePdfAtomically(outputPath, pdfBuffer);
        return {
          outputPath,
          layoutPlan: plan,
          engineUsed: "webview" as const,
        };
      })(),
      timeoutMs,
      `单页 PDF 渲染超时 (${Math.round(timeoutMs / 1000)}s)`,
      removeWebview
    );
  } finally {
    removeWebview();
  }
}

/**
 * Optional manual preview fallback (triggers OS print dialog via hidden iframe).
 */
export async function printHtmlViaDialog(
  html: string,
  layoutWidthPx: number,
  strategy: LongNoteStrategy
): Promise<PageLayoutPlan> {
  const iframe = document.createElement("iframe");
  iframe.style.cssText = `position:fixed;left:-99999px;top:0;width:${layoutWidthPx}px;height:900px;border:0;`;
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    iframe.remove();
    throw new Error("无法创建打印预览 iframe");
  }

  try {
    doc.open();
    doc.write(html);
    doc.close();

    const imgs = Array.from(doc.images || []);
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((r) => {
              const t = setTimeout(r, 4000);
              img.onload = img.onerror = () => {
                clearTimeout(t);
                r();
              };
            })
      )
    );
    await Promise.race([
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      new Promise((r) => setTimeout(r, 120)),
    ]);

    const pageEl = doc.querySelector<HTMLElement>(".onepage-pdf-page");
    const rawHeight = pageEl
      ? Math.ceil(Math.max(pageEl.scrollHeight || 0, pageEl.getBoundingClientRect().height || 0))
      : Math.ceil(doc.documentElement.scrollHeight || 900);
    const plan = computeSinglePageLayout(layoutWidthPx, rawHeight, strategy);

    const styleEl = doc.createElement("style");
    styleEl.textContent =
      plan.mode === "auto-scale"
        ? `@page { size: ${plan.pageWidthPx}px ${plan.pageHeightPx}px; margin: 0; }
         html, body, #onepage-viewport { width: ${plan.pageWidthPx}px; height: ${plan.pageHeightPx}px; overflow: hidden; }
         #onepage-scaler { width: ${plan.layoutWidthPx}px; transform: scale(${plan.scale}); transform-origin: top left; }`
        : `@page { size: ${plan.pageWidthPx}px ${plan.pageHeightPx}px; margin: 0; }`;
    doc.head.appendChild(styleEl);

    await Promise.race([
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      new Promise((r) => setTimeout(r, 120)),
    ]);
    win.focus();
    win.print();
    setTimeout(() => iframe.remove(), 60_000);
    return plan;
  } catch (err) {
    iframe.remove();
    throw err;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, errMsg: string, onTimeout?: () => void): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return Promise.race([
    promise.finally(() => {
      if (timer !== null) clearTimeout(timer);
    }),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        if (onTimeout) {
          try {
            onTimeout();
          } catch {
            // ignore
          }
        }
        reject(new Error(errMsg));
      }, ms);
    }),
  ]);
}
