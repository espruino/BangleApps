{
  let timeout;
  // __FILE__ is looked up when the timeout fires, by which time the new app has been loaded
  let queueBuzz = () => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      timeout = undefined;
      let pattern = (require("Storage").readJSON("appbuzz.json", 1) || {})[global.__FILE__];
      if (pattern) require("appbuzz").start(pattern);
    }, 100);
  };
  // Fast loading doesn't run the boot code again, so handle it here. If this ends up
  // doing a normal load the timeout is lost in the reset, and we start again from boot
  Bangle.load = (o => name => {
    o(name);
    queueBuzz();
  })(Bangle.load);
  queueBuzz();
}
