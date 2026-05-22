# CLIP Icon Search

Foundry VTT module for semantic item icon search using CLIP embeddings computed in the browser ([Transformers.js](https://huggingface.co/docs/transformers.js/index)).

## Installation

1. In Foundry, open **Setup → Add-on Modules → Install Module**.
2. Paste this manifest URL:

```
https://github.com/ZoltanTheDM/Clip-Icon-Search/releases/download/release-latest/module.json
```

This always points at the [latest release](https://github.com/ZoltanTheDM/Clip-Icon-Search/releases/tag/release-latest). For a specific version, use `release-<version>` instead of `release-latest` in the URL (e.g. `release-0.8.0`).

3. Enable **CLIP Icon Search** in your world's module settings.
4. On first load (GM), the bundled default index for the selected CLIP model is copied into your Data folder if that model's index does not exist yet.
5. Use **Update Index** to add new icons, or **Rebuild Index** to replace the whole index.

## Usage

- Click an **item icon** on an item sheet to open CLIP search (query prefilled with the item name).
- **Shift+click** the icon to use Foundry's normal file picker.
- Scroll the results grid to load more matches; thumbnails load lazily.

## Index layout

Each CLIP model keeps its own index under a subfolder of the **Index Directory** setting:

| CLIP model | Subfolder | Bundled default |
| ------------ | ----------- | ----------------- |
| ViT-B/32 (faster) | `patch32/icon-index.json` | `default/patch32/icon-index.json` |
| ViT-B/16 (quality) | `patch16/icon-index.json` | `default/patch16/icon-index.json` |

Example world paths (default index directory `[data] clip-icon-search`):

- `Data/clip-icon-search/patch32/icon-index.json`
- `Data/clip-icon-search/patch16/icon-index.json`

Changing **CLIP Model** in settings switches to that model's index automatically. Build or install each model's index once to use both.

## Settings

| Setting | Description |
| --------- | ------------- |
| Include Core / System Icons | Core: `public/icons/` under your Foundry install. System: `Data/systems/<id>/icons/` |
| Extra Icon Folders | Comma-separated paths, e.g. `[data] my-icons` |
| Index Directory | Base folder; each CLIP model stores `icon-index.json` in a subfolder (`patch32`, `patch16`) |
| Install Bundled Index | Copy `default/<model>/icon-index.json` when no index exists for the selected model |
| CLIP Model | Selects which model subfolder to load and build |
| Offer CLIP to Other Users (GM) | When on, players use the active GM's browser for embeddings (no download). When off or GM unavailable, each user runs CLIP locally |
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
- GM must build the world index once per CLIP model you use
- Users need **Browse File System** permission to resolve icon URLs
- Internet access on first model load when running CLIP locally, or on the GM browser when hosting is enabled

## Compatibility

CLIP inference runs in the browser, not on Foundry's Node server. With **Offer CLIP to Other Users** enabled, the active GM's browser handles player searches over sockets; if that is unavailable, search falls back to each user's own browser automatically.
