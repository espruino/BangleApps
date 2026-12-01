# Vapor Hours

A synthwave clock in magenta, cyan and blue on black, using only the Bangle.js 2's native colours.

![Day](screenshot.png) ![Sunset](screenshot2.png) ![Night](screenshot3.png)

## Features

- The sun crosses the sky between today's real sunrise and sunset, peaking at solar noon. At night you get stars and a crescent moon.
- The sun's yellow, red and magenta gradient is dithered, with retro stripes that widen towards the horizon.
- Date and battery along the top. The battery turns yellow (with a `+`) while charging, and yellow or red when low.
- Today's step count on the grid.
- Widgets are hidden; swipe down to show them.
- Redraws once a minute and supports fast loading.

## Location

Sunrise and sunset come from the location saved by the [My Location](https://banglejs.com/apps/?id=mylocation) app. Without one, the sun rises at 06:00 and sets at 18:00.

## Creator

[henxing](https://github.com/henxing)
