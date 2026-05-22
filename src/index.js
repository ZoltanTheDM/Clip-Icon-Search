import { init, ready } from "./hooks.js";
import { registerSettings } from "./settings.js";
import { registerClipSocket } from "./clip/ClipSocket.js";

Hooks.on("init", () => {
  registerSettings();
  init();
});

Hooks.once("ready", () => {
  registerClipSocket();
  ready();
});
