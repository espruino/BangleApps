/* Fullscreen turn-by-turn navigation display, fed by Gadgetbridge
  navigation instructions (OsmAnd / CoMaps, Gadgetbridge 0.74 or later). */

const Layout = require("Layout");
const locale = require("locale");
const lib = require("navturn"); // state + maneuver icons, shared with the widget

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

let nav = lib.nav; // current navigation state, see navturn/lib.js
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
E.on("kill", () => setLcdAlwaysOn(false)); // whatever happens, restore the LCD timeout

function setUI() {
  const hasRoute = !!(nav && Array.isArray(nav.route) && nav.route.length);
  Bangle.setUI({
    mode: "custom",
    back: () => {
      if (page === 1) { page = 0; render(); } else load();
    },
    swipe: (lr, ud) => {
      if (ud < 0 && hasRoute) { page = 1; render(); }
      else if (ud > 0 && page === 1) { page = 0; render(); }
    },
  });
}

function showNoNav() {
  setLcdAlwaysOn(false);
  E.showMessage(
    /*LANG*/"No active navigation.\n\nStart navigation on your phone (OsmAnd or CoMaps via Gadgetbridge).",
    { title: /*LANG*/"Turn by Turn" },
  );
  setUI();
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
  setUI();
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
  setUI();
}

function render() {
  layout = undefined;
  g.reset().clearRect(Bangle.appRect);
  if (!nav) {
    page = 0;
    return showNoNav();
  }
  if (page === 1 && !(Array.isArray(nav.route) && nav.route.length)) page = 0;
  if (page === 0) showTurnPage();
  else showRoutePage();
}

/* Live updates while the screen is shown (the boot listener in
  navturn.0.boot.js keeps state and buzzes near the turn) */
Bangle.on("message", (type, msg) => {
  if (!msg || msg.id !== "nav") return;
  msg.handled = true; // the Messages UI must not react, whatever happens
  if (msg.t === "remove" || !msg.instr) { // navigation stopped
    nav = undefined;
    page = 0;
  } else {
    nav = {
      instr: msg.instr,
      action: msg.action,
      distance: msg.distance,
      eta: msg.eta,
      route: Array.isArray(msg.route) ? msg.route : (nav && nav.route),
    };
  }
  render();
});

render();
