import {
  Component,
  MarkdownRenderer,
  Menu,
  Notice,
  Platform,
  Plugin,
  TAbstractFile,
  TFile,
  TFolder,
} from "obsidian";
import * as fs from "fs";
import * as path from "path";
import type {
  BatchExportProgress,
  BatchExportSummary,
  BatchSelectionItem,
  OnePagePdfSettings,
  SingleExportResult,
} from "./types";
import { DEFAULT_SETTINGS, resolveEffectiveWidth, sanitizeSettings } from "./settings";
import {
  computeDesiredPdfPath,
  formatEtaSeconds,
  parseFrontmatter,
  resolveConflictPath,
} from "./utils";
import { ImageLocalizer } from "./imageLocalizer";
import {
  bodyStartsWithMatchingHeading,
  buildStandaloneHtml,
  cleanRenderedDomForPdf,
} from "./htmlBuilder";
import {
  printHtmlViaDialog,
  renderHtmlToSinglePagePdf,
  resolveElectronApis,
} from "./pdfEngine";
import { BatchExportModal, ExportSummaryModal } from "./pickerModals";
import { OnePagePdfSettingTab } from "./settingTab";

export * from "./types";
export * from "./settings";
export * from "./utils";
export { ImageLocalizer, decodeLocalFilesystemPath } from "./imageLocalizer";
export { buildStandaloneHtml, buildArticleHeaderHtml, getThemeBackgroundColor } from "./htmlBuilder";

export default class OnePagePdfPlugin extends Plugin {
  settings: OnePagePdfSettings = { ...DEFAULT_SETTINGS, batchSelections: [] };
  private isExporting = false;
  private isCancelled = false;
  private progressNotice: Notice | null = null;
  private progressTextEl: HTMLElement | null = null;
  private progressListeners = new Set<(progress: BatchExportProgress) => void>();
  private currentProgress: BatchExportProgress = {
    running: false,
    current: 0,
    total: 0,
    currentFilePath: "",
    stage: "",
    etaText: "—",
  };

  async onload(): Promise<void> {
    await this.loadSettings();

    this.addRibbonIcon("file-down", "导出当前笔记为单页长条 PDF", () => {
      void this.exportCurrentNote();
    });

    this.registerCommands();
    this.registerFileMenus();
    this.addSettingTab(new OnePagePdfSettingTab(this.app, this));
  }

  onunload(): void {
    this.isCancelled = true;
    this.hideProgressNotice();
    this.progressListeners.clear();
  }

  async loadSettings(): Promise<void> {
    const raw = await this.loadData();
    this.settings = sanitizeSettings(raw);
  }

  async saveSettings(): Promise<void> {
    this.settings = sanitizeSettings(this.settings);
    await this.saveData(this.settings);
  }

  isExportingNow(): boolean {
    return this.isExporting;
  }

  getCurrentProgress(): BatchExportProgress {
    return { ...this.currentProgress };
  }

  onProgressChange(listener: (progress: BatchExportProgress) => void): () => void {
    this.progressListeners.add(listener);
    return () => {
      this.progressListeners.delete(listener);
    };
  }

  cancelActiveBatch(): void {
    this.isCancelled = true;
  }

  // ─── Commands & Context Menus ──────────────────────────────────────────────

  private registerCommands(): void {
    this.addCommand({
      id: "export-onepage-pdf",
      name: "导出当前笔记为单页长条 PDF（静默保存）",
      checkCallback: (checking: boolean) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") return false;
        if (!checking) void this.exportCurrentNote();
        return true;
      },
    });

    this.addCommand({
      id: "batch-export-picker-onepage-pdf",
      name: "批量选择文件/文件夹导出单页长条 PDF",
      callback: () => {
        new BatchExportModal(this.app, this).open();
      },
    });

    this.addCommand({
      id: "export-saved-queue-onepage-pdf",
      name: "一键导出设置页已保存的批量队列",
      callback: async () => {
        const files = this.resolveSelectionItemsToFiles(this.settings.batchSelections);
        if (files.length === 0) {
          new Notice("⚠️ 设置页批量队列为空，正在打开选择器…");
          new BatchExportModal(this.app, this).open();
          return;
        }
        await this.exportFilesBatch(files);
      },
    });

