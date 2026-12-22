// citytz locale menu extension
// Adds "City" entry to Settings > System > Locale menu
// Convention: Storage files named *.locale.menu.js are picked up by the
// Settings app's addExtensions() hook. Filename must be <= 28 characters.
(function(menu, open) {
  menu[/*LANG*/"City"] = function() {
    open(function(back) {
      // Load the city picker settings
      load("citytz.settings.js");
    });
  };
})