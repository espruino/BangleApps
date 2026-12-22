// Copyright 2026 Norulab. MIT license.
(function () {
  var storage = require("Storage"), key = "natelier.json";
  var cfg = storage.readJSON(key,1)||{}, face = cfg.face|0;
  if (face<0 || face>14) face=0;
  var twelve=(storage.readJSON("setting.json",1)||{})["12hour"];
  var timer, frame, step, awake=true;
  var white="#fff", blue="#00f", red="#f00", aqua="#0ff", yellow="#ff0", pink="#f0f", black="#000";
  var sx,sy,top;
  function x(v) {return Math.round(v*sx);}
  function y(v) {return top+Math.round(v*sy);}
  function box(c,l,t,w,h) {g.setColor(c).fillRect(x(l),y(t),x(l+w)-1,y(t+h)-1);}
  function line(c,l,t,r,b) {g.setColor(c).drawLine(x(l),y(t),x(r),y(b));}
  function disc(c,l,t,r) {g.setColor(c).fillCircle(x(l),y(t),Math.round(r*sy));}
  function poly(c,p) {
    for(var j=0;j<p.length;j+=2) { p[j]=x(p[j]); p[j+1]=y(p[j+1]); }
    g.setColor(c).fillPoly(p);
  }
  function text(c,s,l,t,size) {
    g.setColor(c).setFont("Vector",Math.floor(size*Math.min(sx,sy))).setFontAlign(0,0).drawString(s,x(l),y(t));
  }
  function pad(n) {return ("0"+n).slice(-2);}
  function draw() {
    var r=Bangle.appRect;
    sx=r.w/176; sy=r.h/152; top=r.y;
    g.reset().setClipRect(r.x,r.y,r.x2,r.y2);
    var d=new Date(), h=d.getHours(), m=d.getMinutes();
    var hh=pad(twelve?h%12||12:h), mm=pad(m), clock=hh+":"+mm;
    var date=require("locale").dow(d,1)+" "+d.getDate();
    var i,j,u,v,c,a,b,z,progress=step/4, swing=Math.sin(progress*Math.PI);
    var paper=face===0||face===2||face===5||face===7||face===13;
    box(paper?white:black,0,0,176,152);
    switch(face) {
      case 0: // Quai 08
        text(black,date,88,18,18);
        for(i=0;i<2;i++) {
          u=4+86*i;
          box(black,u,36,82,82);
          text(white,i?mm:hh,u+41,77,56);
          line(red,u,77+8*swing,u+81,77+8*swing);
        }
        text(black,E.getBattery()+"%",88,135,15);
        break;
      case 1: // Semaine
        text(white,clock,88,35,49);
        for(i=0;i<7;i++) {
          j=i-(d.getDay()+6)%7;
          v=Math.round((j<0?52:j>0?1:4+2*h)*progress);
          box(blue,9+i*23,69,18,54);
          if(v)box(j? "#0f0":yellow,9+i*23,123-v,18,v);
          text(j?white:yellow,"MTWTFSS"[i],18+i*23,138,13);
        }
        break;
      case 2: // En marge
        box(red,43,9,3,134);
        text(black,pad(d.getDate())[0],22,60,30);
        text(black,pad(d.getDate())[1],22,94,30);
        text(black,hh,107-10*swing,40,78);
        text(blue,mm,107+10*swing,112,78);
        break;
      case 3: // Balise
        a=(m-10+10*progress)*Math.PI/30;
        poly(blue,[88,76,88+72*Math.sin(a-.5),76-72*Math.cos(a-.5),88+72*Math.sin(a),76-72*Math.cos(a)]);
        for(i=0;i<60;i++) {
          b=i*Math.PI/30;
          line(i%5?aqua:white,88+72*Math.sin(b),76-72*Math.cos(b),88+(i%5?69:64)*Math.sin(b),76-(i%5?69:64)*Math.cos(b));
        }
        text(white,clock,88,76,46);
        text(aqua,E.getBattery()+"%",88,112,15);
        break;
      case 4: // Plein jour
        disc(white,88,76,73);
        a=(h+m/60-12)*Math.PI/12-.25*swing;
        for(i=0;i<=36;i++) {
          b=a+i*Math.PI/36;
          line(blue,88,76,88+70*Math.sin(b),76-70*Math.cos(b));
        }
        disc(black,88,76,55);
        text(white,clock,88,76,37);
        text(yellow,date,88,104,12);
        break;
      case 5: // Magnetique
        for(i=0;i<4;i++) {
          z=["75557","26227","71747","71717","55711","74717","74757","71111","75757","75717"][+(hh+mm)[i]];
          for(j=0;j<15;j++){
            c=(z[Math.floor(j/3)]&(4>>(j%3)))?(i<2?black:red):blue;
            disc(c,35+i%2*71+j%3*17,10+83*Math.floor(i/2)+Math.floor(j/3)*12,c===blue?1:((j+i)%4===step?3:5));
          }
        }
        text(black,date,88,76,14);
        break;
      case 6: // Siq
        box(yellow,0,0,176,152);
        disc(red,88,95,34);
        poly(red,[0,0,30,0,18,44,41,98,63,131,0,152]);
        poly(red,[176,0,146,0,155,60,127,99,114,127,176,152]);
        poly(black,[0,75,47,114,94,119,150,95,176,55,176,152,0,152]);
        for(i=0;i<3;i++){
          u=57+16*i+step*3;v=112-i;
          disc(black,u,v,4);box(black,u+4,v-6,2,7);
          line(black,u-2,v,u-4,v+7);line(black,u+1,v,u+3,v+7);
        }
        text(black,clock,88,35,38);text(white,date,88,136,14);
        break;
      case 7: // Palmette
      case 10: // Eclisse
        for(i=0;i<12;i++){
          a=i*Math.PI/6;
          u=88+70*Math.sin(a);v=76-70*Math.cos(a);
          if(paper)line(i===step*2?red:yellow,88,144,u,v);
          disc(paper?black:aqua,u,v,3);
        }
        if(!paper){
          poly(blue,[0,0,21,0,176,152,155,152]);poly(blue,[155,0,176,0,21,152,0,152]);
          disc(yellow,88,117,18);disc(black,88,117,15);
          line(yellow,88,104,88+12*Math.sin(progress*2*Math.PI),130);
        }
        for(i=0;i<2;i++) {
          a=(i?m:(h%12+m/60)*5)*Math.PI/30;
          u=88+(i?60:41)*Math.sin(a);v=76-(i?60:41)*Math.cos(a);
          c=i?red:paper?black:white;
          for(j=-1;j<=1;j++)line(c,88+j,76,u+j,v);
          disc(c,u,v,3);
        }
        disc(paper?black:white,88,76,4);
        break;
      case 8: // Motel 59
        line(pink,10,57,164,18);line(aqua,10,134,164,95);
        for(i=0;i<5;i++){
          u=30+29*i;v=92-8*i;
          text(i<step?pink:blue,clock[i],u+1,v+2,49);
          text(i<2?white:aqua,clock[i],u,v,44);
        }
        for(i=0;i<2;i++){
          u=i?151:26;v=i?127:24;
          line(yellow,u-10,v,u+10,v);line(yellow,u,v-10-5*swing,u,v+10+5*swing);
        }
        break;
      case 9: // Echappee
        box(blue,0,0,176,152);
        poly(red,[0,0,176,0,176,54,0,98]);
        for(i=0;i<5;i++){
          line(yellow,107+i*15-9*swing,0,90+i*15-9*swing,22);
          line(aqua,i*14+9*swing,151,17+i*14+9*swing,129);
        }
        text(black,hh,53,43,64);text(white,hh,50,40,64);
        text(black,mm,128,116,64);text(white,mm,125,113,64);
        break;
      case 11: // Impulsion
        text(white,hh,88,29,53);
        u=26+124*m/59;
        for(i=0;i<176;i+=2){
          v=82-24*Math.exp(-Math.pow((i-u)/16,2));
          line(aqua,i,v,i+2,82-24*Math.exp(-Math.pow((i+2-u)/16,2)));
        }
        line(pink,u,60,u,104);
        disc(yellow,progress*u,82-24*Math.exp(-Math.pow((progress*u-u)/16,2)),4);
        text(pink,mm,u,125,37);
        break;
      case 12: // Banquise
        box(aqua,0,0,176,76);box(blue,0,76,176,76);
        disc(yellow,139,32,21);
        poly(white,[0,72,54,59,80,68,101,39,113,48,122,34,152,63,176,49,176,77,0,77]);
        poly(aqua,[72,76,93,76,80,119,42,76]);
        text(black,hh,43,34,59);text(white,mm,133,116,60);
        v=89+26*m/60+9*progress;
        poly(black,[6,v-13,20,v-3,36,v-4,38,v-17,47,v-3,69,v+6,53,v+11,28,v+4,18,v+1,6,v+5,11,v-3]);
        disc(white,55,v+4,3);disc(aqua,71,v-10-6*swing,2);
        break;
      case 13: // Bauhaus
        poly(red,[0,152,176,0,176,152]);disc(yellow,40,39,27);
        text(black,hh,52,79,64);
        a=(m-6+6*progress)*Math.PI/30;
        u=117+37*Math.sin(a);v=76-54*Math.cos(a);
        line(black,117,76,u,v);disc(black,117,76,5);
        disc(blue,u,v,19);text(white,mm,u,v,21);
        break;
      case 14: // Ligne de fuite
        disc(pink,88,80,40);
        for(i=0;i<5;i++)box(black,47,60+i*7,82,2);
        poly(blue,[0,31,76,83,103,83,176,47,176,94,0,94]);
        for(i=-3;i<=3;i++)line(aqua,88+i*6,85,88+i*46,151);
        for(i=1;i<=5;i++)line(blue,0,85+i*i*2,175,85+i*i*2);
        poly(black,[26,110,42,105,58,92,118,92,136,105,150,110,145,137,31,137]);
        box(pink,31,110,114,3);box(aqua,59,97,58,3);
        for(i=0;i<2;i++)box(swing>.5?yellow:red,36+78*i,117,26,7);
        text(white,clock,88,24,46);
        break;
    }
    g.reset();
  }
  function stop() {
    if(timer!==undefined)clearTimeout(timer);
    timer=undefined;
    if(frame!==undefined)clearTimeout(frame);
    frame=undefined;
  }
  function animate() {
    draw();
    if(step<4){step++;frame=setTimeout(animate,135);}
    else timer=setTimeout(function(){refresh(false);},60000-Date.now()%60000);
  }
  function refresh(motion) {
    stop();
    step=motion&&cfg.motion!==false?0:4;
    animate();
  }
  function power(on) {awake=on;if(on)refresh(true);else stop();}
  function swipe(dir) {
    if(!dir||!awake||cfg.swipe===false||Bangle.isLocked())return;
    face=(face+(dir<0?1:14))%15;
    cfg.face=face;
    storage.writeJSON(key,cfg);
    refresh(true);
  }
  Bangle.setUI({mode:"clock",remove:function(){
    stop();
    Bangle.removeListener("lcdPower",power);
    Bangle.removeListener("swipe",swipe);
  }});
  Bangle.loadWidgets();
  Bangle.drawWidgets();
  Bangle.on("lcdPower",power);
  Bangle.on("swipe",swipe);
  refresh(true);
})();
