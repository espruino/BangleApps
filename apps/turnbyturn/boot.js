/* Registered before the Messages UI (numbered boot file), so that
  require("turnbyturn").listener() can mark Gadgetbridge navigation messages
  as handled before the Messages UI reacts to them.

  Bangle.load() fast-loads apps and re-runs the boot code whenever the
  clock is shown, so the flag stops this listener from being registered
  more than once. */
if (!Bangle._turnbyturnListener) {
  Bangle._turnbyturnListener = true;
  Bangle.on("message", (type, msg) => require("turnbyturn").listener(type, msg));
}
