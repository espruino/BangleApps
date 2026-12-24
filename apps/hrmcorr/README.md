# Heart Rate (Autocorrelation)

A heart rate monitor for Bangle.js 1 that works out the heart rate itself, from the raw sensor data, instead of using the value from the firmware.

The firmware measures the time between peaks in a filtered signal. On some people it counts extra peaks, and gives a rate that is far too high with 0% confidence. This app looks for the time after which the whole signal repeats, so extra peaks inside one heartbeat matter much less.

## Usage

* Wear the watch firmly, just above the wrist bone.
* Start the app and keep still. The first reading takes about 15 seconds.
* The graph at the bottom should show a regular wave. If it does not, move or tighten the watch.
* Press BTN3 to exit.

The heart rate is only shown when the signal is regular enough. If the signal gets worse, the last reading is greyed out and then removed after about 10 seconds.

## Limits

* Use it at rest. Movement hides the pulse, even small movements of the hand such as typing, and a regular movement such as walking can be mistaken for it.
* It measures from about 40 to 180 BPM. Above about 120 BPM it may show no reading, because the sensor data does not always tell a fast pulse from a slower one with two bumps in each beat.
* It only changes what this app shows. Other apps and widgets still use the firmware's value.
* This is not a medical device.
