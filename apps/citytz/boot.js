// citytz boot file - applies city timezone on startup
// Stored as citytz.boot.js

(function() {
  if (!E.setDST) return; // firmware too old
  var s = require("Storage").readJSON("citytz.json", true);
  if (!s || !s.city) return; // automatic - do nothing

  // Load city data
  var data;
  try {
    data = JSON.parse(require("Storage").read("citytz.cities.json"));
  } catch(e) { return; }

  // Find the city
  var cityData = null;
  for (var i = 0; i < data.cities.length; i++) {
    if (data.cities[i][0] === s.city) { cityData = data.cities[i]; break; }
  }
  if (!cityData) return;

  var offsetMin = cityData[1];
  var ruleId = cityData[2];

  if (ruleId && data.rules[ruleId]) {
    // Apply DST rules: E.setDST(dstOffset, timezone, ...rule)
    E.setDST.apply(E, [60, offsetMin].concat(data.rules[ruleId]));
  } else {
    // No DST - use fixed timezone (E.setTimeZone takes hours)
    E.setTimeZone(offsetMin / 60);
  }

  // Prevent Gadgetbridge or other apps from overriding the city timezone
  E.setTimeZone = function(){};
})();