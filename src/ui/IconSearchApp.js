import CONSTANTS from "../constants.js";
import ClipService from "../clip/ClipService.js";
import { getExecutionModeLabel, isHostExecutionMode } from "../clip/executionMode.js";
import { getIndexFilePath, loadIndex, rankIndex } from "../index/IndexManager.js";
import { getSearchLabel, isV13 } from "../utils.js";

const MODULE = CONSTANTS.MODULE_ID;

/**
 * @typedef {object} IconSearchContext
 * @property {Item} document
 * @property {string} [dataEdit]
 * @property {() => void} [onClose]
 */

export default class IconSearchApp {
  /**
   * @param {IconSearchContext} context
   */
  static open(context) {
    const Cls = isV13() ? IconSearchAppV2 : IconSearchAppV1;
    const app = new Cls(context);
    app.render(true);
    return app;
  }
}

/** @param {IconSearchAppV2|IconSearchAppV1} app */
function readQueryFromDom(app) {
  const input = app.element?.querySelector?.('input[name="query"]');
  if (input) app._query = input.value;
}

/** @param {IconSearchAppV2|IconSearchAppV1} app */
async function runSearchProcess(app) {
  if (!app._index?.entries?.length) return;

  readQueryFromDom(app);

  app._searching = true;
  app._displayCount = app._pageSize;
  await app.render(app._forceRenderFlag ?? true);

  try {
    const q = (app._query ?? "").trim() || getSearchLabel(app.context.document);
    const vec = await app._engine.embedText(q);
    app._ranked = rankIndex(app._index, vec);
  } catch (err) {
    console.error(err);
    app._ranked = [];
  }

  app._searching = false;
  await app.render(app._forceRenderFlag ?? true);
}

/** @param {IconSearchAppV2|IconSearchAppV1} app */
function bindSearchListeners(app) {
  app._abortListeners?.abort();
  app._abortListeners = new AbortController();
  const { signal } = app._abortListeners;
  const root = app.element;
  if (!root) return;

  root.querySelector('input[name="query"]')?.addEventListener(
    "input",
    (e) => {
      app._query = e.target.value;
    },
    { signal },
  );

  root.querySelector('[data-action="runSearch"]')?.addEventListener(
    "click",
    (e) => {
      e.preventDefault();
      void runSearchProcess(app);
    },
    { signal },
  );

  root.querySelector('input[name="query"]')?.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        void runSearchProcess(app);
      }
    },
    { signal },
  );

  root.querySelector(".cis-results")?.addEventListener(
    "scroll",
    (e) => onResultsScroll(app, e),
    { signal },
  );
}

/** @param {IconSearchAppV2|IconSearchAppV1} app */
function onResultsScroll(app, event) {
  const el = event.target;
  if (el.scrollTop + el.clientHeight < el.scrollHeight - 80) return;
  if (app._displayCount >= app._ranked.length) return;
  app._displayCount = Math.min(app._displayCount + app._pageSize, app._ranked.length);
  void app.render(app._forceRenderFlag ?? true);
}

/** @param {IconSearchAppV2|IconSearchAppV1} app */
function prepareSearchContext(app) {
  const meta = game.settings.get(MODULE, "index-meta");
  const statusText = game.i18n.format(`${MODULE}.search.status`, {
    count: meta.entryCount ?? 0,
    path: meta.indexPath ?? getIndexFilePath(),
  });

  const slice = app._ranked.slice(0, app._displayCount);
  const results = slice.map((r) => ({
    path: r.path,
    url: iconUrl(r.path),
  }));

  return {
    query: app._query,
    placeholder: game.i18n.localize(`${MODULE}.search.placeholder`),
    searchLabel: game.i18n.localize(`${MODULE}.search.search-button`),
    statusText,
    executionMode: getExecutionModeLabel(),
    shiftHint: game.i18n.localize(`${MODULE}.search.shift-hint`),
    loading: app._loading || app._searching,
    loadingText: app._loading
      ? game.i18n.localize(`${MODULE}.search.loading-index`)
      : game.i18n.localize(`${MODULE}.search.searching`),
    empty: !app._loading && !app._searching && results.length === 0,
    emptyText: game.i18n.localize(`${MODULE}.search.no-results`),
    results,
  };
}

