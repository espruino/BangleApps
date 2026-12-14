/* Status bar widget: shows the upcoming navigation maneuver and its
  distance while a Gadgetbridge navigation is active (see the turnbyturn
  app).

  Deliberately does not require the turnbyturn module while loading
  (widgets load at boot): it keeps the little state it needs itself and
  only loads the module when it actually has to draw an arrow. */
let nav = require("Storage").readJSON("turnbyturn.json", true);

/* Gadgetbridge sends nothing when the navigation ends (OsmAnd just goes
  quiet), so the widget hides itself once the last update is older than
  STALE_MS. While navigating, updates arrive every few seconds.
  Deliberately does not require the turnbyturn module for this either
  (see above). */
const STALE_MS = 5 * 60 * 1000;
let staleCheck; // interval id while the widget is visible

function isStale() {
  return !nav || !nav.time || Date.now() - nav.time > STALE_MS;
}

/* Hide the widget when the navigation went quiet. */
function checkStale() {
  if (!isStale()) return;
  nav = undefined;
  if (staleCheck) { clearInterval(staleCheck); staleCheck = undefined; }
  require("turnbyturn").clearStale(); // the module state and the state file follow the widget
  const w = WIDGETS["turnbyturn"];
  if (w) w.width = 0;
  if (!Bangle._turnbyturnShown) Bangle.drawWidgets(); // while the fullscreen app shows, it owns the screen
}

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
    if (!this.width) return;
    g.reset("widget").clearRect(this.x, this.y, this.x + this.width, this.y + 23);
    if (nav) {
      const icon = require("turnbyturn").iconFor(nav.action); // only loaded while navigating
      if (icon) {
        const m = g.imageMetrics(icon);
        // squeeze the arrow into its slot; wide roundabout arrows scale down harder
        const scale = Math.min(15 / m.width, 21 / m.height, 1);
        g.drawImage(icon, this.x + 8, this.y + 12, { rotate: 0, scale });
      }
      g.reset("widget").setFont("6x8").setFontAlign(-1, 0)
        .drawString(compactDistance(nav), this.x + 17, this.y + 12);
    }
  },
  onMsg(type, msg) {
    if (!msg || msg.id !== "nav") return;
    const w = WIDGETS["turnbyturn"];
    const wasVisible = !!w.width;
    if (msg.t === "remove" || !msg.instr) nav = undefined;
    else nav = { action: msg.action, distance: msg.distance, time: Date.now() };
    w.width = nav ? 47 : 0;
    if (nav && !staleCheck) staleCheck = setInterval(checkStale, 60 * 1000);
    if (!nav && staleCheck) { clearInterval(staleCheck); staleCheck = undefined; }
    if (Bangle._turnbyturnShown) return; // the fullscreen app is showing: it draws everything
    if (w.width && wasVisible) w.draw(); // same size: just redraw ourselves
    else Bangle.drawWidgets(); // appeared or disappeared: all widgets have to move
  },
  remove() {
    Bangle.removeListener("message", this.onMsg);
    if (staleCheck) { clearInterval(staleCheck); staleCheck = undefined; }
    delete WIDGETS["turnbyturn"];
  },
};
Bangle.on("message", WIDGETS["turnbyturn"].onMsg);
if (isStale()) nav = undefined; // boot after a navigation that never sent an end message
if (nav) {
  WIDGETS["turnbyturn"].width = 47; // navigation already active: the app we are in will draw the widgets
  staleCheck = setInterval(checkStale, 60 * 1000);
}
