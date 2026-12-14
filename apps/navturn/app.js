/* Fullscreen turn-by-turn navigation display, fed by Gadgetbridge
  navigation instructions (OsmAnd / CoMaps, Gadgetbridge 0.74 or later). */

const Layout = require("Layout");
const locale = require("locale");

/* Maneuver arrows: Gadgetbridge `action` -> image, the same arrows the
  Messages UI uses (apps/messagegui). */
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
/* Roundabout arrows differ for right-hand-drive traffic: the setting
  is shared with the Messages UI (messages.settings.json, carIsRHD). */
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

function iconFor(action) {
  if (action && action.startsWith("roundabout_")) {
    const carIsRHD = !!(require("Storage").readJSON("messages.settings.json", true) || {}).carIsRHD;
    const icons = (carIsRHD ? ROUNDABOUT_ICONS.rhd : ROUNDABOUT_ICONS.lhd);
    return icons[action] ? atob(icons[action]) : undefined;
  }
  return ICONS[action] ? atob(ICONS[action]) : undefined;
}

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

let nav = require("navturn").nav; // current navigation state, see navturn/lib.js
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
  const icon = iconFor(nav.action);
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
    const icon = iconFor(step.action);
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
