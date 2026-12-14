/* Turn-by-turn navigation: takes over the Gadgetbridge navigation message
  (`t:"nav"` arrives as a message with id "nav", see apps/android/lib.js)
  so it can be shown on a fullscreen navigation screen instead of in
  the Messages UI.

  The boot listener (turnbyturn.0.boot.js) is registered before the Messages
  UI listener, so setting `handled` here stops the Messages UI from
  reacting to navigation messages. */

// current navigation state: {instr, action, distance, eta, route?, step, time}
/* Gadgetbridge sends nothing when the navigation ends (OsmAnd just goes
  quiet), so a state whose last update is older than STALE_MS counts as
  over. While navigating, updates arrive every few seconds. */
const STALE_MS = 5 * 60 * 1000;
exports.isStale = function (nav) {
  return !nav || !nav.time || Date.now() - nav.time > STALE_MS;
};
/* Forget a navigation that went quiet: the widget calls this from its
  staleness check, and the module load calls it for a state left over
  from before a reboot. Clears the module state and the state file, so
  the app reports "no active navigation" afterwards instead of the last
  turn of a navigation that ended long ago. */
exports.clearStale = function () {
  if (!exports.isStale(exports.nav)) return false;
  exports.nav = undefined;
  exports.buzzedStep = undefined;
  require("Storage").erase("turnbyturn.json");
  return true;
};
exports.nav = require("Storage").readJSON("turnbyturn.json", true);
exports.clearStale();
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

/* Maneuver arrows: Gadgetbridge `action` -> image, the same arrows the
  Messages UI uses (apps/messagegui). Roundabout arrows differ for
  right-hand-drive traffic: the setting is shared with the Messages UI
  (messages.settings.json, carIsRHD). Used by the app and the widget. */
