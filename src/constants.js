const MODULE_ID = "clip-icon-search";

const PATH = `modules/${MODULE_ID}/`;

const DEFAULT_INDEX_DIR = "[data] clip-icon-search";

const INDEX_FILENAME = "icon-index.json";

/** Subfolder under index-directory and default/ for each CLIP model. */
const MODEL_INDEX_SLUG = {
  "Xenova/clip-vit-base-patch32": "patch32",
  "Xenova/clip-vit-base-patch16": "patch16",
};

const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"];

const MAX_FILE_BYTES = 2 * 1024 * 1024;

const DEFAULT_MODEL_ID = "Xenova/clip-vit-base-patch32";

const MODEL_CHOICES = {
  "Xenova/clip-vit-base-patch32": "CLIP ViT-B/32 (faster)",
  "Xenova/clip-vit-base-patch16": "CLIP ViT-B/16 (higher quality)",
};

const TRANSFORMERS_CDN =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.4.0/dist/transformers.min.js";

const RASTER_SIZE = 224;

const SEARCH_DEBOUNCE_MS = 300;

/** @type {"client"|"server"} */
const EXECUTION_MODE_CLIENT = "client";
const EXECUTION_MODE_SERVER = "server";

export default {
  MODULE_ID,
  PATH,
  DEFAULT_INDEX_DIR,
  INDEX_FILENAME,
  MODEL_INDEX_SLUG,
  IMAGE_EXTENSIONS,
  MAX_FILE_BYTES,
  DEFAULT_MODEL_ID,
  MODEL_CHOICES,
  TRANSFORMERS_CDN,
  RASTER_SIZE,
  SEARCH_DEBOUNCE_MS,
  EXECUTION_MODE_CLIENT,
  EXECUTION_MODE_SERVER,
};
