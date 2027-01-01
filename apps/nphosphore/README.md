# Phosphore by Norulab

A changing Lissajous curve, beveled seven-segment time and an adjustable colour palette, drawn in the native 240×240 or 176×176 Bangle.js viewport. The optional lower field shows battery or steps, next to the date. A short eased point animation follows wrist wake. It stops while the display is off or locked, when the watch uses a simplified minute-updated view. The Bangle.js display modes do not have the same offload capabilities as Garmin.

![Phosphore on Bangle.js 1](screenshot-banglejs1.png)

![Phosphore on Bangle.js 2](screenshot.png)

[Android with Gadgetbridge](https://norulab.com/en/watch-faces/#phosphore-bangle-android) · [iPhone with WebBLE](https://norulab.com/en/watch-faces/#phosphore-bangle-iphone)

Use Settings → Apps → Phosphore to choose the palette, animation, data and date. Physical-watch validation remains pending.

## Try Phosphore and remove it

The loader installs four files on either model: `nphosphore.app.js` (clock), `nphosphore.settings.js` (settings menu), `nphosphore.img` (icon) and `nphosphore.info` (app registration). Saving settings can also create `nphosphore.json`.

Choose Phosphore in the clock picker. Lock the watch, wake it and check that the full curve redraws. Please report the model, phone app and version, whether Phosphore appeared in the picker, and the first step that failed. [Share your result](https://github.com/orgs/espruino/discussions/8063).

To remove it, switch back to your previous clock, connect to the same loader and open **My Apps**. Use the delete icon beside **Phosphore by Norulab** and confirm **Delete**. This removes its files and saved settings. On Android, restore your previous Gadgetbridge loader address afterwards.

[Explore the Garmin edition and Norulab](https://norulab.com/garmin-watch-faces/phosphore/). Distributed under the MIT license of this app catalogue.

<a href="https://norulab.com/en/watch-faces/#phosphore-bangle"><img src="https://norulab.com/assets/portfolio/norulab-studio.png" width="56" height="56" alt="Norulab"></a>
