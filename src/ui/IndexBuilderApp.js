import CONSTANTS from "../constants.js";
import { buildIndexFromPaths, enumerateIconPaths } from "../index/IndexManager.js";
import { isV13 } from "../utils.js";

const MODULE = CONSTANTS.MODULE_ID;

function localize(key, data) {
  return game.i18n.format(`${MODULE}.${key}`, data);
}

function filterRasterPaths(paths) {
  return paths.filter((p) => {
    const l = p.toLowerCase();
    return [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"].some((e) => l.endsWith(e));
  });
}

export function getIndexBuilderApplicationClass() {
  return isV13() ? IndexBuilderAppV2 : IndexBuilderAppV1;
}

export default class IndexBuilderApp {
  static open() {
    const Cls = getIndexBuilderApplicationClass();
    const app = new Cls();
    app.render(true);
    return app;
  }
}

export { IndexBuilderAppV2, IndexBuilderAppV1 };

/** @param {IndexBuilderAppV2|IndexBuilderAppV1} app */
function builderContext(app) {
  return {
    isGM: game.user.isGM,
    running: app._running,
    progress: app._progress,
    statusText: app._statusText,
    logText: app._log,
    gmOnlyText: game.i18n.localize(`${MODULE}.builder.gm-only`),
    updateLabel: game.i18n.localize(`${MODULE}.builder.update`),
    updateHint: game.i18n.localize(`${MODULE}.builder.update-hint`),
    overwriteLabel: game.i18n.localize(`${MODULE}.builder.overwrite`),
    overwriteHint: game.i18n.localize(`${MODULE}.builder.overwrite-hint`),
    cancelLabel: game.i18n.localize(`${MODULE}.builder.cancel`),
  };
}

/** @param {IndexBuilderAppV2|IndexBuilderAppV1} app */
/** @param {"update"|"overwrite"} mode */
async function runBuild(app, mode) {
  if (!game.user.isGM || app._running) return;

  app._running = true;
  app._progress = 0;
  app._statusText = game.i18n.localize(`${MODULE}.builder.scanning`);
  app._abort = new AbortController();

  const rerender = () =>
    app instanceof IndexBuilderAppV2 ? app.render({ force: true }) : app.render(false);

  await rerender();

  try {
    const paths = await enumerateIconPaths();
    const rasterPaths = filterRasterPaths(paths);

    app._log += `Found ${rasterPaths.length} image files on disk.\n`;
    if (rasterPaths.length === 0) {
      app._log +=
        "No images found. Core icons: [public] icons. System icons: [data] systems/<systemId>/icons.\n";
    }
    await rerender();

    let skippedCount = 0;
    const data = await buildIndexFromPaths(rasterPaths, {
      mode,
      signal: app._abort.signal,
      onSkipped: (count) => {
        skippedCount = count;
        if (count > 0) {
          app._log += localize("builder.skipped", { count }) + "\n";
        }
      },
      onProgress: (current, total, path) => {
        app._progress = Math.round((current / total) * 100);
        app._statusText = localize("builder.embedding", { current, total, path });
        if (current % 10 === 0) void rerender();
      },
    });

    if (mode === "update" && skippedCount > 0 && data.entries.length && rasterPaths.length === skippedCount) {
      app._log += game.i18n.localize(`${MODULE}.builder.nothing-new`) + "\n";
    }

    app._statusText = localize("builder.done", { count: data.entries.length });
    app._progress = 100;
    app._log += `Saved ${data.entries.length} embeddings (${mode}).\n`;
    ui.notifications.info(app._statusText);
  } catch (err) {
    if (err.name === "AbortError") {
      app._log += "Cancelled.\n";
    } else {
      console.error(err);
      app._log += `Error: ${err.message}\n`;
      ui.notifications.error(err.message);
    }
  } finally {
    app._running = false;
    app._abort = null;
    await rerender();
  }
}

class IndexBuilderAppV2 extends foundry.applications.api.HandlebarsApplicationMixin(
  foundry.applications.api.ApplicationV2,
) {
  static DEFAULT_OPTIONS = {
    id: "clip-icon-search-index-builder",
    classes: ["clip-icon-search-index-builder"],
    tag: "div",
    window: {
      title: `${MODULE}.builder.title`,
      icon: "fas fa-database",
    },
    actions: {
      startUpdate: IndexBuilderAppV2.startUpdate,
      startOverwrite: IndexBuilderAppV2.startOverwrite,
      cancelBuild: IndexBuilderAppV2.cancelBuild,
    },
  };

  static PARTS = {
    form: {
      template: `modules/${MODULE}/templates/index-builder.hbs`,
    },
  };

  constructor() {
    super();
    this._running = false;
    this._progress = 0;
    this._log = "";
    this._statusText = "";
    this._abort = null;
  }

  async _prepareContext() {
    return builderContext(this);
  }

  async startBuildProcess(mode) {
    await runBuild(this, mode);
  }

  async cancelBuildProcess() {
    this._abort?.abort();
  }

  static async startUpdate() {
    await this.startBuildProcess("update");
  }

  static async startOverwrite() {
    await this.startBuildProcess("overwrite");
  }

  static async cancelBuild() {
    await this.cancelBuildProcess();
  }
}

class IndexBuilderAppV1 extends FormApplication {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "clip-icon-search-index-builder",
      classes: ["clip-icon-search-index-builder"],
      title: game.i18n.localize(`${MODULE}.builder.title`),
      template: `modules/${MODULE}/templates/index-builder.hbs`,
      width: 480,
      height: "auto",
    });
  }

  constructor() {
    super();
    this._running = false;
    this._progress = 0;
    this._log = "";
    this._statusText = "";
    this._abort = null;
  }

  async getData() {
    return builderContext(this);
  }

  activateListeners(html) {
    super.activateListeners(html);
    html.find('[data-action="startUpdate"]').on("click", () => this.startBuildProcess("update"));
    html.find('[data-action="startOverwrite"]').on("click", () =>
      this.startBuildProcess("overwrite"),
    );
    html.find('[data-action="cancelBuild"]').on("click", () => this.cancelBuildProcess());
  }

  async startBuildProcess(mode) {
    await runBuild(this, mode);
  }

  cancelBuildProcess() {
    this._abort?.abort();
  }
}
