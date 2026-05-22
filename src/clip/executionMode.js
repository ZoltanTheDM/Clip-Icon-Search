import CONSTANTS from "../constants.js";

const MODULE = CONSTANTS.MODULE_ID;

/**
 * GM world setting: active GM offers CLIP over sockets. When off, everyone runs locally.
 * @returns {boolean}
 */
export function isClipHostingEnabled() {
  return Boolean(game.settings.get(MODULE, "clip-host-enabled"));
}

/**
 * Active GM client that runs CLIP for others.
 * @returns {User|null}
 */
export function getClipHostUser() {
  return game.users.activeGM ?? game.users.find((u) => u.isGM && u.active) ?? null;
}

/**
 * This client is the active GM and should run the host engine when hosting is enabled.
 * @returns {boolean}
 */
export function isClipHost() {
  if (!game.user.isGM) return false;
  const active = game.users.activeGM;
  return !active || active.id === game.user.id;
}

/**
 * Prefer socket to active GM (hosting on, GM online, not the host client).
 * @returns {boolean}
 */
export function shouldUseRemoteClip() {
  if (!isClipHostingEnabled()) return false;
  if (isClipHost()) return false;
  return Boolean(getClipHostUser()?.active);
}

/**
 * Preload local Transformers.js on open (not when remote-only path is expected).
 * @returns {boolean}
 */
export function shouldPreloadLocalClip() {
  return !shouldUseRemoteClip();
}

/**
 * @returns {string}
 */
export function getExecutionModeLabel() {
  if (isClipHostingEnabled() && isClipHost()) {
    return game.i18n.localize(`${MODULE}.search.execution-hosting`);
  }
  if (shouldUseRemoteClip()) {
    return game.i18n.localize(`${MODULE}.search.execution-remote`);
  }
  return game.i18n.localize(`${MODULE}.search.execution-local`);
}
