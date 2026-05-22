import CONSTANTS from "../constants.js";
import { parseDataPath } from "../utils.js";

const MODULE = CONSTANTS.MODULE_ID;

/**
 * @param {string} [modelId]
 * @returns {string}
 */
export function getActiveModelId(modelId) {
  return modelId ?? game.settings.get(MODULE, "clip-model-id") ?? CONSTANTS.DEFAULT_MODEL_ID;
}

/**
 * @param {string} [modelId]
 * @returns {string}
 */
export function getModelIndexSlug(modelId) {
  const id = getActiveModelId(modelId);
  return CONSTANTS.MODEL_INDEX_SLUG[id] ?? id.replace(/[^a-zA-Z0-9-_]/g, "_");
}

/**
 * World-relative URL path, e.g. clip-icon-search/patch32/icon-index.json
 * @param {string} [modelId]
 * @returns {string}
 */
export function getModelIndexRelPath(modelId) {
  const slug = getModelIndexSlug(modelId);
  const baseSetting = game.settings.get(MODULE, "index-directory");
  const { target } = parseDataPath(baseSetting);
  const dir = target ? `${target}/${slug}` : slug;
  return `${dir}/${CONSTANTS.INDEX_FILENAME}`;
}

/**
 * Data directory for FilePicker upload, e.g. clip-icon-search/patch32
 * @param {string} [modelId]
 * @returns {string}
 */
export function getModelIndexDataDir(modelId) {
  const slug = getModelIndexSlug(modelId);
  const baseSetting = game.settings.get(MODULE, "index-directory");
  const { target } = parseDataPath(baseSetting);
  return target ? `${target}/${slug}` : slug;
}

/**
 * Module bundled default URL for the active model.
 * @param {string} [modelId]
 * @returns {string}
 */
export function getBundledIndexUrl(modelId) {
  const slug = getModelIndexSlug(modelId);
  return `/${CONSTANTS.PATH}default/${slug}/${CONSTANTS.INDEX_FILENAME}`.replace(/\/+/g, "/");
}

/**
 * @param {string} [modelId]
 * @returns {boolean}
 */
export function hasBundledIndexForModel(modelId) {
  const id = getActiveModelId(modelId);
  return Boolean(CONSTANTS.MODEL_INDEX_SLUG[id]);
}
