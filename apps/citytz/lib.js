// citytz - city-based timezone library for Bangle.js
// Stored as "citytz" module in Storage

var S = require("Storage");
var data = null;

function load() {
  if (!data) {
    try {
      data = JSON.parse(S.read("citytz.cities.json"));
    } catch(e) {
      data = { rules:{}, cities:[] };
    }
  }
  return data;
}

function list() {
  return load().cities.map(function(c) { return c[0]; });
}

function selected() {
  var s = S.readJSON("citytz.json", true);
  return s ? s.city || null : null;
}

function select(name) {
  // name can be null for "Automatic"
  S.write("citytz.json", { city: name });
}

function getCity(name) {
  var cities = load().cities;
  for (var i = 0; i < cities.length; i++) {
    if (cities[i][0] === name) return cities[i];
  }
  return null;
}

// Compute the nth dowNumber-th occurrence of dow in month of year
// dowNumber: 0=first, 1=second, 2=third, 3=fourth, 4=last
// Returns the day-of-month (1-based)
function nthDow(year, month, dowNumber, dow) {
  // Find first occurrence of dow in month
  var first = new Date(Date.UTC(year, month, 1));
  var firstDow = first.getUTCDay();
  var day = 1 + ((dow - firstDow + 7) % 7);
  if (dowNumber < 4) {
    return day + dowNumber * 7;
  }
  // "last" - find the last one
  var last = new Date(Date.UTC(year, month + 1, 0)); // last day of month
  var lastDow = last.getUTCDay();
  return last.getUTCDate() - ((lastDow - dow + 7) % 7);
}

// Compute UTC timestamp (ms) when DST transition happens for a given year
// rule is [startDowNumber, startDow, startMonth, startDayOffset, startTimeOfDay,
//          endDowNumber, endDow, endMonth, endDayOffset, endTimeOfDay]
// offsetMin: the standard offset in minutes (positive east)
// dstOffset: minutes DST adds (60)
// Returns { start, end } in UTC ms. For southern hemisphere, end may be in next year.
function dstTransitionsUTC(year, rule, offsetMin, dstOffset) {
  var sDowNum = rule[0], sDow = rule[1], sMonth = rule[2], sOff = rule[3], sTime = rule[4];
  var eDowNum = rule[5], eDow = rule[6], eMonth = rule[7], eOff = rule[8], eTime = rule[9];

  // DST start: local time = startTimeOfDay, convert to UTC by subtracting standard offset
  var startDay = nthDow(year, sMonth, sDowNum, sDow) + sOff;
  var startUTC = Date.UTC(year, sMonth, startDay, 0, sTime) - offsetMin * 60000;

  // DST end: local time = endTimeOfDay in DST (standard+dstOffset), convert to UTC
  // Try same year first
  var endDay = nthDow(year, eMonth, eDowNum, eDow) + eOff;
  var endUTC = Date.UTC(year, eMonth, endDay, 0, eTime) - (offsetMin + dstOffset) * 60000;

  // If end is before start, it's in the next year (southern hemisphere pattern)
  if (endUTC <= startUTC) {
    endDay = nthDow(year + 1, eMonth, eDowNum, eDow) + eOff;
    endUTC = Date.UTC(year + 1, eMonth, endDay, 0, eTime) - (offsetMin + dstOffset) * 60000;
  }

  return { start: startUTC, end: endUTC };
}

// Returns the offset in minutes from UTC at the given UTC millisecond timestamp
// This does NOT change the system timezone
function localMinutes(city, utcMs) {
  var d = load();
  var cityData = getCity(city);
  if (!cityData) return 0;

  var offsetMin = cityData[1]; // standard offset in minutes
  var ruleId = cityData[2];

  if (!ruleId) return offsetMin; // no DST

  var rule = d.rules[ruleId];
  if (!rule) return offsetMin;

  var date = new Date(utcMs);
  var year = date.getUTCFullYear();

  // Check this year's DST period
  var t = dstTransitionsUTC(year, rule, offsetMin, 60);
  if (utcMs >= t.start && utcMs < t.end) {
    return offsetMin + 60; // DST active
  }

  // For southern hemisphere, DST may span from previous year
  // e.g. Sydney: starts Oct 2025, ends Apr 2026
  // If we're in Jan-Mar of current year, check previous year's period
  var southern = rule[2] > rule[7]; // start month > end month
  if (southern) {
    var pt = dstTransitionsUTC(year - 1, rule, offsetMin, 60);
    if (utcMs >= pt.start && utcMs < pt.end) {
      return offsetMin + 60; // still in previous year's DST
    }
  }

  return offsetMin; // standard time
}

// Apply the timezone to the system using E.setDST or E.setTimeZone
function apply() {
  var name = selected();
  if (!name) return false; // automatic

  var cityData = getCity(name);
  if (!cityData) return false;

  var offsetMin = cityData[1];
  var ruleId = cityData[2];

  if (ruleId) {
    var d = load();
    var rule = d.rules[ruleId];
    if (rule) {
      // E.setDST(dstOffset, timezone, ...rule)
      E.setDST.apply(E, [60, offsetMin].concat(rule));
      return true;
    }
  }

  // No DST rule - use fixed timezone (E.setTimeZone takes hours)
  E.setTimeZone(offsetMin / 60);
  return true;
}

module.exports = {
  list: list,
  selected: selected,
  select: select,
  getCity: getCity,
  localMinutes: localMinutes,
  apply: apply,
  load: load
};