import CONSTANTS from "../constants.js";

const MODULE = CONSTANTS.MODULE_ID;

/**
 * @returns {"client"|"server"}
 */
export function getExecutionMode() {
  return game.settings.get(MODULE, "clip-execution-mode") ?? "server";
}

/**
 * CLIP runs on the active GM's browser; players send socket requests.
 * @returns {boolean}
 */
export function isHostExecutionMode() {
  return getExecutionMode() === "server";
}

/**
 * @returns {boolean}
 */
export function isClipHost() {
  if (!isHostExecutionMode()) return false;
  if (!game.user.isGM) return false;
  const active = game.users.activeGM;
  return !active || active.id === game.user.id;
}

/**
 * @returns {User|null}
 */
export function getClipHostUser() {
  return game.users.activeGM ?? game.users.find((u) => u.isGM && u.active) ?? null;
}

/**
 * @returns {string}
 */
export function getExecutionModeLabel() {
  return isHostExecutionMode()
    ? game.i18n.localize(`${MODULE}.search.execution-host`)
    : game.i18n.localize(`${MODULE}.search.execution-client`);
}
