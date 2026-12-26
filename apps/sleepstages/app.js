/* Sleep Stages: records the night and scores it, all on the watch.

While recording, each 30 s epoch becomes 5 bytes in REC, stored signal by signal:
  0 fidgeting       25*ln(mg), geometric mean of the SDs of wrist acceleration over six 5 s pieces
  1 heart rate      2*(bpm-30)
  2, 3 HR swings    25*ln(0.001 bpm) at 0.008-0.02 and 0.02-0.1 Hz
  4 breathing rate  3*breaths/min
2-4 come from the last 256 s of beats. 0 = couldn't be measured, 255 = no recording. */
const S = require("Storage");
const REC = "sleepstages.rec", RES = "sleepstages.json";
const NSIG = 5, MAXEP = 1920; // 16 h

// ---------------------------------------------------------------- recording
let T0;            // start of the night, s
let nEp;           // epoch being filled
let rows, nRows;   // finished epochs not yet in flash
// 0.65-3.6 Hz linear phase band-pass for 25 Hz, upside down as more blood means less light
const FIR = new Float32Array([85,0,-88,-104,18,257,462,433,127,-192,-66,781,2070,2992,2781,1473,203,573,3359,7451,10023,8102,685,-10076,-19628,-23440,
  -19628,-10076,685,8102,10023,7451,3359,573,203,1473,2781,2992,2070,781,-66,-192,127,433,462,257,18,-104,-88,0,85]);
let ring = new Float32Array(51), rp = 0;
let pend = [], pendT = 0;       // samples that arrived together
let lt = 0, lv = 0, ng = 0;     // last sample, next 25 Hz grid point
let offs = 0, badT = 0;         // LED level steps spoil the next 3 s
let py = 0, pk = 0, pt = 0, pa = 0, pb = 0, pf = 0, up = 0, mn = 0, am = 100;
let lb = 0, ib = new Float32Array(15), tb = new Float32Array(15), bp = 0, pbt = 0;
let hg = new Float32Array(512), hp = 0, ht = 0, lh = 60; // heart rate at 2 Hz
let n = 0, sI = 0;             // this epoch's beats
let ax = new Int16Array(420), ay = new Int16Array(420), az = new Int16Array(420), na = 0;
let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;

// 0.04% to 100x of anything fits a byte, in 4% steps
function lg(x) { return x > 1.05 ? Math.min(250, Math.round(25 * Math.log(x))) : 1; }

// a beat at time t. Its neighbours are needed to judge it, so score the one 7 beats back
function beat(t) {
  "ram";
  let i = t - lb;
  lb = t;
  ib[bp] = i; tb[bp] = t;
  bp = (bp + 1) % 15;
  let c = (bp + 7) % 15;
  i = ib[c]; t = tb[c];
  let m = new Float32Array(ib).sort()[7];
  if (i > 0.4 && i < 1.7 && Math.abs(i - m) < 0.25 * m && t > badT) {
    let h = 60 / i;
    n++; sI += i;
    if (t - ht > 256) ht = t - 256;
    let k = (h - lh) / (t - pbt);
    while (ht < t) {
      hg[hp] = h - k * (t - ht);
      hp = (hp + 1) & 511;
      ht += 0.5;
    }
    lh = h; pbt = t;
  }
}

// one sensor reading: resample to 25 Hz and filter, then a peak is a maximum followed by a big enough fall
function sample(t, v) {
  "ram";
  let dt = t - lt, g = ng * 0.04;
  if (dt > 2 || dt <= 0) { // gap: start again
    ring.fill(v);
    ng = Math.ceil(t * 25);
    g = ng * 0.04;
    up = 0; mn = py = 0;
  }
  while (g <= t) {
    ring[rp] = v - (v - lv) * (t - g) / dt;
    rp = (rp + 1) % 51;
    let y = E.convolve(FIR, ring, rp), a = y < 0 ? -y : y;
    am += ((a < 4 * am ? a : 4 * am) - am) * 0.004;
    if (up) {
      if (y > pk) { pk = y; pt = g; pa = py; pf = 1; }
      else {
        if (pf) { pb = y; pf = 0; }
        if (y < pk - am) {
          up = 0; mn = y;
          beat(pt + 0.02 * (pa - pb) / (pa - 2 * pk + pb));
        }
      }
    } else if (y < mn) mn = y;
    else if (y > mn + am) { up = 1; pk = y; pt = g; pa = py; pf = 1; }
    py = y;
    g = ++ng * 0.04;
  }
  lt = t; lv = v;
}

