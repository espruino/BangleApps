# Turn by Turn Navigation

Fullscreen turn-by-turn navigation display for [Bangle.js 2](https://banglejs.com),
showing navigation instructions that [Gadgetbridge](https://www.espruino.com/Gadgetbridge)
(0.74 or later) forwards from navigation apps on your phone:

- **OsmAnd** (`OsmandEventReceiver`, enabled in Gadgetbridge: Device Settings -> Navigation)
- **CoMaps** (`CoMapsNavigationReceiver`, needs the native integration enabled in Gadgetbridge)

Google Maps navigation cannot be forwarded this way.

## What it does

Gadgetbridge sends `{t:"nav", instr, distance, action, eta}` while you are
navigating, which normally ends up as a plain text message in the
Messages UI. This app instead takes over those messages (via a boot
listener that registers before the Messages UI) and shows a fullscreen
navigation screen:

- a big arrow for the upcoming maneuver
- the distance to the turn, the instruction and the ETA
- a vibration shortly before the turn point (configurable distance)
- a list of upcoming turns (swipe up), when the phone sends the route along
  (CoMaps)
- the screen stays on while the navigation screen is shown

The screen opens automatically when navigation starts (configurable:
never / on nav start / on every turn). When the watch shows something
else, the latest instruction is still kept, and the app can be opened
from the launcher at any time.

## Settings

- **Open screen**: when to open the fullscreen navigation screen
  (never / on nav start / on every turn)
- **Buzz before turn**: vibrate when the distance to the next turn falls
  below this value (off / 50-300 m)

Roundabout arrows follow the "Car driver pos" setting of the Messages app
(`messages.settings.json`).

## Notes

- `distance` arrives preformatted by the phone (`"57 m"`, `"966yd"`);
  numbers (older Gadgetbridge) are interpreted as meters.
- The upcoming-turns list is only shown if Gadgetbridge includes the
  pre-calculated route in the navigation message; if your Gadgetbridge
  version does not send it, the list is simply hidden.
