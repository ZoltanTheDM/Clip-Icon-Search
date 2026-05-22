# CLIP Icon Search

Foundry VTT module for semantic item icon search using CLIP embeddings computed in the browser ([Transformers.js](https://huggingface.co/docs/transformers.js/index)).

## Installation

1. Copy the `clip-icon-search` folder into your Foundry `Data/modules/` directory.
2. Enable **CLIP Icon Search** in your world's module settings.
3. On first load (GM), the bundled `default/icon-index.json` is copied to your Data folder if no index exists yet.
4. Use **Update Index** to add new icons, or **Rebuild Index** to replace the whole index.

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
| Install Bundled Index | Copy `default/icon-index.json` when no world index exists |
| CLIP Model | Must match the model used when the index was built |
| CLIP Execution | **Client**: each browser loads CLIP. **Host (GM)**: only the active GM runs CLIP; players search via socket |
| Icon Click Behavior | Per-user override for click vs Shift+click |

## API

```javascript
const api = game.modules.get("clip-icon-search").api;

// Open search for an item
api.openSearch({ document: item });

// Text search (returns ranked paths)
const results = await api.search("fire spell", { limit: 24, offset: 0 });

// GM rebuild (overwrite) or incremental update
await api.rebuildIndex({ mode: "overwrite" });
await api.rebuildIndex({ mode: "update" });
```

## Requirements

- Foundry v12 or v13
- GM must build the world index once
- Users need **Browse File System** permission to resolve icon URLs
- Internet access on first model load for **Client** mode, or on the GM client in **Host** mode

## Compatibility

CLIP inference runs in the browser. In **Host** mode, only the active GM's browser loads the model; other clients send search requests over Foundry sockets (`socket: true` in manifest). Foundry's Node server does not run CLIP directly.
