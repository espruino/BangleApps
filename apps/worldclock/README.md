# World Clock

Shows the current time in your selected cities with automatic DST support via the citytz app.

## Usage

- Press the button to open the menu where you can add or remove cities
- Tap a city on the main screen to switch your watch to that city's timezone
- Times update automatically every minute
- Day differences (+1, -1) are shown when a city is on a different calendar day

## Dependencies

Requires the **citytz** app to be installed for timezone calculations and DST support.

## Conflicts

**This app conflicts with the `widdst` (Daylight Saving) widget app.** Both use `E.setDST()` and `E.setTimeZone()`. If you have `widdst` installed, uninstall it before using World Clock with citytz.

## Migration

If you had the old World Clock installed with custom timezone offsets, your settings are automatically migrated on first launch. The old `custom.html` configuration page is no longer used.

## Creator

Made by [Scott Hale](https://www.github.com/computermacgyver), based upon the [Simple Clock](https://github.com/espruino/BangleApps/tree/master/apps/sclock).
Rewritten to use citytz for DST-aware times.