const ICONS = {
  continue: "EBgBAIABwAPgD/Af+D/8f/773/PPY8cDwAPAA8ADwAPAA8AAAAPAA8ADwAAAA8ADwAPA",
  left: "GhcBAYAAAPAAAHwAAD4AAB8AAA+AAAf//8P///x///+PAAPx4AA8fAAHD4ABwfAAcDwAHAIABwAAAcAAAHAAABwAAAcAAAHAAABwAAAc",
  right: "GhcBAABgAAA8AAAPgAAB8AAAPgAAB8D///j///9///+/AAPPAAHjgAD44AB8OAA+DgAPA4ABAOAAADgAAA4AAAOAAADgAAA4AAAOAAAA",
  left_slight: "ERgB//B/+D/8H4AP4Af4A74Bz4Dj4HD4OD4cD4AD4ADwADwADgAHgAPAAOAAcAA4ABwADgAH",
  right_slight: "ERgBB/+D/8H/4APwA/gD/APuA+cD44Phw+Dj4HPgAeAB4ADgAPAAeAA4ABwADgAHAAOAAcAA",
  left_sharp: "GBaBAAAA+AAB/AAH/gAPjgAeBwA8BwB4B+DwB+HgB+PAB+eAB+8AB+4AB/wAB/gAB//gB//gB//gBwAABwAABwAABwAABw==",
  right_sharp: "GBaBAB8AAD+AAH/gAHHwAOB4AOA8AOAeAOAPB+AHh+ADx+AB5+AA9+AAd+AAP+AAH+AH/+AH/+AH/+AAAOAAAOAAAOAAAA==",
  keep_left: "ERmBAACAAOAB+AD+AP+B/+H3+PO+8c8w4wBwADgAHgAPAAfAAfAAfAAfAAeAAeAAcAA8AA4ABwADgA==",
  keep_right: "ERmBAACAAOAA/AD+AP+A//D/fPueeceY4YBwADgAPAAeAB8AHwAfAB8ADwAPAAcAB4ADgAHAAOAAAA==",
  uturn_left: "GRiBAAAH4AAP/AAP/wAPj8APAfAPAHgHgB4DgA8BwAOA4AHAcADsOMB/HPA7zvgd9/gOf/gHH/gDh/gBwfgA4DgAcBgAOAAAHAAADgAABw==",
  uturn_right: "GRiBAAPwAAf+AAf/gAfj4AfAeAPAHgPADwHgA4DgAcBwAOA4AHAcBjhuB5x/A+57gP99wD/84A/8cAP8OAD8HAA4DgAMBwAAA4AAAcAAAA==",
  finish: "HhsBAcAAAD/AAAH/wAAPB4AAeA4AAcAcAAYIcAA4cMAA48MAA4cMAAYAcAAcAcAAcA4AAOA4AAOBxjwHBzjwHjj/4Dnn/4B3P/4B+Pj4A8fj8Acfj8AI//8AA//+AA/j+AB/j+AB/j/A",
};
const ROUNDABOUT_ICONS = {
  lhd: {
    roundabout_left: "HRYCAAPAAAAAAAAD/AAD//AAA/8AD///AAP/AA////AD/wAD/wP/A/8AA/wAP8P/////AAP//////8AA///////AAD/P////8AAP8P/AABUAD/AP/AAFUA/8AP/AAFX//AAP/AAFf/wAAP8AAB/8AAAPAAAD8AAAAAAAAPwAAAAAAAA/AAAAAAAAD8AAAAAAAAPwAAAAAAAA/AAAAAAAAD8AAA==",
    roundabout_right: "HBYCAAAAAAPAAABVQAAP8AAFVVQAD/wAFVVVAAP/ABUAFQAA/8BUAAVAAD/wVAAP/////FAAD/////9QAA//////VAAP/////FQAP8AAP/AVAP/AAP/AFX//AAP/AAV//AAP/AAAf/AAD/AAAD/AAAPAAAA/wAAAAAAAP8AAAAAAAD/AAAAAAAA/wAAAAAAAP8AAAAAAAD/AAAAAAA==",
    roundabout_straight: "EBsCAAPAAAAP8AAAP/wAAP//AAP//8AP///wP8/z/P8P8P/8D/A/MA/wDABf/wABX//ABV//8BVAD/wVAAP8FQAA/BUAAPwVAAD8FQAA/BUAA/wVQA/8BV//8AFf/8AAX/8AAA/wAAAP8AAAD/AA",
    roundabout_uturn: "ICABAAAAAAAAAAAAAAAAAAfwAAAP+AAAH/wAAD4eAAA8DwAAOA8AAHgHAAB4BwAAOA8AADwPAAA+HgAAHzwAAA84AAAPIAAADwAAAY8YAAPPPAAB73wAAP/4AAD/8AAAP+gAAB/YAAAPuAAADzgAAAY4AAAAAAAAAAAAAAAAAAAAAAA=",
  },
  rhd: {
    roundabout_left: "HBaCAAADwAAAAAAAD/AAAVUAAD/wABVVUAD/wABVVVQD/wAAVABUD/wAAVAAFT/////wABX/////8AAF//////AABT/////wABUP/AAD/AAVA/8AA/8AVAD/wAD//VQAP/AAP/1QAA/wAA/9AAADwAAD/AAAAAAAA/wAAAAAAAP8AAAAAAAD/AAAAAAAA/wAAAAAAAP8AAAAAAAD/AA=",
    roundabout_right: "HRaCAAAAAAAA8AAAP/8AAP8AAD///AA/8AA////AA/8AP/A/8AA/8A/wAP8AA/8P8AA/////8/wAD///////AAD//////8AAP////8P8ABUAAP/A/8AVQAD/wA//1UAA/8AA//VAAP/AAA/9AAA/wAAAPwAAA8AAAA/AAAAAAAAD8AAAAAAAAPwAAAAAAAA/AAAAAAAAD8AAAAAAAAPwAAAAAAA=",
    roundabout_straight: "EBuCAAADwAAAD/AAAD/8AAD//wAD///AD///8D/P8/z/D/D//A/wPzAP8AwA//UAA//1QA//9VA/8AFUP8AAVD8AAFQ/AABUPwAAVD8AAFQ/wABUP/ABVA//9VAD//VAAP/1AAAP8AAAD/AAAA/wAA==",
    roundabout_uturn: "ICCBAAAAAAAAAAAAAAAAAAAP4AAAH/AAAD/4AAB4fAAA8DwAAPAcAADgHgAA4B4AAPAcAADwPAAAeHwAADz4AAAc8AAABPAAAADwAAAY8YAAPPPAAD73gAAf/4AAD/8AABf8AAAb+AAAHfAAABzwAAAcYAAAAAAAAAAAAAAAAAAAAAAA",
  },
};

exports.iconFor = function (action) {
  if (action && action.startsWith("roundabout_")) {
    const carIsRHD = !!(require("Storage").readJSON("messages.settings.json", true) || {}).carIsRHD;
    const icons = (carIsRHD ? ROUNDABOUT_ICONS.rhd : ROUNDABOUT_ICONS.lhd);
    return icons[action] ? atob(icons[action]) : undefined;
  }
  return ICONS[action] ? atob(ICONS[action]) : undefined;
};

