// Copyright (c) 2026 Norulab. SPDX-License-Identifier: MIT
(function () {
  var store = require("Storage");
  var settings = store.readJSON("nmeridien.json", 1) || {};
  var offset = settings.offset || 0;
  var use12 = (store.readJSON("setting.json", 1) || {})["12hour"];
  var timer;

  function pad(n) { return ("0" + n).slice(-2); }

  function clockLabel(h, m) {
    return (use12 ? String(h % 12 || 12) : pad(h)) + ":" + pad(m);
  }

  function draw() {
    var now = new Date();
    var utc = now.getTime() / 60000;
    var remote = Math.floor(utc + offset);
    var localDate = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
    var localDay = Math.floor(Date.parse(localDate + "T00:00:00Z") / 86400000);
    var dayDelta = Math.floor(remote / 1440) - localDay;
    var minutes = ((remote % 1440) + 1440) % 1440;
    var secondHour = Math.floor(minutes / 60);
    var rect = Bangle.appRect;
    var width = rect.w, center = rect.x + width / 2;
    var top = rect.y, height = rect.h;
    var ink = "#FFFFFF", sea = "#00FFFF";
    g.reset().setBgColor("#000000").clearRect(rect.x, top, rect.x2, rect.y2);
    g.setFontAlign(0, 0).setColor(sea).setFont("6x8", 1);
    g.drawString("M E R I D I E N", center, top + height * 0.1);
    g.setColor(ink).setFont("Vector", Math.floor(width * 0.26));
    g.drawString(clockLabel(now.getHours(), now.getMinutes()), center, top + height * 0.34);
    if (use12) {
      g.setFont("6x8", 1);
      g.drawString(now.getHours() < 12 ? "AM" : "PM", center, top + height * 0.50);
    }
    var x1 = rect.x + Math.round(width * 0.1);
    var x2 = rect.x + width - Math.round(width * 0.1);
    var ruleY = Math.round(top + height * 0.57);
    g.setColor(sea).drawLine(x1, ruleY, x2, ruleY);
    for (var tick = 0; tick <= 24; tick += 3) {
      var x = Math.round(x1 + (x2 - x1) * tick / 24);
      g.drawLine(x, ruleY, x, ruleY + (tick % 6 ? 2 : 4));
    }
    var marker = Math.round(x1 + (x2 - x1) * minutes / 1440);
    g.fillCircle(marker, ruleY, 3);
    g.setColor(ink).setFont("Vector", Math.floor(width * 0.14));
    g.drawString(clockLabel(secondHour, minutes % 60), center, top + height * 0.76);
    var zone = "UTC" + (offset < 0 ? "-" : "+") +
      pad(Math.floor(Math.abs(offset) / 60)) + ":" + pad(Math.abs(offset) % 60);
    var suffix = use12 ? (secondHour < 12 ? " AM" : " PM") : "";
    if (dayDelta) suffix += " " + (dayDelta > 0 ? "+" : "") + dayDelta + "d";
    g.setColor(sea).setFont("6x8", 1).drawString(zone + suffix, center, top + height * 0.92);
  }

  function stopTimer() {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }
  function update() {
    stopTimer();
    draw();
    timer = setTimeout(update, 60000 - Date.now() % 60000);
  }
  function power(on) {
    if (on) update();
    else stopTimer();
  }
  Bangle.setUI({mode:"clock", remove:function () {
    stopTimer();
    Bangle.removeListener("lcdPower", power);
  }});
  Bangle.loadWidgets();
  Bangle.drawWidgets();
  Bangle.on("lcdPower", power);
  update();
})();
