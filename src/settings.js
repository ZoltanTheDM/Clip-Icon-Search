import CONSTANTS from "./constants.js";
import { preloadHostEngine, resetHostEngine } from "./clip/ClipSocket.js";
import { ensureDefaultIndex, invalidateIndexCache } from "./index/IndexManager.js";
import { getIndexBuilderApplicationClass } from "./ui/IndexBuilderApp.js";

export function registerSettings() {
  const IndexBuilderClass = getIndexBuilderApplicationClass();
  game.settings.register(CONSTANTS.MODULE_ID, "include-core-icons", {
    name: `${CONSTANTS.MODULE_ID}.settings.include-core-icons.name`,
    hint: `${CONSTANTS.MODULE_ID}.settings.include-core-icons.hint`,
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "include-system-icons", {
    name: `${CONSTANTS.MODULE_ID}.settings.include-system-icons.name`,
    hint: `${CONSTANTS.MODULE_ID}.settings.include-system-icons.hint`,
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "extra-icon-folders", {
    name: `${CONSTANTS.MODULE_ID}.settings.extra-icon-folders.name`,
    hint: `${CONSTANTS.MODULE_ID}.settings.extra-icon-folders.hint`,
    scope: "world",
    config: true,
    type: String,
    default: "",
  });

  game.settings.register(CONSTANTS.MODULE_ID, "index-directory", {
    name: `${CONSTANTS.MODULE_ID}.settings.index-directory.name`,
    hint: `${CONSTANTS.MODULE_ID}.settings.index-directory.hint`,
    scope: "world",
    config: true,
    type: String,
    filePicker: "folder",
    default: CONSTANTS.DEFAULT_INDEX_DIR,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "clip-model-id", {
    name: `${CONSTANTS.MODULE_ID}.settings.clip-model-id.name`,
    hint: `${CONSTANTS.MODULE_ID}.settings.clip-model-id.hint`,
    scope: "world",
    config: true,
    type: String,
    choices: CONSTANTS.MODEL_CHOICES,
    default: CONSTANTS.DEFAULT_MODEL_ID,
    onChange: async (value) => {
      invalidateIndexCache();
      if (game.user?.isGM) await ensureDefaultIndex(value);
    },
  });

  game.settings.register(CONSTANTS.MODULE_ID, "clip-host-enabled", {
    name: `${CONSTANTS.MODULE_ID}.settings.clip-host-enabled.name`,
    hint: `${CONSTANTS.MODULE_ID}.settings.clip-host-enabled.hint`,
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    restricted: true,
    onChange: () => {
      resetHostEngine();
      if (game.user?.isGM && game.settings.get(CONSTANTS.MODULE_ID, "clip-host-enabled")) {
        void preloadHostEngine();
      }
    },
  });

  game.settings.register(CONSTANTS.MODULE_ID, "results-page-size", {
    name: `${CONSTANTS.MODULE_ID}.settings.results-page-size.name`,
    hint: `${CONSTANTS.MODULE_ID}.settings.results-page-size.hint`,
    scope: "client",
    config: true,
    type: Number,
    default: 48,
    range: { min: 12, max: 200, step: 12 },
  });

  game.settings.register(CONSTANTS.MODULE_ID, "disable-icon-click", {
    name: `${CONSTANTS.MODULE_ID}.settings.disable-icon-click.name`,
    hint: `${CONSTANTS.MODULE_ID}.settings.disable-icon-click.hint`,
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "disable-icon-click-user", {
    name: `${CONSTANTS.MODULE_ID}.settings.disable-icon-click-user.name`,
    hint: `${CONSTANTS.MODULE_ID}.settings.disable-icon-click-user.hint`,
    scope: "client",
    config: true,
    type: String,
    choices: {
      global: "Use world default",
      clip: "CLIP search on click",
      default: "File picker on click",
    },
    default: "global",
  });

  game.settings.register(CONSTANTS.MODULE_ID, "install-bundled-index", {
    name: `${CONSTANTS.MODULE_ID}.settings.install-bundled-index.name`,
    hint: `${CONSTANTS.MODULE_ID}.settings.install-bundled-index.hint`,
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "clip-host-migration-v1", {
    scope: "world",
    config: false,
    type: Boolean,
    default: false,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "index-meta", {
    scope: "world",
    config: false,
    type: Object,
    default: {},
  });

  game.settings.registerMenu(CONSTANTS.MODULE_ID, "build-index", {
    name: `${CONSTANTS.MODULE_ID}.settings.build-index.name`,
    hint: `${CONSTANTS.MODULE_ID}.settings.build-index.hint`,
    label: `${CONSTANTS.MODULE_ID}.settings.build-index.label`,
    icon: "fas fa-database",
    type: IndexBuilderClass,
    restricted: true,
  });
}
