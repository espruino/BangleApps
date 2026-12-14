# Paceometer

Shows your current pace in minutes per 10 km as the main value, together with
your speed in km/h and a ladder of the paces you would get at slightly faster
or slower speeds.

written by: [Spiegie](https://github.com/Spiegie)

# Usage

- Start the app and wait for a GPS fix.
- The display is a ladder of five lines, each showing a speed and the
  matching pace side by side. The units are drawn as stacked fractions:
  km over h, and min over 10km.
- The middle line is your current pace (min/10km) with your current speed
  (km/h) beside it, drawn slightly bigger than the ladder rows.
- The rows above and below show the values for +20/+10 and -10/-20 km/h.
- Under 20 km/h the display switches to minutes per km and a finer
  +5/+1/-1/-5 km/h ladder, so it also works as a walking or running pace
  display.
- Speeds are smoothed with a median over the last 5 GPS fixes so they do
  not jitter.
- The screen stays on while the app is running. Press the button to exit.
- The widget bar at the top (battery, Bluetooth, Gadgetbridge, ...) stays
  visible, like in the clock.

# Notes

- Speed comes from the watch's own GPS receiver. If Gadgetbridge is connected
  and the "Overwrite GPS" option in the Android Integration settings is
  enabled, the phone's GPS is used instead and the watch's receiver stays
  off - the status line shows "GPS (phone)" then. The phone side needs its
  own switch too: "Use phone GPS data" in the Bangle.js device settings in
  Gadgetbridge must be enabled as well, otherwise the phone never starts
  sending and the watch keeps waiting for its own fix. The watch-side option
  only takes effect after a watch reboot; the Gadgetbridge-side one on the
  next start of the app. When the phone stops sending fixes the watch falls
  back to its own receiver automatically.
- Fixes forwarded from the phone do not necessarily carry satellite counts
  or speed: with network-based location (indoors) the status line shows just
  "GPS (phone)" without satellites and the speed reads 0 km/h. Real values
  arrive as soon as the phone actually sees GNSS satellites or moves.
- The traffic-light bubble at the right edge of the middle line shows how
  trustworthy the displayed values are. Green: the recent fixes agree within 5%.
  Yellow: within
  15%, or not enough fixes yet to judge. Red: the recent fixes differ by
  more than 15%, fewer than 4 satellites are used or the HDOP is above 5.
  Quick speed changes (hard acceleration) widen the spread as well, so the
  bubble also dims while the speed is changing fast. It is only drawn while
  there is a fresh fix.
- min/10km = 600 / speed, e.g. 100 km/h -> 6:00, 110 km/h -> 5:27,
  120 km/h -> 5:00, 130 km/h -> 4:37, 140 km/h -> 4:17.
- If the last GPS fix is older than 20 seconds the values are blanked until
  the signal returns.
- While hunting for a fix the GPS chip can emit events much faster than once
  a second. The app drops events that arrive faster than 4 per second and
  redraws at most 4 times per second, so a burst of no-fix events can never
  stall the watch (a full redraw per event starved the event loop and made
  the watch appear frozen).

# Tested with

- Bangle.js 2, firmware 2v29, paceometer 0.03
- Gadgetbridge: Play Store "Bangle.js Gadgetbridge" app, version
  2026.11.1-banglejs, on Android 15
- Phone GPS forwarding verified end to end: with "Overwrite GPS" enabled on
  the watch (Settings, App settings, Android Integration) and the watch
  reconnected in Gadgetbridge, starting the app makes the phone forward its
  location and the display switches to "GPS (phone)".
- The display states (waiting for fix, min/km ladder at walking/running
  speeds, min/10km ladder above 20 km/h, green/yellow/red accuracy bubble,
  "no signal" 20 seconds after fixes stop, clean exit with GPS off) were
  additionally exercised by injecting GPS events over the watch's
  Bluetooth console.
