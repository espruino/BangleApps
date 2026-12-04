(function (back) {
  var store = require("Storage");
  var file = "nmeridien.json";
  var saved = store.readJSON(file, 1) || {};
  E.showMenu({
    "": {title:"Meridien"},
    "< Back": back,
    "Second zone": {
      value: saved.offset || 0, min: -720, max: 840, step: 15,
      format: function (v) {
        var n = Math.abs(v);
        return (v < 0 ? "-" : "+") + Math.floor(n / 60) + ":" + ("0" + n % 60).slice(-2);
      },
      onchange: function (v) { store.writeJSON(file, {offset:v}); }
    }
  });
})
