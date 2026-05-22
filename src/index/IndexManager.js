import CONSTANTS from "../constants.js";
import ClipEngine from "../clip/ClipEngine.js";
import { ensureDirectoryExists, getFilePicker } from "../libs/DirectoryHelper.js";
import { scanDirectory, scanPublicIcons } from "./FileScanner.js";
import {
  dotProduct,
  embeddingFromBase64,
  embeddingToBase64,
  joinDataPath,
  parseDataPath,
  parseExtraFolders,
} from "../utils.js";

/** @type {object | null} */
let cachedIndex = null;

/** @type {Promise<object | null> | null} */
let loadPromise = null;

/**
 * @returns {string}
 */
export function getIndexDirectory() {
  return game.settings.get(CONSTANTS.MODULE_ID, "index-directory");
}

/**
 * @returns {string}
 */
export function getIndexFilePath() {
  return joinDataPath(getIndexDirectory(), CONSTANTS.INDEX_FILENAME);
}

/**
 * @returns {Promise<{ source: string; path: string }[]>}
 */
export async function collectScanRoots() {
  const roots = [];

  if (game.settings.get(CONSTANTS.MODULE_ID, "include-core-icons")) {
    roots.push({ source: "public", path: "icons", kind: "public-icons" });
  }

  if (game.settings.get(CONSTANTS.MODULE_ID, "include-system-icons") && game.system?.id) {
    const systemIcons = `systems/${game.system.id}/icons`;
    roots.push({ source: "data", path: systemIcons });
    // Some setups expose system assets via public paths.
    roots.push({ source: "public", path: systemIcons });
  }

  const extra = parseExtraFolders(
    game.settings.get(CONSTANTS.MODULE_ID, "extra-icon-folders"),
  );
  for (const folder of extra) {
    const parsed = parseDataPath(folder);
    roots.push({ source: parsed.source, path: parsed.target });
  }

  return roots;
}

/**
 * @returns {Promise<string[]>}
 */
export async function enumerateIconPaths() {
  const roots = await collectScanRoots();
  const paths = new Set();

  for (const root of roots) {
    const { source, path, kind } = root;
    if (kind === "public-icons") {
      await scanPublicIcons(paths);
      continue;
    }
    if (!path) continue;
    await scanDirectory(source, path, paths);
  }

  const sorted = [...paths].sort();
  console.log(`${CONSTANTS.MODULE_ID} | Found ${sorted.length} icon files`);
  return sorted;
}

/**
 * @returns {Promise<boolean>}
 */
