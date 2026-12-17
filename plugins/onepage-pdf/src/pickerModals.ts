import { App, Modal, Notice, TFile, TFolder } from "obsidian";
import * as path from "path";
import type OnePagePdfPlugin from "./main";
import type { BatchExportSummary, BatchSelectionItem } from "./types";
import { resolveElectronApis } from "./pdfEngine";

const MAX_RENDERED_FILE_ROWS = 300;

export class FolderPickerModal extends Modal {
  private plugin: OnePagePdfPlugin;
  private selectedPaths: Set<string>;
  private onConfirm: (selectedFolderPaths: string[]) => void | Promise<void>;
  private query = "";
  private listEl: HTMLElement | null = null;
  private confirmBtn: HTMLButtonElement | null = null;
  private allFolders: Array<{ folder: TFolder; path: string; label: string; mdCount: number }> = [];

  constructor(
    app: App,
    plugin: OnePagePdfPlugin,
    initialSelectedPaths: string[],
    onConfirm: (selectedFolderPaths: string[]) => void | Promise<void>
  ) {
    super(app);
    this.plugin = plugin;
    this.selectedPaths = new Set(initialSelectedPaths);
    this.onConfirm = onConfirm;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass("onepage-pdf-modal");

    contentEl.createEl("h3", { text: "选择要批量导出的文件夹（可多选）", cls: "onepage-pdf-modal-title" });

    this.allFolders = this.plugin
      .getAllVaultFolders()
      .map((folder) => {
        const mdCount = this.plugin.collectMarkdownFilesFromFolder(folder).length;
        return {
          folder,
          path: folder.path,
          label: folder.path === "" ? "/（库根目录）" : folder.path,
          mdCount,
        };
      })
      .sort((a, b) => a.path.localeCompare(b.path, "zh-CN"));

    const toolbar = contentEl.createDiv({ cls: "onepage-pdf-picker-toolbar" });
    const searchInput = toolbar.createEl("input", {
      type: "search",
      placeholder: "搜索文件夹路径…",
      cls: "onepage-pdf-search-input",
    });
    searchInput.addEventListener("input", () => {
      this.query = searchInput.value.trim().toLowerCase();
      this.renderList();
    });

    const selectAllBtn = toolbar.createEl("button", { text: "全选当前", cls: "onepage-pdf-btn" });
    selectAllBtn.addEventListener("click", () => {
      for (const item of this.getFilteredFolders()) {
        if (item.mdCount > 0) this.selectedPaths.add(item.path);
      }
      this.renderList();
    });

    const clearBtn = toolbar.createEl("button", { text: "清空", cls: "onepage-pdf-btn" });
    clearBtn.addEventListener("click", () => {
      this.selectedPaths.clear();
      this.renderList();
    });

    this.listEl = contentEl.createDiv({ cls: "onepage-pdf-picker-list" });
    this.renderList();

    const footer = contentEl.createDiv({ cls: "onepage-pdf-modal-footer" });
    const cancelBtn = footer.createEl("button", { text: "取消", cls: "onepage-pdf-btn" });
    cancelBtn.addEventListener("click", () => this.close());

    this.confirmBtn = footer.createEl("button", { text: "确认", cls: "mod-cta onepage-pdf-btn" });
    this.confirmBtn.addEventListener("click", async () => {
      const result = Array.from(this.selectedPaths);
      this.close();
      await this.onConfirm(result);
    });
    this.updateConfirmText();
    searchInput.focus();
  }

  private getFilteredFolders() {
    if (!this.query) return this.allFolders;
    return this.allFolders.filter((f) => f.label.toLowerCase().includes(this.query));
  }

  private updateConfirmText(): void {
    if (this.confirmBtn) {
      this.confirmBtn.setText(`确认选择 (${this.selectedPaths.size} 个文件夹)`);
    }
  }

