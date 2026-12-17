import { App, Notice, PluginSettingTab, Setting } from "obsidian";
import type OnePagePdfPlugin from "./main";
import type {
  BatchExportProgress,
  BatchSelectionItem,
  ConflictPolicy,
  ExportPathMode,
  LongNoteStrategy,
  ThemePreset,
  WidthPreset,
} from "./types";
import { getRecommendedPaddingX, resolveEffectiveWidth } from "./settings";
import { FilePickerModal, FolderPickerModal } from "./pickerModals";

export class OnePagePdfSettingTab extends PluginSettingTab {
  plugin: OnePagePdfPlugin;
  private unsubscribeProgress: (() => void) | null = null;
  private progressContainerEl: HTMLElement | null = null;
  private batchExportBtn: HTMLButtonElement | null = null;

  constructor(app: App, plugin: OnePagePdfPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  hide(): void {
    if (this.unsubscribeProgress) {
      this.unsubscribeProgress();
      this.unsubscribeProgress = null;
    }
    super.hide();
  }

  display(): void {
    if (this.unsubscribeProgress) {
      this.unsubscribeProgress();
      this.unsubscribeProgress = null;
    }

    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("onepage-pdf-settings");

    new Setting(containerEl)
      .setName("单页长条 PDF 导出 (OnePage PDF)")
      .setDesc("像 iPhone 手机浏览器一样将剪藏文章与笔记导出为一页连续 PDF（零分页断层），所有内置图片强制 100% 本地化。")
      .setHeading();

    // ─── 1. 批量导出工作台（设置页直接多选文件与文件夹） ─────────────────────────
    new Setting(containerEl)
      .setName("📦 批量导出工作台（多选文件 / 文件夹）")
      .setDesc("在此自由添加多个文件夹或多个 Markdown 笔记，一键静默批量导出为单页长条 PDF。")
      .setHeading();

    const workbench = containerEl.createDiv({ cls: "onepage-pdf-workbench" });

    const toolbar = workbench.createDiv({ cls: "onepage-pdf-action-row" });
    const addFolderBtn = toolbar.createEl("button", { text: "+ 添加文件夹", cls: "onepage-pdf-btn" });
    addFolderBtn.addEventListener("click", () => {
      const existing = this.plugin.settings.batchSelections.filter((s) => s.type === "folder").map((s) => s.path);
      new FolderPickerModal(this.app, this.plugin, existing, async (chosenFolders) => {
        const files = this.plugin.settings.batchSelections.filter((s) => s.type === "file");
        this.plugin.settings.batchSelections = [
          ...chosenFolders.map((p): BatchSelectionItem => ({ type: "folder", path: p })),
          ...files,
        ];
        await this.plugin.saveSettings();
        this.display();
      }).open();
    });

    const addFileBtn = toolbar.createEl("button", { text: "+ 添加多个笔记", cls: "onepage-pdf-btn" });
    addFileBtn.addEventListener("click", () => {
      const existing = this.plugin.settings.batchSelections.filter((s) => s.type === "file").map((s) => s.path);
      new FilePickerModal(this.app, this.plugin, existing, async (chosenFiles) => {
        const folders = this.plugin.settings.batchSelections.filter((s) => s.type === "folder");
        this.plugin.settings.batchSelections = [
          ...folders,
          ...chosenFiles.map((p): BatchSelectionItem => ({ type: "file", path: p })),
        ];
        await this.plugin.saveSettings();
        this.display();
      }).open();
    });

    const clearBtn = toolbar.createEl("button", { text: "清空队列", cls: "onepage-pdf-btn" });
    clearBtn.disabled = this.plugin.settings.batchSelections.length === 0;
    clearBtn.addEventListener("click", async () => {
      this.plugin.settings.batchSelections = [];
      await this.plugin.saveSettings();
      this.display();
    });

    const resolvedFiles = this.plugin.resolveSelectionItemsToFiles(this.plugin.settings.batchSelections);
    this.batchExportBtn = toolbar.createEl("button", {
      text: `🚀 开始批量导出 (${resolvedFiles.length} 篇)`,
      cls: "mod-cta onepage-pdf-btn onepage-pdf-btn-primary",
    });
    this.batchExportBtn.disabled = resolvedFiles.length === 0 || this.plugin.isExportingNow();
    this.batchExportBtn.addEventListener("click", async () => {
      const files = this.plugin.resolveSelectionItemsToFiles(this.plugin.settings.batchSelections);
      if (files.length === 0) {
        new Notice("⚠️ 当前队列没有可导出的 Markdown 文件");
        return;
      }
      await this.plugin.exportFilesBatch(files);
    });

    // Selected items chip container
    const chipBox = workbench.createDiv({ cls: "onepage-pdf-selection-box" });
    if (this.plugin.settings.batchSelections.length === 0) {
      chipBox.createDiv({
        text: "暂未选择文件或文件夹。点击上方「+ 添加文件夹」或「+ 添加多个笔记」，或在文件列表中右键多选导出。",
        cls: "onepage-pdf-empty-hint",
      });
    } else {
      for (const item of this.plugin.settings.batchSelections) {
        const chip = chipBox.createDiv({ cls: "onepage-pdf-chip" });
        const icon = item.type === "folder" ? "📁" : "📄";
        const labelPath = item.type === "folder" && item.path === "" ? "/（库根目录）" : item.path;
        let suffix = "";
        if (item.type === "folder") {
          const folder = this.plugin.resolveFolderByPath(item.path);
          suffix = folder ? ` (${this.plugin.collectMarkdownFilesFromFolder(folder).length} 篇)` : " (已失效)";
        } else if (!this.app.vault.getAbstractFileByPath(item.path)) {
          suffix = " (文件已移动或删除)";
        }
        chip.createSpan({ text: `${icon} ${labelPath}${suffix}`, cls: "onepage-pdf-chip-label" });
        const rmBtn = chip.createEl("button", { text: "×", cls: "onepage-pdf-chip-remove" });
        rmBtn.setAttribute("aria-label", "移除此项");
        rmBtn.addEventListener("click", async () => {
          this.plugin.settings.batchSelections = this.plugin.settings.batchSelections.filter(
            (s) => !(s.type === item.type && s.path === item.path)
          );
          await this.plugin.saveSettings();
          this.display();
        });
      }
    }

    // Inline progress bar synced with live batch runs
    this.progressContainerEl = workbench.createDiv({ cls: "onepage-pdf-inline-progress" });
    this.renderProgressBar(this.plugin.getCurrentProgress());
    this.unsubscribeProgress = this.plugin.onProgressChange((progress) => {
      this.renderProgressBar(progress);
      if (this.batchExportBtn) {
        const count = this.plugin.resolveSelectionItemsToFiles(this.plugin.settings.batchSelections).length;
        this.batchExportBtn.disabled = count === 0 || progress.running;
      }
    });

    new Setting(containerEl)
      .setName("递归包含子文件夹")
      .setDesc("选择文件夹导出时，自动包含其下所有子文件夹内的 Markdown 笔记。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.includeSubfolders).onChange(async (val) => {
          this.plugin.settings.includeSubfolders = val;
          await this.plugin.saveSettings();
          this.display();
        })
      );

