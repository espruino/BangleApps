(function (back, resetMatch, hasProgress, editPenalties) {
  var storage = require("Storage");
  var profiles = require("refappprofiles").profiles;
  var file = "refapp.settings.json";
  var settings = storage.readJSON(file, true) || {};
  var sports = Object.keys(profiles);
  var mainMenu, sportMenu;

  function scrollPosition(menu) {
    return menu && menu.scroller ? menu.scroller.scroll : -24;
  }

  function save() {
    delete settings.points;
    storage.writeJSON(file, settings);
  }

  function showSports() {
    var menu = { "": { title: "Sport", back: show, scroll: scrollPosition(sportMenu) } };
    var current = settings.sport || "football";
    sports.forEach(function (sport) {
      var label = (sport === current ? "> " : "") + profiles[sport].name;
      menu[label] = function () {
        if (sport === current) return show();
        function switchSport() {
          settings = {
            sport: sport, a: settings.a, b: settings.b,
            colorA: settings.colorA, colorB: settings.colorB,
            buzzGame: settings.buzzGame, buzzPenalty: settings.buzzPenalty
          };
          save();
          if (hasProgress) resetMatch();
          else show();
        }
        if (!hasProgress) return switchSport();
        E.showPrompt("Switch to " + profiles[sport].name + " and reset this match?", {
          title: "Change sport",
          buttons: { Cancel: false, Switch: true }
        }).then(function (confirmed) {
          if (confirmed) switchSport();
          else showSports();
        });
      };
    });
    sportMenu = E.showMenu(menu);
  }

  function duration(seconds) {
    if (!seconds) return "Off";
    return Math.floor(seconds / 60) + ":" + ("0" + seconds % 60).slice(-2);
  }

  function edit(title, value, min, max, format, apply, cancel, presets) {
    E.showMenu();
    var rect = Bangle.appRect;
    var middle = rect.x + Math.floor(rect.w / 2);
    var backWidth = format === duration ? 0 : 44;
    // Bangle.js 2 back widget from Bangle_setUI_Bangle2.js.
    var backIcon = backWidth && atob("GBiBAAAYAAH/gAf/4A//8B//+D///D///H/P/n+H/n8P/n4f/vwAP/wAP34f/n8P/n+H/n/P/j///D///B//+A//8Af/4AH/gAAYAA==");
    var top = rect.y + 41;
    var bottom = rect.y + rect.h;
    var rowHeight = (bottom - top) / 3;
    var custom = !presets;
    var repeat, direction, ticks, adjusting;
    var original = value;

    function tile(x, y, w, h, label, size, selected) {
      g.setColor(selected ? g.theme.bgH : g.theme.bg2);
      g.fillRect(x + 2, y + 2, x + w - 3, y + h - 3);
      g.setColor(selected ? g.theme.fgH : g.theme.fg2).setFont("Vector", size);
      g.drawString(label, x + w / 2 + 1, y + h / 2 + 1);
    }

    function draw() {
      g.reset().clearRect(rect).setFontAlign(0, 0);
      if (backIcon) g.setColor("#f00").drawImage(backIcon, rect.x + 4, rect.y + 2, { scale: 1.5 });
      var space = rect.w - backWidth - 6;
      g.setColor(g.theme.fg).setFont("Vector", 16);
      var titleWidth = g.stringWidth(title);
      if (titleWidth > space) g.setFont("Vector", Math.max(12, Math.floor(16 * space / titleWidth)));
      var caption = title;
      if (g.stringWidth(caption) > space) {
        while (caption.length && g.stringWidth(caption + "...") > space) caption = caption.slice(0, -1);
        caption += "...";
      }
      g.drawString(caption, middle + backWidth / 2, rect.y + 21);
      if (custom) {
        g.setFont("Vector", 32).drawString(format(value), middle, top + 20);
        tile(rect.x, top + 38, rect.w / 2, bottom - top - 80, "-", 36);
        tile(middle, top + 38, rect.w / 2, bottom - top - 80, "+", 36);
        tile(rect.x, bottom - 42, rect.w, 42, "Save", 20, true);
      } else {
        for (var i = 0; i < 6; i++) {
          var option = presets[i];
          var label = i === 5 ? "Custom" : format(option);
          tile(rect.x + (i % 2) * rect.w / 2, top + Math.floor(i / 2) * rowHeight,
            rect.w / 2, rowHeight, label, label.length > 5 ? 16 : 20, option === value);
        }
      }
      g.flip();
    }

    function stop() {
      if (repeat !== undefined) clearTimeout(repeat);
      repeat = undefined;
    }

    function adjust() {
      var step = format === duration ? (ticks >= 5 ? 30 : 5) : (ticks >= 5 && max > 10 ? 5 : 1);
      var next = Math.max(min, Math.min(max, value + direction * step));
      if (format === duration && next < 15) next = direction > 0 ? 15 : 0;
      if (next === value) return;
      value = next;
      draw();
      repeat = setTimeout(adjust, ticks++ ? 180 : 500);
    }

    function back() {
      stop();
      if (custom && presets) {
        custom = false;
        value = original;
        draw();
      } else cancel();
    }

    Bangle.setUI({
      mode: "custom", btn: back, redraw: draw, remove: stop,
      drag: function (event) {
        if (!event.b) {
          stop();
          direction = 0;
          return;
        }
        if (!custom) return;
        if (direction) {
          if (event.y < top + 38 || event.y >= bottom - 42 || (event.x < middle) !== (direction < 0)) stop();
          return;
        }
        adjusting = false;
        if (event.y < top + 38 || event.y >= bottom - 42) return;
        adjusting = true;
        direction = event.x < middle ? -1 : 1;
        ticks = 0;
        adjust();
      },
      touch: function (_, point) {
        if (custom && adjusting) return;
        if (point.y < top) {
          if (point.y >= rect.y && (!backWidth || point.x < rect.x + backWidth)) back();
          return;
        }
        if (custom) {
          if (point.y >= bottom - 42) apply(value);
          return;
        }
        var index = 2 * Math.floor((point.y - top) / rowHeight) + (point.x < middle ? 0 : 1);
        if (index < presets.length) apply(presets[index]);
        else {
          custom = true;
          draw();
        }
      }
    });
    draw();
  }

  function showMatch() {
    var profile = profiles[settings.sport] || profiles.football;
    var menu = { "": { title: profile.setTarget ? "Sets" : "Match", back: show } };
    function number(label, key, min, max) {
      var value = settings[key] || profile[key];
      var unit = key === "minutes" ? " min" : "";
      menu[label + "  " + value + unit] = function () {
        edit(label, value, min, max, function (n) { return n + unit; }, function (n) {
          settings[key] = n;
          save();
          showMatch();
        }, showMatch, key === "minutes" ? [10, 15, 20, 30, 45] : undefined);
      };
    }
    if (profile.setTarget) {
      number("Set points", "setTarget", 2, 99);
      number("Final points", "decidingTarget", 2, 99);
      number("Win sets", "setsToWin", 1, 5);
    } else {
      number("Period", "minutes", 1, 90);
      number("Periods", "periods", 1, 9);
    }
    E.showMenu(menu);
  }

  function showPenalties() {
    var profile = profiles[settings.sport] || profiles.football;
    var penalties = Array.isArray(settings.penalties) ? settings.penalties : profile.penalties;
    var menu = { "": { title: "Penalties", back: editPenalties ? back : show } };
    [0, 1, 2].forEach(function (index) {
      var label = "Penalty " + (index + 1);
      var type = penalties[index] || { name: label, seconds: 0 };
      menu[label + "  " + duration(type.seconds)] = function () {
        edit(type.name || label, type.seconds, 0, 600, duration, function (seconds) {
          settings.penalties = penalties.slice();
          settings.penalties[index] = { name: type.name, seconds: seconds };
          save();
          showPenalties();
        }, showPenalties, [60, 120, 300, 600, 0]);
      };
    });
    E.showMenu(menu);
  }

  function showColors() {
    var menu = { "": { title: "Team colors", back: show } };
    var names = Object.keys(require("refappprofiles").colors);
    ["colorA", "colorB"].forEach(function (key, team) {
      var index = names.indexOf(settings[key]);
      menu[team ? "Away" : "Home"] = {
        value: index < 0 ? team : index, min: 0, max: names.length - 1, wrap: true,
        format: function (value) { return names[value]; },
        onchange: function (value) { settings[key] = names[value]; save(); }
      };
    });
    E.showMenu(menu);
  }

  function showAlerts() {
    var menu = { "": { title: "Vibration", back: show } };
    menu["Game end"] = {
      value: settings.buzzGame !== false,
      onchange: function (value) { settings.buzzGame = value; save(); }
    };
    if (!(profiles[settings.sport] || profiles.football).setTarget) {
      menu["Penalty end"] = {
        value: settings.buzzPenalty !== false,
        onchange: function (value) { settings.buzzPenalty = value; save(); }
      };
    }
    E.showMenu(menu);
  }

  function show() {
    var profile = profiles[settings.sport] || profiles.football;
    var menu = { "": { title: "Whistle", back: back, scroll: scrollPosition(mainMenu) }, "Sport": showSports };
    menu[profile.setTarget ? "Sets" : "Match time"] = showMatch;
    if (!profile.setTarget) menu["Penalties"] = showPenalties;
    menu["Team colors"] = showColors;
    menu["Vibration"] = showAlerts;
    if (resetMatch) {
      menu["Reset match"] = function () {
        E.showPrompt("Clear time and scores?", {
          title: "Reset match",
          buttons: { Cancel: false, Reset: true }
        }).then(function (confirmed) {
          if (confirmed) resetMatch();
          else show();
        });
      };
    }
    mainMenu = E.showMenu(menu);
  }

  if (editPenalties) showPenalties();
  else show();
})
