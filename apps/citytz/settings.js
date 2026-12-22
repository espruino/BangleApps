(function(back) {
  var S = require("Storage");
  var data;
  try {
    data = JSON.parse(S.read("citytz.cities.json"));
  } catch(e) {
    E.showMessage("citytz data\nnot found");
    setTimeout(back, 2000);
    return;
  }

  var current = null;
  var s = S.readJSON("citytz.json", true);
  if (s) current = s.city || null;

  var menu = {
    "": { "title": "City Timezone" },
    "< Back": back,
    "Automatic": {
      value: current === null,
      onchange: function() {
        S.write("citytz.json", { city: null });
        // Reload to apply changes (boot file will not set DST)
        load("citytz.settings.js");
      }
    }
  };

  // Add cities
  data.cities.forEach(function(c) {
    menu[c[0]] = {
      value: current === c[0],
      onchange: function() {
        S.write("citytz.json", { city: c[0] });
        load("citytz.settings.js");
      }
    };
  });

  E.showMenu(menu);
})