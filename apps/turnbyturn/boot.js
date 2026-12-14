/* Registered before the Messages UI (numbered boot file), so that
  require("turnbyturn").listener() can mark Gadgetbridge navigation messages
  as handled before the Messages UI reacts to them. */
Bangle.on("message", (type, msg) => require("turnbyturn").listener(type, msg));
