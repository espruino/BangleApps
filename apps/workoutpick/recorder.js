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
        // the Recorder stops every column also when it only reloads; give the Recorder its "gps" column back only
        // when recording stopped
        let storage = require("Storage");
        let settings = storage.readJSON("workoutpick.json", true) || {};
        let recorderSettings = storage.readJSON("recorder.json", true) || {};
        if (recorderSettings.recording || !settings.activity || !settings.activity.gps) return;
        let record = recorderSettings.record;
        let i = record.indexOf("workoutpickgps");
        if (i >= 0) record.splice(i, 1);
        record.push("gps");
        storage.writeJSON("recorder.json", recorderSettings);
        delete settings.activity.gps;
        storage.writeJSON("workoutpick.json", settings);
      }
    };
  };

  // Recorder column "GPS" of a workout: the Recorder's GPS column plus HDOP and satellites, so the phone can drop bad
  // fixes. With an interval (workoutpick.json activity.gpsInterval, seconds) the GPS stays on only until a good fix
  // and then sleeps; rows in between have no position.
  recorders.workoutpickgps = function() {
    const GOOD_HDOP = 2; // a fix this good ends the search
    const SEARCH = 60; // seconds the GPS looks for a good fix before it sleeps anyway
    let lat, lon, alt, hdop, satellites, samples;
    let hasFix = false;
    let interval = 0;
    let found = false; // first fix of the workout: until then the GPS stays on
    let awake = false; // fixes also come while another app keeps the GPS on
    let timeout;
    function clear() {
      lat = 0; lon = 0; alt = 0; hdop = 0; satellites = 0; samples = 0;
    }
    function sleep() {
      awake = false;
      Bangle.setGPSPower(0, "workoutpick");
      hasFix = false;
      timeout = setTimeout(wake, interval * 1000);
    }
    function wake() {
      awake = true;
      Bangle.setGPSPower(1, "workoutpick");
      timeout = found ? setTimeout(sleep, SEARCH * 1000) : undefined;
    }
    function onGPS(f) {
      hasFix = f.fix > 0;
      if (!hasFix) return;
      lat += f.lat;
      lon += f.lon;
      alt += f.alt;
      hdop += f.hdop;
      satellites += f.satellites;
      samples++;
      found = true;
      if (interval && f.hdop <= GOOD_HDOP && awake) {
        if (timeout) clearTimeout(timeout); // clearTimeout() without an ID stops every timer
        sleep();
      }
    }
    clear();
    return {
      name: "GPS (Workout)",
      fields: ["Latitude", "Longitude", "Altitude", "HDOP", "Satellites"],
      getValues: () => {
        let r = ["", "", "", "", ""];
        if (samples) {
          r = [(lat / samples).toFixed(6), (lon / samples).toFixed(6), Math.round(alt / samples),
            (hdop / samples).toFixed(1), Math.round(satellites / samples)];
        }
        clear();
        return r;
      },
      start: () => {
        let settings = require("Storage").readJSON("workoutpick.json", true) || {};
        interval = (settings.activity && settings.activity.gpsInterval) || 0;
        hasFix = false;
        found = false;
        Bangle.on("GPS", onGPS);
        wake();
      },
      stop: () => {
        if (timeout) clearTimeout(timeout);
        timeout = undefined;
        awake = false;
        hasFix = false;
        Bangle.removeListener("GPS", onGPS);
        Bangle.setGPSPower(0, "workoutpick");
      },
      draw: (x, y) => g.setColor(hasFix ? "#0f0" : "#f88").drawImage(atob("DAwBEAKARAKQE4DwHkPqPRGKAEAA"), x, y)
    };
  };
})
