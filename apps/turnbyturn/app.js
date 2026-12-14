/* Fullscreen turn-by-turn navigation display, fed by Gadgetbridge
  navigation instructions (OsmAnd / CoMaps, Gadgetbridge 0.74 or later). */

const Layout = require("Layout");
const locale = require("locale");
const lib = require("turnbyturn"); // state + maneuver icons, shared with the widget

/* Gadgetbridge preformats distances ("57 m"); numbers are meters (GB 0.74) */
function distanceStr(d) {
  if (typeof d === "number") return locale.distance(d);
  return d || "";
}

function iconScale(icon) { // scale the maneuver arrows to roughly 80px high
  return Math.max(1, Math.round(80 / g.imageMetrics(icon).height));
}

/* One line for the upcoming turns list (route sent along by CoMaps) */
function routeStepText(step) {
  if (typeof step === "string") return step;
  const parts = [];
  if (step.instr) parts.push(step.instr);
  const d = distanceStr(step.distance);
  if (d) parts.push(d);
  return parts.join(" - ");
}

let nav = lib.nav; // current navigation state, see turnbyturn/lib.js
let layout;
let page = 0; // 0: current turn, 1: upcoming turns
let lcdOn = false; // we disabled the LCD timeout
const optionsBackup = Bangle.getOptions();

function setLcdAlwaysOn(on) {
  if (on === lcdOn) return;
  lcdOn = on;
  if (on) Bangle.setLCDTimeout(0);
  else Bangle.setOptions(optionsBackup);
}

/* Bangle.load() fast-loads apps without resetting the interpreter, so
  the widgets stay in memory while we are showing: hide them and claim
  the whole screen (Bangle.appRect still reserves the widget bar) */
if (global.WIDGETS) require("widget_utils").hide();
Bangle.appRect = { x: 0, y: 0, w: g.getWidth(), h: g.getHeight(), x2: g.getWidth() - 1, y2: g.getHeight() - 1 };

/* The boot listener's openApp() sets this to stop a second load within the
  same message burst. We are loaded now, and leaving the app must re-arm
  auto-open, so it is deleted here and in cleanup() */
delete Bangle._turnbyturnOpen;
/* Announce that this screen is showing: the boot listener and the widget
  step aside (Bangle.load()'s __FILE__ is not reliable for this) */
Bangle._turnbyturnShown = true;

/* Live updates while this screen is shown. The boot listener is still
  registered (fast load) but steps aside while we are showing, so this
  one keeps the state, persists it and buzzes near the turn */
function onNavMessage(type, msg) {
  if (!msg || msg.id !== "nav") return;
  msg.handled = true; // we take over navigation messages: the Messages UI must not react
  lib.handleMessage(msg);
  nav = lib.nav;
  if (!nav) page = 0;
  render();
}

/* Undo everything we changed outside this screen: message listener,
  LCD timeout and the hidden widgets. Bangle.load() fast loads away and
  calls Bangle.setUI() first, which fires this via the remove handler.
  Creating a Layout also calls Bangle.setUI() internally, so renders
  must not run this: they set reRendering instead. */
let reRendering = false; // true while a render re-registers the UI

function cleanup() {
  if (reRendering) return; // just a redraw, not leaving the app
  delete Bangle._turnbyturnShown;
  delete Bangle._turnbyturnOpen;
  Bangle.removeListener("message", onNavMessage);
  setLcdAlwaysOn(false);
  if (global.WIDGETS) require("widget_utils").show();
}

function registerUI() {
  Bangle.setUI({
    mode: "custom",
    back: () => {
      if (page === 1) { page = 0; render(); }
      else { cleanup(); load(); } // back to the clock
    },
    swipe: (lr, ud) => {
      const hasRoute = !!(nav && Array.isArray(nav.route) && nav.route.length);
      if (ud < 0 && hasRoute) { page = 1; render(); }
      else if (ud > 0 && page === 1) { page = 0; render(); }
    },
    remove: cleanup,
  });
}

E.on("kill", cleanup); // full resets

function showNoNav() {
  setLcdAlwaysOn(false);
  E.showMessage(
    /*LANG*/"No active navigation.\n\nStart navigation on your phone (OsmAnd or CoMaps via Gadgetbridge).",
    { title: /*LANG*/"Turn by Turn" },
  );
}

function showTurnPage() {
  setLcdAlwaysOn(true);
  const icon = lib.iconFor(nav.action);
  const c = [];
  if (icon) c.push({ type: "img", src: icon, scale: iconScale(icon), halign: 0, pad: 2 });
  c.push({ type: "txt", font: "Vector:44", label: distanceStr(nav.distance), halign: 0, fillx: 1, wrap: true, pad: 2 });
  if (nav.instr) c.push({ type: "txt", font: "Vector:20", label: nav.instr, halign: 0, fillx: 1, filly: 1, wrap: true, pad: 2 });
  if (nav.eta) c.push({ type: "txt", font: "Vector:18", label: /*LANG*/"ETA " + nav.eta, halign: 0, pad: 2 });
  if (Array.isArray(nav.route) && nav.route.length)
    c.push({ type: "txt", font: "Vector:14", label: /*LANG*/"Swipe up: next turns", halign: 0, pad: 2 });
  layout = new Layout({ type: "v", c });
  layout.render();
}

function showRoutePage() {
  const c = [{ type: "txt", font: "Vector:16", label: /*LANG*/"Next turns", fillx: 1, pad: 2 }];
  nav.route.slice(0, 5).forEach((step) => {
    const icon = lib.iconFor(step.action);
    c.push({
      type: "h", fillx: 1, filly: 1, pad: 2,
      c: [
        icon ? { type: "img", src: icon, pad: 2 } : { type: "" },
        { type: "txt", font: "Vector:16", label: routeStepText(step), fillx: 1, wrap: true, pad: 2 },
      ],
    });
  });
  layout = new Layout({ type: "v", c });
  layout.render();
}

function render() {
  layout = undefined;
  g.reset().clearRect(Bangle.appRect);
  reRendering = true; // Layout's constructor and registerUI reset the UI handlers
  if (!nav) {
    page = 0;
    showNoNav();
  } else {
    if (page === 1 && !(Array.isArray(nav.route) && nav.route.length)) page = 0;
    if (page === 0) showTurnPage();
    else showRoutePage();
  }
  registerUI(); // still guarded: the new setUI fires the previous remove
  reRendering = false;
}

Bangle.on("message", onNavMessage);
render();
