/* Turn-by-turn navigation: takes over the Gadgetbridge navigation message
  (`t:"nav"` arrives as a message with id "nav", see apps/android/lib.js)
  so it can be shown on a fullscreen navigation screen instead of in
  the Messages UI.

  The boot listener (navturn.0.boot.js) is registered before the Messages
  UI listener, so setting `handled` here stops the Messages UI from
  reacting to navigation messages. */

// current navigation state: {instr, action, distance, eta, route?, step, time}
exports.nav = require("Storage").readJSON("navturn.json", true);
// the last step (instr|action) we buzzed for
exports.buzzedStep = undefined;

/* Convert the distance reported by Gadgetbridge into meters.
  Numbers are meters (Gadgetbridge 0.74), strings are preformatted by the
  phone (eg "57 m", "966yd", "12km"). Returns undefined if unknown.
  Implemented without regexes: Espruino's RegExp has no `?` quantifier. */
exports.parseDistance = function (distance) {
  if (typeof distance === "number") return distance;
  if (typeof distance !== "string") return undefined;
  const s = distance.trim().toLowerCase().replace(",", ".");
  let i = 0;
  while (i < s.length && ((s[i] >= "0" && s[i] <= "9") || s[i] === ".")) i++;
  const v = parseFloat(s.substr(0, i));
  if (isNaN(v)) return undefined;
  const unit = s.substr(i).trim();
  if (unit.startsWith("km")) return v * 1000;
  if (unit.startsWith("yd")) return v * 0.9144;
  if (unit.startsWith("mi")) return v * 1609.34;
  if (unit.startsWith("ft")) return v * 0.3048;
  return v; // meters
};

exports.getSettings = function () {
  const s = require("Storage").readJSON("navturn.settings.json", true) || {};
  if (s.autoOpen === undefined) s.autoOpen = 1; // 0=never, 1=when navigation starts, 2=on every turn
  if (s.buzzDist === undefined) s.buzzDist = 100; // meters before the turn to vibrate, 0=off
  return s;
};

/* Does this maneuver deserve a vibration when we get close to it? */
function isTurn(action) {
  return action && action !== "continue" && action !== "finish";
}

/* Message listener, registered in navturn.0.boot.js (and re-registered
  by the app so the screen updates live). */
exports.listener = function (type, msg) {
  if (!msg || msg.id !== "nav") return;
  msg.handled = true; // we take over navigation messages: the Messages UI must not react
  const wasNav = !!exports.nav;
  if (msg.t === "remove" || !msg.instr) { // navigation stopped
    exports.nav = undefined;
    exports.buzzedStep = undefined;
    require("Storage").erase("navturn.json");
    return;
  }
  const nav = exports.nav || {};
  exports.nav = {
    instr: msg.instr,
    action: msg.action,
    distance: msg.distance,
    eta: msg.eta,
    route: Array.isArray(msg.route) ? msg.route : nav.route,
    step: `${msg.instr}|${msg.action}`,
    time: Date.now(),
  };
  // updates arrive every few seconds, so only write to flash when navigation starts
  if (!wasNav) require("Storage").writeJSON("navturn.json", exports.nav);
  const settings = exports.getSettings();
  // vibrate shortly before the turning point
  if (settings.buzzDist && isTurn(msg.action) && exports.buzzedStep !== exports.nav.step) {
    const meters = exports.parseDistance(msg.distance);
    if (meters !== undefined && meters <= settings.buzzDist) {
      exports.buzzedStep = exports.nav.step;
      if (!(require("Storage").readJSON("setting.json", 1) || {}).quiet)
        require("buzz").pattern("::");
    }
  }
  // open the fullscreen navigation screen
  if (global.__FILE__ && __FILE__.startsWith("navturn.")) return; // already showing it
  if (settings.autoOpen === 1) {
    if (!wasNav) Bangle.load("navturn.app.js");
  } else if (settings.autoOpen === 2 && (!wasNav || nav.step !== exports.nav.step)) {
    Bangle.load("navturn.app.js");
  }
};