function onPPG(h) {
  "ram";
  let t = getTime() - T0;
  if (h.vcPPGoffs !== offs) { offs = h.vcPPGoffs; badT = t + 3; }
  // samples from the sensor's FIFO can arrive several at once: space them out backwards
  if (t - pendT > 0.012 || pend.length > 9) {
    let m = pend.length, d = m > 1 ? Math.min(0.041, (pendT - lt) / m) : 0;
    while (m--) sample(pendT - m * d, pend.shift());
  }
  pendT = t;
  if (h.isWearing) pend.push(h.raw);
}

function onAccel(a) {
  "ram";
  let t = getTime() - T0;
  if (t >= nEp * 30 + 30) closeEpoch(Math.floor(t / 30));
  if (na > 419) return;
  // median of 3, as the accelerometer has single sample spikes while the HRM is on
  let x = a.x * 4096, y = a.y * 4096, z = a.z * 4096;
  ax[na] = x > x1 ? (x1 > x2 ? x1 : x < x2 ? x : x2) : x > x2 ? x : x1 < x2 ? x1 : x2;
  ay[na] = y > y1 ? (y1 > y2 ? y1 : y < y2 ? y : y2) : y > y2 ? y : y1 < y2 ? y1 : y2;
  az[na] = z > z1 ? (z1 > z2 ? z1 : z < z2 ? z : z2) : z > z2 ? z : z1 < z2 ? z1 : z2;
  na++;
  x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z;
}

function spread(a, b) { // SD in mg of samples a to b
  let v = 0;
  [ax, ay, az].forEach(q => {
    q = q.subarray(a, b);
    v += E.variance(q, E.sum(q) / (b - a));
  });
  return Math.sqrt(v / (b - a)) / 4.096;
}

// swings in heart rate from FFT bins a to b, in 0.001 bpm
function band(f, a, b) { return Math.sqrt(2 * E.variance(f.subarray(a, b), 0)) * 1000; }

// The watch only keeps the newest sensor sample while JS is busy, so the slow part (the spectrum) is
// done in steps of under 0.1 s with time for samples in between, about 2 s in all
function closeEpoch(next) {
  "ram";
  if (nRows > 9) saveRows(1);
  let r = new Uint8Array(NSIG);
  if (na > 100) {
    let p = 0, w = Math.floor(na / 6);
    for (let i = 0; i < 6; i++) p += Math.log(Math.max(1, spread(i * w, i * w + w)));
    r[0] = lg(Math.exp(p / 6));
  }
  if (n > 9) {
    r[1] = Math.min(250, Math.round(2 * (60 * n / sI - 30)));
    let u = new Float32Array(512);
    u.set(hg.subarray(hp, 512), 0);
    u.set(hg.subarray(0, hp), 512 - hp);
    setTimeout(spectrum, 50, u, nRows);
  }
  r.forEach((v, i) => { rows[i * 10 + nRows] = v; });
  nRows++;
  if (next > nEp + 1) saveRows();
  else if (nRows > 9) setTimeout(saveRows, 5000, 1);
  na = n = sI = 0;
  nEp = next;
}

// signals 2-4 of finished epoch e, from the last 256 s of heart rate. Tapered at both ends, but after
// the FFT, where it's just a mix of neighbouring bins, as that's far less work
function spectrum(u, e) {
  let w = new Float32Array(512), f = new Float32Array(116), k = 31, i = 2;
  let bins = () => {
    "ram";
    for (let j = 0; j < 6; j++, i++) {
      let a = u[i] - (u[i - 1] + u[i + 1]) / 2, b = w[i] - (w[i - 1] + w[i + 1]) / 2;
      f[i] = Math.sqrt(a * a + b * b);
      if (i > k && f[i] > f[k]) k = i;
    }
    setTimeout(i < 116 ? bins : bands, 50);
  };
  let bands = () => {
    [lg(band(f, 2, 6)), lg(band(f, 5, 27)), Math.round(k * 45 / 64)].forEach((v, j) => { rows[20 + j * 10 + e] = v; });
  };
  E.FFT(u, w);
  setTimeout(bins, 50);
}

