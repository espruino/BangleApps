# Workout Picker

Pick a workout type, then record it with the [Recorder](../recorder/) app.

## Usage

- Start the app. The first list shows your favourites (with a star) and the last 3 types you used.
- Tap a type to start recording it. The app shows the type and the elapsed time.
- Press the button to stop the workout.
- **All types** opens about 260 types in categories. Tap a type to start it, or tap the star on the right to add it
  to your favourites or remove it.

The type is saved in the `Activity` column of the Recorder CSV file, in every row, as the activity kind name that
Amazfish and Gadgetbridge use (for example `Running`). The app turns this column on in the Recorder settings. The phone
apps don't read it yet.

Indoor types (for example Treadmill, Indoor cycling, Pool swim, or Yoga) record without GPS, to save the battery.
GPS is turned on again in the Recorder settings when the workout stops.

## Edit the favourites on a computer

In the App Loader, connect the watch and open the app's interface (the download button):

- change the order of the favourites with the arrows, or remove one,
- tick types in the categories below (with a search box) to add them,
- clear the recent types,
- press **Save to watch**.

## Developers

Other apps can use the picker: `require("workoutpick").pick().then(type => ...)` gives the chosen type, or
`undefined` after Back. `require("workoutpick").names([type, ...])` gives the display names, translated to the
language chosen in the App Loader; the type itself stays English, for example `Running`.
