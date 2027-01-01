{
let interval;
let rxBuffer = ""; // accumulates incoming chunks
let queue = [];
let sending = false;

function queueSend(msg) {
  queue.push(msg);
  sendNext();
}

function isToday(ms) {
  const dateToCheck = new Date(ms);
  const today = new Date();

  return dateToCheck.getDate() === today.getDate() &&
         dateToCheck.getMonth() === today.getMonth() &&
         dateToCheck.getFullYear() === today.getFullYear();
}

function sendNext() {
  if (sending) return;
  if (!queue.length) return;

  sending = true;

  Bluetooth.write(queue.shift());

  setTimeout(function() {
    sending = false;
    sendNext();
  },40);
}

exports.sendSystemData = function () {
  let data = {
    type: "systemInfo",
    batt: E.getBattery()
  };
  sendData(JSON.stringify(data));
};

function updateWeatherData(d) {
  let weatherEvent = {
    t: "weather",
    temp: d.temp,
    feels: d.feels,
    hi: d.hi,
    lo: d.lo,
    hum: d.hum,
    rain: d.rain,
    uv: d.uv,
    code: d.code,
    txt: d.txt,
    wind: d.wind,
    wdir: d.wdir,
    loc: d.loc
  };
  const numFields = [
    "code",
    "wdir",
    "temp",
    "feels",
    "hi",
    "lo",
    "hum",
    "wind",
    "uv",
    "rain"
  ];
  numFields.forEach((field) => {
    if (weatherEvent[field] != null) weatherEvent[field] = +weatherEvent[field];
  });
  require("weather").update(weatherEvent);
}

function sendData(dataString, forceSend) {
  if (global.phoneConnected || forceSend) {
      queueSend("bwRX:"+dataString+"\n");
  } else {
    print("Phone not connected");
  }
}
function sendHRVData(){
  try {
    let hrv=require("hrvtracking").getRecentData();
    let baseline=hrv.hrvBaseline
    hrv=hrv.latestHrv
    if(isToday(hrv.timestamp)){


      let obj={
        type:"hrv",
        time:hrv.timestamp,
        hrv:hrv.avgHrv,
        baseline:baseline
      }
      setTimeout(function () {
        sendData(JSON.stringify(obj));
      }, 3000);
    }
  } catch (error) {
     return;
  } 
}
/*
Expects object containing any of these:
* bpm
* movement
* bpmConfidence
* 
auto-adds steps cumulative and battery
*/

function sendRawHealthData(data) {
  let sendableData = {
    type: "health",
    steps: Bangle.getHealthStatus("day").steps,
    start: Date.now(),
    end: Date.now(),
    battery: E.getBattery()
  };
  if (data.movement) {
    sendableData.movement = data.movement;
    sendableData.state = data.movement <= 150 ? "sedentary" : "moving";
  }
  if (global.calories) {
    sendableData.activeCalories = global.calories.activeCaloriesBurned || 0;
    sendableData.bmrCalories = global.calories.bmrCaloriesBurned || 0;
  }
  if (data.bpmConfidence && data.bpm) {
    if (data.bpmConfidence > 75 && data.bpm != 0) sendableData.hr = data.bpm;
    sendableData.confidence = data.bpmConfidence;
  }
  setTimeout(function () {
    sendData(JSON.stringify(sendableData));
  }, 1500);
}

function sendHealthData() {
  setTimeout(function () {
    sendRawHealthData(Bangle.getHealthStatus("last"));
  }, 1500);
}

function onConnect() {
  sendData("Handshake Successful",true);
  global.phoneConnected = true;
  Bangle.emit("BlueWatchConnected");
  setTimeout(sendHealthData, 1000);
}

function processMessage(raw) {
  raw = raw.trim();
  print("Processing complete message:", raw.length, "chars");
  Bangle.emit("BlueWatchMessage", raw);
  let obj;
  try {
    obj = JSON.parse(raw);
  } catch (error) {
    if (raw.startsWith("RAW: ")) {
      eval(raw.replace("RAW: ", ""));
      return;
    }
    switch (raw) {
      case "Buzz":
        exports.buzz();
        break;
      case "Find Watch":
        if (interval) {
          clearInterval(interval);
          interval = null;
        }
        interval = setInterval(exports.buzz, 1500);
        setTimeout(function () {
          clearInterval(interval);
          interval = null;
        }, 10000);
        break;
      case "Stop Find Watch":
        clearInterval(interval);
        interval = null;
        break;
      case "BlueWatch Connected":
        onConnect();
        break;
      case "Request Health":
        sendHealthData();
        break;
      case "Request HRV":
        sendHRVData();
        break;
      case "Request System Info":
        exports.sendSystemData();
        break;
      default:
        print("Unknown BlueWatch command:", raw);
    }
    return;
  }

  if (obj) {
    print("Got object:", obj);

    switch (obj.id) {
      case "Weather":
        updateWeatherData(obj);
        break;
      case "GPS":
        Bangle.emit("GPS", obj);
        break;
      case "Time":
        updateTime(obj)
        break;
    }
  } 
}
function updateTime(obj){
  if(obj.tz!==undefined){
    let currentSettings = require('Storage').readJSON('setting.json',1)
    E.setTimeZone(obj.tz);
    currentSettings.timezone=obj.tz
    require('Storage').writeJSON('setting.json', currentSettings);
  }
  if(obj.time) setTime(obj.time);
}
function messageReceived(data) {
  // 1. Force conversion to string if it's a byte array
  if (typeof data !== "string") {
    data = String(data);
  }
  rxBuffer += data;
  // 2. Check if the delimiter exists
  let idx = rxBuffer.indexOf("|");

  while (idx !== -1) {
    print("BlueWatch: Received but not ended with |");
    let complete = rxBuffer.substring(0, idx);
    rxBuffer = rxBuffer.substring(idx + 1);

    let finalMsg = complete.trim();
    if (finalMsg.length > 0) {
      processMessage(finalMsg);
    }

    // Check for the next one in the remaining buffer
    idx = rxBuffer.indexOf("|");
  }
}

exports.buzz = function () {
  Bangle.buzz(400);
};
exports.sendData = sendData;
exports.sendJSON = sendData;
exports.sendHealthData = sendHealthData;
exports.sendRawHealthData = sendRawHealthData;
exports.receive = messageReceived;
}