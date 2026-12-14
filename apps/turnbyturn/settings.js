(function (back) {
  // Mode buzz distance presets, in 10 m steps like the slider below.
  // Keep in sync with the default in lib.js (getSettings).
  const MODE_BUZZ_DIST = { car: 100, walk: 10 };

  function loadSettings() {
    const s = require("Storage").readJSON("turnbyturn.settings.json", true) || {};
    if (s.mode === undefined) s.mode = 0; // 0=car, 1=walk
    if (s.autoOpen === undefined) s.autoOpen = 1;
    if (s.buzzDist === undefined) s.buzzDist = MODE_BUZZ_DIST[s.mode ? "walk" : "car"];
    if (s.buzzPattern === undefined) s.buzzPattern = 1;
    return s;
  }
  function update(name, value) {
    const s = loadSettings();
    s[name] = value;
    require("Storage").writeJSON("turnbyturn.settings.json", s);
  }
  function show() {
    const settings = loadSettings();
    E.showMenu({
      "": { title: /*LANG*/"Turn by Turn" },
      "< Back": back,
      /*LANG*/"Mode": {
        value: settings.mode,
        min: 0, max: 1,
        format: (v) => [/*LANG*/"Car", /*LANG*/"Walk"][v],
        onchange: (v) => {
          update("mode", v);
          update("buzzDist", MODE_BUZZ_DIST[v ? "walk" : "car"]);
          show(); // the buzz distance changed with the mode: refresh the menu
        },
      },
      /*LANG*/"Buzz before turn": {
        value: settings.buzzDist,
        min: 0, max: 300, step: 10,
        format: (v) => v ? v + /*LANG*/" m" : /*LANG*/"Off",
        onchange: (v) => update("buzzDist", v),
      },
      /*LANG*/"Open screen": {
        value: settings.autoOpen,
        min: 0, max: 2,
        format: (v) => [/*LANG*/"Never", /*LANG*/"On nav start", /*LANG*/"On every turn"][v],
        onchange: (v) => update("autoOpen", v),
      },
      /*LANG*/"Buzz pattern": {
        value: settings.buzzPattern,
        min: 0, max: 1,
        format: (v) => [/*LANG*/"Simple", /*LANG*/"Direction"][v],
        onchange: (v) => update("buzzPattern", v),
      },
    });
  }
  show();
})
