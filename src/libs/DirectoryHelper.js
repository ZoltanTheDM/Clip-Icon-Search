/**
 * Ensure Foundry data/public directories exist before upload (Tokenizer-style).
 */

/**
 * @returns {typeof FilePicker}
 */
export function getFilePicker() {
  return foundry.applications?.apps?.FilePicker?.implementation ?? FilePicker;
}

/**
 * @param {string} message
 * @returns {boolean}
 */
function isExistsError(message) {
  const m = String(message ?? "");
  return (
    m.includes("EEXIST") ||
    m.includes("already exists") ||
    m.includes("File exists")
  );
}

/**
 * Create nested directories under a FilePicker source.
 * @param {string} source e.g. "data" or "public"
 * @param {string} targetPath e.g. "clip-icon-search" or "clip-icon-search/nested"
 */
export async function ensureDirectoryExists(source, targetPath) {
  if (!targetPath?.trim()) return;

  const FP = getFilePicker();
  const segments = targetPath.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
  let current = "";

  for (const segment of segments) {
    current = current ? `${current}/${segment}` : segment;
    try {
      await FP.createDirectory(source, current);
    } catch (err) {
      if (!isExistsError(err?.message ?? err)) {
        console.warn(`clip-icon-search | createDirectory ${source}:${current}`, err);
      }
    }
  }
}
