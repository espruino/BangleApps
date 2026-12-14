// Speed display with min/10km pace ladder
// Shows the current GPS speed big in the middle with the matching pace
// (minutes per 10 km), plus the pace you would get at +-10/+-20 km/h.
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
const ROW_Y = [0.075, 0.185, 0.71, 0.83].map((f) => Math.round(TOP + AH * f)); // ladder rows: +off2, +off1, -off1, -off2
const BIG_Y = Math.round(TOP + AH * 0.395); // big current speed
const PACE_Y = Math.round(TOP + AH * 0.55); // current pace line
const SEP_TOP = Math.round(TOP + AH * 0.275); // separator lines around the centre
const SEP_BOT = Math.round(TOP + AH * 0.64);
const STATUS_Y = Math.round(TOP + AH * 0.935); // GPS status line
const FONT_ROW = Math.max(12, Math.round(AH / 10));
const FONT_UNIT = Math.max(10, Math.round(FONT_ROW * 0.65)); // "km/h" labels in the ladder rows
const FONT_BIG = Math.max(28, Math.round(AH / 4.6));
const FONT_PACE = Math.max(12, Math.round(AH / 12));
const FONT_STATUS = Math.max(10, Math.round(AH / 16));

const WALK_LIMIT = 20; // km/h: at or above -> min/10km, below -> min/km
const MEDIAN_N = 5; // smooth over the last N fixes
const STALE_SECS = 20; // a fix older than this is dropped
const ACC_X = W - 11; // accuracy bubble, right of the big speed
const ACC_R = 7;
const ACC_GOOD = 0.05; // recent fixes agree within 5% -> green
const ACC_BAD = 0.15; // recent fixes differ by more than 15% -> red

const EMU = !!process.env.EMULATED || process.env.BOARD == "EMSCRIPTEN";

var speeds = []; // last fix speeds (km/h)
var speed = null; // smoothed, rounded km/h - null until the first fix
var sats = 0;
var lastFixTime = 0;
var phone = false; // last fix came from the phone (Gadgetbridge "Overwrite GPS")
var hdop; // horizontal dilution of precision of the last fix (may be undefined)
var acc = -1; // speed accuracy: 0 red, 1 yellow, 2 green, -1 unknown

function median(xs) {
  const s = xs.slice().sort((a, b) => a - b);
  return s[(s.length - 1) >> 1];
}

function onGPS(fix) {
  sats = isFinite(fix.satellites) ? fix.satellites : 0;
  phone = !!fix.externalSource;
  hdop = fix.hdop;
  if (fix.fix && isFinite(fix.speed)) {
    speeds.push(Math.max(0, fix.speed));
    if (speeds.length > MEDIAN_N) speeds.shift();
    speed = Math.round(median(speeds));
    acc = fixQuality();
    lastFixTime = getTime();
  }
  draw();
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

function drawRow(y, kmh, per10km) {
  if (kmh < 0) return;
  g.setFont("Vector", FONT_ROW);
  g.setFontAlign(1, 0); // speed, right aligned
  g.drawString(kmh, 36, y);
  g.setFont("Vector", FONT_UNIT); // smaller unit label
  g.setFontAlign(-1, 0);
  g.drawString("km/h", 42, y);
  g.setFont("Vector", FONT_ROW);
  g.setFontAlign(1, 0); // pace, right aligned
  g.drawString(paceStr(kmh, per10km), W - 12, y);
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
    g.setFont("Vector", FONT_BIG);
    g.setFontAlign(0, 0);
    g.drawString("--", W / 2, BIG_Y);
    g.setFont("Vector", FONT_PACE);
    g.drawString("--:--", W / 2, PACE_Y);
  } else {
    const rs = rowSpeeds(cur, fast);
    drawRow(ROW_Y[0], rs[0], fast);
    drawRow(ROW_Y[1], rs[1], fast);
    // current speed, big in the middle
    g.setFont("Vector", FONT_BIG);
    g.setFontAlign(0, 0);
    g.drawString(cur, W / 2, BIG_Y);
    g.setFont("Vector", FONT_PACE);
    g.drawString(paceStr(cur, fast) + " min/" + (fast ? "10km" : "km"), W / 2, PACE_Y);
    // accuracy bubble at the right edge, next to the big speed
    if (acc >= 0) {
      if (acc === 0) g.setColor(1, 0, 0);
      else if (acc === 1) g.setColor(1, 1, 0);
      else g.setColor(0, 1, 0);
      g.fillCircle(ACC_X, BIG_Y, ACC_R);
      g.setColor(0, 0, 0);
      g.drawCircle(ACC_X, BIG_Y, ACC_R);
    }
    drawRow(ROW_Y[2], rs[3], fast);
    drawRow(ROW_Y[3], rs[4], fast);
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
const savedLCDTimeout = (settings && settings.timeout) || 10;

function exitApp() {
  Bangle.setGPSPower(0, APP_ID);
  Bangle.setLCDTimeout(savedLCDTimeout);
  load();
}

Bangle.setUI({ mode: "custom", back: exitApp });
Bangle.setLCDTimeout(0);
Bangle.setGPSPower(1, APP_ID);
Bangle.on("GPS", onGPS);
Bangle.on("lcdPower", (on) => { if (on) draw(); });
draw();

// emulator has no GPS: feed a demo speed that crosses the 20 km/h mode switch
if (EMU) {
  setInterval(() => {
    onGPS({ fix: 1, speed: 28 + 16 * Math.sin(getTime() / 12), satellites: 8 });
  }, 1000);
}