function iconUrl(path) {
  if (path.startsWith("http")) return path;
  return `/${path.replace(/^\//, "")}`;
}

/** @param {IconSearchAppV2|IconSearchAppV1} app */
async function bootstrapSearch(app) {
  app._index = await loadIndex();
  if (!app._index) {
    app._loading = false;
    ui.notifications.warn(game.i18n.localize(`${MODULE}.search.no-index`));
    return;
  }

  const configuredModel = game.settings.get(MODULE, "clip-model-id");
  if (app._index.modelId !== configuredModel) {
    ui.notifications.warn(game.i18n.localize(`${MODULE}.builder.model-mismatch`));
  }

  if (app._engine.usesLocalEngine()) {
    try {
      await app._engine.preload();
    } catch (err) {
      ui.notifications.error(
        game.i18n.format(`${MODULE}.warnings.model-load-failed`, { error: err.message }),
      );
    }
  }
  app._loading = false;
}

class IconSearchAppV2 extends foundry.applications.api.HandlebarsApplicationMixin(
  foundry.applications.api.ApplicationV2,
) {
  static DEFAULT_OPTIONS = {
    id: "clip-icon-search-app",
    classes: ["clip-icon-search-app"],
    tag: "div",
    position: { width: 520, height: 640 },
    window: {
      title: `${MODULE}.search.title`,
      icon: "fas fa-search",
    },
    actions: {
      selectIcon: IconSearchAppV2.selectIcon,
      runSearch: IconSearchAppV2.runSearch,
    },
  };

  static PARTS = {
    main: {
      template: `modules/${MODULE}/templates/icon-search.hbs`,
    },
  };

  /**
   * @param {IconSearchContext} context
   */
  constructor(context) {
    super();
    this.context = context;
    this._query = getSearchLabel(context.document);
    this._ranked = [];
    this._displayCount = 0;
    this._pageSize = game.settings.get(MODULE, "results-page-size");
    this._loading = true;
    this._searching = false;
    this._index = null;
    this._engine = new ClipService();
    this._forceRenderFlag = { force: true };
    this._abortListeners = null;
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    bindSearchListeners(this);

    if (!this._bootstrapped) {
      this._bootstrapped = true;
      await bootstrapSearch(this);
      await runSearchProcess(this);
    }
  }

  async _prepareContext() {
    return prepareSearchContext(this);
  }

  static async runSearch() {
    await runSearchProcess(this);
  }

  static async selectIcon(event, target) {
    const path = target.closest("[data-path]")?.dataset?.path;
    if (!path) return;

    const doc = this.context.document;
    const field = this.context.dataEdit ?? "img";
    await doc.update({ [field]: path });
    await this.close();
    this.context.onClose?.();
  }

  async close(options = {}) {
    this._abortListeners?.abort();
    return super.close(options);
  }
}

class IconSearchAppV1 extends Application {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "clip-icon-search-app",
      classes: ["clip-icon-search-app"],
      title: game.i18n.localize(`${MODULE}.search.title`),
      template: `modules/${MODULE}/templates/icon-search.hbs`,
      width: 520,
      height: 640,
      resizable: true,
    });
  }

  /**
   * @param {IconSearchContext} context
   */
  constructor(context) {
    super();
    this.context = context;
    this._query = getSearchLabel(context.document);
    this._ranked = [];
    this._displayCount = 0;
    this._pageSize = game.settings.get(MODULE, "results-page-size");
    this._loading = true;
    this._searching = false;
    this._index = null;
    this._engine = new ClipService();
    this._forceRenderFlag = false;
    this._abortListeners = null;
  }

  async getData() {
    return prepareSearchContext(this);
  }

  async render(force = false, options = {}) {
    await super.render(force, options);
    bindSearchListeners(this);

    if (!this._bootstrapped) {
      this._bootstrapped = true;
      await bootstrapSearch(this);
      await runSearchProcess(this);
    }
  }

  async close(options = {}) {
    this._abortListeners?.abort();
    return super.close(options);
  }
}
