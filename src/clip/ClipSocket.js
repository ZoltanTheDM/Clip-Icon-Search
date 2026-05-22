import CONSTANTS from "../constants.js";
import ClipEngine from "./ClipEngine.js";
import { getClipHostUser, isClipHost, isHostExecutionMode } from "./executionMode.js";

const MODULE = CONSTANTS.MODULE_ID;
const SOCKET_EVENT = `module.${MODULE}`;
const REQUEST_TIMEOUT_MS = 120_000;

/** @type {Map<string, { resolve: Function; reject: Function; timer: number }>} */
const pending = new Map();

/** @type {ClipEngine|null} */
let hostEngine = null;

function getHostEngine() {
  if (!hostEngine) {
    hostEngine = new ClipEngine();
  }
  return hostEngine;
}

/**
 * @param {string} id
 * @returns {string}
 */
function nextRequestId(id) {
  return `${game.user.id}-${id}-${foundry.utils.randomID()}`;
}

/**
 * @param {object} message
 */
async function handleHostRequest(message) {
  if (!isHostExecutionMode() || !isClipHost()) return;
  if (message?.type !== "clipRequest") return;

  const { requestId, userId, action, payload } = message;
  let result;
  let error;

  try {
    const engine = getHostEngine();
    switch (action) {
      case "embedText":
        result = { vector: await engine.embedText(payload.text) };
        break;
      case "embedImage":
        result = {
          vector: await engine.embedImage(
            payload.path.startsWith("http") ? payload.path : `/${payload.path.replace(/^\//, "")}`,
          ),
        };
        break;
      default:
        throw new Error(`Unknown CLIP action: ${action}`);
    }
  } catch (err) {
    error = err?.message ?? String(err);
  }

  game.socket.emit(SOCKET_EVENT, {
    type: "clipResponse",
    requestId,
    userId,
    targetUserId: userId,
    ok: !error,
    result,
    error,
  });
}

/**
 * @param {object} message
 */
function handleClientResponse(message) {
  if (message?.type !== "clipResponse") return;
  if (message.targetUserId !== game.user.id) return;

  const entry = pending.get(message.requestId);
  if (!entry) return;

  clearTimeout(entry.timer);
  pending.delete(message.requestId);

  if (message.ok) {
    entry.resolve(message.result);
  } else {
    entry.reject(new Error(message.error ?? "CLIP host request failed"));
  }
}

export function registerClipSocket() {
  game.socket.on(SOCKET_EVENT, (message) => {
    void handleHostRequest(message);
    handleClientResponse(message);
  });
}

/**
 * @param {string} action
 * @param {object} payload
 * @returns {Promise<object>}
 */
export function requestHostClip(action, payload) {
  const host = getClipHostUser();
  if (!host?.active) {
    const err = game.i18n.localize(`${MODULE}.warnings.no-clip-host`);
    ui.notifications.warn(err);
    return Promise.reject(new Error(err));
  }

  const requestId = nextRequestId("clip");

  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pending.delete(requestId);
      reject(new Error(game.i18n.localize(`${MODULE}.warnings.clip-host-timeout`)));
    }, REQUEST_TIMEOUT_MS);

    pending.set(requestId, { resolve, reject, timer });

    game.socket.emit(SOCKET_EVENT, {
      type: "clipRequest",
      requestId,
      userId: game.user.id,
      action,
      payload,
    });
  });
}

/**
 * Preload CLIP on the host client when in server mode.
 */
export async function preloadHostEngine() {
  if (!isHostExecutionMode() || !isClipHost()) return;
  await getHostEngine().preload();
}

export function resetHostEngine() {
  hostEngine = null;
  ClipEngine.reset();
}
