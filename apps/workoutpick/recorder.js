(function(recorders) {
  // Recorder column "Activity": the workout type in every row, for example "Cycling"
  recorders.workoutpick = function() {
    let activity = "";
    return {
      name: "Activity",
      fields: ["Activity"],
      getValues: () => [activity],
      start: () => {
        // workoutpick.record() saves the type; the first start ties it to the track file, so a track started
        // later by another app gets an empty column
        let storage = require("Storage");
        let settings = storage.readJSON("workoutpick.json", true) || {};
        let file = (storage.readJSON("recorder.json", true) || {}).file;
        let picked = settings.activity;
        if (picked && !picked.file) {
          picked.file = file;
          storage.writeJSON("workoutpick.json", settings);
        }
        activity = picked && picked.file == file ? picked.id : "";
      },
      stop: () => {
        // the Recorder stops every column also when it only reloads; turn GPS on again only when recording stopped
        let storage = require("Storage");
        let settings = storage.readJSON("workoutpick.json", true) || {};
        let recorderSettings = storage.readJSON("recorder.json", true) || {};
        if (recorderSettings.recording || !settings.activity || !settings.activity.gps) return;
        recorderSettings.record.push("gps");
        storage.writeJSON("recorder.json", recorderSettings);
        delete settings.activity.gps;
        storage.writeJSON("workoutpick.json", settings);
      }
    };
  };
})
