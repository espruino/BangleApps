{ // must be inside our own scope here so that when we are unloaded everything disappears
  let s = require("Storage");
  // handle customised launcher
  let settings = Object.assign({
    showClocks: true,
    fullscreen: false,
    height: 52
  }, s.readJSON("launch.json", true) || {});
  let font = settings.font;
  if (!font || font=="Vector"/*compat with old settings*/) {
    let fonts = g.getFonts();
    font = fonts.includes("12x20") ? "12x20" : "6x8:2";
    if (fonts.includes("22")) font="22"; // 2v26+
  }
  let height = 0|Math.max(settings.height,12), pad = 2;
  let imgsize = height-pad*2, imgscale = imgsize/48;

  // Load widgets if we need to
  if (!settings.fullscreen) {
    Bangle.loadWidgets();
  } else if (global.WIDGETS) {
    require("widget_utils").hide();
  }
  { // Draw 'placeholder'
    let R = Bangle.appRect, mid = height/2, th = g.setFont(font).stringMetrics("X").height/2;
    g.reset().clearRect(R).setColor("#888");
    for (var y=R.y;y<R.y2;y+=height) {
      g.drawRect(pad*2,y+pad*2,imgsize-pad,y+imgsize-pad) // image
      .drawRect(imgsize+pad*2,y+mid-th,R.y2-R.w/3, y+mid+th); // text
    }
    g.flip();
  }

  let launchCache = require("launch_utils").cache(settings);
  let apps = launchCache.apps; // get a list of apps to show

  // Touch feedback state
  let touchedIdx = -1;
  let dragHandler = null;
  let lockTimeout;
  let lockHandler;

  const drawMenu = () => {
    const drawItem = (i, r, sel) => {
      var app = apps[i];
      if (!app) return;
      // Highlight differently when finger is touching this item
      let bgColor = (i === touchedIdx) ? g.theme.bg2 : (sel ? g.theme.bgH : g.theme.bg);
      g.setBgColor(bgColor).clearRect(r).setFont(font).setFontAlign(-1,0).drawString(app.name,imgsize+pad*2,r.y+2+r.h/2);
      if (app.icon) {
        if (!app.img) app.img = s.read(app.icon); // load icon if it wasn't loaded
        try {g.drawImage(app.img, pad, r.y+pad, {scale: imgscale});} catch(e){}
      }
    };

    const scroller = E.showScroller({
      h : height, c : apps.length,
      draw : drawItem,
      select : i => {
        var app = apps[i];
        if (!app) return;
        // Check if this was an intentional tap (not a scroll)
        if (touchedIdx !== -1 && touchedIdx !== i) {
          // Finger moved to different item - don't launch
          touchedIdx = -1;
          drawMenu();
          return;
        }
        touchedIdx = -1;
        if (Bangle.haptic) Bangle.haptic("touch");
        if (!app.src || require("Storage").read(app.src)===undefined) {
          E.showScroller();
          E.showMessage(/*LANG*/"App Source\nNot found");
          setTimeout(drawMenu, 2000);
        } else {
          require("launch_utils").loadApp(app);
        }
      },
      back : Bangle.showClock, // button press or tap in top left shows clock now
      remove : () => {
        // cleanup the timeout to not leave anything behind after being removed from ram
        if (lockTimeout) clearTimeout(lockTimeout);
        Bangle.removeListener("lock", lockHandler);
        // Remove drag handler for touch feedback
        if (dragHandler) {
          Bangle.removeListener("drag", dragHandler);
          dragHandler = null;
        }
        // Restore widgets if they were hidden by fullscreen setting
        if (global.WIDGETS) require("widget_utils").show();
      }
    });
    g.flip(); // force a render before widgets have finished drawing

    // Add drag handler for touch feedback - highlight item under finger
    dragHandler = (e) => {
      if (e.b) {
        // Calculate which item the finger is over
        let R = Bangle.appRect;
        let relY = e.y - R.y;
        let idx = Math.floor(relY / height);
        if (idx >= 0 && idx < apps.length && idx !== touchedIdx) {
          let oldIdx = touchedIdx;
          touchedIdx = idx;
          // Redraw just the affected items
          if (oldIdx >= 0) drawItem(oldIdx, {x:R.x, y:R.y+oldIdx*height, w:R.w, h:height}, false);
          drawItem(idx, {x:R.x, y:R.y+idx*height, w:R.w, h:height}, false);
        }
      } else if (touchedIdx !== -1) {
        // Finger lifted - clear highlight after a short delay
        let idx = touchedIdx;
        let R = Bangle.appRect;
        setTimeout(() => {
          if (touchedIdx === idx) {
            touchedIdx = -1;
            drawItem(idx, {x:R.x, y:R.y+idx*height, w:R.w, h:height}, false);
          }
        }, 100);
      }
    };
    Bangle.on("drag", dragHandler);

    // 10s of inactivity goes back to clock
    Bangle.setLocked(false); // unlock initially
    lockHandler = function(locked) {
      if (lockTimeout) clearTimeout(lockTimeout);
      lockTimeout = undefined;
      if (locked)
        lockTimeout = setTimeout(Bangle.showClock, 10000);
    };
    Bangle.on("lock", lockHandler);
  };
  // Now apps list is loaded - render
  drawMenu();
  // finally draw widgets
  if (!settings.fullscreen)
    Bangle.drawWidgets();
}