// done: nEp is still being filled, rather than just finished
function saveRows(done) {
  let e = nEp - nRows + (done ? 0 : 1);
  if (nRows && e + nRows <= MAXEP) for (let i = 0; i < NSIG; i++) S.write(REC, rows.subarray(i * 10, i * 10 + nRows), 8 + i * MAXEP + e);
  nRows = 0;
}

function record(resume) {
  if (resume) {
    let d = nightRows();
    T0 = d.t;
    nEp = Math.floor((getTime() - T0) / 30);
  } else {
    T0 = Math.floor(getTime());
    S.write(REC, new Uint32Array([T0, 0]).buffer, 0, 8 + MAXEP * NSIG);
    nEp = 0;
  }
  nRows = 0;
  rows = new Uint8Array(10 * NSIG);
  let oldOpts = Bangle.getOptions();
  Bangle.setOptions({ wakeOnTwist: false, wakeOnTouch: false, wakeOnDoubleTap: false, wakeOnFaceUp: false });
  Bangle.setPollInterval(80);  // also stops the accelerometer slowing down when still
  Bangle.setLCDBrightness(0);
  Bangle.setHRMPower(1, "sleepstages");
  Bangle.on("HRM-raw", onPPG);
  Bangle.on("accel", onAccel);
  let restore = () => { // also runs if an alarm or a long button press loads something else
    saveRows(1);
    Bangle.setHRMPower(0, "sleepstages");
    Bangle.setOptions(oldOpts);
    let b = (S.readJSON("setting.json", 1) || {}).brightness;
    Bangle.setLCDBrightness(b === undefined ? 1 : b);
  };
  E.on("kill", restore);
  let clock;
  let draw = () => {
    if (clock) clearTimeout(clock);
    clock = setTimeout(draw, 60000 - Date.now() % 60000);
    let r = Bangle.appRect, x = r.x + r.w / 2;
    g.reset().clearRect(r).setFontAlign(0, 0);
    g.setFont("Vector", 50).drawString(time(getTime()), x, r.y + 48);
    g.setFont("6x15").drawString("Recording since " + time(T0), x, r.y + 92);
    g.drawString("Press the button to finish", x, r.y + 132);
  };
  let show = () => {
    draw();
    Bangle.setUI({ mode: "custom", btn: ask });
  };
  let finish = () => {
    clearTimeout(clock);
    Bangle.removeListener("HRM-raw", onPPG);
    Bangle.removeListener("accel", onAccel);
    Bangle.removeListener("charging", onCharge);
    E.removeListener("kill", restore);
    restore();
    analyse();
  };
  let onCharge = c => { if (c) finish(); };
  let ask = () => {
    clearTimeout(clock);
    clock = setTimeout(show, 15000);
    E.showPrompt("Finish the night?").then(yes => {
      clearTimeout(clock);
      if (yes) finish(); else show();
    });
  };
  Bangle.on("charging", onCharge);
  show();
}

// ---------------------------------------------------------------- scoring
function nightRows() {
  let b = S.readArrayBuffer(REC);
  if (!b) return;
  let d = new Uint8Array(b, 8), n = MAXEP;
  while (n && d[n - 1] == 255) n--;
  return { t: new Uint32Array(b, 0, 1)[0], n: n, d: d };
}

// one signal for the whole night, 0 where nothing was recorded. lag: how many epochs late it is
function column(r, c, lag) {
  let a = new Uint8Array(r.n);
  E.mapInPlace(r.d.subarray(c * MAXEP + lag, c * MAXEP + r.n), a, new Uint8Array(256).map((v, i) => i % 255));
  return a;
}

// 1 where a byte was measured, 0 where not
function measured(v) {
  let o = new Uint8Array(v.length);
  E.mapInPlace(v, o, new Uint8Array(256).fill(1, 1));
  return o;
}

// the middle one of the measured bytes
function median(v) {
  "ram";
  let h = new Uint16Array(256), m = 0;
  v.forEach(x => { h[x]++; });
  h[0] = 0;
  let k = E.sum(h) >> 1;
  while (k >= 0 && m < 255) k -= h[++m];
  return m;
}