    // ─── 2. 导出路径与文件策略 ──────────────────────────────────────────────────
    new Setting(containerEl).setName("📁 导出路径与文件策略").setHeading();

    new Setting(containerEl)
      .setName("导出地址模式")
      .setDesc("默认直接保存在每篇 Markdown 笔记的同级目录下，也可改为固定目录或每次弹窗选择。")
      .addDropdown((drop) =>
        drop
          .addOptions({
            "same-dir": "与源 MD 文件同目录（默认）",
            "custom-dir": "指定固定保存目录",
            "ask-each-time": "每次导出前询问保存目录",
          })
          .setValue(this.plugin.settings.exportMode)
          .onChange(async (val) => {
            this.plugin.settings.exportMode = val as ExportPathMode;
            await this.plugin.saveSettings();
            this.display();
          })
      );

    if (this.plugin.settings.exportMode === "custom-dir") {
      new Setting(containerEl)
        .setName("固定导出目录路径")
        .setDesc("填写或浏览选择保存 PDF 的本机文件夹绝对路径。")
        .addText((txt) =>
          txt
            .setPlaceholder("/Users/fei/Documents/PDFs")
            .setValue(this.plugin.settings.customExportPath)
            .onChange(async (val) => {
              this.plugin.settings.customExportPath = val.trim();
              await this.plugin.saveSettings();
            })
        )
        .addButton((btn) =>
          btn
            .setButtonText("浏览选择…")
            .setIcon("folder")
            .onClick(async () => {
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
      new Setting(containerEl)
        .setName("保持原始文件夹层级结构")
        .setDesc("开启后，会在目标目录中按笔记在 Vault 里的相对路径自动建立子文件夹。")
        .addToggle((toggle) =>
          toggle.setValue(this.plugin.settings.preserveStructure).onChange(async (val) => {
            this.plugin.settings.preserveStructure = val;
            await this.plugin.saveSettings();
          })
        );
    }

    new Setting(containerEl)
      .setName("同名 PDF 冲突处理")
      .setDesc("目标目录已存在同名 PDF 时的处理方式。")
      .addDropdown((drop) =>
        drop
          .addOptions({
            overwrite: "覆盖原 PDF（默认）",
            skip: "跳过已存在的 PDF（增量导出）",
            rename: "自动编号重命名（xxx_1.pdf）",
          })
          .setValue(this.plugin.settings.conflictPolicy)
          .onChange(async (val) => {
            this.plugin.settings.conflictPolicy = val as ConflictPolicy;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("单篇导出后自动打开 PDF")
      .setDesc("仅在导出单篇当前笔记时生效；批量导出时始终静默保存不弹窗。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.openPdfAfterSingleExport).onChange(async (val) => {
          this.plugin.settings.openPdfAfterSingleExport = val;
          await this.plugin.saveSettings();
        })
      );

    // ─── 3. 单页排版与 iPhone 阅读观感 ─────────────────────────────────────────
    new Setting(containerEl).setName("📱 单页排版与 iPhone 浏览器阅读风格").setHeading();

    new Setting(containerEl)
      .setName("页面宽度预设")
      .setDesc("控制单页长条 PDF 的版面宽度（切换预设时自动匹配推荐左右边距）。")
      .addDropdown((drop) =>
        drop
          .addOptions({
            "iphone-430": "iPhone 手机视图 (430px — 还原 Safari 整页 PDF)",
            "reader-680": "精读长文宽度 (680px — 兼顾 Mac 与手机，默认)",
            "wide-760": "经典宽屏文档 (760px — 适合宽表格/代码)",
            custom: "自定义宽度 (px)",
          })
          .setValue(this.plugin.settings.widthPreset)
          .onChange(async (val) => {
            this.plugin.settings.widthPreset = val as WidthPreset;
            const effectiveW = resolveEffectiveWidth(this.plugin.settings);
            this.plugin.settings.paddingX = getRecommendedPaddingX(effectiveW);
            await this.plugin.saveSettings();
            this.display();
          })
      );

    if (this.plugin.settings.widthPreset === "custom") {
      new Setting(containerEl)
        .setName("自定义页面宽度 (px)")
        .setDesc("范围 320–1600 px，推荐 430（手机）或 680（长文）。")
        .addText((txt) =>
          txt
            .setPlaceholder("680")
            .setValue(String(this.plugin.settings.customWidthPx))
            .onChange(async (val) => {
              const num = parseInt(val, 10);
              if (Number.isFinite(num) && num >= 320 && num <= 1600) {
                this.plugin.settings.customWidthPx = num;
                await this.plugin.saveSettings();
              }
            })
        );
    }

    new Setting(containerEl)
      .setName("视觉主题")
      .setDesc("内置针对 PDF 矢量排版优化的阅读配色。")
      .addDropdown((drop) =>
        drop
          .addOptions({
            "safari-light": "Safari 极简白（推荐）",
            "warm-paper": "暖纸护眼米白",
            dark: "夜间深色",
          })
          .setValue(this.plugin.settings.theme)
          .onChange(async (val) => {
            this.plugin.settings.theme = val as ThemePreset;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("正文字号 (px)")
      .setDesc(`当前：${this.plugin.settings.fontSizePx}px（推荐 15–17px）`)
      .addSlider((slider) =>
        slider
          .setLimits(12, 22, 1)
          .setValue(this.plugin.settings.fontSizePx)
          .setDynamicTooltip()
          .onChange(async (val) => {
            this.plugin.settings.fontSizePx = val;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("行高倍数")
      .setDesc(`当前：${this.plugin.settings.lineHeight.toFixed(2)}（推荐 1.75–1.85）`)
      .addSlider((slider) =>
        slider
          .setLimits(1.4, 2.2, 0.05)
          .setValue(this.plugin.settings.lineHeight)
          .setDynamicTooltip()
          .onChange(async (val) => {
            this.plugin.settings.lineHeight = Number(val.toFixed(2));
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("左右留白 / 上下留白 (px)")
      .setDesc("控制单页内容区四周内边距。")
      .addText((txt) =>
        txt
          .setPlaceholder("左右(如36)")
          .setValue(String(this.plugin.settings.paddingX))
          .onChange(async (val) => {
            const num = parseInt(val, 10);
            if (Number.isFinite(num) && num >= 12 && num <= 120) {
              this.plugin.settings.paddingX = num;
              await this.plugin.saveSettings();
            }
          })
      )
      .addText((txt) =>
        txt
          .setPlaceholder("上下(如40)")
          .setValue(String(this.plugin.settings.paddingY))
          .onChange(async (val) => {
            const num = parseInt(val, 10);
            if (Number.isFinite(num) && num >= 16 && num <= 120) {
              this.plugin.settings.paddingY = num;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("显示文档标题")
      .setDesc("在页面顶部展示 Frontmatter title 或文件名（若正文首行已含相同 H1 则自动去重）。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showTitle).onChange(async (val) => {
          this.plugin.settings.showTitle = val;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("显示剪藏元信息头部卡片")
      .setDesc("自动剥离原始 YAML 属性，将作者、发布日期、原文链接、简介与标签排版为清爽的 Safari 头部卡片。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showFrontmatterCard).onChange(async (val) => {
          this.plugin.settings.showFrontmatterCard = val;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("超长文章策略（超过 PDF 200 英寸高度上限时）")
      .setDesc("PDF 规范单页最高 200 英寸（约 19,200px）。推荐自动等比矢量微缩以严格保持 1 页不分页。")
      .addDropdown((drop) =>
        drop
          .addOptions({
            "auto-scale": "自动等比矢量微缩，严格保持单页（推荐）",
            "smart-split": "按 195 英寸智能分段（防图片/代码块截断）",
          })
          .setValue(this.plugin.settings.longNoteStrategy)
          .onChange(async (val) => {
            this.plugin.settings.longNoteStrategy = val as LongNoteStrategy;
            await this.plugin.saveSettings();
          })
      );

    // ─── 4. 图片 100% 本地化策略 ────────────────────────────────────────────────
    new Setting(containerEl)
      .setName("🖼️ 图片 100% 本地化设置")
      .setDesc("所有本地与在线图片在渲染 PDF 前均强制下载并内嵌为本地数据，导出 HTML 严格零外链。")
      .setHeading();

    new Setting(containerEl)
      .setName("同时将在线图片保存到本地附件目录并更新原 MD 笔记")
      .setDesc("默认关闭（仅内嵌到 PDF，不改动原 .md 文件）。开启后，会把剪藏里残留的在线图顺便下载进 Vault 附件目录并改写笔记链接。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.saveRemoteImagesToVault).onChange(async (val) => {
          this.plugin.settings.saveRemoteImagesToVault = val;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("在线图片下载并发数 / 超时(秒) / 重试次数")
      .setDesc("针对微信公众号、知乎等站点自动匹配 Referer 防盗链并校检文件头魔数。")
      .addDropdown((drop) =>
        drop
          .addOptions({ "2": "2 并发", "4": "4 并发（默认）", "6": "6 并发", "8": "8 并发" })
          .setValue(String(this.plugin.settings.imageDownloadConcurrency))
          .onChange(async (val) => {
            this.plugin.settings.imageDownloadConcurrency = parseInt(val, 10) || 4;
            await this.plugin.saveSettings();
          })
      )
      .addText((txt) =>
        txt
          .setPlaceholder("超时秒")
          .setValue(String(this.plugin.settings.imageDownloadTimeoutSec))
          .onChange(async (val) => {
            const num = parseInt(val, 10);
            if (Number.isFinite(num) && num >= 5 && num <= 60) {
              this.plugin.settings.imageDownloadTimeoutSec = num;
              await this.plugin.saveSettings();
            }
          })
      )
      .addText((txt) =>
        txt
          .setPlaceholder("重试次数")
          .setValue(String(this.plugin.settings.imageDownloadRetries))
          .onChange(async (val) => {
            const num = parseInt(val, 10);
            if (Number.isFinite(num) && num >= 0 && num <= 5) {
              this.plugin.settings.imageDownloadRetries = num;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("开启超大图片尺寸优化压缩")
      .setDesc("默认关闭（保留 100% 原图画质）。若文章含大量 4K 截图导致 PDF 体积过大，可开启自动缩放压缩。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.optimizeLargeImages).onChange(async (val) => {
          this.plugin.settings.optimizeLargeImages = val;
          await this.plugin.saveSettings();
          this.display();
        })
      );

    if (this.plugin.settings.optimizeLargeImages) {
      new Setting(containerEl)
        .setName("最大图片宽度 (px) 与 JPEG 压缩质量")
        .setDesc("仅缩放宽度超过阈值的位图（跳过 SVG/GIF）。")
        .addText((txt) =>
          txt
            .setPlaceholder("1600")
            .setValue(String(this.plugin.settings.maxImageWidthPx))
            .onChange(async (val) => {
              const num = parseInt(val, 10);
              if (Number.isFinite(num) && num >= 600 && num <= 4000) {
                this.plugin.settings.maxImageWidthPx = num;
                await this.plugin.saveSettings();
              }
            })
        )
        .addSlider((slider) =>
          slider
            .setLimits(0.5, 0.98, 0.02)
            .setValue(this.plugin.settings.imageJpegQuality)
            .setDynamicTooltip()
            .onChange(async (val) => {
              this.plugin.settings.imageJpegQuality = Number(val.toFixed(2));
              await this.plugin.saveSettings();
            })
        );
    }

    // ─── 5. 高级设置 ───────────────────────────────────────────────────────────
    new Setting(containerEl).setName("⚙️ 高级选项").setHeading();

    new Setting(containerEl)
      .setName("单篇渲染超时上限 (秒)")
      .setDesc("超长图文笔记渲染超时保护（默认 45 秒）。")
      .addText((txt) =>
        txt
          .setPlaceholder("45")
          .setValue(String(this.plugin.settings.exportTimeoutSec))
          .onChange(async (val) => {
            const num = parseInt(val, 10);
            if (Number.isFinite(num) && num >= 15 && num <= 180) {
              this.plugin.settings.exportTimeoutSec = num;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("显示浮动进度通知")
      .setDesc("导出过程中在右上角显示实时进度与取消按钮。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showProgress).onChange(async (val) => {
          this.plugin.settings.showProgress = val;
          await this.plugin.saveSettings();
        })
      );
  }

  private renderProgressBar(progress: BatchExportProgress): void {
    if (!this.progressContainerEl) return;
    this.progressContainerEl.empty();

    if (!progress.running) {
      this.progressContainerEl.style.display = "none";
      return;
    }

    this.progressContainerEl.style.display = "block";
    const pct = progress.total > 0 ? Math.min(100, Math.round((progress.current / progress.total) * 100)) : 0;

    const header = this.progressContainerEl.createDiv({ cls: "onepage-pdf-progress-header" });
    header.createSpan({
      text: `正在导出 (${progress.current}/${progress.total}) · ${pct}% · 预计剩余 ${progress.etaText}`,
    });
    const cancelBtn = header.createEl("button", { text: "⏹ 取消导出", cls: "onepage-pdf-btn onepage-pdf-btn-danger" });
    cancelBtn.addEventListener("click", () => {
      this.plugin.cancelActiveBatch();
      cancelBtn.disabled = true;
      cancelBtn.setText("正在中止…");
    });

    const track = this.progressContainerEl.createDiv({ cls: "onepage-pdf-progress-track" });
    const fill = track.createDiv({ cls: "onepage-pdf-progress-fill" });
    fill.style.width = `${pct}%`;

    this.progressContainerEl.createDiv({
      text: `${progress.stage}：${progress.currentFilePath}`,
      cls: "onepage-pdf-progress-sub",
    });
  }
}
