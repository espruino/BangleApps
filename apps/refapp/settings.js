(function (back, resetMatch) {
  var storage = require("Storage");
  var profiles = require("refapp.profiles").profiles;
  var file = "refapp.settings.json";
  var settings = storage.readJSON(file, true) || {};
  var sports = Object.keys(profiles);

  function save() {
    storage.writeJSON(file, settings);
  }

  function showSports() {
    var menu = { "": { title: "Sport" }, "< Back": show };
    var current = settings.sport || "football";
    sports.forEach(function (sport) {
      var label = (sport === current ? "> " : "") + profiles[sport].name;
      menu[label] = function () {
        if (sport !== current) {
          settings = {
            sport: sport, a: settings.a, b: settings.b,
            buzzGame: settings.buzzGame, buzzPenalty: settings.buzzPenalty
          };
          save();
        }
        show();
      };
    });
    E.showMenu(menu);
  }

  function show() {
    var profile = profiles[settings.sport] || profiles.football;
    var menu = {
      "": { title: "Whistle" },
      "< Back": back,
      "Sport": showSports,
      "End buzz": {
        value: settings.buzzGame !== false,
        onchange: function (value) { settings.buzzGame = value; save(); }
      }
    };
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
    function number(label, key, min, max) {
      menu[label] = {
        value: settings[key] || profile[key], min: min, max: max,
        onchange: function (value) { settings[key] = value; save(); }
      };
    }

    if (profile.setTarget) {
      number("Set points", "setTarget", 2, 99);
      number("Final points", "decidingTarget", 2, 99);
      number("Win sets", "setsToWin", 1, 5);
    } else {
      number("Minutes", "minutes", 1, 90);
      number("Periods", "periods", 1, 9);
      menu["Penalty buzz"] = {
        value: settings.buzzPenalty !== false,
        onchange: function (value) { settings.buzzPenalty = value; save(); }
      };
      [0, 1, 2].forEach(function (index) {
        var label = "Penalty " + (index + 1);
        var penalties = Array.isArray(settings.penalties) ? settings.penalties : profile.penalties;
        var type = penalties[index] || { name: label, seconds: 0 };
        menu[label] = {
          value: type.seconds, min: 0, max: 600, step: 5,
          format: function (seconds) { return seconds ? seconds + " s" : "Off"; },
          onchange: function (seconds) {
            var next = penalties.slice();
            next[index] = { name: type.name, seconds: seconds && Math.max(15, seconds) };
            settings.penalties = next;
            save();
          }
        };
      });
    }
    E.showMenu(menu);
  }

  show();
})
