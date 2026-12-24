{
const MIN_CONFIDENCE = 65; // don't show a heart rate below this
const HOLD_TIME = 10; // seconds to keep showing the last good reading (greyed out)

let hr = require("hrmcorr").create();
let lastGood; // {bpm, time}
let recent = []; // the last good heart rates
let last; // last result
let lastTime = getTime() + 7; // when we got it. The first one takes over 6 sec
let x = 0, lastY, scale = 20, peak = 0;

Bangle.setLCDPower(1);
Bangle.setLCDTimeout(0);

g.clear(1);
Bangle.loadWidgets();
Bangle.drawWidgets();
Bangle.setUI({mode: "custom", back: () => load()});

const R = Bangle.appRect;
const WAVE_H = 90;
const WAVE_Y = R.y2 - WAVE_H;
const MID_Y = WAVE_Y + WAVE_H / 2;

let drawReading = function() {
  let now = getTime();
  if (now - lastTime > 3) last = {signal: false, confidence: 0}; // sensor stopped
  let good = last && last.confidence >= MIN_CONFIDENCE;
  let held = lastGood && now - lastGood.time < HOLD_TIME;
  let msg = /*LANG*/"Please wait...";
  if (last) {
    if (!last.signal) msg = /*LANG*/"No signal";
    else if (good) msg = /*LANG*/"Confidence" + " " + last.confidence + "%";
    else msg = /*LANG*/"Keep still";
  }
  let cx = R.x + R.w / 2;
  g.reset().clearRect(R.x, R.y, R.x2, WAVE_Y - 1);
  g.setFontAlign(0, 0).setFont("Vector", 64).setColor(good ? g.theme.fg : "#888");
  let txt = held ? lastGood.bpm : "--";
  let w = g.stringWidth(txt) / 2;
  g.drawString(txt, cx, R.y + 44);
  g.setFont("6x8", 2).drawString("BPM", cx + w + 24, R.y + 60);
  g.setFont("6x8").setColor(g.theme.fg).drawString(msg, cx, R.y + 92);
};

let drawSample = function(v) {
  peak = Math.max(peak, Math.abs(v));
  if (peak > scale) scale = peak * 1.1; // don't cut off the top of the wave
  let y = E.clip(MID_Y - v * WAVE_H / (2 * scale), WAVE_Y, R.y2);
  g.reset().clearRect(x + 1, WAVE_Y, x + 10, R.y2);
  if (lastY !== undefined) g.setColor("#f00").drawLine(x, lastY, x + 2, y);
  lastY = y;
  x += 2;
  if (x > R.x2) { // new sweep: scale it to fit the last one
    x = R.x;
    lastY = undefined;
    scale = Math.max(peak * 1.1, 8);
    peak = 0;
  }
};

drawReading();
Bangle.on("HRM-raw", h => {
  hr.add(getTime(), h.raw).forEach(drawSample);
  let r = hr.step();
  if (!r) return;
  last = r;
  lastTime = getTime();
  if (r.confidence >= MIN_CONFIDENCE) {
    if (lastGood && lastTime - lastGood.time >= HOLD_TIME) recent = [];
    // the rate changes a little with every beat, so show the median of about 6 sec
    recent.push(r.bpm);
    if (recent.length > 9) recent.shift();
    let sorted = recent.slice().sort((a, b) => a - b);
    lastGood = {bpm: Math.round(sorted[sorted.length >> 1]), time: lastTime};
  }
  drawReading();
});
setInterval(drawReading, 1000); // so old readings are removed even if the sensor stops
Bangle.setHRMPower(1, "hrmcorr");
}
