// Workout type picker: favourites and recent types first, then all types in categories.
// A type is the activity kind name that Amazfish and Gadgetbridge use, for example "Running".
const SETTINGS = "workoutpick.json";
const TYPES = "workoutpick.types.json";
const ICONS = "workoutpick.icons.bin"; // 24x24 images, 76 bytes each
const ICON_INDEX = "workoutpick.icons.json"; // {id: image number}
const H = 40; // row height, as in E.showMenu
const RECENT = 3; // recent types shown below the favourites

// Names that splitting the CamelCase name doesn't spell right
const NAMES = {
  Activity: "Other",
  AmericanFootball: "American football",
  Atv: "ATV",
  Badmington: "Badminton",
  Bmx: "BMX",
  EBike: "E-bike",
  HackySack: "Hacky sack",
  Hiit: "HIIT",
  HipHop: "Hip-hop",
  MixedMartialArts: "MMA",
  MuayThai: "Muay Thai",
  PullUps: "Pull-ups",
  PushUps: "Push-ups",
  Shot: "Shot put",
  SitUps: "Sit-ups",
  StandUpPaddleboarding: "Paddleboarding",
  TaeBo: "Tae Bo",
  Weiqi: "Go (weiqi)",
  XcClassicSki: "Classic XC ski",
};

exports.name = function(id) {
  if (NAMES[id]) return NAMES[id];
  let words = id.replace(/([a-z])([A-Z])/g, "$1 $2");
  return words[0] + words.substr(1).toLowerCase();
};

exports.getSettings = function() {
  let settings = require("Storage").readJSON(SETTINGS, true) || {};
  if (!settings.fav) settings.fav = ["Running", "Walking", "Cycling", "Hiking", "StrengthTraining", "Yoga"];
  if (!settings.recent) settings.recent = [];
  return settings;
};

function saveSettings(settings) {
  require("Storage").writeJSON(SETTINGS, settings);
}

// Starts the Recorder for the type ID; recorder.js writes ID in the column "Activity" of every row
exports.record = function(id, options) {
  let storage = require("Storage");
  let recorderSettings = storage.readJSON("recorder.json", true) || {};
  if (!recorderSettings.record) recorderSettings.record = ["gps"]; // the Recorder's default
  if (!recorderSettings.record.includes("workoutpick")) {
    recorderSettings.record.push("workoutpick");
    storage.writeJSON("recorder.json", recorderSettings);
  }
  let settings = exports.getSettings();
  settings.activity = {id: id};
  saveSettings(settings);
  return require("recorder").setRecording(true, options);
};

// 5-point star in a 20x20 box at x,y
function drawStar(x, y, filled) {
  let points = [];
  for (let i = 0; i < 10; i++) {
    let r = (i % 2) ? 4 : 10;
    let a = Math.PI * i / 5;
    points.push(x + 10 + r * Math.sin(a), y + 11 - r * Math.cos(a));
  }
  if (filled) g.fillPoly(points);
  else g.drawPoly(points, true);
}

// The icon of a type or category, or of the fallback id; the string stays in flash
function getIcon(index, id, fallback) {
  let n = index[id];
  if (n === undefined) n = index[fallback];
  if (n === undefined) return undefined;
  return require("Storage").read(ICONS, n * 76, 76);
}

// One row like E.showMenu: rounded box, an optional icon and the text on the left, an optional mark on the right
function drawRow(text, r, mark, icon) {
  g.setColor(g.theme.bg2).fillRect({x: r.x + 4, y: r.y + 2, w: r.w - 8, h: r.h - 4, r: 5});
  let textX = icon ? r.x + 38 : r.x + 12;
  let textWidth = r.x + r.w - (mark ? 40 : 12) - textX;
  let fitted = g.findFont(text, {w: textWidth, h: r.h - 4, wrap: 1, trim: 1});
  g.setColor(g.theme.fg2).setFontAlign(-1, 0).drawString(fitted.text, textX, r.y + H / 2);
  if (icon) g.drawImage(icon, r.x + 10, r.y + H / 2 - 12);
  let x = r.x + r.w - 32;
  let y = r.y + H / 2 - 10;
  if (mark == "fav") drawStar(x, y, true);
  if (mark == "nofav") drawStar(x, y, false);
  if (mark == "more") g.fillPoly([x + 6, y + 3, x + 14, y + 10, x + 6, y + 17]);
}

function drawTitle(text, r) {
  let fitted = g.findFont(text, {w: r.w - 16, h: 24, max: 24});
  g.setColor(g.theme.fg).setFontAlign(0, 0).drawString(fitted.text, r.x + r.w / 2, r.y + H - 12);
}

// A list with a title row on top; rows = [{text, mark, icon}], onSelect(index, touch)
function showList(title, rows, onSelect, onBack) {
  return E.showScroller({
    h: H,
    c: rows.length,
    scrollMin: -24,
    scroll: -24, // title is 24px, as in E.showMenu
    back: onBack,
    draw: (idx, r) => {
      if (idx < 0) return drawTitle(title, r);
      drawRow(rows[idx].text, r, rows[idx].mark, rows[idx].icon);
    },
    select: (idx, touch) => {
      if (idx < 0) return;
      Bangle.haptic("touch");
      onSelect(idx, touch);
    }
  });
}

// Shows the picker; the promise gives the chosen type, or undefined after Back
exports.pick = function(options) {
  options = options || {};
  let settings = exports.getSettings();
  let types; // loaded only when "All types" is opened
  let icons = require("Storage").readJSON(ICON_INDEX, true) || {};
  let done;
  let promise = new Promise(resolve => { done = resolve; });

  function finish(id) {
    if (id) {
      settings.recent = [id].concat(settings.recent.filter(r => r != id)).slice(0, 5);
      saveSettings(settings);
    }
    E.showScroller(); // remove the handlers
    g.reset().clearRect(Bangle.appRect);
    done(id);
  }

  function showMain() {
    let ids = settings.fav.slice();
    settings.recent.forEach(id => {
      if (!ids.includes(id) && ids.length < settings.fav.length + RECENT) ids.push(id);
    });
    let rows = ids.map(id => ({
      text: exports.name(id),
      mark: settings.fav.includes(id) ? "fav" : "",
      icon: getIcon(icons, id, "Activity")
    }));
    rows.push({text: /*LANG*/"All types", mark: "more"});
    showList(options.title || /*LANG*/"Workout", rows, idx => {
      if (idx < ids.length) finish(ids[idx]);
      else showCategories();
    }, () => finish());
  }

  function showCategories() {
    if (!types) types = require("Storage").readJSON(TYPES, true) || [];
    let rows = types.map(c => ({text: c.n, mark: "more", icon: getIcon(icons, c.n)}));
    showList(/*LANG*/"All types", rows, idx => showCategory(idx), showMain);
  }

  function showCategory(category) {
    let ids = types[category].i;
    let rows = ids.map(id => ({
      text: exports.name(id),
      mark: settings.fav.includes(id) ? "fav" : "nofav",
      icon: getIcon(icons, id, types[category].n)
    }));
    let scroller = showList(types[category].n, rows, (idx, touch) => {
      let id = ids[idx];
      if (touch.x < g.getWidth() - 44) return finish(id);
      // tap on the star: add to or remove from the favourites
      if (settings.fav.includes(id)) settings.fav = settings.fav.filter(f => f != id);
      else settings.fav.push(id);
      saveSettings(settings);
      rows[idx].mark = settings.fav.includes(id) ? "fav" : "nofav";
      scroller.drawItem(idx);
    }, showCategories);
  }

  showMain();
  return promise;
};
