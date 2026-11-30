// Vapor Hours: a synthwave clock for Bangle.js 2.
// A dithered, striped sun crosses the sky between sunrise and sunset at your location
// (set with the "My Location" app; 06:00-18:00 otherwise), with stars and a moon at night,
// over a neon grid. Supports fast loading.
{
  const MAGENTA = "#f0f", CYAN = "#0ff", BLUE = "#00f", YELLOW = "#ff0", RED = "#f00", WHITE = "#fff";
  const LOC = require("Storage").readJSON("mylocation.json", 1);
  const SKY_TOP = 74, HORIZON = 130, SUN_R = 26, SUN_NOON_Y = 102;
  const STARS = [[14, 84], [40, 100], [62, 80], [96, 92], [118, 112], [152, 82], [166, 104], [26, 118], [80, 116]];
  let drawTimeout;

  const drawHeader = d => {
    g.setColor("#000").fillRect(0, 0, 175, 21);
    g.setFont("6x8", 2).setFontAlign(-1, -1).setColor(CYAN);
    g.drawString(require("locale").dow(d, 1).toUpperCase() + " " + d.getDate(), 4, 4);

    const pct = E.getBattery(), charging = Bangle.isCharging();
    const col = charging ? YELLOW : pct > 30 ? CYAN : pct > 15 ? YELLOW : RED;
    g.setColor(col).drawRect(152, 5, 169, 16).fillRect(170, 8, 171, 13);
    g.fillRect(154, 7, 154 + Math.round(13 * pct / 100), 14);
    g.setFontAlign(1, -1).drawString((charging ? "+" : "") + pct, 148, 4);
  };

  const drawTime = d => {
    const t = require("locale").time(d, 1).trim();
    g.setColor("#000").fillRect(0, 22, 175, SKY_TOP - 1);
    g.setFont("Vector", 50).setFontAlign(0, 0);
    g.setColor(CYAN).drawString(t, 90, 50);   // offset shadow
    g.setColor(MAGENTA).drawString(t, 88, 48);
  };

  // Yellow -> red -> magenta gradient, ordered-dithered since the screen only has 8 colours:
  // green fades out over the top half, then blue fades in over the bottom.
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const drawSun = cy => {
    for (let dy = -SUN_R; dy <= SUN_R; dy++) {
      const y = cy + dy;
      if (y < SKY_TOP || y >= HORIZON) continue;
      if (dy > 0 && dy % 8 < dy >> 3) continue; // gaps widen towards the bottom
      const f = (dy + SUN_R) / (2 * SUN_R), hw = Math.sqrt(SUN_R * SUN_R - dy * dy);
      const gv = E.clip((0.6 - f) / 0.4, 0, 1), bv = E.clip((f - 0.6) / 0.35, 0, 1);
      const x0 = Math.round(88 - hw), x1 = Math.round(88 + hw), row = (y & 3) * 4;
      if (gv == 0 || gv == 1) if (bv == 0 || bv == 1) { // solid row, no dithering needed
        g.setColor(1, gv, bv).drawLine(x0, y, x1, y);
        continue;
      }
      for (let x = x0; x <= x1; x++) {
        const t = (BAYER[row + (x & 3)] + 0.5) / 16;
        g.setColor(1, gv > t ? 1 : 0, bv > t ? 1 : 0).setPixel(x, y);
      }
    }
  };

  const drawNight = () => {
    STARS.forEach((s, i) => {
      g.setColor(i % 3 ? CYAN : WHITE).setPixel(s[0], s[1]);
      if (i % 4 == 0) g.setPixel(s[0] - 1, s[1]).setPixel(s[0] + 1, s[1]).setPixel(s[0], s[1] - 1).setPixel(s[0], s[1] + 1);
    });
    g.setColor(WHITE).fillCircle(136, 96, 11).setColor("#000").fillCircle(141, 92, 10); // crescent
  };

  // Sunrise/sunset (ms since epoch) by the standard sunrise equation; within a minute of
  // published times at mid latitudes. Cached per day.
  const sunTimes = d => {
    if (!LOC) return [new Date(d.getFullYear(), d.getMonth(), d.getDate(), 6).getTime(),
                      new Date(d.getFullYear(), d.getMonth(), d.getDate(), 18).getTime()];
    const LAT = LOC.lat, LON = LOC.lon;
    const rad = Math.PI / 180;
    const noon = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
    const jStar = Math.round(noon.getTime() / 864e5 + 2440587.5 - 2451545 - LON / 360) - LON / 360;
    const M = (357.5291 + 0.98560028 * jStar) % 360;
    const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
    const L = (M + C + 180 + 102.9372) % 360;
    const jTransit = 2451545 + jStar + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
    const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
    // clamp handles polar day/night, where the sun never crosses the horizon
    const w = Math.acos(E.clip((Math.sin(-0.833 * rad) - Math.sin(LAT * rad) * Math.sin(dec)) /
                        (Math.cos(LAT * rad) * Math.cos(dec)), -1, 1)) / rad / 360;
    return [(jTransit - w - 2440587.5) * 864e5, (jTransit + w - 2440587.5) * 864e5];
  };
  let sunDay, sun;

  const drawSky = d => {
    g.setColor("#000").fillRect(0, SKY_TOP, 175, HORIZON - 1);
    if (sunDay !== d.getDate()) { sunDay = d.getDate(); sun = sunTimes(d); }
    const t = d.getTime();
    if (t > sun[0] && t < sun[1]) {
      const e = Math.sin(Math.PI * (t - sun[0]) / (sun[1] - sun[0])); // 0 at the horizon, 1 at solar noon
      drawSun(HORIZON + SUN_R - e * (HORIZON + SUN_R - SUN_NOON_Y));
    } else drawNight();
  };

  const drawGround = () => {
    g.setColor("#000").fillRect(0, HORIZON, 175, 175);
    g.setColor(BLUE);
    [5, 11, 19, 29, 42].forEach(o => g.drawLine(0, HORIZON + o, 175, HORIZON + o));
    for (let i = -8; i <= 8; i++) g.drawLine(88 + i * 6, HORIZON, 88 + i * 40, 176);
    g.setColor(MAGENTA).drawLine(0, HORIZON, 175, HORIZON);

    const steps = "" + (Bangle.getHealthStatus("day").steps || 0);
    g.setFont("6x8", 2).setFontAlign(0, 0);
    const w = g.stringWidth(steps) + 10;
    g.setColor("#000").fillRect(88 - w / 2, 156, 88 + w / 2, 175);
    g.setColor(YELLOW).drawString(steps, 88, 166);
  };

  const draw = () => {
    const d = new Date();
    g.reset();
    drawHeader(d); drawTime(d); drawSky(d); drawGround();
    if (drawTimeout) clearTimeout(drawTimeout);
    drawTimeout = setTimeout(() => { drawTimeout = undefined; draw(); }, 60000 - (Date.now() % 60000));
  };

  const onCharging = () => drawHeader(new Date());
  Bangle.on("charging", onCharging);

  Bangle.setUI({
    mode: "clock",
    remove: () => {
      if (drawTimeout) clearTimeout(drawTimeout);
      drawTimeout = undefined;
      Bangle.removeListener("charging", onCharging);
      require("widget_utils").show();
    }
  });

  // Full-screen face: widgets stay loaded and appear with a swipe down.
  Bangle.loadWidgets();
  require("widget_utils").swipeOn();

  g.clear();
  draw();
}
