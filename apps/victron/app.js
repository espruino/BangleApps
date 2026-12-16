var lib = require("victron");
var settings = require("Storage").readJSON("victron.json", 1) || {};
var DECODE_INTERVAL = 5; // seconds - each decode takes ~0.35s of CPU
var STALE = 60; // seconds before a reading is shown as old

// What to show for each record type: [field, label, unit, decimals]
var FIELDS = {
  solar: [["pvPower", "Solar", "W", 0], ["batteryVoltage", "Battery", "V", 2],
    ["batteryCurrent", "Charge", "A", 1], ["yieldToday", "Today", "kWh", 2]],
  battery: [["soc", "Charge", "%", 0], ["batteryVoltage", "Battery", "V", 2],
    ["batteryCurrent", "Current", "A", 1], ["ttg", "Time left", "ttg"]],
  inverter: [["acApparentPower", "AC out", "VA", 0], ["acVoltage", "AC", "V", 0],
    ["acCurrent", "AC", "A", 1], ["batteryVoltage", "Battery", "V", 2]],
  dcdc: [["inputVoltage", "In", "V", 2], ["outputVoltage", "Out", "V", 2]],
  lithium: [["batteryVoltage", "Battery", "V", 2], ["batteryTemp", "Temp", "C", 0],
    ["cellMin", "Cell min", "V", 2], ["cellMax", "Cell max", "V", 2]],
  inverterrs: [["acOutPower", "AC out", "W", 0], ["pvPower", "Solar", "W", 0],
    ["batteryVoltage", "Battery", "V", 2], ["batteryCurrent", "Current", "A", 1]],
  gx: [["soc", "Charge", "%", 0], ["pvPower", "Solar", "W", 0],
    ["batteryPower", "Battery", "W", 0], ["batteryVoltage", "Battery", "V", 2]],
  accharger: [["batteryCurrent", "Charge", "A", 1], ["batteryVoltage", "Battery", "V", 2],
    ["acCurrent", "AC in", "A", 1], ["temperature", "Temp", "C", 0]],
  protect: [["inputVoltage", "In", "V", 2], ["outputVoltage", "Out", "V", 2]],
  bms: [["soc", "Charge", "%", 0], ["batteryVoltage", "Battery", "V", 2],
    ["batteryCurrent", "Current", "A", 1], ["ttg", "Time left", "ttg"]],
  multirs: [["acInPower", "Grid", "W", 0], ["acOutPower", "Load", "W", 0],
    ["pvPower", "Solar", "W", 0], ["batteryVoltage", "Battery", "V", 2]],
  vebus: [["soc", "Charge", "%", 0], ["acInPower", "Grid", "W", 0],
    ["acOutPower", "Load", "W", 0], ["batteryVoltage", "Battery", "V", 2]],
  dcmeter: [["power", "Power", "W", 0], ["batteryVoltage", "Battery", "V", 2],
    ["batteryCurrent", "Current", "A", 1], ["temperature", "Temp", "C", 0]],
  orionxs: [["outputCurrent", "Out", "A", 1], ["outputVoltage", "Out", "V", 2],
    ["inputCurrent", "In", "A", 1], ["inputVoltage", "In", "V", 2]],
  overview: [["soc", "Charge", "%", 0], ["solar", "Solar", "W", 0],
    ["grid", "Grid", "W", 0], ["load", "Load", "W", 0]]
};

var devices = (settings.devices || []).map(function(d) {
  return {mac: d.mac.toLowerCase(), key: d.key.toLowerCase(), name: d.name || d.mac};
});
// The overview card merges readings, so only show it for more than one device
var overview = devices.length > 1 ? {name: "Overview", type: "overview"} : undefined;
var cards = overview ? [overview].concat(devices) : devices;
var scroller;

function format(v, f) {
  if (f[2] == "ttg") return v >= 1440 ? Math.round(v / 1440) + "d" :
    Math.floor(v / 60) + ":" + ("0" + (v % 60)).substr(-2);
  if (f[2] == "W" && Math.abs(v) >= 10000) return (v / 1000).toFixed(1) + "kW";
  return v.toFixed(f[3]) + f[2];
}

function status(c) {
  if (c.error) return c.error;
  if (!c.data) return c.type == "overview" ? "" : "Waiting...";
  var d = c.data, s = d.state !== undefined ? lib.STATES[d.state] || "State " + d.state : "";
  if (d.error) s = "Error " + d.error;
  else if (d.alarm) s = c.type == "vebus" && d.alarm == 1 ? "Warning" : "Alarm";
  var age = Math.round(getTime() - c.time);
  if (age >= STALE) s = (age < 3600 ? Math.round(age / 60) + "m" : Math.round(age / 3600) + "h") + " old";
  return s;
}

