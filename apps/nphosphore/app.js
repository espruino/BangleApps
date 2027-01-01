// Copyright (c) 2026 Norulab. SPDX-License-Identifier: MIT
(function () {
  var storage = require("Storage");
  var saved = storage.readJSON("nphosphore.json", 1) || {};
  var use12 = !!(storage.readJSON("setting.json", 1) || {})["12hour"];
  var palettes = [["#B4F789", "#34604A"], ["#FFBD64", "#74532E"], ["#77E0E2", "#2F6568"]];
  var palette = palettes[saved.palette] || palettes[0];
  var masks = [63,6,91,79,102,109,125,7,127,111];
  var minuteTimer, frameTimer, wakeStart, lastKey = -1, points = [];
  var powered = true;
  var locked = Bangle.isLocked ? Bangle.isLocked() : false;
  function clearMotion() {
    if (frameTimer !== undefined) clearInterval(frameTimer);
    frameTimer = undefined;
  }
  function stop() {
    clearMotion();
    if (minuteTimer !== undefined) clearTimeout(minuteTimer);
    minuteTimer = undefined;
  }
  function pad(n) { return ("0" + n).slice(-2); }
  function digits(value, x, y, s, quiet) {
    var masksByDigit = masks[value];
    for (var i = 0; i < 7; ++i) {
      var lit = masksByDigit & (1 << i);
      if (!lit && quiet) continue;
      g.setColor(lit ? "#E2EEDD" : "#172722");
      var horizontal = i === 0 || i === 3 || i === 6;
      var bx = x + (horizontal ? 0.9 : (i === 1 || i === 2 ? 8.3 : 0.3)) * s;
      var by = y + (horizontal ? (i === 0 ? 0 : (i === 3 ? 18 : 9)) : (i === 2 || i === 4 ? 9.7 : 0.7)) * s;
      var b = 0.81 * s, tip = 1.34 * s, end = (horizontal ? 6.8 : 7.6) * s;
      if (horizontal) g.fillPoly([bx,by,bx+tip,by-b,bx+end-tip,by-b,bx+end,by,bx+end-tip,by+b,bx+tip,by+b]);
      else g.fillPoly([bx,by,bx+b,by+tip,bx+b,by+end-tip,bx,by+end,bx-b,by+end-tip,bx-b,by+tip]);
    }
  }
  function draw(fraction) {
    if (!powered) return;
    var r=Bangle.appRect, w=r.w, h=r.h, cx=r.x+w/2, now=new Date();
    var hour=now.getHours(), minute=now.getMinutes(), quiet=locked;
    var s=Math.min(w/71,h/64), cy=r.y+h*0.62, step=13.7*s;
    if (use12) hour=hour%12 || 12;
    var key=now.getHours()*60+minute;
    var rx=w*(quiet?0.25:0.31), ry=h*(quiet?0.10:0.13), py=r.y+h*0.29;
    var cacheKey=key+(quiet?1440:0);
    if (cacheKey!==lastKey) {
      points=[];
      for(var j=0;j<=64;j++) {
        var t=j*Math.PI/32;
        points.push([Math.round(cx+rx*Math.sin(2*t+minute*Math.PI/30+now.getHours()*Math.PI/36)),
          Math.round(py-ry*Math.sin((3+now.getHours()%3)*t))]);
      }
      lastKey=cacheKey;
    }
    g.reset().setBgColor(quiet?"#000000":"#0C1616").clearRect(r.x,r.y,r.x2,r.y2);
    if(!quiet) {
      g.setColor("#213532");
      for(var k=-3;k<=3;k++) g.drawLine(cx+rx*k/3,py-ry,cx+rx*k/3,py+ry);
      for(var l=-2;l<=2;l++) g.drawLine(cx-rx,py+ry*l/2,cx+rx,py+ry*l/2);
    }
    g.setColor(palette[0]);
    for(var n=1;n<points.length;n++) g.drawLine(points[n-1][0],points[n-1][1],points[n][0],points[n][1]);
    var distance=saved.motion===1?14:64;
    var index=(Math.floor(minute*64/60)+64-Math.floor((1-fraction)*distance))%64;
    g.fillCircle(points[index][0],points[index][1],Math.max(1,Math.round(w/100)));
    if(use12 && hour<10) cx-=step/2;
    var x=cx-13.1*s,y=cy-9*s;
    if(!use12 || hour>=10) digits(Math.floor(hour/10),x-step,y,s,quiet);
    digits(hour%10,x,y,s,quiet); digits(Math.floor(minute/10),cx+4.5*s,y,s,quiet);digits(minute%10,cx+4.5*s+step,y,s,quiet);
    g.setColor(palette[0]).fillCircle(cx,cy-3.5*s,Math.max(1,Math.floor(s*0.85))).fillCircle(cx,cy+3.5*s,Math.max(1,Math.floor(s*0.85)));
    if (!quiet) {
      var field=saved.field===2?null:saved.field===1?""+Bangle.getStepCount():E.getBattery()+"%";
      g.setColor("#A6B8AE").setFont("6x8",Math.max(1,Math.floor(w/100))).setFontAlign(0,0);
      if(field!==null) g.drawString(field,r.x+w*(saved.date===false?0.5:0.29),r.y+h*0.88);
      if(saved.date!==false) g.drawString(pad(now.getDate())+"/"+pad(now.getMonth()+1),r.x+w*(field===null?0.5:0.71),r.y+h*0.88);
    }
  }
  function minute() {
    if(minuteTimer!==undefined)clearTimeout(minuteTimer);
    if(frameTimer===undefined)draw(1);
    minuteTimer=setTimeout(minute,60000-Date.now()%60000);
  }
  function wake() {
    clearMotion();
    if (!powered) return;
    if (!locked && saved.motion!==2) {
      wakeStart=Date.now(); draw(0);
      frameTimer=setInterval(function(){
        if(!powered || locked){clearMotion();return;}
        var t=(Date.now()-wakeStart)/800;
        if(t>=1){clearMotion();draw(1);}else draw(t*t*(3-2*t));
      },90);
    } else draw(1);
    if(minuteTimer!==undefined)clearTimeout(minuteTimer);
    minuteTimer=setTimeout(minute,60000-Date.now()%60000);
  }
  function lcd(on){powered=on;if(on)wake();else stop();}
  function lock(state){locked=state;if(powered)wake();}
  function remove(){stop();Bangle.removeListener("lcdPower",lcd);Bangle.removeListener("lock",lock);}
  Bangle.setUI({mode:"clock",remove:remove}); Bangle.loadWidgets(); Bangle.drawWidgets();
  Bangle.on("lcdPower",lcd);Bangle.on("lock",lock);wake();
})();
