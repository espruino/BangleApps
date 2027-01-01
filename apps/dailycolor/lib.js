let settings;
let getSettings = function () {
  settings = Object.assign(
    require("Storage").readJSON("dailycolor.json", true) || {}
  );
  if (!settings.bgColors) settings.bgColors = ["#0F0", "#FF0", "#F00", "#00F"];
}
let writeSettings = function () {
  require("Storage").writeJSON("dailycolor.json", settings);
}

let shuffleArray = function (array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = array[i]; array[i] = array[j]; array[j] = t;
  }
  return array;
}

let generateQueue = function () {
  settings.colorQueue = [];
  let colors = settings.bgColors.slice();
  shuffleArray(colors);
  colors.forEach(c => settings.colorQueue.push(c));
}

let getDailyColor = function () {
  let dayNow = new Date().getDay();
  let changed = false;

  if (settings.regenerate) {
    settings.regenerate=false;
    exports.regenerateQueue()
    
  }

  if (!settings.colorQueue || settings.colorQueue.length < 1) {
    generateQueue();
    changed = true;
  }

  if (settings.dayChanged === undefined || settings.dayChanged !== dayNow) {
    if (settings.dayChanged !== undefined) {
      settings.colorQueue.shift();
      if (settings.colorQueue.length < 1) generateQueue();
      changed = true;
    }
    settings.dayChanged = dayNow;
    changed = true;
  }

  
  if (changed) {
    writeSettings();
  }
  return settings.colorQueue[0];
}

let colorToRgb = function (color) {
  // Convert Bangle color value back to floating-point RGB range
  color = g.toColor(color);
  return [
    ((color & 0xF800) >> 11) / 31,
    ((color & 0x07E0) >> 5) / 63,
    (color & 0x001F) / 31
  ];
};

let rgbLuminance = function (rgb) {
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};

let findBestContrastingColor = function (baseColor, colorCandidates) {
  // Return the color from `colorCandidates` that contrasts the most
  // from `baseColor`.
  let bestColor = null, bestContrast = 0;
  for (let candidate of colorCandidates) {
    let contrast = Math.abs(rgbLuminance(colorToRgb(baseColor))
                            - rgbLuminance(colorToRgb(candidate)));
    if (contrast > bestContrast) {
      bestContrast = contrast;
      bestColor = candidate;
    }
  }
  return bestColor;
};


getSettings();


exports.getDailyColor = getDailyColor;
exports.colorToRgb = colorToRgb;
exports.rgbLuminance = rgbLuminance;
exports.findBestContrastingColor = findBestContrastingColor;

exports.regenerateQueue = function(){
  generateQueue();
  writeSettings();
};