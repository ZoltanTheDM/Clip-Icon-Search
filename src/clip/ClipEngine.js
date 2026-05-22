import CONSTANTS from "../constants.js";
import { l2Normalize } from "../utils.js";

/** @type {import("@huggingface/transformers") | null} */
let transformersModule = null;

/** @type {any} */
let visionPipeline = null;

/** @type {{ tokenizer: any; model: any } | null} */
let textStack = null;

/** @type {string | null} */
let visionModelId = null;

/** @type {string | null} */
let textModelId = null;

/**
 * @returns {Promise<typeof import("@huggingface/transformers")>}
 */
async function loadTransformers() {
  if (transformersModule) return transformersModule;

  const mod = await import(/* @vite-ignore */ CONSTANTS.TRANSFORMERS_CDN);
  transformersModule = mod;

  if (mod.env) {
    mod.env.allowLocalModels = false;
    mod.env.useBrowserCache = true;
  }

  return mod;
}

/**
 * @param {string} modelId
 */
async function ensureVision(modelId) {
  if (visionPipeline && visionModelId === modelId) return visionPipeline;

  const { pipeline } = await loadTransformers();
  try {
    visionPipeline = await pipeline("image-feature-extraction", modelId, {
      dtype: "fp32",
    });
  } catch (err) {
    console.warn(`${CONSTANTS.MODULE_ID} | image-feature-extraction failed, retrying`, err);
    visionPipeline = await pipeline("image-feature-extraction", modelId);
  }
  visionModelId = modelId;
  return visionPipeline;
}

/**
 * CLIP text embeddings require CLIPTextModelWithProjection, not feature-extraction.
 * @param {string} modelId
 */
async function ensureText(modelId) {
  if (textStack && textModelId === modelId) return textStack;

  const mod = await loadTransformers();
  const { AutoTokenizer, CLIPTextModelWithProjection } = mod;

  if (!AutoTokenizer || !CLIPTextModelWithProjection) {
    throw new Error(
      "Transformers.js CLIP text classes unavailable. Update @huggingface/transformers or check CDN load.",
    );
  }

  const tokenizer = await AutoTokenizer.from_pretrained(modelId);
  const model = await CLIPTextModelWithProjection.from_pretrained(modelId, {
    dtype: "fp32",
  });

  textStack = { tokenizer, model };
  textModelId = modelId;
  return textStack;
}

/**
 * @param {any} output
 * @returns {number[]}
 */
function tensorToVector(output) {
  const tensor = output?.text_embeds ?? output?.image_embeds ?? output;

  if (tensor?.data) {
    const data = tensor.data;
    const arr = data instanceof Float32Array ? Array.from(data) : Array.from(data);
    return l2Normalize(arr);
  }
  if (Array.isArray(tensor)) {
    return l2Normalize(tensor.flat(Infinity));
  }
  if (typeof tensor?.tolist === "function") {
    return l2Normalize(tensor.tolist().flat(Infinity));
  }
  if (output?.data) {
    const arr =
      output.data instanceof Float32Array ? Array.from(output.data) : Array.from(output.data);
    return l2Normalize(arr);
  }
  if (Array.isArray(output)) {
    return l2Normalize(output.flat(Infinity));
  }
  if (typeof output?.tolist === "function") {
    return l2Normalize(output.tolist().flat(Infinity));
  }
  throw new Error("Unexpected CLIP output format");
}

/**
 * @param {string} pathOrUrl
 * @returns {string}
 */
export function toAbsoluteImageUrl(pathOrUrl) {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const path = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${window.location.origin}${path}`;
}

/**
 * @param {typeof import("@huggingface/transformers")} mod
 * @param {string|HTMLCanvasElement|HTMLImageElement} imageInput
 */
async function toRawImage(mod, imageInput) {
  const { RawImage } = mod;
  if (!RawImage) throw new Error("Transformers.js RawImage not available");

  if (typeof imageInput === "string") {
    const url = toAbsoluteImageUrl(imageInput);
    try {
      return await RawImage.read(url);
    } catch (err) {
      const canvas = await rasterizeFromUrl(url);
      return RawImage.fromCanvas(canvas);
    }
  }

  if (imageInput instanceof HTMLCanvasElement) {
    if (typeof RawImage.fromCanvas === "function") {
      return RawImage.fromCanvas(imageInput);
    }
    const blob = await new Promise((resolve) => imageInput.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Failed to export canvas to blob");
    const blobUrl = URL.createObjectURL(blob);
    try {
      return await RawImage.read(blobUrl);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }

  if (imageInput instanceof HTMLImageElement) {
    const canvas = await rasterizeFromUrl(imageInput.src);
    return RawImage.fromCanvas(canvas);
  }

  throw new Error(`Unsupported image input type: ${imageInput?.constructor?.name ?? typeof imageInput}`);
}

/**
 * @param {string} url
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function rasterizeFromUrl(url) {
  const img = new Image();
  img.crossOrigin = "anonymous";

  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });

  const size = CONSTANTS.RASTER_SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2d unavailable");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);

  const scale = Math.min(size / img.width, size / img.height) || 1;
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);

  return canvas;
}

export default class ClipEngine {
  /**
   * @param {string} [modelId]
   */
  constructor(modelId) {
    this.modelId = modelId ?? game.settings.get(CONSTANTS.MODULE_ID, "clip-model-id");
  }

  /**
   * @param {HTMLCanvasElement|HTMLImageElement|string} imageInput
   * @returns {Promise<number[]>}
   */
  async embedImage(imageInput) {
    const pipe = await ensureVision(this.modelId);
    const mod = await loadTransformers();
    const rawImage = await toRawImage(mod, imageInput);
    const out = await pipe(rawImage, { pooling: "mean", normalize: true });
    return tensorToVector(out);
  }

  /**
   * @param {string} text
   * @returns {Promise<number[]>}
   */
  async embedText(text) {
    const { tokenizer, model } = await ensureText(this.modelId);
    const text_inputs = tokenizer(text, { padding: true, truncation: true });
    const { text_embeds } = await model(text_inputs);
    return tensorToVector({ text_embeds });
  }

  async preload() {
    await ensureVision(this.modelId);
    await ensureText(this.modelId);
  }

  static reset() {
    transformersModule = null;
    visionPipeline = null;
    textStack = null;
    visionModelId = null;
    textModelId = null;
  }
}
