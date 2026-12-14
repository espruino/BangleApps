# Paceometer

Shows your current speed together with the matching pace in minutes per 10 km,
plus a ladder of the paces you would get at slightly faster or slower speeds.

written by: [Spiegie](https://github.com/Spiegie)

# Usage

- Start the app and wait for a GPS fix.
- The big number in the middle is your current speed in km/h, smoothed with a
  median over the last 5 GPS fixes so it does not jitter.
- Below it is your current pace in minutes per 10 km.
- The rows above and below show the pace for +20/+10 and -10/-20 km/h.
- Under 20 km/h the display switches to minutes per km and a finer
  +5/+1/-1/-5 km/h ladder, so it also works as a walking or running pace
  display.
- The screen stays on while the app is running. Press the button to exit.
- The widget bar at the top (battery, Bluetooth, Gadgetbridge, ...) stays
  visible, like in the clock.

# Notes

- Speed comes from the watch's own GPS receiver. If Gadgetbridge is connected
  and the "Overwrite GPS" option in the Android Integration settings is
  enabled, the phone's GPS is used instead and the watch's receiver stays
  off - the status line shows "GPS (phone)" then. When the phone stops
  sending fixes the watch falls back to its own receiver automatically.
- The traffic-light bubble at the right edge shows how trustworthy the big
  speed value is. Green: the recent fixes agree within 5%. Yellow: within
  15%, or not enough fixes yet to judge. Red: the recent fixes differ by
  more than 15%, fewer than 4 satellites are used or the HDOP is above 5.
  Quick speed changes (hard acceleration) widen the spread as well, so the
  bubble also dims while the speed is changing fast. It is only drawn while
  there is a fresh fix.
- min/10km = 600 / speed, e.g. 100 km/h -> 6:00, 110 km/h -> 5:27,
  120 km/h -> 5:00, 130 km/h -> 4:37, 140 km/h -> 4:17.
- If the last GPS fix is older than 20 seconds the values are blanked until
  the signal returns.