// The rules, tuned on lab-scored nights: see the README
const RESTLESS = 4; // awake: fidgeting over this. It's saved as 25*ln(x), so 17% more than the watch lying still
const CUT = 0.45;   // deep and REM: how many SDs from the night's average
const LEAST = 6;    // epochs a stage has to last

// running average: each value moves it 1/m of the way, so it covers about the last m. Skips NaN (not measured).
// both: then the same from the end, to cover what's after too
function average(x, m, both) {
  "ram";
  let a = 0, y = x.map(v => isNaN(v) ? a : a += (v - a) / m), i = y.length;
  if (both) while (i--) y[i] = a += (y[i] - a) / m;
  return y;
}

// how many SDs each byte is from their average
function normalize(v) {
  "ram";
  let o = new Float32Array(v.length), n = E.sum(measured(v)), m = E.sum(v) / n, s = Math.sqrt(E.variance(v, 0) / n - m * m) || 1;
  E.mapInPlace(v, o, new Float32Array(256).map((x, i) => i ? (i - m) / s : NaN));
  return o;
}

// fidgeting above the night's usual, over the 4 min or so around each epoch
function restless(r) {
  let a = column(r, 0, 0), q = median(a);
  return average(new Float32Array(a).map(v => Math.max(0, v - q)), 8, 1);
}

// for each epoch from on to off, over 8 min or so: size of the slow swings, and the REM score
function stageScores(r, on, off) {
  "ram";
  // the spectrum covers the last 256 s, so its middle is about 4 epochs back
  let signal = c => column(r, c, 4).subarray(on, off);
  let slow = normalize(signal(2)), fast = normalize(signal(3)), br = signal(4);
  let change = normalize(br.map((v, i) => i > 1 && v && br[i - 2] ? 1 + Math.min(5, Math.abs(v - br[i - 2])) : 0));
  return [average(slow, 16), average(slow.map((v, i) => v - fast[i] / 2 + (change[i] || 0)), 16, 1)];
}

// light / deep / REM (0, 1, 2) for each epoch from on to off
function stages(r, on, off) {
  "ram";
  let s = stageScores(r, on, off), rem = s[1], n = off - on, from = 0, last = 0;
  let st = new Uint8Array(n);
  s[0].forEach((v, i) => { st[i] = v < -CUT ? 1 : rem[i] > CUT ? 2 : 0; });
  // a minute or two on its own is wrong as often as right, so it joins the stage before
  for (let i = 1; i <= n; i++) if (i == n || st[i] != st[from]) {
    if (i - from < LEAST) st.fill(last, from, i);
    last = st[from];
    from = i;
  }
  return st;
}

// 0 awake, 1 light, 2 deep, 3 REM for each epoch from falling asleep to the last waking
function score(r) {
  "ram";
  let n = r.n, move = restless(r), hr = column(r, 1, 0), up = new Uint8Array(n), on, off, i, run = 0;
  // 5 min without a pulse is a watch that's not being worn
  for (i = 0; i < n; i++) {
    up[i] = move[i] > RESTLESS;
    run = hr[i] ? 0 : run + 1;
    if (run == 10) up.fill(1, i - 9, i);
    if (run >= 10) up[i] = 1;
  }
  // asleep = 20 min without waking, at both ends
  for (i = run = 0; i < n; i++) {
    run = up[i] ? 0 : run + 1;
    if (run == 40 && on === undefined) on = i - 39;
    if (run >= 40) off = i + 1;
  }
  if (on === undefined) return;
  let st = stages(r, on, off), out = st.map((v, k) => up[on + k] ? 0 : 1 + v);
  return { on: on, off: off, st: out };
}

function analyse() {
  E.showMessage("Working it out.\nThis can take\na minute.", "Sleep Stages");
  setTimeout(() => {
    let r = nightRows(), s = score(r);
    if (!s) return E.showAlert("No sleep found in this recording").then(menu);
    // shorten to [stage + 4*epochs, ...]
    let h = [], m = [0, 0, 0, 0], last;
    s.st.forEach(v => {
      m[v] += 0.5;
      if (v === last) h[h.length - 1] += 4; else h.push(v + 4);
      last = v;
    });
    let hr = column(r, 1, 0).subarray(s.on, s.off), avg = E.sum(hr) / E.sum(measured(hr)) / 2 + 30;
    let N = S.readJSON(RES, 1) || [];
    N = N.filter(x => x.rec != r.t);
    N.push({ rec: r.t, t: r.t + s.on * 30, m: m, hr: Math.round(avg), h: h });
    N = N.slice(-30);
    S.writeJSON(RES, N);
    showNight(N.length - 1);
  }, 50);
}

