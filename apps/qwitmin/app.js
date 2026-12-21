// Qwit Minute for Bangle.js 2. MIT license.
(function(){
  var deadline=0, remaining=60000, job, previous=-1;
  function clear(){ if(job!==undefined) clearInterval(job); job=undefined; deadline=0; }
  function draw(){
    if(deadline){
      remaining=Math.min(remaining,Math.max(0,deadline-Date.now()));
      if(!remaining){clear();Bangle.buzz(180);}
    }
    var n=Math.ceil(remaining/1000);
    if(n===previous)return;
    previous=n;
    var w=g.getWidth(),h=g.getHeight(),x=w>>1;
    g.reset().setBgColor(0,0,0).clear().setFontAlign(0,0);
    g.setColor(1,1,1).setFont("6x8",2).drawString("60 SEC",x,34);
    g.setFont("Vector",44).setColor(1,0.75,0.35).drawString(n===60?"01:00":"00:"+(n<10?"0":"")+n,x,h>>1);
    g.setColor(0.25,0.25,0.25).fillRect(14,h-54,w-15,h-50);
    if(n)g.setColor(1,0.75,0.35).fillRect(14,h-54,13+Math.ceil((w-28)*n/60),h-50);
    g.setFont("6x8",2).setColor(1,1,1).drawString(deadline?"PAUSE":remaining===60000?"START":remaining?"RESUME":"AGAIN",x,h-25);
  }
  function toggle(){
    if(deadline){draw();clear();}
    else{if(!remaining)remaining=60000;deadline=Date.now()+remaining;job=setInterval(draw,250);}
    previous=-1;draw();
  }
  Bangle.setUI({mode:"custom",btn:toggle,swipe:function(direction){
    if(direction===1){clear();remaining=60000;previous=-1;draw();}
  },remove:clear});
  draw();
})();
