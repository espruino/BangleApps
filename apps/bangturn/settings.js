/* BangTurn settings, installed as "bangturn.settings.js": shown under
   Settings > Apps > BangTurn. The walk length, which opens the
   scroll wheel picker (bangturn.picker). A new length applies to the next
   walk; a walk that is running keeps its own. And the speed units
   (kph or mph), switched with a tap, and the GPS log (each walk's
   route, see bangturn.speed), on or off, and whether the watch's own GPS may be used
   (no: phone GPS only). */
(function (back) {
  var bt = require("bangturn"), shown;
  /* A toggle draws the menu again where it was scrolled to, not at the top. */
  function again() { menu(shown && shown.scroller ? shown.scroller.scroll : undefined); }
  function menu(scroll) {
    // a swipe right goes back too, like the back arrow
    var m = { "": bt.swipeBack({ title: "BangTurn", back: back }) };
    if (scroll !== undefined) m[""].scroll = scroll;
    // a plain item, so a tap opens the wheels rather than a number stepper
    m["Length: " + bt.getMins() + " min"] = function () {
      E.showMenu();
      require("bangturn.picker").show(bt.getMins(), function (mins) {
        bt.setMins(mins);
        menu();
      });
    };
    m["Units: " + bt.getUnits()] = function () {
      bt.setUnits(bt.getUnits() == "kph" ? "mph" : "kph");
      again();
    };
    m["GPS log: " + (bt.getLog() ? "on" : "off")] = function () {
      bt.setLog(!bt.getLog());
      again();
    };
    m["Use watch GPS: " + (bt.getWatchGps() ? "yes" : "no")] = function () {
      bt.setWatchGps(!bt.getWatchGps());
      again();
    };
    shown = E.showMenu(m);
  }
  menu();
})
