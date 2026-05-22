import CONSTANTS from "../constants.js";
import { buildIndexFromPaths, enumerateIconPaths } from "../index/IndexManager.js";
import { isV13 } from "../utils.js";

const MODULE = CONSTANTS.MODULE_ID;

function localize(key, data) {
  return game.i18n.format(`${MODULE}.${key}`, data);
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
      startBuild: IndexBuilderAppV2.startBuild,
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
    return {
      isGM: game.user.isGM,
      running: this._running,
      progress: this._progress,
      statusText: this._statusText,
      logText: this._log,
      gmOnlyText: game.i18n.localize(`${MODULE}.builder.gm-only`),
      startLabel: game.i18n.localize(`${MODULE}.builder.start`),
      cancelLabel: game.i18n.localize(`${MODULE}.builder.cancel`),
    };
  }

  async #rerender() {
    await this.render({ force: true });
  }

  async startBuildProcess() {
    if (!game.user.isGM || this._running) return;

    this._running = true;
    this._progress = 0;
    this._statusText = game.i18n.localize(`${MODULE}.builder.scanning`);
    this._abort = new AbortController();
    await this.#rerender();

    try {
      const paths = await enumerateIconPaths();
      const rasterPaths = paths.filter((p) => {
        const l = p.toLowerCase();
        return [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"].some((e) => l.endsWith(e));
      });

      this._log += `Found ${rasterPaths.length} image files to embed.\n`;
      if (rasterPaths.length === 0) {
        this._log +=
          "No images found. Core icons: [public] icons (Program Files/.../public/icons). " +
          "System icons: [data] systems/<systemId>/icons (AppData/.../Data/). " +
          "Add extra folders in settings if needed.\n";
      }
      await this.#rerender();

      const data = await buildIndexFromPaths(rasterPaths, {
        signal: this._abort.signal,
        onProgress: (current, total, path) => {
          this._progress = Math.round((current / total) * 100);
          this._statusText = localize("builder.embedding", { current, total, path });
          if (current % 10 === 0) void this.#rerender();
        },
      });

      this._statusText = localize("builder.done", { count: data.entries.length });
      this._progress = 100;
      this._log += `Saved ${data.entries.length} embeddings.\n`;
      ui.notifications.info(this._statusText);
    } catch (err) {
      if (err.name === "AbortError") {
        this._log += "Cancelled.\n";
      } else {
        console.error(err);
        this._log += `Error: ${err.message}\n`;
        ui.notifications.error(err.message);
      }
    } finally {
      this._running = false;
      this._abort = null;
      await this.#rerender();
    }
  }

  async cancelBuildProcess() {
    this._abort?.abort();
  }

  static async startBuild() {
    await this.startBuildProcess();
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
    return {
      isGM: game.user.isGM,
      running: this._running,
      progress: this._progress,
      statusText: this._statusText,
      logText: this._log,
      gmOnlyText: game.i18n.localize(`${MODULE}.builder.gm-only`),
      startLabel: game.i18n.localize(`${MODULE}.builder.start`),
      cancelLabel: game.i18n.localize(`${MODULE}.builder.cancel`),
    };
  }

  activateListeners(html) {
    super.activateListeners(html);
    html.find('[data-action="startBuild"]').on("click", () => this.startBuildProcess());
    html.find('[data-action="cancelBuild"]').on("click", () => this.cancelBuildProcess());
  }

  async startBuildProcess() {
    if (!game.user.isGM || this._running) return;

    this._running = true;
    this._progress = 0;
    this._statusText = game.i18n.localize(`${MODULE}.builder.scanning`);
    this._abort = new AbortController();
    await this.render(false);

    try {
      const paths = await enumerateIconPaths();
      const rasterPaths = paths.filter((p) => {
        const l = p.toLowerCase();
        return [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"].some((e) => l.endsWith(e));
      });

      this._log += `Found ${rasterPaths.length} image files to embed.\n`;
      if (rasterPaths.length === 0) {
        this._log +=
          "No images found. Core icons: [public] icons (Program Files/.../public/icons). " +
          "System icons: [data] systems/<systemId>/icons (AppData/.../Data/). " +
          "Add extra folders in settings if needed.\n";
      }
      await this.render(false);

      const data = await buildIndexFromPaths(rasterPaths, {
        signal: this._abort.signal,
        onProgress: (current, total, path) => {
          this._progress = Math.round((current / total) * 100);
          this._statusText = localize("builder.embedding", { current, total, path });
          if (current % 10 === 0) this.render(false);
        },
      });

      this._statusText = localize("builder.done", { count: data.entries.length });
      this._progress = 100;
      ui.notifications.info(this._statusText);
    } catch (err) {
      if (err.name !== "AbortError") {
        ui.notifications.error(err.message);
      }
    } finally {
      this._running = false;
      this._abort = null;
      await this.render(false);
    }
  }

  cancelBuildProcess() {
    this._abort?.abort();
  }
}
