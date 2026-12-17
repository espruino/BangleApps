(function(){
  const intervalLow = 120000;
  const intervalHigh = 30000;
  var id;
  let showPercent=true;
  let isSmartBatt=false;
  try{
    require("smartbatt");
    isSmartBatt=true;
    showPercent=false;
  }catch{
    isSmartBatt=false
    showPercent=true;

  }
  
  let settings;
  function reload() {
    settings=require("Storage").readJSON("widapplebatt.settings.json")||{showPercent:true}
  }
  function draw() {
    g.reset("widget");
    var x = this.x, y = this.y, w = this.width-5;
    const l = E.getBattery();
    const lw=(w)*(l/100)
    g.setColor("#808080");
    g.fillRect({x:x+2,y:y+2,w:w,h:16,r:6})
    let col=g.theme.fg
    if(l<25) col=g.theme.dark ? "#ff0" : "#FC6A03" 
    if(l<15) col="#f00"
    if(Bangle.isCharging()) col="#0f0"
    let percentText=l;
    if(isSmartBatt&&!showPercent){
        let hrs=require("smartbatt").get().hrsLeft
        percentText= (hrs/24 >= 1
      ? Math.round(Math.min(hrs/24, 99)) + "d"
      : Math.round(hrs) + "h");
      
    }
     
    g.setColor(col)
      .fillRect({x:x+2,y:y+2,w:lw,h:16,r:6})
      .setFontAlign(0,0).setColor(g.theme.bg)
      .setColor(g.theme.bg)
      .drawRect({x:x+1,y:y+1,w:w+2,h:16+2,r:6})
      .drawRect({x:x+0.5,y:y+1,w:w+3,h:16+2,r:6})
      .drawRect({x:x,y:y,w:w+4,h:16+4,r:6})
    if(settings.showPercent) g.setFont("14").drawString(percentText,x+2+(w/2),y+12)
    if (Bangle.isCharging()) changeInterval(id, intervalHigh);
      else changeInterval(id, intervalLow);
    
  }
  reload()
  Bangle.on('charging',function(charging) {WIDGETS["widapplebatt"]. draw(); });
  id = setInterval(()=>WIDGETS["widapplebatt"].draw(), intervalLow);
   Bangle.on("touch", function (_btn, xy) {
    if (WIDGETS["back"] || !xy || !isSmartBatt) return;

    var oversize = 5;
    var w = WIDGETS["widapplebatt"];
    var x = xy.x, y = xy.y;

    if (w.x - oversize <= x && x < w.x + 32 + oversize
      && w.y - oversize <= y && y < w.y + 24 + oversize) {
      E.stopEventPropagation && E.stopEventPropagation();
      showPercent = true;
      setTimeout(() => {
        showPercent = false;
        w.draw(w);
      }, 3000);
      
      w.draw(w);
    }
  });
  
  WIDGETS["widapplebatt"]={area:"tr",width:32,draw:draw, reload:reload};
})();