export async function indexExistsOnServer() {
  const relPath = getIndexFilePath();
  try {
    const response = await fetch(`/${relPath.replace(/^\//, "")}`, { method: "HEAD" });
    if (response.ok) return true;
  } catch {
    // HEAD may be unsupported; fall through to GET probe.
  }
  try {
    const response = await fetch(`/${relPath.replace(/^\//, "")}`);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * @returns {string}
 */
export function getBundledIndexUrl() {
  return `/${CONSTANTS.PATH}${CONSTANTS.DEFAULT_INDEX_REL}`.replace(/\/+/g, "/");
}

/**
 * Copy modules/default/icon-index.json to the world index path when missing.
 */
export async function ensureDefaultIndex() {
  if (!game.user.isGM) return false;
  if (!game.settings.get(CONSTANTS.MODULE_ID, "install-bundled-index")) return false;

  if (await loadIndex(true)) return false;

  const bundledUrl = getBundledIndexUrl();
  let data;
  try {
    const response = await fetch(bundledUrl);
    if (!response.ok) {
      console.warn(`${CONSTANTS.MODULE_ID} | Bundled index not found at ${bundledUrl}`);
      return false;
    }
    data = await response.json();
  } catch (err) {
    console.warn(`${CONSTANTS.MODULE_ID} | Failed to load bundled index`, err);
    return false;
  }

  if (!data?.entries?.length) return false;

  await saveIndex(data);
  invalidateIndexCache();
  ui.notifications.info(
    game.i18n.format(`${CONSTANTS.MODULE_ID}.builder.default-installed`, {
      count: data.entries.length,
    }),
  );
  return true;
}

/**
 * @returns {Promise<object|null>}
 */
export async function loadIndex(force = false) {
  if (cachedIndex && !force) return cachedIndex;
  if (loadPromise && !force) return loadPromise;

  loadPromise = (async () => {
    const relPath = getIndexFilePath();

    try {
      const response = await fetch(`/${relPath.replace(/^\//, "")}`);
      if (!response.ok) {
        cachedIndex = null;
        return null;
      }
      const data = await response.json();
      cachedIndex = data;
      await game.settings.set(CONSTANTS.MODULE_ID, "index-meta", {
        builtAt: data.builtAt,
        entryCount: data.entries?.length ?? 0,
        modelId: data.modelId,
      });
      return data;
    } catch (err) {
      console.warn(`${CONSTANTS.MODULE_ID} | Failed to load index`, err);
      cachedIndex = null;
      return null;
    } finally {
      loadPromise = null;
    }
  })();

  return loadPromise;
}

export function invalidateIndexCache() {
  cachedIndex = null;
  loadPromise = null;
}

/**
 * @param {object} indexData
 */
export async function saveIndex(indexData) {
  const dirSetting = getIndexDirectory();
  const { source, target } = parseDataPath(dirSetting);
  const dirPath = target || "clip-icon-search";
  const filename = CONSTANTS.INDEX_FILENAME;
  const body = JSON.stringify(indexData);
  const file = new File([body], filename, { type: "application/json" });

  await ensureDirectoryExists(source, dirPath);

  const FP = getFilePicker();
  await FP.upload(source, dirPath, file, {}, { notify: false });

  invalidateIndexCache();
  await game.settings.set(CONSTANTS.MODULE_ID, "index-meta", {
    builtAt: indexData.builtAt,
    entryCount: indexData.entries.length,
    modelId: indexData.modelId,
  });

  return joinDataPath(dirSetting, filename);
}

/**
 * @param {object} index
 * @param {number[]} queryVec
 * @returns {{ path: string; score: number }[]}
 */
export function rankIndex(index, queryVec) {
  const scored = [];
  for (const entry of index.entries ?? []) {
    const emb = embeddingFromBase64(entry.embedding);
    const vec = Array.from(emb);
    scored.push({ path: entry.path, score: dotProduct(vec, queryVec) });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored;
}

/**
 * @param {string[]} paths
 * @param {{
 *   mode?: "update" | "overwrite";
 *   onProgress?: (current: number, total: number, path: string) => void;
 *   onSkipped?: (count: number) => void;
 *   signal?: AbortSignal;
 * }} options
 */
export async function buildIndexFromPaths(paths, options = {}) {
  const mode = options.mode ?? "overwrite";
  const modelId = game.settings.get(CONSTANTS.MODULE_ID, "clip-model-id");
  const entriesMap = new Map();

  if (mode === "update") {
    const existing = await loadIndex(true);
    if (existing?.modelId && existing.modelId !== modelId) {
      ui.notifications.warn(game.i18n.localize(`${CONSTANTS.MODULE_ID}.builder.model-mismatch`));
    }
    for (const entry of existing?.entries ?? []) {
      entriesMap.set(entry.path, entry);
    }
  }

  const pathsToEmbed =
    mode === "update" ? paths.filter((p) => !entriesMap.has(p)) : paths;
  const skipped = mode === "update" ? paths.length - pathsToEmbed.length : 0;

  options.onSkipped?.(skipped);

  if (pathsToEmbed.length > 0) {
    const engine = new ClipEngine(modelId);
    await engine.preload();

    for (let i = 0; i < pathsToEmbed.length; i++) {
      if (options.signal?.aborted) throw new DOMException("Aborted", "AbortError");

      const path = pathsToEmbed[i];
      options.onProgress?.(i + 1, pathsToEmbed.length, path);

      try {
        const url = path.startsWith("http") ? path : `/${path}`;
        const vector = await engine.embedImage(url);
        entriesMap.set(path, {
          path,
          embedding: embeddingToBase64(new Float32Array(vector)),
        });
      } catch (err) {
        console.warn(`${CONSTANTS.MODULE_ID} | Skip ${path}:`, err);
        if (mode === "overwrite") entriesMap.delete(path);
      }

      if (i % 5 === 4) await new Promise((r) => setTimeout(r, 0));
    }
  }

  const entries = [...entriesMap.values()].sort((a, b) => a.path.localeCompare(b.path));

  const indexData = {
    version: 1,
    modelId,
    dimension: entries[0] ? embeddingFromBase64(entries[0].embedding).length : 512,
    builtAt: Date.now(),
    entries,
  };

  await saveIndex(indexData);
  return indexData;
}

export default {
  loadIndex,
  saveIndex,
  rankIndex,
  enumerateIconPaths,
  buildIndexFromPaths,
  invalidateIndexCache,
  getIndexFilePath,
  ensureDefaultIndex,
  indexExistsOnServer,
};
