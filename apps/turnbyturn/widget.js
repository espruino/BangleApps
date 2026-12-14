/* Status bar widget: shows the upcoming navigation maneuver and its
  distance while a Gadgetbridge navigation is active (see the turnbyturn
  app). Tapping the widget opens the fullscreen navigation screen.

  Deliberately does not require the turnbyturn module while loading
  (widgets load at boot): it keeps the little state it needs itself and
  only loads the module when it actually has to draw an arrow. */
let nav = require("Storage").readJSON("turnbyturn.json", true);

/* Compact distance for the status bar: "57 m" -> "57m", 966 -> "966m",
  12345 -> "12km". Keeps whatever the phone sent, without spaces. */
function compactDistance(nav) {
  let s;
  if (typeof nav.distance === "number") {
    const m = nav.distance;
    s = m < 1000
      ? `${Math.round(m)}m`
      : `${m < 10000 ? Math.round(m / 100) / 10 : Math.round(m / 1000)}km`;
  } else {
    s = String(nav.distance === undefined ? "" : nav.distance).replace(",", ".").replace(/ /g, "");
  }
  if (s.length > 5) s = s.substring(0, 5);
  return s;
}

WIDGETS["turnbyturn"] = {
  area: "tl",
  width: 0, // only visible while navigating
  draw() {
    Bangle.removeListener("touch", this.touch);
    if (!this.width) return;
    g.reset("widget").clearRect(this.x, this.y, this.x + this.width, this.y + 23);
    if (nav) {
      const icon = require("turnbyturn").iconFor(nav.action); // only loaded while navigating
      if (icon) {
        const h = g.imageMetrics(icon).height;
        // big roundabout arrows are taller than the widget area: scale them down
        g.drawImage(icon, this.x + 13, this.y + 12, { rotate: 0, scale: h > 24 ? 24 / h : 1 });
      }
      g.reset("widget").setFont("6x8").setFontAlign(-1, 0)
        .drawString(compactDistance(nav), this.x + 28, this.y + 12);
    }
    Bangle.on("touch", this.touch); // only listen while we are visible
  },
  onMsg(type, msg) {
    if (!msg || msg.id !== "nav") return;
    const w = WIDGETS["turnbyturn"];
    const wasVisible = !!w.width;
    if (msg.t === "remove" || !msg.instr) nav = undefined;
    else nav = { action: msg.action, distance: msg.distance };
    w.width = nav ? 58 : 0;
    if (Bangle._turnbyturnShown) return; // the fullscreen app is showing: it draws everything
    if (w.width && wasVisible) w.draw(); // same size: just redraw ourselves
    else Bangle.drawWidgets(); // appeared or disappeared: all widgets have to move
  },
  touch(_, xy) {
    if (Bangle._turnbyturnShown) return; // already showing it
    const w = WIDGETS["turnbyturn"];
    if (!w || !w.width || xy.x < w.x || xy.x > w.x + w.width || xy.y < w.y || xy.y > w.y + 24) return;
    Bangle.load("turnbyturn.app.js");
  },
  remove() {
    Bangle.removeListener("message", this.onMsg);
    Bangle.removeListener("touch", this.touch);
    delete WIDGETS["turnbyturn"];
  },
};
Bangle.on("message", WIDGETS["turnbyturn"].onMsg);
if (nav) WIDGETS["turnbyturn"].width = 58; // navigation already active: the app we are in will draw the widgets
