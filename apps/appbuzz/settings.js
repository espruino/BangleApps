(function(back) {
  const FILE = "appbuzz.json";
  let patterns = require("Storage").readJSON(FILE, 1) || {}; // { "appid.app.js" : ".." }

  let menu = {
    "" : { "title" : /*LANG*/"App Buzz" },
    "< Back" : back
  };
  require("Storage").list(/\.info$/)
    .map(file => require("Storage").readJSON(file, 1))
    .filter(app => app && app.src && (!app.type || ["app", "clock", "launch"].includes(app.type)))
    .sort((a, b) => a.name < b.name ? -1 : (a.name > b.name ? 1 : 0))
    .forEach(app => {
      // two apps can have the same name, but menu entries can't
      menu[menu[app.name] ? app.src : app.name] = require("buzz_menu").pattern(patterns[app.src] || "", pattern => {
        if (pattern) patterns[app.src] = pattern;
        else delete patterns[app.src];
        require("Storage").writeJSON(FILE, patterns);
      });
    });
  E.showMenu(menu);
})
