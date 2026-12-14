(function (back) {
  function loadSettings() {
    const s = require("Storage").readJSON("turnbyturn.settings.json", true) || {};
    if (s.autoOpen === undefined) s.autoOpen = 1;
    if (s.buzzDist === undefined) s.buzzDist = 100;
    if (s.buzzPattern === undefined) s.buzzPattern = 1;
    return s;
  }
  function update(name, value) {
    const s = loadSettings();
    s[name] = value;
    require("Storage").writeJSON("turnbyturn.settings.json", s);
  }
  const settings = loadSettings();
  E.showMenu({
    "": { title: /*LANG*/"Turn by Turn" },
    "< Back": back,
    /*LANG*/"Open screen": {
      value: settings.autoOpen,
      min: 0, max: 2,
      format: (v) => [/*LANG*/"Never", /*LANG*/"On nav start", /*LANG*/"On every turn"][v],
      onchange: (v) => update("autoOpen", v),
    },
    /*LANG*/"Buzz before turn": {
      value: settings.buzzDist,
      min: 0, max: 300, step: 50,
      format: (v) => v ? v + " m" : /*LANG*/"Off",
      onchange: (v) => update("buzzDist", v),
    },
    /*LANG*/"Buzz pattern": {
      value: settings.buzzPattern,
      min: 0, max: 1,
      format: (v) => [/*LANG*/"Simple", /*LANG*/"Direction"][v],
      onchange: (v) => update("buzzPattern", v),
    },
  });
})
