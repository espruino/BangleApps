(function () {
  var PRESS_GAP_MS = 550;
  var storage = require("Storage");
  var settings = storage.readJSON("refapp.settings.json", true) || {};
  var profiles = require("refappprofiles").profiles;
  var profile = profiles[settings.sport] || profiles.football;
  var setTarget = settings.setTarget >= 2 && settings.setTarget <= 99 ? settings.setTarget : profile.setTarget;
  var decidingTarget = settings.decidingTarget >= 2 && settings.decidingTarget <= 99 ? settings.decidingTarget : profile.decidingTarget;
  var setsToWin = settings.setsToWin >= 1 && settings.setsToWin <= 5 ? settings.setsToWin : profile.setsToWin;
  var BACKGROUND = "#000000";
  var FOREGROUND = "#ffffff";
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
  var selectedPenalty = -1;
  var penaltyFooter = 36;
  var scores = [0, 0];
  var teamNames = [settings.a || "Team A", settings.b || "Team B"];
  var sets = [0, 0];
  var pointValues = Array.isArray(settings.points) ? settings.points.filter(function (value) {
    return value >= 1 && value <= 10 && value === Math.floor(value);
  }) : profile.points;
  if (!pointValues.length) pointValues = profile.points;
  var pointIndex = 0;
  var penaltyTypes = [];
  (Array.isArray(settings.penalties) ? settings.penalties : profile.penalties).slice(0, 3).forEach(function (type) {
    if (type && type.seconds >= 15 && type.seconds <= 600) {
      penaltyTypes.push({ name: type.name || "Penalty", seconds: Math.round(type.seconds) });
    }
  });
  var scoreButtonWidth = Math.floor(g.getWidth() * 0.28);
  var dragStart;
  var dragSwiped = false;
  var lastSwipeAt = -1;
  var lastScreen;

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

  function draw() {
    var running = gameStartedAt !== undefined;
    var elapsed = elapsedAt(pauseRequestedAt === undefined ? getTime() : pauseRequestedAt);
    var limit = periodStart + activeMinutes * 60;
    var alert = false;
    if (!profile.setTarget && elapsed >= limit) {
      if (!periodAlerted) alert = settings.buzzGame !== false;
      periodAlerted = true;
      if (running && !stoppage) {
        gameElapsed = limit;
        gameStartedAt = undefined;
        elapsed = limit;
      }
    }
    while (penaltyDeadlines.length && penaltyDeadlines[0] <= elapsed) {
      penaltyDeadlines.shift();
      alert = alert || settings.buzzPenalty !== false;
    }
    if (alert) Bangle.buzz(700);
    if (inSettings) return;

    if (page === "score") {
      drawScore();
      return;
    }
    if (page === "penalties") {
      drawPenaltyPicker();
      return;
    }

    var gameTime = formatTime(countUp
      ? (period - 1) * gameMinutes * 60 + Math.floor(elapsed - periodStart)
      : Math.max(0, Math.ceil(limit - elapsed)));
    var penaltyTimes = penaltyDeadlines.map(function (deadline) {
      return formatTime(Math.ceil(deadline - elapsed));
    });
    var ready = canAdvancePeriod();
    var screen = period + "/" + gameTime + "/" + penaltyTimes.join("/") + "/" + ready;
    if (screen === lastScreen) return;
    lastScreen = screen;

    var width = g.getWidth();
    var height = g.getHeight();
    g.reset().setBgColor(BACKGROUND).clear().setColor(FOREGROUND);
    g.setFontAlign(0, 0);
    drawClockTime(gameTime, width, height);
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
    var columns = penaltyTimes.length === 1 ? 1 :
      Math.max(2, Math.ceil(Math.sqrt(penaltyTimes.length / 2)));
    var rows = Math.ceil(penaltyTimes.length / columns);
    var cellWidth = width / columns;
    var penaltyTop = Math.round(height * 0.72);
    var rowHeight = (height - penaltyTop - 4) / rows;
    var timerFont = Math.max(1, Math.min(36, Math.floor(rowHeight - 2)));
    g.setFont("Vector", timerFont);
    var timerWidth = g.stringWidth("00:00");
    if (timerWidth > cellWidth - 4) {
      g.setFont("Vector", Math.max(1, Math.floor(timerFont * (cellWidth - 4) / timerWidth)));
    }
    penaltyTimes.forEach(function (time, index) {
      var row = Math.floor(index / columns);
      var rowCount = Math.min(columns, penaltyTimes.length - row * columns);
      var x = (width - rowCount * cellWidth) / 2 + (index % columns + 0.5) * cellWidth;
      var top = penaltyTop + row * rowHeight;
      g.drawString(time, x, top + rowHeight / 2);
      penaltyCells.push({ x: x - cellWidth / 2, y: top, w: cellWidth, h: rowHeight });
    });
    g.flip();
  }

  function drawClockTime(time, width, height) {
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
    var totalWidth = digitWidth * (time.length - 1) + separatorWidth;
    if (totalWidth > available) {
      font = Math.floor(font * available / totalWidth);
      g.setFont("Vector", font);
      digitWidth = measureDigits();
      separatorWidth = g.stringWidth(":");
      totalWidth = digitWidth * (time.length - 1) + separatorWidth;
    }

    // Balance the empty space inside the two outside digit slots.
    var edgeBalance = (g.stringWidth(time.charAt(0)) -
      g.stringWidth(time.charAt(time.length - 1))) / 4;
    // Match the visible glyph bounds on the Bangle.js 2 vector font.
    var opticalOffset = Math.round(font / 22);
    var x = (width - totalWidth) / 2 + edgeBalance + opticalOffset;
    var y = Math.round(height / 2) + opticalOffset;
    for (var index = 0; index < time.length; index++) {
      var character = time.charAt(index);
      var slot = character === ":" ? separatorWidth : digitWidth;
      g.drawString(character, Math.round(x + slot / 2), y);
      x += slot;
    }
  }

  function drawSettingsIcon() {
    g.setColor(FOREGROUND);
    g.drawCircle(18, 18, 9);
    g.drawCircle(18, 18, 4);
    for (var index = 0; index < 8; index++) {
      var angle = index * Math.PI / 4;
      var x = Math.cos(angle);
      var y = Math.sin(angle);
      g.drawLine(Math.round(18 + x * 9), Math.round(18 + y * 9),
        Math.round(18 + x * 14), Math.round(18 + y * 14));
    }
  }

  function scoreRowHeight() {
    return (g.getHeight() - (profile.setTarget ? 36 : 24)) / 2;
  }

  function labelThatFits(label, width) {
    if (g.stringWidth(label) <= width) return label;
    do { label = label.slice(0, -1); }
    while (label.length && g.stringWidth(label + "...") > width);
    return label + "...";
  }

  function drawScore() {
    var screen = "score/" + scores.join("/") + "/" + sets.join("/") + "/" + pointIndex + "/" + period;
    if (screen === lastScreen) return;
    lastScreen = screen;

    var width = g.getWidth();
    var height = g.getHeight();
    var rowHeight = scoreRowHeight();
    g.reset().setBgColor(BACKGROUND).clear();
    g.setFontAlign(0, 0);
    g.setColor(FOREGROUND).setFont("Vector", 17);
    if (profile.setTarget) {
      var won = matchWon();
      var winner = setWinner();
      g.drawString((won ? "" : "Set " + period + "  |  ") + "Sets " + sets.join(":"), width / 2, height - 27);
      var action = won ? "Match ended" : winner < 0 ? "Play to " + currentSetTarget() :
        sets[winner] + 1 >= setsToWin ? "Finish match >" : "Next set >";
      g.setFont("Vector", 18).drawString(action, width / 2, height - 10);
    } else {
      var footer = pointValues.length > 1 ? "Points: " + pointValues[pointIndex] : "Period " + period + "/" + periods;
      g.drawString(footer, width / 2, height - 12);
    }
    scores.forEach(function (score, team) {
      var top = team * rowHeight;
      var buttonY = Math.round(top + rowHeight * 0.64);
      var left = Math.round(scoreButtonWidth / 2);
      var right = width - 1 - left;
      g.fillRect(left - 9, buttonY - 1, left + 9, buttonY + 1);
      g.fillRect(right - 9, buttonY - 1, right + 9, buttonY + 1);
      g.fillRect(right - 1, buttonY - 9, right + 1, buttonY + 9);
      var name = teamNames[team];
      var nameSpace = width - (team === 0 && profile.setTarget ? 2 * SETTINGS_AREA : 12);
      g.setFont("Vector", 18);
      g.drawString(labelThatFits(name, nameSpace), width / 2, top + 16);
      g.setFont("Vector", 48);
      var scoreText = String(score);
      var availableWidth = width - 2 * scoreButtonWidth - 4;
      var textWidth = g.stringWidth(scoreText);
      if (textWidth > availableWidth) {
        g.setFont("Vector", Math.max(1, Math.floor(48 * availableWidth / textWidth)));
      }
      g.drawString(scoreText, width / 2, buttonY + 3);
    });
    if (profile.setTarget) drawSettingsIcon();
    g.flip();
  }

  function drawPenaltyPicker() {
    var screen = "penalties/" + selectedPenalty;
    if (lastScreen === screen) return;
    lastScreen = screen;
    var width = g.getWidth();
    var footerTop = g.getHeight() - penaltyFooter;
    var rowHeight = footerTop / penaltyTypes.length;
    g.reset().setBgColor(BACKGROUND).clear().setColor(FOREGROUND);
    g.setFontAlign(0, 0);
    penaltyTypes.forEach(function (type, index) {
      var centerY = (index + 0.5) * rowHeight;
      if (index === selectedPenalty) g.drawRect(3, index * rowHeight + 2, width - 4, (index + 1) * rowHeight - 2);
      g.setFont("Vector", 16);
      g.drawString(labelThatFits(type.name, width - 16), width / 2, centerY - 10);
      g.setFont("Vector", 20).drawString(formatTime(type.seconds), width / 2, centerY + 9);
      if (index) g.drawLine(15, index * rowHeight, width - 16, index * rowHeight);
    });
    if (selectedPenalty >= 0) g.drawRect(8, footerTop + 4, width - 9, g.getHeight() - 3);
    g.setFont("Vector", 18).drawString(selectedPenalty >= 0 ? "Start penalty" : "Choose penalty",
      width / 2, footerTop + 19);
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

  function onPress() {
    var now = getTime();
    if (pendingPress !== undefined) clearTimeout(pendingPress);
    pressCount++;
    // Keep the display at the first press until we know if it was a pause.
    pauseRequestedAt = pressCount === 1 && gameStartedAt !== undefined ? now : undefined;
    if (pressCount === 4) {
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
      if (count === 2) {
        addPenalty(penaltyTypes[0], now);
      } else if (count === 1) {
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

  function openSettings() {
    var source = storage.read("refapp.settings.js");
    if (!source) return;
    var original = storage.read("refapp.settings.json");
    inSettings = true;
    if (buttonWatch !== undefined) clearWatch(buttonWatch);
    buttonWatch = undefined;
    if (pendingPress !== undefined) clearTimeout(pendingPress);
    pendingPress = pauseRequestedAt = undefined;
    pressCount = 0;
    eval(source)(function () {
      E.showMenu();
      var pristine = gameStartedAt === undefined && !gameElapsed && period === 1 &&
        !scores[0] && !scores[1] && !sets[0] && !sets[1] && !penaltyDeadlines.length;
      if (pristine && original !== storage.read("refapp.settings.json")) {
        load("refapp.app.js");
        return;
      }
      inSettings = false;
      lastScreen = undefined;
      watchButton();
      draw();
    }, function () {
      load("refapp.app.js");
    });
  }

  Bangle.on("touch", function (_, point) {
    if (inSettings || dragSwiped || getTime() - lastSwipeAt < 0.12) return;
    if ((page === "clock" || profile.setTarget) && point.x < SETTINGS_AREA && point.y < SETTINGS_AREA) {
      openSettings();
      return;
    }
    if (page === "penalties") {
      var footerTop = g.getHeight() - penaltyFooter;
      if (point.y < footerTop) {
        selectedPenalty = Math.floor(point.y * penaltyTypes.length / footerTop);
      } else if (selectedPenalty >= 0 && point.x >= 8 && point.x < g.getWidth() - 8) {
        addPenalty(penaltyTypes[selectedPenalty], getTime());
        page = "clock";
      }
      draw();
      return;
    }
    if (page === "score") {
      var rowHeight = scoreRowHeight();
      if (point.y >= 2 * rowHeight) {
        if (profile.setTarget) finishSet();
        else pointIndex = (pointIndex + 1) % pointValues.length;
        drawScore();
        return;
      }
      var team = Math.floor(point.y / rowHeight);
      if (team < 0 || team >= scores.length || point.y % rowHeight < 25) return;
      var width = g.getWidth();
      if (profile.setTarget && matchWon()) return;
      if (point.x < scoreButtonWidth) {
        scores[team] = Math.max(0, scores[team] - pointValues[pointIndex]);
      } else if (point.x >= width - scoreButtonWidth) {
        scores[team] += pointValues[pointIndex];
      }
      drawScore();
      return;
    }
    if (point.y >= g.getHeight() * 0.72) {
      if (point.type === 2) {
        var index = penaltyCells.findIndex(function (cell) {
          return point.x >= cell.x && point.x < cell.x + cell.w &&
            point.y >= cell.y && point.y < cell.y + cell.h;
        });
        if (index >= 0) {
          penaltyDeadlines.splice(index, 1);
          draw();
        }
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
      else if (penaltyTypes.length) {
        selectedPenalty = -1;
        page = "penalties";
      }
    }
    else if ((page === "score" && horizontal > 0) || (page === "penalties" && horizontal < 0)) page = "clock";
    draw();
  }

  Bangle.on("swipe", onSwipe);
  Bangle.on("drag", function (event) {
    if (inSettings) return;
    if (!event.b) {
      dragStart = undefined;
      dragSwiped = false;
      return;
    }
    if (!dragStart) dragStart = { x: event.x, y: event.y };
    var dx = event.x - dragStart.x;
    var dy = event.y - dragStart.y;
    if (dragSwiped || Math.abs(dx) < 24 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    dragSwiped = true;
    onSwipe(dx);
  });

  if (profile.setTarget) page = "score";
  g.clear(true);
  draw();
  watchButton();
  setInterval(draw, 100);
})();
