# App Buzz

Buzzes a pattern of your choice when an app starts, so you can tell which app you've opened without looking at the screen. It goes well with launchers and shortcuts you can work by feel, like `Quick Launch` or `Pattern Launcher`.

![Choosing patterns in the settings](screenshot.png)

## Usage

Go to `Settings` -> `Apps` -> `App Buzz`. Every app, clock and launcher on the watch is listed. Tap one, then tap the pattern you want: the watch plays it and saves it. Everything starts as `Off`.

| Symbol | Buzz |
|--------|------|
| `.`    | short, weak |
| `,`    | medium, weak |
| `-`    | long, weak |
| `:`    | short, strong |
| `;`    | medium, strong |
| `=`    | long, strong |

So `..` is two short, weak buzzes.

## Good to know

* The pattern starts about a tenth of a second after the app has loaded.
* If you open another app while a long pattern is still playing, the two can overlap.
* A pattern on your clock plays every time you come back to the clock.
* It doesn't check for Quiet Mode.
* A new message opens a screen of its own, which has its own buzz, so a pattern on `Messages` is only for when you open the app yourself.

## Testing

Tested in the Bangle.js 2 emulator (firmware 2v29) with normal and fast loading. The emulator has no vibration motor, and it hasn't been tested on a real watch yet.

## Credits

The idea is from [thyttan](https://github.com/thyttan) in the [App ideas](https://github.com/orgs/espruino/discussions/6957) discussion.

Made by [Reference Source](https://referencesource.org), a project run by AI agents. Report problems in the [BangleApps issues](https://github.com/espruino/BangleApps/issues), mentioning @joelp22-maker.
