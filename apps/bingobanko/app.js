// BingoBanko Opråber (BingoBanko Caller) på Bangle.js 2.
// Tast den 6-cifrede kode fra play.motiinno.com, så kommer de råbte tal på uret med vibration.
// Uret henter ur.json gennem telefonen med Bangle.http, som kun findes, når uret er parret med
// "Bangle.js Gadgetbridge" på Android med internetadgang slået til. iPhone kan ikke (ingen net til uret).
var RELAY = "https://play.motiinno.com";
var W = g.getWidth(), H = g.getHeight();
var GOLD = "#ff0", INK = "#000", NAVY = "#003", ONYX = "#000", MUTED = "#aaa";

var S = require("Storage").readJSON("bingobanko.json", 1) || {};
var code = /^[1-9][0-9]{5}$/.test(S.code || "") ? S.code : "";
var vibrate = S.vib !== false;
var loc = require("locale");
var lang = (loc.lang || loc.name || "en").split("_")[0].toLowerCase();
var T = (require("Storage").readJSON("bingobanko.sprog.json", 1) || {});
T = T[lang] || T.en || {};
function t(k, d) { return (T[k] || d).replace("\u2026", "..."); }

var view = code ? "live" : "code";
var typed = "";
var status = "connecting", game = "dk90", called = [], seq = -1, count = -1;
var useLive = false, timer, busy = false, shoutUntil = 0, shoutText = "BANKO!";

function save() { require("Storage").writeJSON("bingobanko.json", { code: code, vib: vibrate }); }
function label(n) { return game == "bingo75" ? "BINGO"[Math.min(4, Math.floor((n - 1) / 15))] + " " + n : "" + n; }

// ---------- kodeskærm: tastatur 1-9, ←, 0, OK ----------
var KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "<", "0", "OK"];
function drawCode() {
  g.reset().setBgColor(NAVY).clear();
  g.setColor(GOLD).setFont("Vector", 16).setFontAlign(0, -1).drawString(t("enter_code", "Enter the code"), W / 2, 2);
  var s = "";
  for (var i = 0; i < 6; i++) s += (i < typed.length ? typed[i] : "_") + (i == 2 ? "  " : " ");
  g.setFont("Vector", 22).drawString(s.trim(), W / 2, 24);
  var kw = W / 3, kh = (H - 54) / 4;
  for (var k = 0; k < 12; k++) {
    var x = (k % 3) * kw, y = 54 + Math.floor(k / 3) * kh;
    g.setColor(KEYS[k] == "OK" ? GOLD : "#111").fillRect(x + 2, y + 2, x + kw - 2, y + kh - 2);
    g.setColor(KEYS[k] == "OK" ? INK : GOLD).setFont("Vector", 20).setFontAlign(0, 0)
      .drawString(KEYS[k], x + kw / 2, y + kh / 2 + 1);
  }
}
function codeTouch(x, y) {
  if (y < 54) return;
  var k = KEYS[Math.floor(x / (W / 3)) + 3 * Math.min(3, Math.floor((y - 54) / ((H - 54) / 4)))];
  if (k == "<") typed = typed.slice(0, -1);
  else if (k == "OK") { if (typed.length == 6 && typed[0] != "0") { code = typed; save(); start(); return; } }
  else if (typed.length < 6) typed += k;
  Bangle.buzz(20);
  drawCode();
}

