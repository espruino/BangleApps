/* Heart rate from raw samples: finds the time shift at which the signal best
matches itself (autocorrelation).

It works in small steps, because Bangle.js 1 drops raw samples if JS is busy for
more than one sample period (20ms). */
const RATE = 25; // samples/sec stored
const LEN = 150; // samples analysed (6 sec)
const MIN_LAG = 7; // 214 bpm
const MAX_LAG = 38; // 39 bpm
const MIN_LEVEL = 2; // RMS below this means there is no signal
const PART = LEN / 3; // the signal must be present in each part of this size

/* Returns {add, step}
 add(time, raw) - store a raw sample taken at 'time' seconds.
   Returns the new samples, with the baseline removed
 step() - do a small part of the analysis. When a pass is finished it returns
   {bpm, confidence (0..100), signal}. 'signal' is false if the sensor gives no
   signal. confidence is 0 if no heart rate could be found
*/
exports.create = function() {
  let ring = new Int16Array(LEN), pos = 0, count = 0;
  let slot, sum = 0, n = 0, last = 0, base;
  let win, lag, corr;

  function store(v) {
    if (base === undefined) base = v;
    base += (v - base) / RATE;
    let y = Math.round((v - base) * 8); // x8 keeps some precision in the Int16Array
    ring[pos] = E.clip(y, -32767, 32767);
    pos = (pos + 1) % LEN;
    if (count < LEN) count++;
    return y / 8;
  }

  function result(bpm, confidence, signal) {
    return {bpm: bpm, confidence: Math.round(E.clip(confidence, 0, 1) * 100), signal: signal};
  }

  // Take a copy of the samples to work on. Returns a result if they can't be used
  function start() {
    // copy the ring buffer so the oldest sample is first
    win = new Int16Array(LEN);
    win.set(new Int16Array(ring.buffer, pos * 2, LEN - pos), 0);
    if (pos) win.set(new Int16Array(ring.buffer, 0, pos), LEN - pos);
    // a steady offset would match itself at any shift
    let mean = Math.round(E.sum(win) / LEN);
    win = win.map(v => v - mean);
    // one knock can look like a beat, so check the signal is there all the time
    let parts = [0, 1, 2].map(i => E.variance(new Int16Array(win.buffer, i * PART * 2, PART), 0));
    let max = Math.max.apply(null, parts), min = Math.min.apply(null, parts);
    if (min < PART * MIN_LEVEL * MIN_LEVEL * 64) return result(0, 0, false);
    if (max > E.sum(parts) * 0.65) return result(0, 0, true);
    corr = new Float32Array(MAX_LAG + 2);
    lag = MIN_LAG - 1;
  }

  function finish() {
    let peaks = [], best = 0, low = 1;
    for (let i = MIN_LAG; i <= MAX_LAG; i++) {
      let a = corr[i - 1], b = corr[i], c = corr[i + 1];
      low = Math.min(low, a);
      // a real beat matches much better than the shifts before it
      if (b <= a || b < c || b < low + 0.3) continue;
      // fit a curve to the peak to get between samples
      let d = (a - c) / (2 * (a - 2 * b + c));
      let p = {lag: i + d, corr: b - (a - c) * d / 4};
      best = Math.max(best, p.corr);
      peaks.push(p);
    }
    if (!best) return result(0, 0, true);
    // 2 beats match as well as 1, so use the shortest shift that is as good
    let p = peaks.find(p => p.corr > best * 0.94);
    // A shorter one that is nearly as good is either a fast heart rate that falls
    // between samples, or a second bump in each beat. We can't tell, so don't guess
    let q = peaks.find(p => p.corr > best * 0.8);
    return result(60 * RATE / p.lag, q !== p && q.lag < 12 ? 0 : p.corr, true);
  }

  return {
    add: function(time, raw) {
      let s = Math.floor(time * RATE), out = [];
      if (slot === undefined) {
        slot = s;
        last = raw;
      }
      if (s !== slot && n) {
        let v = sum / n, gap = s - slot;
        if (gap < 0 || gap > RATE) { // clock changed, or a long pause: start again
          count = 0;
          win = undefined;
          gap = 1;
        }
        // fill in any samples that were missed
        for (let i = 1; i <= gap; i++) out.push(store(last + (v - last) * i / gap));
        last = v;
        slot = s;
        sum = n = 0;
      }
      sum += raw;
      n++;
      return out;
    },
    step: function() {
      if (count < LEN) return;
      if (!win) {
        let r = start();
        if (r) {
          win = undefined;
          count = LEN - RATE; // try again in 1 sec
        }
        return r;
      }
      let a = new Int16Array(win.buffer, 0, LEN - lag);
      let b = new Int16Array(win.buffer, lag * 2, LEN - lag);
      corr[lag] = E.convolve(a, b, 0) / Math.sqrt(E.variance(a, 0) * E.variance(b, 0) + 1);
      if (++lag < MAX_LAG + 2) return;
      win = undefined;
      return finish();
    }
  };
};
