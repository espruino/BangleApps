function draw() {
  // work out how to display the current time

  var d = new Date();

  var clock = require("locale").time(d, 1 /*omit seconds*/);

  const nextYear = d.getFullYear()+1;

  const nye = new Date(`${nextYear}-01-01`);

  const diff = Math.floor((nye-d)/1000);

  // Reset the state of the graphics library
  g.reset();

  g.setFontAlign(0, 0); // centre-align text
  g.setFont("6x8", 3); // double-size font

  g.drawString(`${diff}s\n until\n${nextYear}`,  g.getWidth() / 2, g.getHeight() / 2, true);

}

// Clear the screen once, at startup
g.clear();
// draw immediately at first
draw();
// now draw every second
var secondInterval = setInterval(draw, 1000);
// Stop updates when LCD is off, restart when on
Bangle.on('lock',on=>{
  if (secondInterval) clearInterval(secondInterval);
  secondInterval = undefined;
  if (on) {
    secondInterval = setInterval(draw, 1000);
    draw(); // draw immediately
  }
});
/* Show launcher when middle button pressed
This should be done *before* Bangle.loadWidgets so that
widgets know if they're being loaded into a clock app or not */
Bangle.setUI("clock");