    this.addCommand({
      id: "export-selected-explorer-onepage-pdf",
      name: "批量导出文件列表中选中的文件/文件夹为单页 PDF",
      checkCallback: (checking: boolean) => {
        const items = this.getCurrentlySelectedExplorerItems();
        if (items.length === 0) return false;
        if (!checking) {
          const files = this.resolveAbstractFilesToMarkdown(items);
          if (files.length === 0) {
            new Notice("⚠️ 选中项目中不包含 Markdown 笔记");
          } else {
            void this.exportFilesBatch(files);
          }
        }
        return true;
      },
    });

    this.addCommand({
      id: "export-current-print-dialog",
      name: "使用系统打印预览导出当前笔记（备用）",
      checkCallback: (checking: boolean) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") return false;
        if (!checking) void this.exportCurrentNoteViaDialog();
        return true;
      },
    });
  }

  private registerFileMenus(): void {
    // Obsidian native multi-file right-click menu (v1.5+)
    this.registerEvent(
      (this.app.workspace as any).on("files-menu", (menu: Menu, files: TAbstractFile[]) => {
        const mdFiles = this.resolveAbstractFilesToMarkdown(files);
        if (mdFiles.length === 0) return;
        menu.addSeparator();
        menu.addItem((item) =>
          item
            .setTitle(`📱 批量导出选中的 ${mdFiles.length} 篇为单页长条 PDF`)
            .setIcon("file-down")
            .onClick(() => void this.exportFilesBatch(mdFiles))
        );
      })
    );

    // Single file or folder right-click menu
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu: Menu, file: TAbstractFile) => {
        if (file instanceof TFolder) {
          const folderFiles = this.collectMarkdownFilesFromFolder(file);
          menu.addSeparator();
          menu.addItem((item) =>
            item
              .setTitle(`📁 批量导出此文件夹为单页长条 PDF (${folderFiles.length} 篇)`)
              .setIcon("folder-down")
              .onClick(() => {
                if (folderFiles.length === 0) {
                  new Notice("⚠️ 该文件夹中没有 Markdown 笔记");
                  return;
                }
                void this.exportFilesBatch(folderFiles);
              })
          );
          return;
        }

        if (file instanceof TFile && file.extension === "md") {
          menu.addSeparator();
          menu.addItem((item) =>
            item
              .setTitle("📱 导出为单页长条 PDF")
              .setIcon("file-down")
              .onClick(() => void this.exportFilesBatch([file]))
          );
        }
      })
    );
  }

  // ─── Core Export Flows ─────────────────────────────────────────────────────

  async exportCurrentNote(): Promise<void> {
    const file = this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") {
      new Notice("⚠️ 请先打开一篇 Markdown 笔记");
      return;
    }
    await this.exportFilesBatch([file]);
  }

  async exportCurrentNoteViaDialog(): Promise<void> {
    const file = this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") {
      new Notice("⚠️ 请先打开一篇 Markdown 笔记");
      return;
    }

    const notice = new Notice("正在本地化图片并准备打印预览…", 0);
    const localizer = new ImageLocalizer(this.app, this.settings);
    try {
      const built = await this.prepareStandaloneHtmlForFile(file, localizer);
      notice.hide();
      const plan = await printHtmlViaDialog(
        built.html,
        resolveEffectiveWidth(this.settings),
        this.settings.longNoteStrategy
      );
      new Notice(
        `单页尺寸 ${plan.pageWidthPx} × ${plan.pageHeightPx}px，请在打印对话框选择「另存为 PDF」且边距选「无」`,
        6000
      );
    } catch (err) {
      notice.hide();
      console.error("[OnePagePDF] 打印预览导出失败:", err);
      new Notice(`❌ 打印预览失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      localizer.clearCache();
    }
  }

  async exportFilesBatch(files: TFile[]): Promise<BatchExportSummary | null> {
    if (!Platform.isDesktop) {
      new Notice("❌ 单页长条 PDF 静默导出仅支持 Obsidian 桌面版");
      return null;
    }
    if (this.isExporting) {
      new Notice("⏳ 已有导出任务正在进行，请稍候或先取消当前任务");
      return null;
    }

    const uniqueFiles = deduplicateFiles(files);
    if (uniqueFiles.length === 0) {
      new Notice("⚠️ 未找到可导出的 Markdown 笔记");
      return null;
    }

    const vaultBasePath = this.getVaultBasePath();
    if (!vaultBasePath) {
      new Notice("❌ 无法获取当前 Vault 的本地绝对路径");
      return null;
    }

    // Resolve target export root directory ONCE before starting batch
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
    const results: SingleExportResult[] = [];
    const usedOutputPaths = new Set<string>();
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
          stage: "本地化图片与排版",
          etaText,
        });

        const desiredPath = computeDesiredPdfPath({
          vaultBasePath,
          noteRelativePath: file.path,
          noteBasename: file.basename,
          exportMode: this.settings.exportMode,
          customExportDir: resolvedCustomDir,
          preserveStructure: this.settings.preserveStructure,
        });

        const conflict = resolveConflictPath(
          desiredPath,
          this.settings.conflictPolicy,
          usedOutputPaths,
          (p) => fs.existsSync(p)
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
            warnings: [],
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
            stage: "生成单页 PDF",
            etaText,
          });

          const rendered = await renderHtmlToSinglePagePdf({
            html: built.html,
            outputPath: conflict.path,
            settings: this.settings,
          });

          const warnings = [...built.warnings];
          if (rendered.layoutPlan.warning) warnings.push(rendered.layoutPlan.warning);

          lastOutputDir = path.dirname(rendered.outputPath);
          results.push({
            filePath: file.path,
            outputPath: rendered.outputPath,
            status: "success",
            pageWidthPx: rendered.layoutPlan.pageWidthPx,
            pageHeightPx: rendered.layoutPlan.pageHeightPx,
            scale: rendered.layoutPlan.scale,
            estimatedPages: rendered.layoutPlan.estimatedPages,
            imageStats: built.imageStats,
            warnings,
          });
        } catch (err) {
          console.error(`[OnePagePDF] 导出失败 [${file.path}]:`, err);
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
            error: err instanceof Error ? err.message : String(err),
          });
        } finally {
          processedTimeMs += Date.now() - itemStart;
          processedCount++;
        }
      }

      const summary: BatchExportSummary = {
        total: uniqueFiles.length,
        succeeded: results.filter((r) => r.status === "success").length,
        skipped: results.filter((r) => r.status === "skipped").length,
        failed: results.filter((r) => r.status === "failed").length,
        cancelled: this.isCancelled,
        elapsedMs: Date.now() - startTime,
        results,
        lastOutputDir,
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
        etaText: "—",
      });
      this.hideProgressNotice();
    }
  }

  private async prepareStandaloneHtmlForFile(file: TFile, localizer: ImageLocalizer) {
    const rawMd = await this.app.vault.read(file);
    const parsed = parseFrontmatter(rawMd);
    const displayTitle = parsed.metadata.title || file.basename;
    const widthPx = resolveEffectiveWidth(this.settings);

    // Phase 1: Pre-render remote image localization (zero online requests during MarkdownRenderer.render)
    const preResult = await localizer.localizeMarkdownBeforeRender(file, rawMd, parsed.body, parsed.metadata);

    // Offscreen render container matching target layout width
    const host = document.createElement("div");
    host.className = "onepage-pdf-offscreen-host";
    host.style.cssText = `position:fixed;left:-99999px;top:0;width:${widthPx}px;visibility:hidden;pointer-events:none;`;
    document.body.appendChild(host);

    const bodyEl = document.createElement("div");
    bodyEl.className = "markdown-rendered";
    host.appendChild(bodyEl);

    const renderComp = new Component();
    renderComp.load();

    try {
      await MarkdownRenderer.render(this.app, preResult.markdownForRender, bodyEl, file.path, renderComp);
      await waitForAsyncMarkdownBlocks(bodyEl);

      // Phase 2: Post-render strict DOM image localization (local attachments + transcluded notes + SVG/CSS)
      const imageStats = await localizer.localizeRenderedDom(bodyEl, file, parsed.metadata, preResult);

      cleanRenderedDomForPdf(bodyEl);
      const sameH1 = bodyStartsWithMatchingHeading(bodyEl, displayTitle);

      const { html, strippedResidualOnlineUrls } = buildStandaloneHtml({
        title: displayTitle,
        metadata: parsed.metadata,
        renderedBodyHtml: bodyEl.innerHTML,
        bodyStartsWithSameH1: sameH1,
        settings: this.settings,
      });

      const warnings: string[] = [];
      if (strippedResidualOnlineUrls.length > 0) {
        warnings.push(`已强制拦截 ${strippedResidualOnlineUrls.length} 条残留在线图片链接`);
      }

      return { html, imageStats, warnings };
    } finally {
      renderComp.unload();
      host.remove();
    }
  }

  private presentExportFeedback(summary: BatchExportSummary): void {
    const isSingle = summary.total === 1 && !summary.cancelled;
    if (isSingle && summary.results.length === 1) {
      const r = summary.results[0];
      if (r.status === "success") {
        const imgNote =
          r.imageStats.localEmbedded + r.imageStats.remoteDownloaded > 0
            ? `，已本地化图片 ${r.imageStats.localEmbedded + r.imageStats.remoteDownloaded} 张`
            : "";
        const failImgNote =
          r.imageStats.failedUrls.length > 0 ? `（${r.imageStats.failedUrls.length} 张在线图下载失败已占位）` : "";
        new Notice(
          `✅ 单页 PDF 已保存：${path.basename(r.outputPath)} (${r.pageWidthPx}×${r.pageHeightPx}px${imgNote})${failImgNote}`,
          6000
        );
        if (r.warnings.length > 0) {
          new Notice(`ℹ️ ${r.warnings.join("；")}`, 6000);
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
        new Notice(`⏭️ 已跳过同名 PDF：${path.basename(r.outputPath)}`, 4000);
        return;
      }
      new Notice(`❌ 导出失败：${r.error || "未知错误"}`, 7000);
      return;
    }

    // Batch summary modal + concise toast
    const statusLabel = summary.cancelled ? "⏹ 批量导出已中止" : "✅ 批量导出完成";
    new Notice(
      `${statusLabel}：成功 ${summary.succeeded} / 跳过 ${summary.skipped} / 失败 ${summary.failed}`,
      5000
    );
    new ExportSummaryModal(this.app, summary).open();
  }

  // ─── Vault & Selection Utilities ───────────────────────────────────────────

  getVaultBasePath(): string {
    const adapter = this.app.vault.adapter as any;
    if (typeof adapter.getBasePath === "function") {
      return adapter.getBasePath();
    }
    return adapter.basePath || "";
  }

  getAllVaultFolders(): TFolder[] {
    const folders: TFolder[] = [];
    const walk = (folder: TFolder) => {
      folders.push(folder);
      for (const child of folder.children) {
        if (child instanceof TFolder) walk(child);
      }
    };
    walk(this.app.vault.getRoot());
    return folders;
  }

  collectMarkdownFilesFromFolder(folder: TFolder): TFile[] {
    const results: TFile[] = [];
    const walk = (f: TFolder) => {
      for (const child of f.children) {
        if (child instanceof TFile && child.extension === "md") {
          results.push(child);
        } else if (child instanceof TFolder && this.settings.includeSubfolders) {
          walk(child);
        }
      }
    };
    walk(folder);
    return results.sort((a, b) => a.path.localeCompare(b.path, "zh-CN"));
  }

  resolveAbstractFilesToMarkdown(items: TAbstractFile[]): TFile[] {
    const collected: TFile[] = [];
    for (const item of items) {
      if (item instanceof TFile && item.extension === "md") {
        collected.push(item);
      } else if (item instanceof TFolder) {
        collected.push(...this.collectMarkdownFilesFromFolder(item));
      }
    }
    return deduplicateFiles(collected);
  }

  resolveFolderByPath(folderPath: string): TFolder | null {
    if (folderPath === "" || folderPath === "/") {
      return this.app.vault.getRoot();
    }
    const af = this.app.vault.getAbstractFileByPath(folderPath);
    return af instanceof TFolder ? af : null;
  }

  resolveSelectionItemsToFiles(selections: BatchSelectionItem[]): TFile[] {
    const abstractItems: TAbstractFile[] = [];
    for (const sel of selections) {
      const af =
        sel.type === "folder"
          ? this.resolveFolderByPath(sel.path)
          : this.app.vault.getAbstractFileByPath(sel.path);
      if (af) abstractItems.push(af);
    }
    return this.resolveAbstractFilesToMarkdown(abstractItems);
  }

  getCurrentlySelectedExplorerItems(): TAbstractFile[] {
    const items: TAbstractFile[] = [];
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (leaf.view.getViewType() === "file-explorer") {
        const view = leaf.view as any;
        // Obsidian 1.x stores multi-selection in view.tree.selectedDoms (Set of DOM nodes with .file)
        const selectedDoms = view.tree?.selectedDoms;
        if (selectedDoms && typeof selectedDoms[Symbol.iterator] === "function") {
          for (const dom of selectedDoms) {
            const candidate = dom?.file;
            if (candidate instanceof TAbstractFile) {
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
            const itemPath = it?.path || (it instanceof TAbstractFile ? it.path : null);
            if (typeof itemPath === "string") {
              const af = this.app.vault.getAbstractFileByPath(itemPath);
              if (af) items.push(af);
            }
          }
        }
      }
    });
    const map = new Map<string, TAbstractFile>();
    for (const it of items) map.set(it.path, it);
    return Array.from(map.values());
  }

  async selectDirectoryDialog(): Promise<string | null> {
    if (!Platform.isDesktop) return this.getVaultBasePath();
    try {
      const { dialog } = resolveElectronApis();
      const defaultPath = this.settings.customExportPath || this.getVaultBasePath();
      if (dialog && typeof dialog.showOpenDialog === "function") {
        const result = await dialog.showOpenDialog({
          title: "选择单页 PDF 导出目录",
          defaultPath,
          properties: ["openDirectory", "createDirectory", "dontAddToRecent"],
          buttonLabel: "导出到此目录",
        });
        if (result && !result.canceled && result.filePaths?.length > 0) {
          return result.filePaths[0];
        }
        return null;
      }
      if (dialog && typeof dialog.showOpenDialogSync === "function") {
        const paths = dialog.showOpenDialogSync({
          title: "选择单页 PDF 导出目录",
          defaultPath,
          properties: ["openDirectory", "createDirectory", "dontAddToRecent"],
          buttonLabel: "导出到此目录",
        });
        if (Array.isArray(paths) && paths.length > 0) return paths[0];
        return null;
      }
      new Notice("❌ 无法调起系统文件夹选择窗口，请直接在设置中填写路径");
      return null;
    } catch (err) {
      console.error("[OnePagePDF] 目录选择对话框出错:", err);
      new Notice("❌ 打开文件夹选择窗口失败");
      return null;
    }
  }

  // ─── Progress Reporting ────────────────────────────────────────────────────

  private emitProgress(progress: BatchExportProgress): void {
    this.currentProgress = progress;
    for (const fn of this.progressListeners) {
      try {
        fn(progress);
      } catch {
        // ignore listener errors
      }
    }

    if (progress.running && this.settings.showProgress) {
      this.showProgressNotice(progress);
    }
  }

  private showProgressNotice(progress: BatchExportProgress): void {
    const pct = progress.total > 0 ? Math.min(100, Math.round((progress.current / progress.total) * 100)) : 0;
    const filled = Math.round(pct / 10);
    const bar = "█".repeat(filled) + "░".repeat(10 - filled);
    const shortName = path.basename(progress.currentFilePath);
    const text =
      progress.total > 1
        ? `📱 单页 PDF [${bar}] ${pct}% (${progress.current}/${progress.total})\n${progress.stage}：${shortName}\n预计剩余：${progress.etaText}`
        : `📱 单页 PDF：${progress.stage}\n${shortName}`;

    if (this.progressNotice && this.progressTextEl) {
      this.progressTextEl.setText(text);
      return;
    }

    this.progressNotice = new Notice("", 0);
    const container = (this.progressNotice as any).noticeEl as HTMLElement | undefined;
    if (!container) {
      this.progressNotice.setMessage(text);
      return;
    }

    container.empty();
    this.progressTextEl = container.createDiv({ text });
    this.progressTextEl.style.whiteSpace = "pre-line";

    if (progress.total > 1) {
      const btnWrap = container.createDiv({ cls: "onepage-pdf-notice-actions" });
      const cancelBtn = btnWrap.createEl("button", { text: "⏹ 取消导出" });
      cancelBtn.addEventListener("click", () => {
        this.cancelActiveBatch();
        cancelBtn.disabled = true;
        cancelBtn.setText("正在取消…");
      });
    }
  }

  private hideProgressNotice(): void {
    if (this.progressNotice) {
      this.progressNotice.hide();
      this.progressNotice = null;
    }
    this.progressTextEl = null;
  }
}

export function deduplicateFiles(files: TFile[]): TFile[] {
  const seen = new Set<string>();
  const unique: TFile[] = [];
  for (const f of files) {
    if (!seen.has(f.path)) {
      seen.add(f.path);
      unique.push(f);
    }
  }
  return unique;
}

async function waitForAsyncMarkdownBlocks(rootEl: HTMLElement): Promise<void> {
  // Give Obsidian internal embeds / Mermaid blocks a chance to mount synchronously/asynchronously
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
