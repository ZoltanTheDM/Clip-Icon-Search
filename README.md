# CLIP Icon Search

Foundry VTT module for semantic item icon search using CLIP embeddings computed in the browser ([Transformers.js](https://huggingface.co/docs/transformers.js/index)).

## Installation

1. Copy the `clip-icon-search` folder into your Foundry `Data/modules/` directory.
2. Enable **CLIP Icon Search** in your world's module settings.
3. As GM, open **Configure Settings → CLIP Icon Search → Open Index Builder** and run **Start Build** (downloads the CLIP model on first use; may take several minutes).

## Usage

- Click an **item icon** on an item sheet to open CLIP search (query prefilled with the item name).
- **Shift+click** the icon to use Foundry's normal file picker.
- Scroll the results grid to load more matches; thumbnails load lazily.

## Settings

| Setting | Description |
|---------|-------------|
| Include Core / System Icons | Core: `public/icons/` under your Foundry install (`Program Files/.../public/icons`). System: `Data/systems/<id>/icons/` |
| Extra Icon Folders | Comma-separated paths, e.g. `[data] my-icons` |
| Index Directory | Where `icon-index.json` is stored |
| CLIP Model | Must match the model used when the index was built |
| Icon Click Behavior | Per-user override for click vs Shift+click |

## API

```javascript
const api = game.modules.get("clip-icon-search").api;

// Open search for an item
api.openSearch({ document: item });

// Text search (returns ranked paths)
const results = await api.search("fire spell", { limit: 24, offset: 0 });

// GM rebuild
await api.rebuildIndex();
```

## Requirements

- Foundry v12 or v13
- GM must build the world index once
- Users need **Browse File System** permission to resolve icon URLs
- Internet access on first model load (Hugging Face CDN via jsDelivr)

## Compatibility

CLIP inference runs entirely in the connected browser. The embedding index is stored as `icon-index.json` on the Foundry server.
