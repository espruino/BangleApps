(function () {
  var PRESS_GAP_MS = 550;
  var storage = require("Storage");
  var settings = storage.readJSON("refapp.settings.json", true) || {};
  var rules = require("refappprofiles");
  var profiles = rules.profiles;
  var profile = profiles[settings.sport] || profiles.football;
  var setTarget = settings.setTarget >= 2 && settings.setTarget <= 99 ? settings.setTarget : profile.setTarget;
  var decidingTarget = settings.decidingTarget >= 2 && settings.decidingTarget <= 99 ? settings.decidingTarget : profile.decidingTarget;
  var setsToWin = settings.setsToWin >= 1 && settings.setsToWin <= 5 ? settings.setsToWin : profile.setsToWin;
  var BACKGROUND = g.theme.bg;
  var FOREGROUND = g.theme.fg;
  var SETTINGS_AREA = 38;
  var gameMinutes = settings.minutes >= 1 && settings.minutes <= 90 ? Math.round(settings.minutes) : profile.minutes;
  var periods = settings.periods >= 1 && settings.periods <= 9 ? Math.round(settings.periods) : profile.periods;
  var countUp = settings.countUp === undefined ? profile.countUp : settings.countUp;
  var stoppage = countUp && (settings.stoppage === undefined ? profile.stoppage : settings.stoppage);
  var period = 1;
  var activeMinutes = gameMinutes;
  var periodStart = 0;
  var periodAlerted = false;
  var gameElapsed = 0;
  var gameStartedAt;
  var penaltyDeadlines = [];
  var penaltyCells = [];
  var pendingPress;
  var pauseRequestedAt;
  var pressCount = 0;
  var buttonWatch;
  var inSettings = false;
  var page = "clock";
  var settingsIcon = atob("HByBAAA/wAAD/AAAcOAABgYAHuB3gf4H+DuAHcMAAAxwAADuAfgH4D/AdwcODjhgYcGGBhgYYGGDhgYccHDg7gP8B+AfgHcAAA4wAADDuAHcH+B/ge4HeABgYAAHDgAAP8AAA/wA");
  var scores = [0, 0];
  var teamNames = [settings.a || "HOME", settings.b || "AWAY"];
  var sets = [0, 0];
  function teamColors(config) {
    return [rules.colors[config.colorA] || rules.colors.Blue, rules.colors[config.colorB] || rules.colors.Red];
  }
  var colors = teamColors(settings);

  function teamInk(color) {
    return color === rules.colors.Blue || color === rules.colors.Red ? "#ffffff" : "#000000";
  }

  function enabledPenalties(config) {
    var types = Array.isArray(config.penalties) ? config.penalties : profile.penalties;
    return types.slice(0, 3).filter(function (type) {
      return type && type.seconds >= 15 && type.seconds <= 600;
    }).map(function (type) {
      return { name: type.name || "Penalty", seconds: Math.round(type.seconds) };
    });
  }
  var penaltyTypes = enabledPenalties(settings);
  var width = g.getWidth();
  var height = g.getHeight();
  var scoreMiddle = Math.floor(width / 2);
  var scoreBottom = height - (profile.setTarget ? 42 : 0);
  var scoreTop = profile.setTarget ? SETTINGS_AREA : 30;
  var minusTop = scoreBottom - (profile.setTarget ? 34 : 44);
  var dragStart;
  var dragSwiped = false;
  var lastSwipeAt = -1;
  var lastScreen;
  var clockLayout;
  var wakeup;

  function formatTime(seconds) {
    var minutes = Math.floor(seconds / 60);
    var remainder = seconds % 60;
    return (minutes < 10 ? "0" : "") + minutes + ":" +
      (remainder < 10 ? "0" : "") + remainder;
  }

  function elapsedAt(now) {
    return gameElapsed + (gameStartedAt === undefined ? 0 : now - gameStartedAt);
  }

  function canAdvancePeriod() {
    return periodAlerted && gameStartedAt === undefined &&
      (period < periods || (profile.overtime && scores[0] === scores[1]));
  }

  function scheduleClock(elapsed, limit) {
    if (wakeup !== undefined) {
      clearTimeout(wakeup);
      wakeup = undefined;
    }
    if (gameStartedAt === undefined || pauseRequestedAt !== undefined) return;

    // Hidden clocks only need to wake for a period or penalty alarm.
    var next = periodAlerted ? Infinity : limit - elapsed;
    if (penaltyDeadlines.length) next = Math.min(next, penaltyDeadlines[0] - elapsed);
    if (!inSettings && page === "clock") {
      next = Math.min(next, 1 - (elapsed - periodStart) % 1);
      // A penalty may start partway through a match-clock second.
      for (var i = 0; i < penaltyDeadlines.length; i++) {
        var fraction = (penaltyDeadlines[i] - elapsed) % 1;
        if (fraction > 0) next = Math.min(next, fraction);
      }
    }
    if (next !== Infinity) wakeup = setTimeout(tick, Math.max(1, Math.ceil(next * 1000)));
  }

  function tick() {
    wakeup = undefined;
    draw();
  }

  function draw() {
    var elapsed = elapsedAt(pauseRequestedAt === undefined ? getTime() : pauseRequestedAt);
    var limit = periodStart + activeMinutes * 60;
    var alert = false;
    if (!profile.setTarget && elapsed >= limit) {
      if (!periodAlerted) alert = settings.buzzGame !== false;
      periodAlerted = true;
      if (gameStartedAt !== undefined && !stoppage) {
        gameElapsed = limit;
        gameStartedAt = undefined;
        elapsed = limit;
      }
    }
    while (penaltyDeadlines.length && penaltyDeadlines[0] <= elapsed) {
      penaltyDeadlines.shift();
      alert = alert || settings.buzzPenalty !== false;
    }
    scheduleClock(elapsed, limit);
    if (alert) Bangle.buzz(700);
    if (inSettings) return;

    if (page === "score") {
      if (lastScreen !== "score") drawScore();
      return;
    }
    if (page === "penalties") {
      drawPenaltyPicker();
      return;
    }

    var gameTime = countUp
      ? (period - 1) * gameMinutes * 60 + Math.floor(elapsed - periodStart)
      : Math.max(0, Math.ceil(limit - elapsed));
    var penaltyTimes = penaltyDeadlines.map(function (deadline) {
      return Math.ceil(deadline - elapsed);
    });
    var ready = canAdvancePeriod();
    var screen = period + "/" + gameTime + "/" + penaltyTimes.join("/") + "/" + ready;
    if (screen === lastScreen) return;
    lastScreen = screen;

    g.reset().setBgColor(BACKGROUND).clear().setColor(FOREGROUND);
    g.setFontAlign(0, 0);
    var count = penaltyTimes.length;
    var columns = count <= 2 ? Math.max(1, count) : Math.max(2, Math.ceil(Math.sqrt(count / 2)));
    var rows = Math.ceil(count / columns);
    // Keep the header clear and give each extra timer row more room.
    var lift = Math.min(24, Math.max(0, rows - 1) * 9);
    drawClockTime(formatTime(gameTime), height / 2 - lift);
    drawSettingsIcon();
    if (ready) {
      g.setFont("Vector", 19).drawString(period < periods ? profile.next || "Next period" : "Overtime",
        (width + SETTINGS_AREA) / 2, 20);
    }
    penaltyCells = [];

    if (!penaltyTimes.length) {
      g.flip();
      return;
    }
    var cellWidth = width / columns;
    var penaltyTop = Math.round(height * 0.72 - lift * 1.5);
    var rowHeight = (height - penaltyTop - 4) / rows;
    var timerFont = Math.max(1, Math.min(36, Math.floor(rowHeight - 2)));
    g.setFont("Vector", timerFont);
    var availableWidth = cellWidth - Math.min(16, cellWidth * 0.2);
    var timerWidth = g.stringWidth("00:00");
    if (timerWidth > availableWidth) {
      timerFont = Math.max(1, Math.floor(timerFont * availableWidth / timerWidth));
      g.setFont("Vector", timerFont);
    }
    var offset = Math.round(timerFont / 22);
    penaltyTimes.forEach(function (time, index) {
      var row = Math.floor(index / columns);
      var rowCount = Math.min(columns, penaltyTimes.length - row * columns);
      var x = (width - rowCount * cellWidth) / 2 + (index % columns + 0.5) * cellWidth;
      var top = penaltyTop + row * rowHeight;
      var y = Math.round(top + rowHeight / 2);
      if (index % columns && timerFont >= 8) {
        var divider = Math.round(x - cellWidth / 2);
        var halfHeight = Math.floor(timerFont / 3);
        g.drawLine(divider, y - halfHeight, divider, y + halfHeight);
      }
      g.drawString(formatTime(time), Math.round(x) + offset, y + offset);
      penaltyCells.push({ x: x - cellWidth / 2, y: top, w: cellWidth, h: rowHeight });
    });
    g.flip();
  }

  function measureClock(length) {
    function measureDigits() {
      var widest = 0;
      for (var digit = 0; digit < 10; digit++) {
        widest = Math.max(widest, g.stringWidth(String(digit)));
      }
      return widest;
    }

    var font = 72;
    var available = width - 24;
    g.setFont("Vector", font);
    var digitWidth = measureDigits();
    var separatorWidth = g.stringWidth(":");
    var totalWidth = digitWidth * (length - 1) + separatorWidth;
    if (totalWidth > available) {
      font = Math.floor(font * available / totalWidth);
      g.setFont("Vector", font);
      digitWidth = measureDigits();
      separatorWidth = g.stringWidth(":");
      totalWidth = digitWidth * (length - 1) + separatorWidth;
    }

    return { length: length, font: font, digit: digitWidth, separator: separatorWidth,
      width: totalWidth, offset: Math.round(font / 22) };
  }

  function drawClockTime(time, centerY) {
    if (!clockLayout || clockLayout.length !== time.length) {
      clockLayout = measureClock(time.length);
    }
    var layout = clockLayout;
    g.setFont("Vector", layout.font);
    // Balance the empty space inside the two outside digit slots.
    var edgeBalance = (g.stringWidth(time.charAt(0)) -
      g.stringWidth(time.charAt(time.length - 1))) / 4;
    var x = (width - layout.width) / 2 + edgeBalance + layout.offset;
    var y = Math.round(centerY) + layout.offset;
    for (var index = 0; index < time.length; index++) {
      var character = time.charAt(index);
      var slot = character === ":" ? layout.separator : layout.digit;
      g.drawString(character, Math.round(x + slot / 2), y);
      x += slot;
    }
  }

  function drawSettingsIcon() {
    g.setColor(profile.setTarget ? teamInk(colors[0]) : FOREGROUND).drawImage(settingsIcon, 4, 4);
  }

  function labelThatFits(label, width) {
    if (g.stringWidth(label) <= width) return label;
    do { label = label.slice(0, -1); }
    while (label.length && g.stringWidth(label + "...") > width);
    return label + "...";
  }

  function drawScore() {
    lastScreen = "score";

    g.reset().setBgColor(BACKGROUND).clear();
    g.setFontAlign(0, 0);
    g.setColor(FOREGROUND);
    if (profile.setTarget) {
      var won = matchWon();
      var winner = setWinner();
      g.drawLine(0, scoreBottom, width - 1, scoreBottom);
      g.setFont("Vector", 15).drawString((won ? "" : "Set " + period + "  |  ") + "Sets " + sets.join(":"), width / 2, height - 31);
      var action = won ? "Match ended" : winner < 0 ? "Play to " + currentSetTarget() :
        sets[winner] + 1 >= setsToWin ? "Finish match >" : "Next set >";
      if (!won && winner >= 0) {
        g.fillRect(0, height - 22, width - 1, height - 1);
        g.setColor(BACKGROUND);
      }
      g.setFont("Vector", 17).drawString(action, width / 2, height - 10);
    }
    scores.forEach(function (score, team) {
      var left = team ? scoreMiddle + 1 : 0;
      var right = team ? width - 1 : scoreMiddle - 2;
      var center = Math.round((left + right) / 2);
      var teamColor = colors[team];
      g.setColor(teamColor).fillRect(left, 0, right, minusTop - 1);
      var inset = profile.setTarget && !team ? SETTINGS_AREA : 0;
      g.setColor(teamInk(teamColor)).setFont("Vector", inset ? 12 : 15);
      g.drawString(labelThatFits(teamNames[team], right - left - inset - 4),
        center + inset / 2, 15);

      var scoreText = String(score);
      var size = minusTop - scoreTop - 4;
      var availableWidth = right - left - 5;
      g.setFont("Vector", size);
      var textWidth = g.stringWidth(scoreText);
      if (textWidth > availableWidth) {
        size = Math.max(1, Math.floor(size * availableWidth / textWidth));
        g.setFont("Vector", size);
      }
      // Compensate for the vector font's side bearing and baseline.
      var offset = Math.round(size / 22);
      var scoreY = Math.round((scoreTop + minusTop) / 2);
      g.drawString(scoreText, center + offset, scoreY + offset);
      var minusY = Math.floor((minusTop + scoreBottom) / 2);
      g.setColor(FOREGROUND).fillRect(center - 15, minusY - 2, center + 15, minusY + 2);
    });
    if (profile.setTarget) drawSettingsIcon();
    g.flip();
  }

  function drawPenaltyPicker() {
    if (lastScreen === "penalties") return;
    lastScreen = "penalties";
    g.reset().setBgColor(BACKGROUND).clear().setColor(FOREGROUND);
    g.setFontAlign(0, 0);
    if (!penaltyTypes.length) {
      g.setFont("Vector", 17).drawString("No penalties", width / 2, 52);
      g.drawRect(8, 84, width - 9, 144);
      g.drawString("Set durations", width / 2, 114);
      g.flip();
      return;
    }
    var count = penaltyTypes.length;
    var rowHeight = height / count;
    var labels = penaltyTypes.map(function (type) {
      var duplicate = penaltyTypes.some(function (other) {
        return other !== type && other.seconds === type.seconds;
      });
      return duplicate || !/^Penalty( [1-3])?$/.test(type.name) ? type.name : "";
    });
    var nameHeight = labels.some(Boolean) ? 20 : 0;
    var timeSize = Math.min(60, Math.floor(rowHeight - nameHeight - 10));
    g.setFont("Vector", timeSize);
    var timeWidth = g.stringWidth("00:00");
    if (timeWidth > width - 16) timeSize = Math.floor(timeSize * (width - 16) / timeWidth);

    penaltyTypes.forEach(function (type, index) {
      var centerY = (index + 0.5) * rowHeight;
      if (index) {
        var top = Math.ceil(index * rowHeight);
        g.drawLine(12, top, width - 13, top);
      }
      if (labels[index]) {
        g.setFont("Vector", 16);
        g.drawString(labelThatFits(labels[index], width - 16), scoreMiddle, Math.round(centerY - timeSize / 2));
        centerY += nameHeight / 2;
      }
      var offset = Math.round(timeSize / 22);
      g.setFont("Vector", timeSize).drawString(formatTime(type.seconds),
        scoreMiddle + offset, Math.round(centerY) + offset);
    });
    g.flip();
  }

  function addPenalty(type, now) {
    if (!type || profile.setTarget) return;
    var elapsed = elapsedAt(now);
    if (!stoppage && elapsed >= periodStart + activeMinutes * 60) return;
    penaltyDeadlines.push(elapsed + type.seconds);
    penaltyDeadlines.sort(function (a, b) { return a - b; });
  }

  function matchWon() {
    return sets[0] >= setsToWin || sets[1] >= setsToWin;
  }

  function currentSetTarget() {
    return period === 2 * setsToWin - 1 ? decidingTarget : setTarget;
  }

  function setWinner() {
    if (matchWon()) return -1;
    var target = currentSetTarget();
    if (scores[0] >= target && scores[0] - scores[1] >= 2) return 0;
    if (scores[1] >= target && scores[1] - scores[0] >= 2) return 1;
    return -1;
  }

  function finishSet() {
    var winner = setWinner();
    if (winner < 0) return;
    sets[winner]++;
    if (sets[winner] < setsToWin) {
      scores = [0, 0];
      period++;
    }
    if (settings.buzzGame !== false) Bangle.buzz(700);
  }

  function requestPenalty(now) {
    if (penaltyTypes.length === 1) {
      addPenalty(penaltyTypes[0], now);
      page = "clock";
    } else page = "penalties";
  }

  function onPress() {
    var now = getTime();
    if (pendingPress !== undefined) clearTimeout(pendingPress);
    pressCount++;
    // Keep the display at the first press until we know if it was a pause.
    pauseRequestedAt = pressCount === 1 && gameStartedAt !== undefined ? now : undefined;
    if (pressCount === 2) requestPenalty(now);
    if (pressCount === 4) {
      page = "clock";
      pendingPress = undefined;
      pressCount = 0;
      penaltyDeadlines = [];
      draw();
      return;
    }
    pendingPress = setTimeout(function () {
      pendingPress = undefined;
      var count = pressCount;
      pressCount = 0;
      if (count === 1) {
        if (gameStartedAt !== undefined) {
          gameElapsed = elapsedAt(now);
          gameStartedAt = undefined;
        } else if (stoppage || gameElapsed < periodStart + activeMinutes * 60) {
          gameStartedAt = now;
        }
      }
      pauseRequestedAt = undefined;
      draw();
    }, PRESS_GAP_MS);
    draw();
  }

  function watchButton() {
    if (!profile.setTarget) {
      buttonWatch = setWatch(onPress, BTN, { repeat: true, edge: "rising", debounce: 40 });
    }
  }

  function openSettings(editPenalties) {
    var source = storage.read("refapp.settings.js");
    if (!source) return;
    var original = storage.read("refapp.settings.json");
    inSettings = true;
    if (buttonWatch !== undefined) clearWatch(buttonWatch);
    buttonWatch = undefined;
    if (pendingPress !== undefined) clearTimeout(pendingPress);
    pendingPress = pauseRequestedAt = undefined;
    pressCount = 0;
    draw();
    var hasProgress = gameStartedAt !== undefined || gameElapsed > 0 || period > 1 ||
      scores[0] > 0 || scores[1] > 0 || sets[0] > 0 || sets[1] > 0 || penaltyDeadlines.length > 0;
    eval(source)(function () {
      E.showMenu();
      var changed = original !== storage.read("refapp.settings.json");
      if (!editPenalties && !hasProgress && changed) {
        load("refapp.app.js");
        return;
      }
      if (changed) {
        var updated = storage.readJSON("refapp.settings.json", true) || {};
        penaltyTypes = enabledPenalties(updated);
        if (editPenalties && penaltyTypes.length === 1) page = "clock";
        colors = teamColors(updated);
        settings.buzzGame = updated.buzzGame;
        settings.buzzPenalty = updated.buzzPenalty;
      }
      inSettings = false;
      lastScreen = undefined;
      watchButton();
      draw();
    }, function () {
      load("refapp.app.js");
    }, hasProgress, editPenalties);
  }

  Bangle.on("touch", function (_, point) {
    if (inSettings || dragSwiped || getTime() - lastSwipeAt < 0.12) return;
    if ((page === "clock" || profile.setTarget) && point.x < SETTINGS_AREA && point.y < SETTINGS_AREA) {
      openSettings();
      return;
    }
    if (page === "penalties") {
      if (!penaltyTypes.length) {
        if (point.y >= 84 && point.y <= 144) openSettings(true);
        return;
      }
      var index = Math.floor(point.y * penaltyTypes.length / height);
      if (!penaltyTypes[index]) return;
      if (pressCount >= 2) {
        clearTimeout(pendingPress);
        pendingPress = undefined;
        pressCount = 0;
      }
      addPenalty(penaltyTypes[index], getTime());
      page = "clock";
      draw();
      return;
    }
    if (page === "score") {
      if (profile.setTarget && point.y >= scoreBottom) {
        finishSet();
        drawScore();
        return;
      }
      if (point.y < scoreTop || (profile.setTarget && matchWon())) return;
      if (point.x === scoreMiddle - 1 || point.x === scoreMiddle) return;
      var team = point.x < scoreMiddle ? 0 : 1;
      if (point.y < minusTop) scores[team]++;
      else scores[team] = Math.max(0, scores[team] - 1);
      drawScore();
      return;
    }
    if (point.type === 2 && penaltyCells.length) {
      var index = penaltyCells.findIndex(function (cell) {
        return point.x >= cell.x && point.x < cell.x + cell.w &&
          point.y >= cell.y && point.y < cell.y + cell.h;
      });
      if (index >= 0) {
        penaltyDeadlines.splice(index, 1);
        draw();
      }
      return;
    }
    if (point.x >= SETTINGS_AREA && point.y < SETTINGS_AREA && canAdvancePeriod()) {
      period++;
      if (period > periods) activeMinutes = profile.overtime;
      periodStart = gameElapsed;
      periodAlerted = false;
      draw();
    }
  });

  function onSwipe(horizontal) {
    if (inSettings || !horizontal || profile.setTarget) return;
    var now = getTime();
    if (now - lastSwipeAt < 0.25) return;
    lastSwipeAt = now;
    if (page === "clock") {
      if (horizontal < 0) page = "score";
      else requestPenalty(now);
    } else if ((page === "score" && horizontal > 0) || (page === "penalties" && horizontal < 0)) page = "clock";
    draw();
  }

  Bangle.on("swipe", function (horizontal) {
    if (!dragSwiped) onSwipe(horizontal);
  });
  Bangle.on("drag", function (event) {
    if (!event.b) {
      if (dragSwiped) lastSwipeAt = getTime();
      dragStart = undefined;
      dragSwiped = false;
      return;
    }
    if (inSettings) return;
    if (!dragStart) dragStart = { x: event.x, y: event.y };
    var dx = event.x - dragStart.x;
    var dy = event.y - dragStart.y;
    if (dragSwiped || Math.abs(dx) < 24 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    dragSwiped = true;
    onSwipe(dx);
  });

  if (profile.setTarget) page = "score";
  draw();
  watchButton();
})();
