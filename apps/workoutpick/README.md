# Workout Picker

Pick a workout type, then record it with the [Recorder](../recorder/) app.

## Usage

- Start the app. The first list shows your favourites (with a star) and the last 3 types you used.
- Tap a type to start recording it. The app shows the type, the elapsed time, and the time of day.
- Press the button: **Yes** stops the workout, **No** goes back to it, **Hide** goes to the clock and keeps
  recording. Open the app again to see the workout.
- **All types** opens about 260 types in categories. Tap a type to start it, or tap the star on the right to add it
  to your favourites or remove it.

The type is saved in the `Activity` column of the Recorder CSV file, in every row, as the activity kind name that
Amazfish and Gadgetbridge use (for example `Running`). The app turns this column on in the Recorder settings.

GPS depends on the type:

- Indoor types (for example Treadmill, Indoor cycling, Pool swim, or Yoga) record without GPS.
- Slow outdoor types (Hiking, Trekking, Mountain hike, Mountaineering, Snowshoe, Fishing, Hunting, Sail expedition,
  Golf) take one GPS fix a minute. The GPS stays on until it has a fix with HDOP 2 or better (at most 60 s), then
  sleeps. This saves battery; the track has fewer points.
- Other types keep the GPS on all the time.

During the workout, the app's own GPS column takes the place of the Recorder's: it writes `HDOP` and `Satellites`
after `Latitude`, `Longitude`, and `Altitude`, so the phone can drop bad fixes. The Recorder's GPS column comes
back when the workout stops. If GPS is off in the Recorder settings, workouts record without GPS.

To change the GPS of a type, use the **GPS** section of the app's page in the App Loader (below). It saves
`"gps": {"Walking": 60}` in `workoutpick.json`: seconds between fixes, `0` = GPS always on, `-1` = no GPS.

## Edit the favourites on a computer

In the App Loader, connect the watch and open the app's interface (the download button):

- change the order of the favourites with the arrows, or remove one,
- tick types in the categories below (with a search box) to add them,
- clear the recent types,
- change the GPS of a type: no GPS, always on, or one fix every 30 s to 5 minutes,
- press **Save to watch**.

## Developers

Other apps can use the picker: `require("workoutpick").pick().then(type => ...)` gives the chosen type, or
`undefined` after Back. `require("workoutpick").names([type, ...])` gives the display names, translated to the
language chosen in the App Loader; the type itself stays English, for example `Running`.