  private renderList(): void {
    if (!this.listEl) return;
    this.listEl.empty();
    const filtered = this.getFilteredFolders();

    if (filtered.length === 0) {
      this.listEl.createDiv({ text: "没有匹配的文件夹", cls: "onepage-pdf-empty-hint" });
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

      const nameSpan = row.createSpan({ text: `📁 ${item.label}`, cls: "onepage-pdf-picker-name" });
      nameSpan.title = item.label;
      row.createSpan({ text: `${item.mdCount} 篇`, cls: "onepage-pdf-badge" });
    }
    this.updateConfirmText();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

export class FilePickerModal extends Modal {
  private plugin: OnePagePdfPlugin;
  private selectedPaths: Set<string>;
  private onConfirm: (selectedFilePaths: string[]) => void | Promise<void>;
  private query = "";
  private folderFilter = "__ALL__";
  private sortMode: "mtime" | "path" = "mtime";
  private listEl: HTMLElement | null = null;
  private hintEl: HTMLElement | null = null;
  private confirmBtn: HTMLButtonElement | null = null;
  private allFiles: TFile[] = [];

  constructor(
    app: App,
    plugin: OnePagePdfPlugin,
    initialSelectedPaths: string[],
    onConfirm: (selectedFilePaths: string[]) => void | Promise<void>
  ) {
    super(app);
    this.plugin = plugin;
    this.selectedPaths = new Set(initialSelectedPaths);
    this.onConfirm = onConfirm;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass("onepage-pdf-modal");

    contentEl.createEl("h3", { text: "选择要批量导出的 Markdown 笔记（可多选）", cls: "onepage-pdf-modal-title" });

    this.allFiles = this.app.vault.getMarkdownFiles();

    const toolbar = contentEl.createDiv({ cls: "onepage-pdf-picker-toolbar" });
    const searchInput = toolbar.createEl("input", {
      type: "search",
      placeholder: "搜索笔记文件名或路径…",
      cls: "onepage-pdf-search-input",
    });
    searchInput.addEventListener("input", () => {
      this.query = searchInput.value.trim().toLowerCase();
      this.renderList();
    });

    const folderSelect = toolbar.createEl("select", { cls: "dropdown onepage-pdf-select" });
    folderSelect.createEl("option", { value: "__ALL__", text: "全部文件夹" });
    const folders = this.plugin
      .getAllVaultFolders()
      .map((f) => f.path)
      .sort((a, b) => a.localeCompare(b, "zh-CN"));
    for (const fp of folders) {
      folderSelect.createEl("option", { value: fp, text: fp === "" ? "/（根目录）" : fp });
    }
    folderSelect.addEventListener("change", () => {
      this.folderFilter = folderSelect.value;
      this.renderList();
    });

    const sortSelect = toolbar.createEl("select", { cls: "dropdown onepage-pdf-select" });
    sortSelect.createEl("option", { value: "mtime", text: "按最近修改" });
    sortSelect.createEl("option", { value: "path", text: "按路径排序" });
    sortSelect.addEventListener("change", () => {
      this.sortMode = sortSelect.value === "path" ? "path" : "mtime";
      this.renderList();
    });

    const subBar = contentEl.createDiv({ cls: "onepage-pdf-picker-subbar" });
    const selectAllBtn = subBar.createEl("button", { text: "全选当前筛选", cls: "onepage-pdf-btn" });
    selectAllBtn.addEventListener("click", () => {
      for (const f of this.getFilteredFiles()) {
        this.selectedPaths.add(f.path);
      }
      this.renderList();
    });

    const invertBtn = subBar.createEl("button", { text: "反选", cls: "onepage-pdf-btn" });
    invertBtn.addEventListener("click", () => {
      for (const f of this.getFilteredFiles()) {
        if (this.selectedPaths.has(f.path)) this.selectedPaths.delete(f.path);
        else this.selectedPaths.add(f.path);
      }
      this.renderList();
    });

    const clearBtn = subBar.createEl("button", { text: "清空选择", cls: "onepage-pdf-btn" });
    clearBtn.addEventListener("click", () => {
      this.selectedPaths.clear();
      this.renderList();
    });

    this.hintEl = subBar.createSpan({ cls: "onepage-pdf-subtle-hint" });

    this.listEl = contentEl.createDiv({ cls: "onepage-pdf-picker-list" });
    this.renderList();

    const footer = contentEl.createDiv({ cls: "onepage-pdf-modal-footer" });
    const cancelBtn = footer.createEl("button", { text: "取消", cls: "onepage-pdf-btn" });
    cancelBtn.addEventListener("click", () => this.close());

    this.confirmBtn = footer.createEl("button", { text: "确认", cls: "mod-cta onepage-pdf-btn" });
    this.confirmBtn.addEventListener("click", async () => {
      const result = Array.from(this.selectedPaths);
      this.close();
      await this.onConfirm(result);
    });
    this.updateConfirmText();
    searchInput.focus();
  }

  private getFilteredFiles(): TFile[] {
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

  private updateConfirmText(): void {
    if (this.confirmBtn) {
      this.confirmBtn.setText(`确认选择 (${this.selectedPaths.size} 篇笔记)`);
    }
  }

  private renderList(): void {
    if (!this.listEl) return;
    this.listEl.empty();
    const filtered = this.getFilteredFiles();

    if (this.hintEl) {
      this.hintEl.setText(
        filtered.length > MAX_RENDERED_FILE_ROWS
          ? `共匹配 ${filtered.length} 篇（当前展示前 ${MAX_RENDERED_FILE_ROWS} 篇，可输入关键词筛选）`
          : `共匹配 ${filtered.length} 篇`
      );
    }

    if (filtered.length === 0) {
      this.listEl.createDiv({ text: "没有匹配的 Markdown 笔记", cls: "onepage-pdf-empty-hint" });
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
      info.createSpan({ text: `📄 ${file.basename}`, cls: "onepage-pdf-picker-name" });
      const dirText = file.parent?.path || "/";
      info.createSpan({ text: dirText, cls: "onepage-pdf-picker-subpath" });
    }
    this.updateConfirmText();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

export class BatchExportModal extends Modal {
  private plugin: OnePagePdfPlugin;
  private selections: BatchSelectionItem[];
  private saveToSettings = true;
  private chipsEl: HTMLElement | null = null;
  private exportBtn: HTMLButtonElement | null = null;

  constructor(app: App, plugin: OnePagePdfPlugin) {
    super(app);
    this.plugin = plugin;
    this.selections = [...plugin.settings.batchSelections];
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass("onepage-pdf-modal");

    contentEl.createEl("h3", { text: "批量导出单页长条 PDF", cls: "onepage-pdf-modal-title" });
    contentEl.createDiv({
      text: "可同时添加多个文件夹与多篇笔记，内置图片将自动 100% 本地化后静默生成单页 PDF。",
      cls: "onepage-pdf-modal-desc",
    });

    const actionRow = contentEl.createDiv({ cls: "onepage-pdf-action-row" });
    const addFolderBtn = actionRow.createEl("button", { text: "+ 选择文件夹", cls: "onepage-pdf-btn" });
    addFolderBtn.addEventListener("click", () => {
      const existing = this.selections.filter((s) => s.type === "folder").map((s) => s.path);
      new FolderPickerModal(this.app, this.plugin, existing, (chosenFolders) => {
        const files = this.selections.filter((s) => s.type === "file");
        this.selections = [
          ...chosenFolders.map((p): BatchSelectionItem => ({ type: "folder", path: p })),
          ...files,
        ];
        this.renderSelections();
      }).open();
    });

    const addFilesBtn = actionRow.createEl("button", { text: "+ 选择多篇笔记", cls: "onepage-pdf-btn" });
    addFilesBtn.addEventListener("click", () => {
      const existing = this.selections.filter((s) => s.type === "file").map((s) => s.path);
      new FilePickerModal(this.app, this.plugin, existing, (chosenFiles) => {
        const folders = this.selections.filter((s) => s.type === "folder");
        this.selections = [
          ...folders,
          ...chosenFiles.map((p): BatchSelectionItem => ({ type: "file", path: p })),
        ];
        this.renderSelections();
      }).open();
    });

    const clearBtn = actionRow.createEl("button", { text: "清空队列", cls: "onepage-pdf-btn" });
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
    subLabel.createSpan({ text: "包含子文件夹中的笔记" });

    const rememberLabel = optionRow.createEl("label", { cls: "onepage-pdf-inline-check" });
    const rememberCb = rememberLabel.createEl("input", { type: "checkbox" });
    rememberCb.checked = this.saveToSettings;
    rememberCb.addEventListener("change", () => {
      this.saveToSettings = rememberCb.checked;
    });
    rememberLabel.createSpan({ text: "记住本次选择队列" });

    const pathInfo = contentEl.createDiv({ cls: "onepage-pdf-path-hint" });
    pathInfo.setText(this.describeExportMode());

    const footer = contentEl.createDiv({ cls: "onepage-pdf-modal-footer" });
    const cancelBtn = footer.createEl("button", { text: "关闭", cls: "onepage-pdf-btn" });
    cancelBtn.addEventListener("click", () => this.close());

    this.exportBtn = footer.createEl("button", { text: "开始批量导出", cls: "mod-cta onepage-pdf-btn" });
    this.exportBtn.addEventListener("click", async () => {
      const files = this.plugin.resolveSelectionItemsToFiles(this.selections);
      if (files.length === 0) {
        new Notice("⚠️ 请先添加至少一个包含 Markdown 笔记的文件或文件夹");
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

  private describeExportMode(): string {
    const { exportMode, customExportPath } = this.plugin.settings;
    if (exportMode === "same-dir") return "输出位置：与源 Markdown 文件同目录（默认）";
    if (exportMode === "custom-dir") return `输出位置：固定目录 ${customExportPath || "（未配置，将提示选择）"}`;
    return "输出位置：开始导出前弹窗选择目录";
  }

  private renderSelections(): void {
    if (!this.chipsEl) return;
    this.chipsEl.empty();

    if (this.selections.length === 0) {
      this.chipsEl.createDiv({
        text: "当前导出队列为空，请点击上方按钮选择文件夹或笔记文件。",
        cls: "onepage-pdf-empty-hint",
      });
    } else {
      for (const item of this.selections) {
        const chip = this.chipsEl.createDiv({ cls: "onepage-pdf-chip" });
        const icon = item.type === "folder" ? "📁" : "📄";
        const displayPath = item.type === "folder" && item.path === "" ? "/（库根目录）" : item.path;
        let countText = "";
        if (item.type === "folder") {
          const folder = this.plugin.resolveFolderByPath(item.path);
          if (folder) {
            countText = ` (${this.plugin.collectMarkdownFilesFromFolder(folder).length} 篇)`;
          } else {
            countText = " (不存在)";
          }
        }
        chip.createSpan({ text: `${icon} ${displayPath}${countText}`, cls: "onepage-pdf-chip-label" });
        const del = chip.createEl("button", { text: "×", cls: "onepage-pdf-chip-remove" });
        del.setAttribute("aria-label", "移除");
        del.addEventListener("click", () => {
          this.selections = this.selections.filter((s) => !(s.type === item.type && s.path === item.path));
          this.renderSelections();
        });
      }
    }

    const resolvedFiles = this.plugin.resolveSelectionItemsToFiles(this.selections);
    if (this.exportBtn) {
      this.exportBtn.setText(`🚀 开始批量导出 (${resolvedFiles.length} 篇)`);
      this.exportBtn.disabled = resolvedFiles.length === 0 || this.plugin.isExportingNow();
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

export class ExportSummaryModal extends Modal {
  private summary: BatchExportSummary;

  constructor(app: App, summary: BatchExportSummary) {
    super(app);
    this.summary = summary;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass("onepage-pdf-modal");

    const title = this.summary.cancelled ? "批量导出已中止" : "单页长条 PDF 批量导出报告";
    contentEl.createEl("h3", { text: title, cls: "onepage-pdf-modal-title" });

    const secs = (this.summary.elapsedMs / 1000).toFixed(1);
    const statsGrid = contentEl.createDiv({ cls: "onepage-pdf-summary-grid" });
    statsGrid.createDiv({ text: `✅ 成功：${this.summary.succeeded}`, cls: "onepage-pdf-stat-pill is-ok" });
    statsGrid.createDiv({ text: `⏭️ 跳过：${this.summary.skipped}`, cls: "onepage-pdf-stat-pill" });
    statsGrid.createDiv({
      text: `❌ 失败：${this.summary.failed}`,
      cls: `onepage-pdf-stat-pill${this.summary.failed > 0 ? " is-err" : ""}`,
    });
    statsGrid.createDiv({ text: `⏱ 耗时：${secs}s`, cls: "onepage-pdf-stat-pill" });

    const totalLocalImgs = this.summary.results.reduce((acc, r) => acc + r.imageStats.localEmbedded, 0);
    const totalRemoteImgs = this.summary.results.reduce((acc, r) => acc + r.imageStats.remoteDownloaded, 0);
    const totalSavedImgs = this.summary.results.reduce((acc, r) => acc + r.imageStats.savedToVault, 0);
    const failedImgItems = this.summary.results.filter((r) => r.imageStats.failedUrls.length > 0);
    const failedNotes = this.summary.results.filter((r) => r.status === "failed");
    const warningNotes = this.summary.results.filter((r) => r.warnings.length > 0);

    contentEl.createDiv({
      text: `🖼️ 图片本地化统计：内嵌本地图 ${totalLocalImgs} 张，下载并内嵌在线图 ${totalRemoteImgs} 张${
        totalSavedImgs > 0 ? `，同步保存至本地附件 ${totalSavedImgs} 张` : ""
      }。`,
      cls: "onepage-pdf-modal-desc",
    });

    if (failedNotes.length > 0) {
      contentEl.createEl("h4", { text: "导出失败的笔记" });
      const box = contentEl.createDiv({ cls: "onepage-pdf-log-list" });
      for (const item of failedNotes) {
        box.createDiv({
          text: `• ${item.filePath}：${item.error || "未知错误"}`,
          cls: "onepage-pdf-log-err",
        });
      }
    }

    if (failedImgItems.length > 0) {
      contentEl.createEl("h4", { text: "部分在线图片无法下载（已替换为离线占位）" });
      const box = contentEl.createDiv({ cls: "onepage-pdf-log-list" });
      for (const item of failedImgItems) {
        box.createDiv({
          text: `• ${item.filePath}（${item.imageStats.failedUrls.length} 张）：${item.imageStats.failedUrls
            .slice(0, 3)
            .join(" , ")}`,
          cls: "onepage-pdf-log-warn",
        });
      }
    }

    if (warningNotes.length > 0) {
      contentEl.createEl("h4", { text: "排版提示" });
      const box = contentEl.createDiv({ cls: "onepage-pdf-log-list" });
      for (const item of warningNotes) {
        box.createDiv({
          text: `• ${path.basename(item.filePath)}：${item.warnings.join("；")}`,
          cls: "onepage-pdf-log-warn",
        });
      }
    }

    const footer = contentEl.createDiv({ cls: "onepage-pdf-modal-footer" });
    if (this.summary.lastOutputDir) {
      const openDirBtn = footer.createEl("button", { text: "📂 打开输出目录", cls: "onepage-pdf-btn" });
      openDirBtn.addEventListener("click", async () => {
        const { shell } = resolveElectronApis();
        if (shell?.openPath) {
          await shell.openPath(this.summary.lastOutputDir);
        }
      });
    }
    const closeBtn = footer.createEl("button", { text: "完成", cls: "mod-cta onepage-pdf-btn" });
    closeBtn.addEventListener("click", () => this.close());
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
