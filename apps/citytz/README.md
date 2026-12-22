# City Timezone

Select a city to set your Bangle.js watch's timezone with automatic Daylight Saving Time (DST) support.

## Features

- Choose from 50+ cities worldwide
- Automatic DST transitions based on city
- Adds "City" entry to Settings > System > Locale
- Persists across reboot
- Works with or without Gadgetbridge

## How it works

The app uses `E.setDST()` to configure the Espruino firmware's built-in DST engine with the correct rules for each city. On reboot, a boot file re-applies the settings before anything else can override them.

When a city is selected, `E.setTimeZone()` is replaced with a no-op function to prevent Gadgetbridge or other apps from overriding the timezone.

Selecting "Automatic" restores normal behaviour (phone-synced timezone via Gadgetbridge).

## Conflicts

**This app conflicts with the `widdst` (Daylight Saving) widget app.** Both use `E.setDST()` and `E.setTimeZone()`. If you have `widdst` installed, uninstall it before using City Timezone.

## DST Rules

The following DST rule sets are used:

| Rule | Description | Cities |
|------|-------------|--------|
| EU0 | Last Sunday Mar/Oct, 01:00 UTC | London, Lisbon |
| EU1 | Last Sunday Mar/Oct, 02:00 local | Paris, Berlin, Madrid, Rome, etc. |
| EU2 | Last Sunday Mar/Oct, 03:00 local | Athens, Helsinki, Kyiv, etc. |
| US | 2nd Sunday Mar / 1st Sunday Nov, 02:00 local | New York, Chicago, etc. |
| AU | 1st Sunday Oct / 1st Sunday Apr, 02:00/03:00 local | Sydney, Melbourne, Auckland |

Cities with `null` rule have no DST (e.g. Tokyo, Moscow, Mumbai).

## Limitations

- Only supports DST offsets of 60 minutes (most cities)
- Does not support cities with 30-minute DST (e.g. Lord Howe Island, parts of Australia)
- Does not support cities with unusual DST rules (e.g. Iran, Afghanistan)
- Southern hemisphere DST is handled correctly (DST spans New Year)

## Installation

Install via the Bangle.js App Loader. The app will appear in Settings > System > Locale > City.

## Storage Files

| File | Purpose |
|------|---------|
| `citytz` | Library module (list, selected, select, localMinutes, apply) |
| `citytz.cities.json` | City and DST rule data |
| `citytz.boot.js` | Boot file - applies timezone on startup |
| `citytz.settings.js` | City picker menu |
| `citytz.locale.menu.js` | Extension hook for Settings > Locale menu |
| `citytz.json` | User's selected city (data file) |

## Testing

Tested with:
- London (EU0, DST spans correctly)
- New York (US, DST spans correctly)
- Sydney (AU, southern hemisphere, DST spans New Year)
- Tokyo (no DST)

Not tested on actual hardware - logic verified via Node.js simulation of Date.UTC calculations.