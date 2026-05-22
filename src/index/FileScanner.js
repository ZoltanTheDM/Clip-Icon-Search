import CONSTANTS from "../constants.js";
import { getFilePicker } from "../libs/DirectoryHelper.js";
import { isImagePath } from "../utils.js";

const MODULE = CONSTANTS.MODULE_ID;

/**
 * FilePicker may return files/dirs as an array or as a Record keyed by path.
 * @param {unknown} value
 * @returns {string[]}
 */
export function extractPathList(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map((v) => {
        if (typeof v === "string") return v;
        if (v && typeof v === "object") return v.path ?? v.dir ?? v.name ?? "";
        return "";
      })
      .filter(Boolean);
  }
  if (typeof value === "object") return Object.keys(value);
  return [];
}

/**
 * Resolve a child path relative to the directory being browsed.
 * @param {string} parentDir
 * @param {string} child
 */
export function resolveBrowseTarget(parentDir, child) {
  const parent = (parentDir ?? "").replace(/^\/+|\/+$/g, "");
  const c = (child ?? "").replace(/^\/+/, "");
  if (!c) return parent;
  if (!parent) return c;
  if (c === parent || c.startsWith(`${parent}/`)) return c;
  return `${parent}/${c}`;
}

/**
 * Resolve a file path from browse results.
 * @param {string} parentDir
 * @param {string} file
 */
export function resolveFilePath(parentDir, file) {
  const f = (file ?? "").replace(/^\/+/, "");
  if (!f) return "";
  if (f.includes("/")) return f;
  const parent = (parentDir ?? "").replace(/^\/+|\/+$/g, "");
  return parent ? `${parent}/${f}` : f;
}

/**
 * @typedef {object} BrowseResult
 * @property {string[]} files
 * @property {string[]} dirs
 * @property {string} [target]
 */

/**
 * @param {string} source
 * @param {string} target
 * @returns {Promise<BrowseResult|null>}
 */
export async function browseDirectory(source, target) {
  const FP = getFilePicker();
  const dir = (target ?? "").replace(/^\/+/, "");

  const optionSets = [
    {},
    { recursive: true },
  ];

  for (const extra of optionSets) {
    try {
      const result = await FP.browse(source, dir, extra);
      if (!result) continue;

      const files = extractPathList(result.files);
      const dirs = extractPathList(result.dirs);

      if (files.length || dirs.length || extra.recursive) {
        return { files, dirs, target: result.target ?? dir };
      }
    } catch (err) {
      if (!extra.recursive) {
        console.debug(`${MODULE} | browse ${source}:${dir}`, err);
      }
    }
  }

  return null;
}

/**
 * Recursively collect image paths under source:target.
 * @param {string} source
 * @param {string} target
 * @param {Set<string>} acc
 * @param {Set<string>} [visited]
 * @param {{ underPrefix?: string }} [options]
 */
export async function scanDirectory(source, target, acc, visited = new Set(), options = {}) {
  const dir = (target ?? "").replace(/^\/+|\/+$/g, "");
  const visitKey = `${source}:${dir}`;
  if (visited.has(visitKey)) return;
  visited.add(visitKey);

  const result = await browseDirectory(source, dir);
  if (!result) return;

  for (const file of result.files) {
    const path = resolveFilePath(dir, file);
    if (!path) continue;
    if (options.underPrefix && !path.startsWith(options.underPrefix)) continue;
    if (!isImagePath(path)) continue;
    acc.add(path);
  }

  // If recursive listing already returned nested files, skip redundant subdir walks.
  if (result.files.length > 0 && result.dirs.length === 0) return;

  for (const sub of result.dirs) {
    const subDir = resolveBrowseTarget(dir, sub);
    if (options.underPrefix && !subDir.startsWith(options.underPrefix)) continue;
    await scanDirectory(source, subDir, acc, visited, options);
  }
}

/**
 * Scan core public/icons (Foundry install: .../public/icons).
 * @param {Set<string>} acc
 */
export async function scanPublicIcons(acc) {
  const visited = new Set();

  // Primary: browse public/icons directly.
  await scanDirectory("public", "icons", acc, visited, { underPrefix: "icons" });

  if (acc.size > 0) return;

  // Fallback: browse public root and enter icons/ (handles odd dir listings).
  const root = await browseDirectory("public", "");
  if (!root) return;

  const iconDir = root.dirs
    .map((d) => resolveBrowseTarget("", d))
    .find((d) => d === "icons" || d.endsWith("/icons"));

  if (iconDir) {
    await scanDirectory("public", iconDir, acc, visited, { underPrefix: "icons" });
  }

  // Last resort: collect any image paths under icons/ from a shallow public scan.
  if (acc.size === 0) {
    for (const sub of root.dirs) {
      const subDir = resolveBrowseTarget("", sub);
      if (subDir !== "icons" && !subDir.startsWith("icons/")) continue;
      await scanDirectory("public", subDir, acc, visited, { underPrefix: "icons" });
    }
  }
}
