import CONSTANTS from "../constants.js";
import ClipEngine from "./ClipEngine.js";
import { isClipHost, isHostExecutionMode } from "./executionMode.js";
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
  usesLocalEngine() {
    return !isHostExecutionMode() || isClipHost();
  }

  async preload() {
    if (this.usesLocalEngine()) {
      await this._local.preload();
    }
  }

  /**
   * @param {string} text
   * @returns {Promise<number[]>}
   */
  async embedText(text) {
    if (this.usesLocalEngine()) {
      return this._local.embedText(text);
    }
    const result = await requestHostClip("embedText", { text });
    return result.vector;
  }

  /**
   * @param {string|HTMLCanvasElement|HTMLImageElement} imageInput
   * @returns {Promise<number[]>}
   */
  async embedImage(imageInput) {
    if (this.usesLocalEngine()) {
      return this._local.embedImage(imageInput);
    }
    if (typeof imageInput !== "string") {
      throw new Error("Remote CLIP image embedding requires a URL/path string.");
    }
    const result = await requestHostClip("embedImage", { path: imageInput });
    return result.vector;
  }
}