// ---------- liveside ----------
function drawBall(x, y, r, txt, big) {
  g.setColor("#a60").fillCircle(x, y, r);
  g.setColor(GOLD).fillCircle(x - 2, y - 2, r - 3);
  g.setColor("#fff").fillCircle(x - r / 2.4, y - r / 2.4, r / 6);
  g.setColor(INK).setFont("Vector", big).setFontAlign(0, 0).drawString(txt, x, y + 2);
}
function drawLive() {
  g.reset().setBgColor(NAVY).clear();
  if (Date.now() < shoutUntil) {
    for (var i = 0; i < 12; i++) {
      var a = i * Math.PI / 6 + Date.now() / 900;
      g.setColor("#a60").fillPoly([W / 2, H / 2, W / 2 + 130 * Math.cos(a - .12), H / 2 + 130 * Math.sin(a - .12),
        W / 2 + 130 * Math.cos(a + .12), H / 2 + 130 * Math.sin(a + .12)]);
    }
    // Sort felt bag teksten, ellers drukner den i strålerne.
    g.setColor(INK).fillRect(0, H / 2 - 24, W, H / 2 + 24);
    g.setColor(GOLD).setFont("Vector", shoutText.length > 7 ? 26 : 36).setFontAlign(0, 0).drawString(shoutText, W / 2, H / 2 + 2);
    return;
  }
  var max = game == "bingo75" ? 75 : 90;
  var cx = W / 2, cy = 78, r = 44;
  var msg = status == "nonet" ? t("no_network", "No internet") : status == "unknown" ? t("unknown_code", "Unknown code")
    : status == "wait" ? t("waiting", "Waiting for the caller") : status == "connecting" ? t("connecting", "Connecting...")
    : called.length ? t("of_max", "%d of %d").replace("%d", called.length).replace("%d", max) : t("no_numbers", "No numbers yet");
  if (!Bangle.http) msg = "Gadgetbridge";
  g.setColor(status == "ok" ? MUTED : "#fff").setFont("Vector", 14).setFontAlign(0, -1).drawString(msg, W / 2, 2);
  // Guldring for hvor langt spillet er.
  g.setColor("#333").drawCircle(cx, cy, r + 6);
  var n = Math.round(60 * called.length / max);
  g.setColor(GOLD);
  for (var j = 0; j < n; j++) {
    var b = -Math.PI / 2 + j * Math.PI / 30;
    g.fillCircle(cx + (r + 6) * Math.cos(b), cy + (r + 6) * Math.sin(b), 2);
  }
  drawBall(cx, cy, r, called.length ? label(called[called.length - 1]) : "", game == "bingo75" ? 30 : 44);
  // Forrige fire i onyx-kugler.
  var prev = called.slice(-5, -1).reverse();
  for (var p = 0; p < prev.length; p++) {
    var px = W / 2 + (p - (prev.length - 1) / 2) * 40, py = 150;
    g.setColor(ONYX).fillCircle(px, py, 17).setColor(GOLD).drawCircle(px, py, 17);
    g.setFont("Vector", 16).setFontAlign(0, 0).drawString(prev[p], px, py + 1);
  }
  if (!prev.length) g.setColor(MUTED).setFont("Vector", 13).setFontAlign(0, 0)
    .drawString(vibrate ? t("vibration_on", "Vibration: on") : t("vibration_off", "Vibration: off"), W / 2, 150);
}
function drawAll() {
  g.reset().setBgColor(NAVY).clear();
  var max = game == "bingo75" ? 75 : 90, cols = game == "bingo75" ? 15 : 10;
  var cw = W / cols, ch = (H - 18) / (max / cols);
  g.setColor(GOLD).setFont("Vector", 13).setFontAlign(0, -1).drawString(t("all_numbers", "All numbers"), W / 2, 2);
  for (var k = 1; k <= max; k++) {
    var i = k - 1, col = game == "bingo75" ? Math.floor(i / 15) * 3 + Math.floor((i % 15) / 5) : i % 10;
    var row = game == "bingo75" ? i % 5 : Math.floor(i / 10), x = col * cw, y = 18 + row * ch;
    var hit = called.indexOf(k) >= 0;
    if (hit) g.setColor(GOLD).fillRect(x + 1, y + 1, x + cw - 1, y + ch - 1);
    g.setColor(hit ? INK : MUTED).setFont("6x8").setFontAlign(0, 0).drawString(k, x + cw / 2, y + ch / 2);
  }
}
function draw() { if (view == "code") drawCode(); else if (view == "all") drawAll(); else drawLive(); }

// ---------- hentning ----------
function get(url) {
  return Bangle.http(url, { timeout: 8000 }).then(function (d) { return JSON.parse(d.resp); });
}
function got(d) {
  var n = (d.n || []).map(Number).filter(function (v) { return v > 0; });
  var newShout = seq >= 0 && d.q > seq, newNum = count >= 0 && n.length > count;
  status = d.s; game = d.g || "dk90"; called = n; seq = d.q || 0; count = n.length;
  if (newShout) {
    shoutText = d.t || "BANKO!"; shoutUntil = Date.now() + 8000;
    if (vibrate) Bangle.buzz(1500);
    var anim = setInterval(function () { if (Date.now() > shoutUntil) clearInterval(anim); if (view == "live") draw(); }, 200);
  } else if (newNum && vibrate) Bangle.buzz(200);
  if (view != "code") draw();
}
function poll() {
  if (busy || !code || !Bangle.http) return;
  busy = true;
  var c = code;
  get(RELAY + "/r/" + c + "/" + (useLive ? "live.json" : "ur.json") + "?t=" + Date.now()).then(function (j) {
    busy = false;
    if (c != code) return;
    if (useLive) {
      var st = j.state || {}, q = 0, tx = "";
      (j.events || []).forEach(function (e) { if (e.ev && e.ev.type == "shout") { q = +e.seq; tx = e.ev.text; } });
      got({ s: j.alive === 0 ? "wait" : "ok", g: st.gameType, n: st.called, q: q, t: tx });
    } else {
      got({ s: j.alive === 0 ? "wait" : "ok", g: j.game, n: j.called, q: j.shout ? +j.shout.seq : 0,
        t: j.shout ? j.shout.text : "" });
    }
  }).catch(function (e) {
    busy = false;
    // Gadgetbridge giver ingen statuskode: et svar, der ikke er JSON (404-side), = ur.json findes ikke endnu.
    if (!useLive && ("" + e).indexOf("JSON") >= 0) { useLive = true; return; }
    status = "nonet";
    if (view == "live") draw();
  });
}
function start() {
  view = "live"; status = "connecting"; called = []; seq = -1; count = -1; useLive = false;
  if (timer) clearInterval(timer);
  timer = setInterval(poll, 3000);
  poll();
  draw();
}

// Tryk: kodeskærm = tastatur. Liveside: tryk = alle tal, tryk igen = tilbage. Knappen: vibration til/fra.
// Hold knappen 2 s på livesiden = skift kode.
Bangle.on("touch", function (b, xy) {
  if (view == "code") return codeTouch(xy.x, xy.y);
  if (Date.now() < shoutUntil) { shoutUntil = 0; return draw(); }
  view = view == "live" ? "all" : "live";
  draw();
});
setWatch(function (e) {
  if (view == "code") return load();
  if (e.time - e.lastTime > 1.5) {
    code = ""; typed = ""; save(); view = "code"; if (timer) clearInterval(timer); return draw();
  }
  vibrate = !vibrate; save(); Bangle.buzz(80); view = "live"; draw();
}, BTN1, { repeat: true, edge: "falling" });

if (code) start(); else draw();