function drawCard(idx, r) {
  var c = cards[idx], fields = FIELDS[c.type] || [], titleH = 18,
    cw = r.w / 2, ch = (r.h - titleH) / 2;
  // no g.reset() here - it would remove the scroller's clip rectangle
  g.setBgColor(g.theme.bg).clearRect(r.x, r.y, r.x + r.w - 1, r.y + r.h - 1);
  g.setColor(g.theme.bg2).fillRect(r.x, r.y, r.x + r.w - 1, r.y + titleH - 2);
  g.setColor(g.theme.fg2).setFont("6x15").setFontAlign(-1, 0).drawString(c.name, r.x + 3, r.y + titleH / 2);
  var st = status(c);
  if (c.error) g.setColor("#f00");
  g.setFont("6x8").setFontAlign(1, 0).drawString(st, r.x + r.w - 3, r.y + titleH / 2);
  if (!c.data) return;
  var old = getTime() - c.time >= STALE, size = Math.min(ch - 10, 40);
  // use one font size for the whole card, small enough for the widest value
  fields.forEach(function(f) {
    var v = c.data[f[0]];
    if (v === undefined) return;
    g.setFont("Vector", size);
    while (size > 10 && g.stringWidth(format(v, f)) > cw - 4) g.setFont("Vector", size -= 2);
  });
  fields.forEach(function(f, i) {
    var v = c.data[f[0]];
    if (v === undefined) return;
    var x = r.x + (i % 2) * cw + cw / 2, y = r.y + titleH + (i >> 1) * ch, s = format(v, f);
    g.setColor(g.theme.fg).setFont("6x8").setFontAlign(0, -1).drawString(f[1], x, y + 1);
    g.setFont("Vector", size);
    if (old) g.setColor(g.theme.fg2);
    g.setFontAlign(0, 0).drawString(s, x, y + 9 + (ch - 9) / 2);
  });
}

function sum(list) {
  if (list.length) return list.reduce(function(a, b) { return a + b; }, 0);
}

function updateOverview() {
  var o = {}, solar = [], grid = [], load = [], soc, t = 0;
  devices.forEach(function(c) {
    var d = c.data;
    if (!d || getTime() - c.time >= STALE) return;
    t = Math.max(t, c.time);
    if (d.soc !== undefined && soc === undefined) soc = d.soc;
    if (c.type != "gx" && d.pvPower !== undefined) solar.push(d.pvPower);
    if (d.acInPower !== undefined) grid.push(d.acInPower);
    if (d.acOutPower !== undefined) load.push(d.acOutPower);
  });
  // A GX reports the system's total solar, so only use it if nothing else does
  devices.forEach(function(c) {
    if (c.type == "gx" && c.data && getTime() - c.time < STALE && !solar.length && c.data.pvPower !== undefined)
      solar.push(c.data.pvPower);
  });
  o.soc = soc; o.solar = sum(solar); o.grid = sum(grid); o.load = sum(load);
  overview.data = t ? o : undefined;
  overview.time = t;
}

function redraw(c) {
  if (!scroller) return;
  scroller.drawItem(cards.indexOf(c));
  if (overview && c != overview) {
    updateOverview();
    scroller.drawItem(0);
  }
}

function onAdvert(adv) {
  var mac = adv.id.substr(0, 17), c;
  for (var i = 0; i < devices.length; i++) if (devices[i].mac == mac) c = devices[i];
  if (!c || !adv.manufacturerData) return;
  var m = new Uint8Array(adv.manufacturerData), nonce = m[5] | (m[6] << 8), now = getTime();
  if (nonce === c.nonce || now - (c.decoded || 0) < DECODE_INTERVAL) return;
  c.nonce = nonce;
  c.decoded = now;
  var r = lib.decode(m, c.key);
  if (!r) return;
  c.type = r.type;
  if (r.error == "key") c.error = "Wrong key";
  else if (!r.data) c.error = "Unknown type " + r.type;
  else {
    c.error = undefined;
    var d = r.data;
    if (c.type == "lithium") {
      var cells = [1, 2, 3, 4, 5, 6, 7, 8].map(function(n) { return d["cell" + n]; })
        .filter(function(v) { return v !== undefined; });
      if (cells.length) {
        d.cellMin = Math.min.apply(null, cells);
        d.cellMax = Math.max.apply(null, cells);
      }
    }
    if (c.type == "dcmeter" && d.batteryVoltage !== undefined && d.batteryCurrent !== undefined)
      d.power = d.batteryVoltage * d.batteryCurrent;
    c.data = d;
    c.time = now;
  }
  redraw(c);
}

Bangle.loadWidgets();
Bangle.drawWidgets();
if (!devices.length) {
  E.showPrompt("No devices set up.\nAdd them in the\nApp Loader:\nVictron > settings", {
    title: "Victron", buttons: {"Exit": true}
  }).then(function() { load(); });
} else {
  var R = Bangle.appRect;
  scroller = E.showScroller({
    h: cards.length == 1 ? R.h : Math.floor(R.h / 2),
    c: cards.length,
    draw: drawCard,
    back: load
  });
  NRF.setScan(onAdvert, {filters: [{manufacturerData: {0x02E1: {}}}]});
  // keep the "old" markers up to date
  setInterval(function() {
    if (overview) updateOverview();
    scroller.draw();
  }, 30000);
}
