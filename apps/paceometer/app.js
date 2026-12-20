// Pace display with min/10km as the primary unit
// Five ladder lines, each showing a speed (km/h) and the matching pace
// (minutes per 10 km), rendered as digits with stacked fraction units.
// The current pace sits in the middle line, slightly bigger than the rest.
// Below 20 km/h it switches to minutes per km with a +-1/+-5 km/h ladder,
// so it works as a walking pace display too.

const APP_ID = "paceometer";
const W = g.getWidth();

// load widgets first: Bangle.appRect only excludes the widget bar afterwards
Bangle.loadWidgets();

// layout, proportional to the app area below the widget bar
// (real Bangle.js 2: 176x220, the emulator renders 176x176)
const AR = Bangle.appRect; // screen area left for the app when widgets are shown
const TOP = AR.y; // bottom of the widget bar
const AH = AR.h; // app area height
const ROW_Y = [0.077, 0.245, 0.684, 0.842].map((f) => Math.round(TOP + AH * f)); // ladder rows: +off2, +off1, -off1, -off2
const CENTER_Y = Math.round(TOP + AH * 0.47); // current line, slightly bigger than the ladder rows
const SEP_TOP = Math.round(TOP + AH * 0.327); // separator lines around the centre
const SEP_BOT = Math.round(TOP + AH * 0.592);
const STATUS_Y = Math.round(TOP + AH * 0.955); // GPS status line
const SPEED_X = 40; // speed digits, right aligned
const FRAC1_X = 44; // km/h fraction, left edge
const PACE_X = 126; // pace digits, right aligned
const FRAC2_X = 130; // min/10km fraction, left edge
const ACC_X = W - 10; // accuracy bubble, right of the centre line
const ACC_R = 7;
const FONT_ROW = Math.max(13, Math.round(AH / 10.5));
const FONT_CENTER = Math.max(15, Math.round(FONT_ROW * 1.12)); // only slightly bigger
const FONT_UNIT = Math.max(6, Math.round(FONT_ROW / 2.6)); // fraction text
const FONT_UNIT_C = Math.max(7, Math.round(FONT_CENTER / 2.6));
const FONT_STATUS = Math.max(10, Math.round(AH / 16));

const WALK_LIMIT = 20; // km/h: at or above -> min/10km, below -> min/km
const MEDIAN_N = 5; // smooth over the last N fixes
const STALE_SECS = 20; // a fix older than this is dropped
const ACC_GOOD = 0.05; // recent fixes agree within 5% -> green
const ACC_BAD = 0.15; // recent fixes differ by more than 15% -> red
const EVENT_MIN_SECS = 0.25; // GPS events closer together are dropped
const TICK_MS = 250; // coalesced redraw rate

const EMU = !!process.env.EMULATED || process.env.BOARD == "EMSCRIPTEN";

var speeds = []; // last fix speeds (km/h)
var speed = null; // smoothed, rounded km/h - null until the first fix
var sats = 0;
var lastFixTime = 0;
var phone = false; // last fix came from the phone (Gadgetbridge "Overwrite GPS")
var hdop; // horizontal dilution of precision of the last fix (may be undefined)
var acc = -1; // speed accuracy: 0 red, 1 yellow, 2 green, -1 unknown
var dirty = true; // the tick redraws at most 4x/s; GPS events never draw
var drawnStale = false; // "no signal" already repainted without an event
var lastEvt = 0; // when the last GPS event was processed (storm guard)

function median(xs) {
  const s = xs.slice().sort((a, b) => a - b);
  return s[(s.length - 1) >> 1];
}

