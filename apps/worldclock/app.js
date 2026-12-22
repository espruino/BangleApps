/* World Clock - shows time in multiple cities with DST support
 * Depends on citytz module for timezone calculations
 */

var citytz = require("citytz");
var S = require("Storage");

// Load saved city list, or migrate from old worldclock.settings.json
var cities = S.readJSON("worldclock.json", true);
if (!cities || !cities.cities) {
  // Migrate from old format: [[name, offsetHours], ...]
  var old = S.readJSON("worldclock.settings.json", true) || [];
  cities = { cities: old.map(function(o) { return o[0]; }) };
  S.writeJSON("worldclock.json", cities);
}

var drawTimeout;
var lcdHandler;

function draw() {
  g.reset().clear();
  var now = Date.now();
  var utcNow = now; // Date.now() is already UTC ms

  // Draw primary time (system timezone)
  var d = new Date();
  g.setFontAlign(0, 0).setFont("6x8", 5);
  var timeStr = require("locale").time(d, 1);
  g.clearRect(0, 20, g.getWidth(), 50);
  g.drawString(timeStr, g.getWidth()/2, 35, true);

  // Draw date
  g.setFont("6x8", 2);
  var month = require("locale").month(d, 1);
  var dow = require("locale").dow(d, 1);
  g.drawString(dow + " " + month + " " + d.getDate(), g.getWidth()/2, 55, true);

  // Draw city list
  var y = 80;
  var lineH = 20;
  g.setFont("6x8", 2);

  cities.cities.forEach(function(cityName, i) {
    if (y > g.getHeight() - 10) return; // no more room

    var offsetMin = citytz.localMinutes(cityName, utcNow);
    var cityDate = new Date(utcNow + offsetMin * 60000);
    var cityTime = require("locale").time(cityDate, 1);

    // Calculate day difference
    var localDay = d.getDate();
    var cityDay = cityDate.getUTCDate();
    var dayDiff = cityDay - localDay;
    // Handle wrap-around
    if (dayDiff > 15) dayDiff -= 30;
    if (dayDiff < -15) dayDiff += 30;

    var dayStr = dayDiff > 0 ? "+" + dayDiff : dayDiff < 0 ? String(dayDiff) : "";

    g.setFontAlign(-1, 0);
    g.drawString(cityName, 5, y, true);
    g.setFontAlign(1, 0);
    g.drawString(cityTime, g.getWidth() - 5, y, true);
    if (dayStr) {
      g.setFontAlign(0, 0);
      g.drawString(dayStr, g.getWidth()/2, y, true);
    }

    y += lineH;
  });

  // Schedule next redraw aligned to minute
  if (drawTimeout) clearTimeout(drawTimeout);
  drawTimeout = setTimeout(draw, 60000 - (Date.now() % 60000));
}

// Touch handling: tap a city to switch to it
var touchHandler = function(btn, e) {
  if (!e) return;
  var y = e.y;
  var startY = 80;
  var lineH = 20;
  var idx = Math.floor((y - startY) / lineH);
  if (idx >= 0 && idx < cities.cities.length) {
    var cityName = cities.cities[idx];
    E.showPrompt("Switch watch to\n" + cityName + "?").then(function(v) {
      if (v) {
        citytz.select(cityName);
        load("worldclock.app.js");
      }
    });
  }
};

// Menu for adding/removing cities
Bangle.setUI({
  mode: "custom",
  btn: function() {
    var menu = {
      "": { "title": "World Clock" },
      "< Back": function() {
        Bangle.setUI("clock");
        draw();
      },
      "Add City": function() {
        var available = citytz.list().filter(function(c) {
          return cities.cities.indexOf(c) === -1;
        });
        var addMenu = {
          "": { "title": "Add City" },
          "< Back": function() { pushMenu(menu); }
        };
        available.forEach(function(c) {
          addMenu[c] = function() {
            cities.cities.push(c);
            S.writeJSON("worldclock.json", cities);
            pushMenu(menu);
          };
        });
        pushMenu(addMenu);
      }
    };
    // Remove cities
    cities.cities.forEach(function(c) {
      menu["Remove " + c] = function() {
        E.showPrompt("Remove " + c + "?").then(function(v) {
          if (v) {
            cities.cities = cities.cities.filter(function(x) { return x !== c; });
            S.writeJSON("worldclock.json", cities);
            pushMenu(menu);
          }
        });
      };
    });
    pushMenu(menu);
  },
  touch: touchHandler
});

function pushMenu(menu) {
  E.showMenu(menu);
}

// Clean up on exit
Bangle.on("lock", function(locked) {
  if (locked) {
    if (drawTimeout) { clearTimeout(drawTimeout); drawTimeout = undefined; }
  }
});

// Stop updates when LCD is off, restart when on
lcdHandler = function(on) {
  if (on) {
    draw();
  } else {
    if (drawTimeout) { clearTimeout(drawTimeout); drawTimeout = undefined; }
  }
};
Bangle.on("lcdPower", lcdHandler);

// Ask about custom.html before first draw
if (S.read("worldclock.custom.html")) {
  // Old custom.html exists - warn user
  E.showMessage("World Clock\nhas been updated.\n\nOld custom.html\nsettings are kept\nbut no longer used.\n\nBTN1 to continue");
  setWatch(function() {
    Bangle.removeListener("lcdPower", lcdHandler);
    Bangle.on("lcdPower", lcdHandler);
    draw();
  }, BTN1, { repeat: false });
} else {
  Bangle.loadWidgets();
  Bangle.drawWidgets();
  draw();
}