exports.getSettings = function () {
  const s = require("Storage").readJSON("turnbyturn.settings.json", true) || {};
  if (s.autoOpen === undefined) s.autoOpen = 1; // 0=never, 1=when navigation starts, 2=on every turn
  // meters before the turn to vibrate, 0=off. Car preset: keep in sync
  // with the Mode setting in settings.js
  if (s.buzzDist === undefined) s.buzzDist = 100;
  if (s.buzzPattern === undefined) s.buzzPattern = 1; // 0=simple buzz, 1=direction patterns
  return s;
};

/* Vibration pattern for a maneuver: in "direction" mode the buzzes tell
  you which way to go without looking at the watch. The number of
  branches at a crossing is not part of the Gadgetbridge message, so
  the direction is encoded by the order of a long and a short buzz.
  "" means: do not buzz for this action. */
exports.buzzPattern = function (action) {
  if (exports.getSettings().buzzPattern === 0) return "::"; // simple: just "a turn is coming"
  if (!action || action === "continue") return "";
  if (action === "finish") return "="; // arrived
  if (action === "roundabout_straight") return ";";
  if (action === "uturn_left" || action === "uturn_right" || action === "roundabout_uturn") return "==";
  if (action === "left" || action === "left_slight" || action === "left_sharp"
    || action === "keep_left" || action === "roundabout_left") return "=:";
  if (action === "right" || action === "right_slight" || action === "right_sharp"
    || action === "keep_right" || action === "roundabout_right") return ":=";
  return ":"; // unknown maneuver: generic buzz
};

/* Open the fullscreen navigation screen. Called from the message
  listener, which handles complete Gadgetbridge lines, so loading
  synchronously is safe (the android integration does the same).
  The guard stops a second message in the same burst from loading
  twice; it is cleared by the load itself. */
function openApp() {
  if (Bangle._turnbyturnOpen) return;
  Bangle._turnbyturnOpen = true;
  Bangle.load("turnbyturn.app.js");
}

/* Process a navigation message: updates the state, persists it on
  instruction changes and buzzes near the turn. Shared by the boot
  listener and the app's own listener. */
exports.handleMessage = function (msg) {
  const wasNav = !!exports.nav;
  if (msg.t === "remove" || !msg.instr) { // navigation stopped
    exports.nav = undefined;
    exports.buzzedStep = undefined;
    require("Storage").erase("turnbyturn.json");
    return;
  }
  const step = `${msg.instr}|${msg.action}`;
  const route = Array.isArray(msg.route) ? msg.route : (wasNav ? exports.nav.route : undefined);
  const wasStep = wasNav ? exports.nav.step : undefined;
  exports.nav = {
    instr: msg.instr,
    action: msg.action,
    distance: msg.distance,
    eta: msg.eta,
    route,
    step,
    time: Date.now(),
  };
  // updates arrive every few seconds: only write to flash when the
  // instruction changes, so the state survives reloads without flash wear
  if (!wasNav || wasStep !== step) require("Storage").writeJSON("turnbyturn.json", exports.nav);
  const settings = exports.getSettings();
  // vibrate shortly before the turning point (or on arrival)
  if (settings.buzzDist && exports.buzzedStep !== step) {
    const meters = exports.parseDistance(msg.distance);
    if (meters !== undefined && meters <= settings.buzzDist) {
      exports.buzzedStep = step;
      const pattern = exports.buzzPattern(msg.action);
      if (pattern && !(require("Storage").readJSON("setting.json", 1) || {}).quiet)
        require("buzz").pattern(pattern);
    }
  }
};

/* Boot listener entry, registered in turnbyturn.0.boot.js. Bangle.load()
  fast-loads apps, so this stays registered while the navigation screen
  is showing: then the app's own listener does the work, and this must
  not touch anything (or every turn would buzz twice). The app announces
  itself with Bangle._turnbyturnShown: the __FILE__ that Bangle.load()
  sets is not reliable (the eval that loads the app clears it again). */
exports.listener = function (type, msg) {
  if (!msg || msg.id !== "nav") return;
  msg.handled = true; // we take over navigation messages: the Messages UI must not react
  if (Bangle._turnbyturnShown) return; // the app is showing
  const wasNav = !!exports.nav;
  const wasStep = wasNav ? exports.nav.step : undefined;
  exports.handleMessage(msg);
  if (!exports.nav) return; // navigation stopped
  // open the fullscreen navigation screen (never on top of another app)
  if (!Bangle.CLOCK) return;
  const settings = exports.getSettings();
  if (settings.autoOpen === 1) {
    if (!wasNav) openApp();
  } else if (settings.autoOpen === 2 && (!wasNav || wasStep !== `${msg.instr}|${msg.action}`)) {
    openApp();
  }
};
