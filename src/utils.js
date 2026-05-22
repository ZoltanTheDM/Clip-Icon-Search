import CONSTANTS from "./constants.js";

/**
 * @param {number[]} vec
 * @returns {number[]}
 */
export function l2Normalize(vec) {
  let sum = 0;
  for (let i = 0; i < vec.length; i++) sum += vec[i] * vec[i];
  const norm = Math.sqrt(sum) || 1;
  return vec.map((v) => v / norm);
}

/**
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number}
 */
export function dotProduct(a, b) {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}

/**
 * @param {Float32Array|number[]} arr
 * @returns {string}
 */
export function embeddingToBase64(arr) {
  const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

/**
 * @param {string} b64
 * @returns {Float32Array}
 */
export function embeddingFromBase64(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Float32Array(bytes.buffer);
}

/**
 * @param {string} path
 * @returns {boolean}
 */
export function isImagePath(path) {
  const lower = path.toLowerCase();
  return CONSTANTS.IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * @param {string} dirSetting e.g. "[data] clip-icon-search"
 * @returns {{ source: string, target: string }}
 */
export function parseDataPath(dirSetting) {
  const trimmed = (dirSetting ?? "").trim();
  if (!trimmed) return { source: "data", target: "" };
  const match = trimmed.match(/^\[([^\]]+)\]\s*(.*)$/);
  if (!match) return { source: "data", target: trimmed.replace(/^\/+/, "") };
  const rawSource = match[1].toLowerCase();
  const source = rawSource === "data" || rawSource === "public" ? rawSource : match[1];
  return { source, target: match[2].replace(/^\/+/, "") };
}

/**
 * @param {string} dirSetting
 * @param {string} filename
 * @returns {string}
 */
export function joinDataPath(dirSetting, filename) {
  const { target } = parseDataPath(dirSetting);
  return target ? `${target}/${filename}` : filename;
}

/**
 * @param {string} foldersSetting comma-separated
 * @returns {string[]}
 */
export function parseExtraFolders(foldersSetting) {
  if (!foldersSetting?.trim()) return [];
  return foldersSetting
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * @param {Item} document
 * @returns {string}
 */
export function getSearchLabel(document) {
  if (!document) return "";
  return document.name ?? "";
}

/**
 * @param {foundry.applications.api.ApplicationV2|Application} app
 * @returns {Item|null}
 */
export function getItemFromApp(app) {
  const doc = app.document ?? app.object;
  if (doc instanceof Item) return doc;
  return null;
}

export function isV13() {
  return foundry.utils.isNewerVersion(game.version, "12.9");
}
