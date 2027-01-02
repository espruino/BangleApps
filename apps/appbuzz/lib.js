// A separate file so the buzz module isn't loaded into RAM by the boot code of every app
exports.start = pattern => require("buzz").pattern(pattern);