function onGPS(fix) {
  // While hunting for a fix the GPS chip can emit events much faster than
  // once a second. Redrawing (or even just queueing work) for every one of
  // them starves the event loop and the watch appears frozen. Events that
  // arrive faster than EVENT_MIN_SECS are dropped, and all drawing happens
  // in the slow tick below.
  const now = getTime();
  if (now - lastEvt < EVENT_MIN_SECS) return;
  lastEvt = now;
  sats = isFinite(fix.satellites) ? fix.satellites : 0;
  phone = !!fix.externalSource;
  hdop = fix.hdop;
  if (fix.fix && isFinite(fix.speed)) {
    speeds.push(Math.max(0, fix.speed));
    if (speeds.length > MEDIAN_N) speeds.shift();
    speed = Math.round(median(speeds));
    acc = fixQuality();
    lastFixTime = now;
    drawnStale = false;
  }
  dirty = true;
}

// how trustworthy is the displayed speed? 0 = red, 1 = yellow, 2 = green
// Combines the spread of the recent raw speeds with satellite count and HDOP.
// Fast changes of speed (hard acceleration) also widen the spread and dim
// the bubble - the value is less certain then, too.
function fixQuality() {
  const n = speeds.length;
  let err = 0; // half the spread of the recent raw speeds (km/h)
  if (n > 1) {
    let lo = speeds[0], hi = speeds[0];
    for (let i = 1; i < n; i++) {
      if (speeds[i] < lo) lo = speeds[i];
      if (speeds[i] > hi) hi = speeds[i];
    }
    err = (hi - lo) / 2;
  }
  const rel = err / Math.max(speed, 2);
  let q = 1;
  if (rel > ACC_BAD ||
      (sats > 0 && sats < 4) ||
      (isFinite(hdop) && hdop > 5))
    q = 0;
  else if (rel <= ACC_GOOD &&
           (sats === 0 || sats >= 5) &&
           (!isFinite(hdop) || hdop <= 2))
    q = 2;
  if (n < 3 && q === 2) q = 1; // not enough fixes yet to judge
  return q;
}

// minutes (and seconds) needed for 10 km / 1 km at the given speed
function paceStr(kmh, per10km) {
  if (kmh <= 0) return "--:--";
  let secs = Math.round(60 * (per10km ? 600 : 60) / kmh);
  const h = Math.floor(secs / 3600);
  secs -= h * 3600;
  const m = (secs / 60) | 0;
  const s = secs % 60;
  if (h > 0) return h + ":" + ("0" + m).slice(-2) + ":" + ("0" + s).slice(-2);
  return m + ":" + ("0" + s).slice(-2);
}

// ladder speeds: +off2, +off1, current, -off1, -off2
function rowSpeeds(cur, fast) {
  const o = fast ? [20, 10] : [5, 1];
  return [cur + o[0], cur + o[1], cur, cur - o[1], cur - o[0]];
}

// stacked fraction (top over bottom, with a bar), vertically centred at y
function drawFrac(x, y, top, bottom, f) {
  g.setFont("Vector", f);
  const w = Math.max(g.stringWidth(top), g.stringWidth(bottom));
  g.setFontAlign(0, -1);
  g.drawString(top, x + w / 2, y - f - 2);
  g.drawLine(x, y, x + w, y);
  g.drawString(bottom, x + w / 2, y + 2);
}

// one line of the ladder: speed with a km/h fraction, pace with a
// min/10km (or min/km) fraction. The centre line is slightly bigger.
function drawRow(y, kmh, per10km, center) {
  if (kmh < 0) return;
  const F = center ? FONT_CENTER : FONT_ROW;
  const U = center ? FONT_UNIT_C : FONT_UNIT;
  g.setFont("Vector", F);
  g.setFontAlign(1, 0); // speed digits, right aligned
  g.drawString(kmh, SPEED_X, y);
  drawFrac(FRAC1_X, y, "km", "h", U);
  g.setFont("Vector", F);
  g.setFontAlign(1, 0); // pace digits, right aligned
  g.drawString(paceStr(kmh, per10km), PACE_X, y);
  drawFrac(FRAC2_X, y, "min", per10km ? "10km" : "km", U);
}

