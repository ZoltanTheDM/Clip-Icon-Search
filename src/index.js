import { init, ready } from "./hooks.js";
import { registerSettings } from "./settings.js";

Hooks.on("init", () => {
  registerSettings();
  init();
});

Hooks.once("ready", () => {
  ready();
});
