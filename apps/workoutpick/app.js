// Pick a workout type, then record it with the Recorder app
Bangle.loadWidgets();
Bangle.drawWidgets();

const picker = require("workoutpick");
const recorder = require("recorder");
let timer;

function formatTime(seconds) {
  let h = Math.floor(seconds / 3600);
  let m = Math.floor(seconds / 60) % 60;
  let s = Math.floor(seconds) % 60;
  let text = ("0" + m).substr(-2) + ":" + ("0" + s).substr(-2);
  if (h) text = h + ":" + text;
  return text;
}

function drawWorkout(workout, title) {
  let R = Bangle.appRect;
  g.reset().clearRect(R);
  let name = g.findFont(title, {w: R.w - 8, h: 40, wrap: 1, trim: 1});
  g.setFontAlign(0, 0).drawString(name.text, R.x + R.w / 2, R.y + 24);
  g.setFont("Vector", 40).drawString(formatTime(getTime() - workout.start), R.x + R.w / 2, R.y + R.h / 2);
  g.setFont("Vector", 22).drawString(require("locale").time(new Date(), 1), R.x + R.w / 2, R.y2 - 36);
  g.setFont("6x15").drawString(/*LANG*/"Button: stop", R.x + R.w / 2, R.y2 - 12);
}

function showWorkout(workout) {
  let title = picker.names([workout.id])[0];
  drawWorkout(workout, title);
  timer = setInterval(() => drawWorkout(workout, title), 1000);
  Bangle.setUI({
    mode: "custom",
    btn: () => {
      clearInterval(timer);
      let buttons = {};
      buttons[/*LANG*/"Yes"] = "stop";
      buttons[/*LANG*/"No"] = "stay";
      buttons[/*LANG*/"Hide"] = "hide";
      // "Hide" goes to the clock; the Recorder keeps recording and the app shows the workout again when it opens
      E.showPrompt(/*LANG*/"Stop workout?", {buttons: buttons}).then(answer => {
        if (answer == "hide") return load();
        if (answer != "stop") return showWorkout(workout);
        recorder.setRecording(false).then(() => {
          let settings = picker.getSettings();
          delete settings.workout;
          require("Storage").writeJSON("workoutpick.json", settings);
          showPicker();
        });
      });
    },
    remove: () => clearInterval(timer)
  });
}

function showPicker() {
  picker.pick().then(id => {
    if (!id) return load();
    picker.record(id, {force: "new"}).then(() => {
      let settings = picker.getSettings();
      settings.workout = {id: id, start: getTime()};
      require("Storage").writeJSON("workoutpick.json", settings);
      showWorkout(settings.workout);
    });
  });
}

let current = picker.getSettings().workout;
if (current && recorder.isRecording()) showWorkout(current);
else showPicker();
