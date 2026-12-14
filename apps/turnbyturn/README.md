# Turn by Turn Navigation

Fullscreen turn-by-turn navigation display for [Bangle.js 2](https://banglejs.com),
showing navigation instructions that [Gadgetbridge](https://www.espruino.com/Gadgetbridge)
(0.74 or later) forwards from navigation apps on your phone:

- **OsmAnd** (through OsmAnd's AIDL API - see [Phone setup](#phone-setup-osmand) below)
- **CoMaps** (`CoMapsNavigationReceiver`, needs the native integration enabled in Gadgetbridge)

Google Maps navigation cannot be forwarded this way.

## Installation

The app contains a boot listener and a widget, which are only loaded
when the watch boots. **Reload the watch after installing or
uninstalling this app** (Settings -> System -> Reset, or hold the
button for about 10 seconds). Until then, navigation instructions
still pop up in the Messages UI like before, and the widget does not
appear.

## Phone setup (OsmAnd)

Gadgetbridge pulls the navigation instructions out of OsmAnd through
OsmAnd's AIDL API and forwards them to the watch. Both apps have to
allow this:

1. **Gadgetbridge**: Settings -> External integrations -> Navigation
   apps -> enable "Send navigation to the smartwatch" and **OsmAnd(+)**.
   This needs a Gadgetbridge with navigation support: mainline
   Gadgetbridge 0.74 or later (F-Droid), or the Play Store "Bangle.js
   Gadgetbridge" app from version 2026.11. If more than one OsmAnd
   version is installed, pick the one you navigate with under "OsmAnd
   package name".
2. **OsmAnd 5.4 or later**: Menu -> Plugins ("Erweiterungen") ->
   **Bangle.js Gadgetbridge** -> switch the third-party app entry on.
   OsmAnd gates its AIDL API per app: with this entry off, Gadgetbridge
   still binds and asks for navigation updates, but OsmAnd silently
   drops them and no instruction ever reaches the watch. (The entry
   shows up once Gadgetbridge has connected to OsmAnd.)
3. **Reconnect the watch in Gadgetbridge** after changing either
   setting. The OsmAnd integration binds when the device connects, and
   OsmAnd re-checks the permission on the next API call, so changes
   only take effect after a device reconnect.

Symptom of a missing step: OsmAnd's instructions arrive as ordinary
messages (and buzz like new messages) instead of driving the widget
and the navigation screen.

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
never / on nav start / on every turn) - but only while a clock face is
showing, so no other app gets pushed aside. When the watch shows
something else, the latest instruction is still kept, and the app can
be opened from the launcher at any time; it then shows the current
turn (the state survives reloads).

## Widget

While a navigation is active, a status bar widget shows the upcoming
maneuver arrow and the distance to it. The widget disappears when the
navigation stops; Gadgetbridge does not report the end of a navigation
(OsmAnd just stops sending), so the widget hides itself when no update
arrived for five minutes. The stored state is cleared with it, so the
app then reports no active navigation again.

## Vibration

The watch vibrates when the distance to the next maneuver falls below
the configured distance. The **Mode** setting switches between two
presets: **Car** buzzes 100 m before the turn (at driving speed that
is only a few seconds), **Walk** buzzes 10 m before the turn (on foot,
100 m would be too early to still remember it). The distance can also
be set manually (see **Buzz before turn**).

The vibration can tell you which way to go without looking at the
watch (setting: **Buzz pattern**):

| Maneuver | Pattern |
|---|---|
| Left turn (any left variant) | one long, one short buzz |
| Right turn (any right variant) | one short, one long buzz |
| U-turn | two long buzzes |
| Straight across a roundabout | one medium buzz |
| Arrival | one long buzz |

The **Simple** pattern instead always buzzes the same way (two short
buzzes) for any upcoming turn. The distance-based buzzes respect the
watch's quiet mode.

Note: the number of branches at a crossing is not part of the
Gadgetbridge message (it only contains the maneuver direction), so
patterns based on "which of the N roads" cannot be built from it.

## Settings

- **Mode**: Car / Walk - switches the buzz distance preset
  (Car: 100 m before the turn, Walk: 10 m)
- **Buzz before turn**: vibrate when the distance to the next turn falls
  below this value (off / 10-300 m, in 10 m steps)
- **Open screen**: when to open the fullscreen navigation screen
  (never / on nav start / on every turn)
- **Buzz pattern**: Simple / Direction (see above)

Roundabout arrows follow the "Car driver pos" setting of the Messages app
(`messages.settings.json`).

## Notes

- `distance` arrives preformatted by the phone (`"57 m"`, `"966yd"`);
  numbers (older Gadgetbridge) are interpreted as meters.
- The upcoming-turns list is only shown if Gadgetbridge includes the
  pre-calculated route in the navigation message; if your Gadgetbridge
  version does not send it, the list is simply hidden.

## Tested with

- Bangle.js 2, firmware 2v29, turnbyturn 0.09
- Gadgetbridge: Play Store "Bangle.js Gadgetbridge" app, version
  2026.11.1-banglejs, on Android 15
- OsmAnd+ 5.4.11 (Play Store), route simulations

The watch side (arrow, distances, buzz patterns, widget, automatic
opening) was additionally exercised with navigation messages injected
directly through the watch's Bluetooth console. CoMaps and the
upcoming-turns list are untested.
