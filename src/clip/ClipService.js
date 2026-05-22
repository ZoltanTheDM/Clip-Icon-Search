import CONSTANTS from "../constants.js";
import ClipEngine from "./ClipEngine.js";
import { shouldPreloadLocalClip, shouldUseRemoteClip } from "./executionMode.js";
import { requestHostClip } from "./ClipSocket.js";

const MODULE = CONSTANTS.MODULE_ID;

export default class ClipService {
  /**
   * @param {string} [modelId]
   */
  constructor(modelId) {
    this.modelId = modelId ?? game.settings.get(MODULE, "clip-model-id");
    this._local = new ClipEngine(this.modelId);
  }

  /** @returns {boolean} */
  shouldPreloadLocal() {
    return shouldPreloadLocalClip();
  }

  async preload() {
    if (this.shouldPreloadLocal()) {
      await this._local.preload();
    }
  }

  /**
   * @param {string} text
   * @returns {Promise<number[]>}
   */
  async embedText(text) {
    if (shouldUseRemoteClip()) {
      try {
        const result = await requestHostClip("embedText", { text });
        return result.vector;
      } catch (err) {
        console.warn(`${MODULE} | GM CLIP host unavailable, using local browser`, err);
      }
    }
    await this._local.preload();
    return this._local.embedText(text);
  }

  /**
   * @param {string|HTMLCanvasElement|HTMLImageElement} imageInput
   * @returns {Promise<number[]>}
   */
  async embedImage(imageInput) {
    if (shouldUseRemoteClip()) {
      if (typeof imageInput !== "string") {
        throw new Error("Remote CLIP image embedding requires a URL/path string.");
      }
      try {
        const result = await requestHostClip("embedImage", { path: imageInput });
        return result.vector;
      } catch (err) {
        console.warn(`${MODULE} | GM CLIP host unavailable, using local browser`, err);
      }
    }
    await this._local.preload();
    return this._local.embedImage(imageInput);
  }
}