// ---------------------------------------------------------------- screens
function time(t) { return require("locale").time(new Date(t * 1000), 1); }
function hm(m) { m = Math.round(m); return Math.floor(m / 60) + "h " + ("0" + m % 60).substr(-2) + "m"; }
function sleepMin(n) { return n.m[1] + n.m[2] + n.m[3]; }
function day(n) { // named after the morning
  let d = new Date((n.t + 30 * E.sum(n.h.map(v => v >> 2))) * 1000);
  return require("locale").dow(d, 1) + " " + d.getDate() + " " + require("locale").month(d, 1);
}

// the median over the nights before this one, once there are 3
function usual(N, i, f) {
  if (i > 2) return N.slice(0, i).map(f).sort((a, b) => a - b)[i >> 1];
}

function showNight(i) {
  E.showMenu();
  let N = S.readJSON(RES, 1), n = N[i], r = Bangle.appRect, y = r.y, len = E.sum(n.h.map(v => v >> 2));
  // awake, light, deep, REM: colour and height in the chart
  const COL = ["#f00", "#0ff", "#00f", "#f0f"], ROWY = [0, 2, 3, 1], NAME = ["Awake", "Light", "Deep", "REM"];
  g.reset().clearRect(r);
  g.setFont("6x15").setFontAlign(-1, -1).drawString(day(n), 4, y + 2);
  g.setFontAlign(1, -1).drawString(time(n.t) + " - " + time(n.t + len * 30), 172, y + 2);
  g.setFont("Vector", 22).setFontAlign(0, -1).drawString(hm(sleepMin(n)) + " asleep", 88, y + 19);
  let len0 = usual(N, i, sleepMin), hr0 = usual(N, i, n => n.hr);
  g.setFont("6x15");
  if (len0) g.drawString("usually " + hm(len0), 88, y + 42);
  let x = 0, py;
  n.h.forEach(v => {
    let w = v >> 2, s = v & 3, a = 4 + Math.round(x * 168 / len), b = 4 + Math.round((x + w) * 168 / len), t = y + 64 + ROWY[s] * 11;
    x += w;
    g.setColor(COL[s]).fillRect(a, t, Math.max(a, b - 1), t + 10);
    if (py !== undefined) g.setColor(g.theme.fg).drawLine(a, Math.min(t, py) + 10, a, Math.max(t, py));
    py = t;
  });
  // names only: one night's minutes of each aren't good enough to show (see the README)
  x = 4;
  g.setFontAlign(-1, -1);
  [1, 2, 3, 0].forEach(s => {
    g.setColor(COL[s]).fillRect(x, y + 117, x + 6, y + 123).setColor(g.theme.fg).drawString(NAME[s], x + 9, y + 113);
    x += 17 + g.stringWidth(NAME[s]);
  });
  g.drawString("Heart rate " + n.hr + (hr0 ? ", usually " + hr0 : ""), 4, y + 133);
  Bangle.setUI({
    mode: "custom", back: menu,
    swipe: d => { if (d && N[i - d]) showNight(i - d); }
  });
}

function menu() {
  let N = S.readJSON(RES, 1) || [], r = nightRows(), m = { "": { title: "Sleep Stages", back: () => load() } };
  // a recording that something else (an alarm, a flat battery) stopped
  if (r && r.n && !N.some(x => x.rec == r.t)) {
    m["Finish " + time(r.t) + " night"] = analyse;
    if (getTime() < r.t + (MAXEP - 60) * 30) m["Carry on recording"] = () => record(1);
  }
  m["Start recording"] = () => record();
  // not a for loop: Espruino gives all its functions the same i
  N.map((n, i) => i).reverse().forEach(i => { m[day(N[i]) + ": " + hm(sleepMin(N[i]))] = () => showNight(i); });
  E.showMenu(m);
}

Bangle.loadWidgets();
Bangle.drawWidgets();
menu();