function draw() {
  const have = speed !== null && (getTime() - lastFixTime) <= STALE_SECS;
  const cur = have ? speed : null;
  const fast = cur !== null && cur >= WALK_LIMIT;

  g.reset();
  g.clearRect(AR.x, AR.y, AR.x2, AR.y2); // keep the widget bar at the top
  g.drawLine(0, SEP_TOP, W, SEP_TOP);
  g.drawLine(0, SEP_BOT, W, SEP_BOT);

  if (cur === null) {
    // waiting: dashed centre line, no ladder
    g.setFont("Vector", FONT_CENTER);
    g.setFontAlign(1, 0);
    g.drawString("--", SPEED_X, CENTER_Y);
    g.drawString("--:--", PACE_X, CENTER_Y);
    drawFrac(FRAC1_X, CENTER_Y, "km", "h", FONT_UNIT_C);
    drawFrac(FRAC2_X, CENTER_Y, "min", "10km", FONT_UNIT_C);
  } else {
    const rs = rowSpeeds(cur, fast);
    drawRow(ROW_Y[0], rs[0], fast, false);
    drawRow(ROW_Y[1], rs[1], fast, false);
    drawRow(CENTER_Y, cur, fast, true); // current pace, the big number
    drawRow(ROW_Y[2], rs[3], fast, false);
    drawRow(ROW_Y[3], rs[4], fast, false);
    // accuracy bubble at the right edge of the centre line
    if (acc >= 0) {
      if (acc === 0) g.setColor(1, 0, 0);
      else if (acc === 1) g.setColor(1, 1, 0);
      else g.setColor(0, 1, 0);
      g.fillCircle(ACC_X, CENTER_Y, ACC_R);
      g.setColor(0, 0, 0);
      g.drawCircle(ACC_X, CENTER_Y, ACC_R);
    }
  }

  g.setFont("Vector", FONT_STATUS);
  g.setFontAlign(0, 0);
  if (cur === null)
    g.drawString(speed === null
      ? (sats ? "GPS: " + sats + " sats, no fix" : "GPS: waiting for fix")
      : "GPS: no signal", W / 2, STATUS_Y);
  else if (phone)
    g.drawString(sats ? "GPS (phone): " + sats + " sats" : "GPS (phone)", W / 2, STATUS_Y);
  else
    g.drawString("GPS: " + sats + " sats", W / 2, STATUS_Y);

  Bangle.drawWidgets();
}

// keep the screen on while the app is running
const settings = require("Storage").readJSON("setting.json", 1);
// the user's LCD timeout. 0 (never turn off) is a valid setting and must be
// restored as-is; only a missing field falls back to the 10 second default.
const savedLCDTimeout =
  settings && settings.timeout !== undefined ? settings.timeout : 10;

function exitApp() {
  Bangle.setGPSPower(0, APP_ID);
  Bangle.setLCDTimeout(savedLCDTimeout);
  load();
}

Bangle.setUI({ mode: "custom", back: exitApp });
Bangle.setLCDTimeout(0);
Bangle.setGPSPower(1, APP_ID);
Bangle.on("GPS", onGPS);
Bangle.on("lcdPower", (on) => { if (on) dirty = true; });
draw(); // first paint; after this the tick owns all redrawing
setInterval(function () {
  if (dirty) {
    dirty = false;
    draw();
  } else if (!drawnStale && speed !== null &&
             getTime() - lastFixTime > STALE_SECS) {
    // a fix went stale with no further event to trigger a repaint
    // (e.g. the phone stopped sharing its GPS)
    drawnStale = true;
    draw();
  }
}, TICK_MS);

// emulator has no GPS: feed a demo speed that crosses the 20 km/h mode switch
if (EMU) {
  setInterval(() => {
    onGPS({ fix: 1, speed: 28 + 16 * Math.sin(getTime() / 12), satellites: 8 });
  }, 1000);
}
