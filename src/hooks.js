import CONSTANTS from "./constants.js";
import IconSearchApp from "./ui/IconSearchApp.js";
import IndexBuilderApp from "./ui/IndexBuilderApp.js";
import {
  buildIndexFromPaths,
  ensureDefaultIndex,
  enumerateIconPaths,
  loadIndex,
  rankIndex,
} from "./index/IndexManager.js";
import ClipService from "./clip/ClipService.js";
import { preloadHostEngine } from "./clip/ClipSocket.js";
import { isClipHostingEnabled } from "./clip/executionMode.js";
import { getItemFromApp, getSearchLabel } from "./utils.js";

const MODULE = CONSTANTS.MODULE_ID;

/** @type {WeakMap<HTMLElement, boolean>} */
const boundElements = new WeakMap();

export function init() {
  // settings registered in index.js before init()
}

function shouldOpenClipSearch(event) {
  const globalDisable = game.settings.get(MODULE, "disable-icon-click");
  const userPref = game.settings.get(MODULE, "disable-icon-click-user");

  let useClip;
  if (userPref === "global") {
    useClip = !globalDisable;
  } else if (userPref === "clip") {
    useClip = true;
  } else {
    useClip = false;
  }

  const shift = event.shiftKey;
  if (useClip) return !shift;
  return shift;
}

/**
 * @param {Item} document
 * @param {string} dataEdit
 */
function openIconSearch(document, dataEdit = "img") {
  if (!game.user.can("FILES_BROWSE")) {
    ui.notifications.warn(game.i18n.localize(`${MODULE}.warnings.no-browse`));
    return;
  }

  IconSearchApp.open({
    document,
    dataEdit,
  });
}

/**
 * @param {PointerEvent} event
 * @param {Item} document
 * @param {string} dataEdit
 */
function onIconClick(event, document, dataEdit) {
  if (!shouldOpenClipSearch(event)) return;

  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  openIconSearch(document, dataEdit);
}

function linkItemSheets() {
  const sheetNames = Object.values(CONFIG.Item.sheetClasses ?? {})
    .flatMap((classes) => Object.values(classes).map((c) => c.cls?.name ?? c.id))
    .filter(Boolean);

  const unique = [...new Set(sheetNames)];

  for (const sheetName of unique) {
    Hooks.on(`render${sheetName}`, (app, html) => {
      const item = getItemFromApp(app);
      if (!item) return;

      const root = html?.[0] ?? html;
      if (!(root instanceof HTMLElement)) return;

      const selectors = [
        '[data-edit="img"]',
        'img[data-edit="img"]',
        ".item-image[data-edit='img']",
      ];

      for (const sel of selectors) {
        const elements = root.querySelectorAll(sel);
        for (const el of elements) {
          if (!(el instanceof HTMLElement)) continue;
          if (boundElements.get(el)) continue;
          boundElements.set(el, true);

          const dataEdit = el.dataset.edit ?? "img";
          el.addEventListener(
            "click",
            (ev) => onIconClick(ev, item, dataEdit),
            true,
          );
        }
      }
    });
  }
}

/**
 * @param {object} context
 */
export function launchIconSearch(context) {
  const doc = context?.document;
  if (!(doc instanceof Item)) {
    ui.notifications.error("CLIP Icon Search requires an Item document.");
    return;
  }
  openIconSearch(doc, context?.dataEdit ?? "img");
}

/**
 * @param {string} query
 * @param {{ limit?: number; offset?: number }} [options]
 */
export async function searchIcons(query, options = {}) {
  const index = await loadIndex();
  if (!index) return [];

  const limit = options.limit ?? 48;
  const offset = options.offset ?? 0;

  const engine = new ClipService();
  await engine.preload();
  const vec = await engine.embedText(query);
  const ranked = rankIndex(index, vec);

  return ranked.slice(offset, offset + limit);
}

/**
 * @param {{ mode?: "update" | "overwrite" }} [options]
 */
export async function rebuildIndex(options = {}) {
  if (!game.user.isGM) {
    ui.notifications.warn(game.i18n.localize(`${MODULE}.builder.gm-only`));
    return null;
  }

  const paths = await enumerateIconPaths();
  const rasterPaths = paths.filter((p) => {
    const l = p.toLowerCase();
    return CONSTANTS.IMAGE_EXTENSIONS.some((e) => l.endsWith(e));
  });

  return buildIndexFromPaths(rasterPaths, {
    mode: options.mode ?? "overwrite",
    onProgress: (current, total, path) => {
      console.log(`${MODULE} | ${current}/${total} ${path}`);
    },
  });
}

function exposeAPI() {
  const api = {
    openSearch: launchIconSearch,
    launchIconSearch,
    rebuildIndex,
    search: searchIcons,
    openIndexBuilder: () => IndexBuilderApp.open(),
  };

  game.modules.get(MODULE).api = api;
}

async function migrateClipHostSetting() {
  if (!game.user.isGM) return;
  if (game.settings.get(MODULE, "clip-host-migration-v1")) return;

  const legacy = game.settings.get(MODULE, "clip-execution-mode");
  if (legacy === "server") {
    await game.settings.set(MODULE, "clip-host-enabled", true);
  }
  await game.settings.set(MODULE, "clip-host-migration-v1", true);
}

export function ready() {
  linkItemSheets();
  exposeAPI();
  if (game.user.isGM) {
    void ensureDefaultIndex();
    void migrateClipHostSetting().then(() => {
      if (isClipHostingEnabled()) void preloadHostEngine();
    });
  }
}
