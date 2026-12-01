/* tenkyu 0.082: settings, rest diagnostics and flash-backed location picker. */
(function(back){
  var Storage=require("Storage");
  // Read-only version display: title is not a selectable button.
  var VERSION="0.109";
  var REST_THRESHOLDS=[0.001,0.003,0.009,0.027,0.081,0.243,0.729];
  var REST_ACTIVITY_DEFAULTS=[1,2,6,18];
  // Bangle.js 2 has a 3-bit colour screen (8 actual dial colours).
  var DIAL_COLOR_NAMES=["White","Red","Green","Blue","Yellow","Cyan","Magenta","Black"];
  var DIAL_COLOR_VALUES=[0xFFFF,0xF800,0x07E0,0x001F,0xFFE0,0x07FF,0xF81F,0];
  function restActivityCuts(s){
    var a=[],prev=0;
    for(var i=0;i<4;i++){
      var n=+s["restActivityT"+(i+1)];
      if(!isFinite(n)||n<=0)n=REST_ACTIVITY_DEFAULTS[i];
      if(i===0){
        // Only the L5/L4 boundary uses 0.1-resolution.
        n=Math.max(0.1,Math.min(995.9,Math.round(n*10)/10));
      }else{
        n=Math.round(n);
        n=Math.max(Math.floor(prev)+1,Math.min(996+i,n));
      }
      a.push(n);prev=n;
    }
    return a;
  }
  function activityCutLabel(n,k){return k===0?n.toFixed(1):String(n);}
  function thresholdIndex(v){
    if(!isFinite(v)||v<=0)return 3;
    var best=0;
    for(var i=1;i<7;i++)if(Math.abs(Math.log(v/REST_THRESHOLDS[i]))<Math.abs(Math.log(v/REST_THRESHOLDS[best])))best=i;
    return best;
  }

  var C,P,JPI,cityOffsets,cityCacheIndex=-1,cityCache;
  var JPFILE="orbitjp.dat",CITYFILE="orbitcities.dat",
    jpPrefCache=-1,jpMunicipalities;
  var CFG="orbit.json",CAL="orbit.cal.json",EVENTS="orbit.events.json";
  var GPS_ID="orbitsettings";
  var COLORS=["red","yellow","green","blue","cyan","magenta","orange","white","gray","black"];
  var TYPES=["holiday","family","birthday","custom"];
  var TYPE_NAMES=["Holiday","Anniversary","Birthday","Other"];
  var REGIONS=["all","jp","ew","sc","ni"];
  var REGION_NAMES=["All","Japan","England/Wales","Scotland","N. Ireland"];
  var gpsHandler,gpsActive=false,gpsStarted=0,gpsLastDraw=0,gpsLastSats=-1,gpsLastHdop=-1,gpsLastFix;

  function readJSON(name,def){return Storage.readJSON(name,1)||def;}
  function write(name,obj){Storage.writeJSON(name,obj);}

  /* Load place tables lazily and release them when location editing ends. */
  function loadPlaceIndex(){
    if(C&&P)return;
    var d=require("orbitloc");
    // Country names are an inexpensive string index; city lists stay on flash.
    C=d.countryNames.split("|");P=d.prefs;JPI=d.jpidx||[];
    cityOffsets=d.cityOffsets;
    d=undefined;
  }
  function releaseMunicipalities(){
    jpPrefCache=-1;
    jpMunicipalities=undefined;
  }
  function releasePlaceData(){
    releaseMunicipalities();
    cityCache=undefined;cityCacheIndex=-1;
    C=undefined;P=undefined;JPI=undefined;cityOffsets=undefined;
    try{
      if(typeof Modules!=="undefined"&&Modules.getCached){
        var mc=Modules.getCached();
        if(mc.includes("orbitloc"))delete E.internal.modules.orbitloc;
        if(mc.includes("orbittz"))delete E.internal.modules.orbittz;
      }
    }catch(e){}
  }
  function countryIndex(name){
    for(var i=0;C&&i<C.length;i++)if(C[i]===name)return i;
    return -1;
  }
  function loadCities(ci){
    loadPlaceIndex();
    if(ci===cityCacheIndex&&cityCache)return cityCache;
    if(ci<0||ci>=C.length)throw new Error("Country index");
    var len=cityOffsets[ci+1]-cityOffsets[ci]-1;
    var raw=Storage.read(CITYFILE,cityOffsets[ci],len);
    if(!raw)throw new Error("Missing city data "+C[ci]);
    var list=JSON.parse(raw);
    if(!list.length)throw new Error("Empty city data "+C[ci]);
    cityCache=undefined;cityCacheIndex=-1;
    cityCache=list;cityCacheIndex=ci;
    return list;
  }
  function prefIndex(name){
    for(var i=0;P&&i<P.length;i++)if(P[i][0]===name)return i;
    return -1;
  }
  function loadMunicipalities(pi){
    loadPlaceIndex();
    pi=Math.max(0,Math.min(P.length-1,pi|0));
    if(jpPrefCache===pi&&jpMunicipalities)return jpMunicipalities;
    releaseMunicipalities();
    var list;
    try{
      var q=JPI[pi];
      if(q){
        var raw=Storage.read(JPFILE,q[0],q[1]);
        if(raw)list=JSON.parse(raw);
        raw=undefined;
      }
    }catch(e){list=undefined;}
    if(!list||!list.length)list=P[pi][1]||[];
    jpPrefCache=pi;jpMunicipalities=list;
    return list;
  }

  function appCfg(){
    var s=readJSON(CFG,{}),changed=false;
    function set(k,v){if(s[k]!==v){s[k]=v;changed=true;}}

    /* Default to the Chiyoda ward office without loading place tables.
       Preserve any previously selected place, manual coordinates or GPS fix. */
    if(s.locationSource===undefined&&s.locationMode===undefined&&
       !s.locName&&!s.locPref&&s.manualLat===undefined&&s.manualLon===undefined&&
       s.lat===undefined&&s.lon===undefined&&s.countryName===undefined&&
       s.pref===undefined&&s.municipality===undefined&&s.place===undefined){
      set("locationSource","place");set("locationMode",0);
      set("countryName","Japan");set("locPref","Tokyo");set("locName","Chiyoda-ku");
      set("pref",12);set("municipality",0);set("place",0);set("placeStateVersion",1);
      set("manualLat",35.694);set("manualLon",139.7536);
      set("tzBase",540);set("tzRule",0);
    }


    if(!isFinite(s.sunSize))s.sunSize=8;
    if(!isFinite(s.earthSize))s.earthSize=42;
    if(!isFinite(s.moonSize))s.moonSize=15;
    if(!isFinite(s.moonOrbit))s.moonOrbit=62;
    if(!isFinite(s.datePos))set("datePos",2);if(!isFinite(s.timePos))set("timePos",0);
    if(!isFinite(s.dateSize))s.dateSize=22;if(!isFinite(s.timeSize))s.timeSize=22;
    set("eclipseEnabled",s.eclipseEnabled===undefined?true:s.eclipseEnabled!==false);
    set("restEnabled",s.restEnabled!==false);
    set("restBarHeight",Math.max(1,Math.min(14,isFinite(s.restBarHeight)?s.restBarHeight|0:10)));
    set("restThreshold",REST_THRESHOLDS[thresholdIndex(s.restThreshold)]);
    var activityCuts=restActivityCuts(s);
    for(var ai=0;ai<4;ai++)set("restActivityT"+(ai+1),activityCuts[ai]);
    set("restWearEnabled",s.restWearEnabled!==false);
    set("restWearHold",s.restWearHold!==false);
    set("restWearThreshold",REST_THRESHOLDS[thresholdIndex(s.restWearThreshold===undefined?0.009:s.restWearThreshold)]);
    [["restProbeSeconds",10,60,30],
      ["restPulseConfidence",1,100,90]].forEach(function(q){
      set(q[0],Math.max(q[1],Math.min(q[2],isFinite(s[q[0]])?+s[q[0]]:q[3])));
    });
    set("timeSource",(s.timeSource===1||s.timeSource==="1")?1:0);
    set("orbitHourSize",Math.max(6,Math.min(12,isFinite(s.orbitHourSize)?s.orbitHourSize|0:8)));
    set("orbitHourStep",[1,2,3,6].indexOf(s.orbitHourStep)>=0?s.orbitHourStep:1);
    set("orbitHourEnabled",s.orbitHourEnabled===undefined?false:s.orbitHourEnabled!==false);
    if(DIAL_COLOR_VALUES.indexOf(s.orbitHourColor)<0)set("orbitHourColor",0xFFFF);
    set("restEco",s.restEco===true);
    set("earthTexture",Math.max(0,Math.min(2,s.earthTexture|0)));
    s.sunSize=Math.max(6,Math.min(15,s.sunSize|0));
    s.earthSize=Math.max(25,Math.min(50,s.earthSize|0));
    s.moonSize=Math.max(14,Math.min(16,s.moonSize|0));
    s.datePos=Math.max(0,Math.min(2,s.datePos|0));s.timePos=Math.max(0,Math.min(2,s.timePos|0));
    s.dateSize=Math.max(12,Math.min(30,s.dateSize|0));s.timeSize=Math.max(12,Math.min(30,s.timeSize|0));
    var minOrbit=s.earthSize+s.moonSize+4;
    s.moonOrbit=Math.max(minOrbit,Math.min(70,s.moonOrbit|0));
    s.layoutVersion=2;

    var lat,lon;
    if(s.coordVersion!==2){
      lat=isFinite(s.lat)?+s.lat:(isFinite(s.manualLat)?+s.manualLat:35.694);
      lon=isFinite(s.lon)?+s.lon:(isFinite(s.manualLon)?+s.manualLon:139.754);
      set("coordVersion",2);
    }else{
      lat=isFinite(s.manualLat)?+s.manualLat:35.694;
      lon=isFinite(s.manualLon)?+s.manualLon:139.754;
    }
    set("manualLat",Math.max(-90,Math.min(90,lat)));
    set("manualLon",Math.max(-180,Math.min(180,lon)));
    if(s.lat!==undefined){delete s.lat;changed=true;}
    if(s.lon!==undefined){delete s.lon;changed=true;}
    if(s.restPulseMin!==undefined){delete s.restPulseMin;changed=true;}
    if(s.restPulseMax!==undefined){delete s.restPulseMax;changed=true;}

    if(s.locName==="GPS"||s.locPref==="GPS")set("locationSource","gps");
    else if(s.locName==="Custom"||s.locPref==="Manual")set("locationSource","manual");
    else if(s.locName||s.locPref)set("locationSource","place");
    else if(s.locationSource!=="place"&&s.locationSource!=="manual"&&s.locationSource!=="gps")
      set("locationSource",(s.locationMode===0||s.locationMode==="0")?"place":
        ((s.locationMode===2||s.locationMode==="2")?"gps":"manual"));
    set("locationMode",s.locationSource==="place"?0:(s.locationSource==="gps"?2:1));
    if(s.viewSide!==0&&s.viewSide!==1)s.viewSide=0;
    if(!s.countryName)s.countryName="Japan";
    if(!isFinite(s.pref))s.pref=12;
    s.pref=Math.max(0,Math.min(46,s.pref|0));
    if(!isFinite(s.municipality))s.municipality=0;
    if(!isFinite(s.place))s.place=0;

    if(changed)write(CFG,s);
    return s;
  }

  function normalizePlaceState(s,withCities){
    loadPlaceIndex();
    if(countryIndex(s.countryName)<0)s.countryName="Japan";
    var pi=prefIndex(s.locPref);
    if(pi>=0&&s.countryName==="Japan"&&s.placeStateVersion!==1)s.pref=pi;
    s.pref=Math.max(0,Math.min(P.length-1,s.pref|0));
    // Do not parse even one municipality/city record to show Place name.
    if(withCities===false)return;
    if(s.countryName==="Japan"){
      var ml=loadMunicipalities(s.pref),found=-1;
      if(s.placeStateVersion!==1&&s.locName)
        for(var i=0;i<ml.length;i++)if(ml[i][0]===s.locName){found=i;break;}
      if(found>=0)s.municipality=found;
      s.municipality=Math.max(0,Math.min(Math.max(0,ml.length-1),s.municipality|0));
    }else{
      var ci=countryIndex(s.countryName),list=loadCities(ci),f=-1;
      if(s.placeStateVersion!==1&&s.locName)
        for(var j=0;j<list.length;j++)if(list[j][0]===s.locName){f=j;break;}
      if(f>=0)s.place=f;
      s.place=Math.max(0,Math.min(Math.max(0,list.length-1),s.place|0));
    }
    s.placeStateVersion=1;
  }

  function calCfg(){
    var c=readJSON(CAL,{});
    if(c.lang!=="ja"&&c.lang!=="en")c.lang="ja";
    if(c.ukRegion!=="ew"&&c.ukRegion!=="sc"&&c.ukRegion!=="ni")c.ukRegion="ew";
    if(!(c.timeout>=15&&c.timeout<=120))c.timeout=30;
    return c;
  }
  function eventDoc(){
    var d=readJSON(EVENTS,{version:1,events:[]});
    if(!Array.isArray(d.events))d={version:1,events:[]};
    return d;
  }
  function pad2(n){return (n<10?"0":"")+n;}
  function dim(y,m){return m===2?(((y%4===0&&y%100!==0)||y%400===0)?29:28):[31,0,31,30,31,30,31,31,30,31,30,31][m-1];}
  function clampDay(y,m,d){return Math.max(1,Math.min(dim(y,m),d|0));}
  function calRegion(c){if(c.lang==="ja")return 0;if(c.ukRegion==="sc")return 2;if(c.ukRegion==="ni")return 3;return 1;}
  function activeRegion(c){return c.lang==="ja"?"jp":c.ukRegion;}
  function setCalRegion(c,v){
    if(v===0)c.lang="ja";
    else{c.lang="en";c.ukRegion=v===2?"sc":(v===3?"ni":"ew");}
    write(CAL,c);
  }
  function colorIndex(v){var i=COLORS.indexOf(v);return i<0?1:i;}
  function typeIndex(v){var i=TYPES.indexOf(v);return i<0?3:i;}
  function regionIndex(v){var i=REGIONS.indexOf(v);return i<0?0:i;}
  function defaultColor(type){return type==="holiday"?"red":type==="birthday"?"magenta":type==="family"?"yellow":"yellow";}

  // ---------- Location ----------
  // A visible, inexpensive acknowledgement must precede loading 197 country
  // entries or parsing municipality data. Never block the touch callback.
  function locationLoading(label){
    try{
      var w=g.getWidth(),h=g.getHeight();
      g.reset().setBgColor(0).setColor(0).fillRect(0,24,w-1,h-1);
      g.setColor(0xffff).setFont("6x8",2).setFontAlign(0,0)
        .drawString(label,w>>1,(h+24)>>1);
      if(g.flip)g.flip();
    }catch(e){}
  }
  function openPlace(s){
    // The menu now needs no data: draw it immediately, not on a later timer.
    locationLoading("Places...");
    try{placeMenu(s);}
    catch(e){
      releasePlaceData();
      E.showAlert("Cannot open locations\n"+String(e),"tenkyu")
        .then(function(){locationMenu(s);});
    }
  }
  function chosenCountry(s,ci){
    s.countryName=C[ci];
    s.place=0;s.municipality=0;s.placeStateVersion=1;
    releaseMunicipalities();
    openPlace(s);
  }
  function countryPage(s,letter,page){
    var ids=[],i;
    for(i=0;i<C.length;i++)
      if(C[i].charAt(0).toUpperCase()===letter)ids.push(i);
    var size=7,start=page*size;
    if(start>=ids.length){page=0;start=0;}
    var m={"":{title:letter+" countries"},
      "< Back":function(){countryLetters(s,letter);}};
    if(page>0)m["< Previous"]=function(){countryPage(s,letter,page-1);};
    for(i=start;i<Math.min(start+size,ids.length);i++)(function(ci){
      m[C[ci]]=function(){chosenCountry(s,ci);};
    })(ids[i]);
    if(start+size<ids.length)
      m["Next >"]=function(){countryPage(s,letter,page+1);};
    E.showMenu(m);
  }
  function countryLetters(s,range){
    var m={"":{title:"Initial "+range},
      "< Back":function(){countryGroups(s);}};
    for(var j=range.charCodeAt(0);j<=range.charCodeAt(range.length-1);j++){
      var letter=String.fromCharCode(j),count=0;
      for(var i=0;i<C.length;i++)
        if(C[i].charAt(0).toUpperCase()===letter)count++;
      if(count)(function(c,n){
        m[c+" ("+n+")"]=function(){countryPage(s,c,0);};
      })(letter,count);
    }
    E.showMenu(m);
  }
  function openCountries(s){
    locationLoading("Countries...");
    setTimeout(function(){
      try{loadPlaceIndex();countryGroups(s);}
      catch(e){
        E.showAlert("Cannot open countries\n"+String(e),"tenkyu")
          .then(function(){placeMenu(s);});
      }
    },0);
  }
  function countryGroups(s){
    var m={"":{title:"Choose country"},
      "< Back":function(){placeMenu(s);},
      "Japan (quick)":function(){chosenCountry(s,countryIndex("Japan"));}};
    var ranges=["A-D","E-H","I-L","M-P","Q-T","U-Z"];
    for(var i=0;i<ranges.length;i++)(function(range){
      m[range]=function(){countryLetters(s,range);};
    })(ranges[i]);
    E.showMenu(m);
  }
  function openMunicipalities(s){
    locationLoading("Cities...");
    setTimeout(function(){
      try{municipalityPage(s,Math.floor((s.municipality|0)/7));}
      catch(e){
        E.showAlert("Cannot open cities\n"+String(e),"tenkyu")
          .then(function(){placeMenu(s);});
      }
    },0);
  }
  function municipalityPage(s,page){
    var ml=loadMunicipalities(s.pref),size=7;
    if(page*size>=ml.length)page=0;
    var m={"":{title:"Municipalities"},
      "< Back":function(){placeMenu(s);}};
    if(page>0)m["< Previous"]=function(){municipalityPage(s,page-1);};
    for(var i=page*size;i<Math.min((page+1)*size,ml.length);i++)
      (function(j){
        m[ml[j][0]]=function(){
          s.municipality=j;saveSelectedPlace(s);placeMenu(s);
        };
      })(i);
    if((page+1)*size<ml.length)
      m["Next >"]=function(){municipalityPage(s,page+1);};
    E.showMenu(m);
  }
  function openCityList(s){
    locationLoading("Cities...");
    setTimeout(function(){
      try{cityPage(s,Math.floor((s.place|0)/7));}
      catch(e){
        E.showAlert("Cannot open cities\n"+String(e),"tenkyu")
          .then(function(){placeMenu(s);});
      }
    },0);
  }
  function cityPage(s,page){
    loadPlaceIndex();
    var ci=countryIndex(s.countryName),list=loadCities(ci),size=7;
    if(page*size>=list.length)page=0;
    var m={"":{title:"Cities"},"< Back":function(){placeMenu(s);}};
    if(page>0)m["< Previous"]=function(){cityPage(s,page-1);};
    for(var i=page*size;i<Math.min((page+1)*size,list.length);i++)
      (function(j){
        m[list[j][0]]=function(){s.place=j;saveSelectedPlace(s);placeMenu(s);};
      })(i);
    if((page+1)*size<list.length)
      m["Next >"]=function(){cityPage(s,page+1);};
    E.showMenu(m);
  }
  function openPrefectures(s){
    locationLoading("Prefectures...");
    setTimeout(function(){
      try{loadPlaceIndex();prefecturePage(s,Math.floor((s.pref|0)/7));}
      catch(e){
        E.showAlert("Cannot open prefectures\n"+String(e),"tenkyu")
          .then(function(){placeMenu(s);});
      }
    },0);
  }
  function prefecturePage(s,page){
    var size=7,start=page*size,i,m={"":{title:"Prefectures"},
      "< Back":function(){placeMenu(s);}};
    if(page>0)m["< Previous"]=function(){prefecturePage(s,page-1);};
    for(i=start;i<Math.min(start+size,P.length);i++)(function(pi){
      m[P[pi][0]]=function(){
        s.pref=pi;s.municipality=0;s.placeStateVersion=1;
        releaseMunicipalities();openPlace(s);
      };
    })(i);
    if(start+size<P.length)m["Next >"]=function(){prefecturePage(s,page+1);};
    E.showMenu(m);
  }
  function selectedPlace(s){
    normalizePlaceState(s);
    var ci=countryIndex(s.countryName);
    if(s.countryName==="Japan"){
      var jl=loadMunicipalities(s.pref);
      return {group:P[s.pref][0],place:jl[s.municipality],ci:ci,pi:0};
    }
    var list=loadCities(ci);
    return {group:C[ci],place:list[s.place],ci:ci,pi:s.place|0};
  }
  function placeTimeData(q){
    var t;
    try{
      var z=require("orbittz");
      t=z.get(q.ci,q.pi);
      z=undefined;
    }catch(e){t=undefined;}
    return t;
  }
  function saveSelectedPlace(s){
    var q=selectedPlace(s),p=q.place;
    if(!p)return;
    s.locationSource="place";s.locationMode=0;
    s.locPref=q.group;s.locName=p[0];
    s.manualLat=p[1];s.manualLon=p[2];
    var t=placeTimeData(q);
    if(t&&isFinite(t[0])){s.tzBase=+t[0];s.tzRule=t[1]|0;}
    write(CFG,s);
    return q;
  }
  function commitPlace(s){
    var q=saveSelectedPlace(s),p=q&&q.place;
    if(!p)return;
    var tz=isFinite(s.tzBase)?((s.tzBase>=0?"+":"")+((s.tzBase/60).toFixed(s.tzBase%60?2:0))):"--";
    var msg=q.group+" / "+p[0]+"\nLat "+Number(s.manualLat).toFixed(3)+"\nLon "+Number(s.manualLon).toFixed(3)+"\nUTC "+tz+(s.tzRule?" + DST":"");
    releasePlaceData();
    E.showAlert(msg,"Location saved").then(main);
  }
  function applyManual(s){
    s.locationSource="manual";s.locationMode=1;s.locPref="Manual";s.locName="Custom";
    write(CFG,s);
  }
  function applyGPS(s,fix){
    s.locationSource="gps";s.locationMode=2;s.locPref="GPS";s.locName="GPS";
    s.manualLat=Math.max(-90,Math.min(90,+fix.lat));
    s.manualLon=Math.max(-180,Math.min(180,+fix.lon));
    write(CFG,s);
  }
  function stopGPS(){
    if(gpsHandler){try{Bangle.removeListener("GPS",gpsHandler);}catch(e){}gpsHandler=undefined;}
    gpsActive=false;gpsLastFix=undefined;
    try{Bangle.setGPSPower(0,GPS_ID);}catch(e){}
  }
  function gpsBar(sats){
    var n=Math.max(0,Math.min(8,sats|0)),t="[",i;
    for(i=0;i<8;i++)t+=i<n?"#":"-";
    return t+"]";
  }
  function gpsStateText(fix){
    var sats=fix&&isFinite(fix.satellites)?fix.satellites|0:0;
    if(fix&&fix.fix)return "FIX";
    if(sats===0)return "NO SATS";
    if(sats<3)return "SEARCHING";
    if(sats<4)return "ACQUIRING";
    return "LOCKING";
  }
  function gpsElapsed(){
    var sec=Math.max(0,Math.round((Date.now()-gpsStarted)/1000)),m=Math.floor(sec/60),ss=sec%60;
    return (m<10?"0":"")+m+":"+(ss<10?"0":"")+ss;
  }
  function gpsLocationText(s){
    return "Lat "+Number(s.manualLat).toFixed(4)+"\nLon "+Number(s.manualLon).toFixed(4);
  }
  function showGPSProgress(s,force){
    if(!gpsActive)return;
    var fix=gpsLastFix||{},sats=isFinite(fix.satellites)?fix.satellites|0:0;
    var hdop=isFinite(fix.hdop)&&fix.hdop>0?fix.hdop:0,now=Date.now();
    var hdChanged=(hdop&&gpsLastHdop>0)?Math.abs(hdop-gpsLastHdop)>=0.5:(hdop!==gpsLastHdop);
    if(!force&&sats===gpsLastSats&&!hdChanged&&now-gpsLastDraw<10000)return;
    gpsLastSats=sats;gpsLastHdop=hdop;gpsLastDraw=now;
    E.showMenu({
      "":{title:"GPS input"},
      "< Cancel":function(){stopGPS();gpsMenu(s);},
      "State":{value:0,min:0,max:0,format:function(){return gpsStateText(fix);}},
      "Satellites":{value:0,min:0,max:0,format:function(){return sats+" "+gpsBar(sats);}},
      "HDOP":{value:0,min:0,max:0,format:function(){return hdop?hdop.toFixed(1):"--";}},
      "Elapsed":{value:0,min:0,max:0,format:function(){return gpsElapsed();}}
    });
  }
  function startGPS(s){
    stopGPS();releasePlaceData();
    /* Keep the saved location source unchanged until a valid GPS fix arrives. */
    gpsStarted=Date.now();gpsLastDraw=0;gpsLastSats=-1;gpsLastHdop=-1;gpsLastFix={};
    gpsHandler=function(fix){
      if(!gpsActive||!fix)return;
      gpsLastFix=fix;
      if(fix.fix&&isFinite(fix.lat)&&isFinite(fix.lon)){
        applyGPS(s,fix);stopGPS();
        try{Bangle.buzz(300);}catch(e){}
        E.showAlert("GPS location saved\n"+gpsLocationText(s),"tenkyu GPS").then(main);
        return;
      }
      showGPSProgress(s,false);
    };
    Bangle.on("GPS",gpsHandler);gpsActive=true;
    try{Bangle.setGPSPower(1,GPS_ID);}
    catch(e){
      stopGPS();
      E.showAlert("Could not start GPS","tenkyu GPS").then(function(){gpsMenu(s);});
      return;
    }
    showGPSProgress(s,true);
  }
  function locationInfo(s,next){
    var prefix=s.locationMode===0?(s.locPref||"Place"):(s.locationMode===2?"GPS":"Manual");
    E.showAlert(prefix+" / "+(s.locName||"")+
      "\nLat "+Number(s.manualLat).toFixed(3)+
      "\nLon "+Number(s.manualLon).toFixed(3),"tenkyu location")
      .then(next||function(){locationMenu(s);});
  }

  function placeMenu(s){
    stopGPS();
    // Never require the country module or parse a municipality record just
    // to display Place name. Opening this menu must be constant-time.
    var name=s.countryName||"Japan";
    var m={"":{title:"Place name"},
      "< Back":function(){releasePlaceData();locationMenu(s);},
      "Country":function(){openCountries(s);},
      "Selected":{value:0,min:0,max:0,
        format:function(){return name;}}
    };
    if(name==="Japan"){
      m["Prefecture"]=function(){openPrefectures(s);};
      m["Area"]={value:0,min:0,max:0,
        format:function(){
          return P&&P[s.pref]?P[s.pref][0]:(s.locPref||"Tokyo");
        }};
      m["Municipality"]=function(){openMunicipalities(s);};
    }else m["City"]=function(){openCityList(s);};
    m["Use place"]=function(){
      locationLoading("Saving...");
      setTimeout(function(){
        try{commitPlace(s);}
        catch(e){
          E.showAlert("Cannot save location\n"+String(e),"tenkyu")
            .then(function(){placeMenu(s);});
        }
      },0);
    };
    E.showMenu(m);
  }

  function manualMenu(s){
    stopGPS();releasePlaceData();
    var m={"":{title:"Manual"},"< Back":function(){locationMenu(s);},
      "Latitude":{value:s.manualLat,min:-90,max:90,step:0.001,
        format:function(v){return v.toFixed(3);},
        onchange:function(v){s.manualLat=v;applyManual(s);}
      },
      "Longitude":{value:s.manualLon,min:-180,max:180,step:0.001,
        format:function(v){return v.toFixed(3);},
        onchange:function(v){s.manualLon=v;applyManual(s);}
      },
      "Current coords":function(){locationInfo(s,function(){manualMenu(s);});}
    };
    E.showMenu(m);
  }

  function gpsMenu(s){
    releasePlaceData();
    var m={"":{title:"GPS"},"< Back":function(){stopGPS();locationMenu(s);},
      "Get GPS fix":function(){startGPS(s);},
      "Current coords":function(){locationInfo(s,function(){gpsMenu(s);});},
      "GPS power":{value:0,min:0,max:0,format:function(){return gpsActive?"On":"Off";}}
    };
    E.showMenu(m);
  }

  function locationMenu(s){
    stopGPS();releasePlaceData();
    if(!s)s=appCfg();
    var m={"":{title:"Location"},"< Back":main,
      "Place name":function(){openPlace(s);},
      "Manual":function(){manualMenu(s);},
      "GPS":function(){gpsMenu(s);},
      "Current coords":function(){locationInfo(s,function(){locationMenu(s);});}
    };
    E.showMenu(m);
  }


  // ---------- Holiday cache ----------
  function cacheInfo(){
    var out={jp:0,ew:0,sc:0,ni:0,total:0};
    Storage.list(/^orbh[0-9]+(jp|ew|sc|ni)[0-9][0-9][0-9][0-9]$/).forEach(function(f){
      var m=/^orbh[0-9]+(jp|ew|sc|ni)[0-9][0-9][0-9][0-9]$/.exec(f);
      if(m){out[m[1]]++;out.total++;}
    });
    return out;
  }
  function clearCache(region,cb){
    var n=0;
    Storage.list(/^orbh[0-9]+(jp|ew|sc|ni)[0-9][0-9][0-9][0-9]$/).forEach(function(f){
      var m=/^orbh[0-9]+(jp|ew|sc|ni)[0-9][0-9][0-9][0-9]$/.exec(f);
      if(m&&(!region||m[1]===region)){Storage.erase(f);n++;}
    });
    E.showAlert("Deleted "+n,"Holiday cache").then(cb);
  }
  function cacheMenu(){
    var n=cacheInfo(),m={"":{title:"Holiday cache"},"< Back":calendarMenu};
    [["jp","Japan",n.jp],["ew","England/Wales",n.ew],["sc","Scotland",n.sc],["ni","N. Ireland",n.ni]].forEach(function(x){
      m[x[1]+" ("+x[2]+")"]=function(){E.showPrompt("Delete "+x[1]+" cache?").then(function(ok){if(ok)clearCache(x[0],cacheMenu);else cacheMenu();});};
    });
    m["All ("+n.total+")"]=function(){E.showPrompt("Delete all holiday cache?").then(function(ok){if(ok)clearCache(undefined,cacheMenu);else cacheMenu();});};
    E.showMenu(m);
  }

  // ---------- Personal/exceptional events ----------
  function parseEventDate(e){
    var now=new Date(),y=now.getFullYear(),m=now.getMonth()+1,d=now.getDate();
    if(typeof e.date==="string"){
      var p=e.date.split("-");
      if(p.length===3){y=parseInt(p[0],10)||y;m=parseInt(p[1],10)||m;d=parseInt(p[2],10)||d;}
      else if(p.length===2){m=parseInt(p[0],10)||m;d=parseInt(p[1],10)||d;}
    }
    d=clampDay(y,m,d);return {y:y,m:m,d:d};
  }
  function writeEventDate(e,p){
    p.d=clampDay(p.y,p.m,p.d);
    e.date=e.repeat==="yearly"?(pad2(p.m)+"-"+pad2(p.d)):(p.y+"-"+pad2(p.m)+"-"+pad2(p.d));
  }
  function eventTitle(e,i){
    var label=e.label||TYPE_NAMES[typeIndex(e.type)],date=e.date||"range";
    return (i+1)+" "+date+" "+label;
  }
  function hasTextInput(){try{return !!require("textinput");}catch(e){return false;}}
  function editEvent(i){
    var doc=eventDoc(),e=doc.events[i];
    if(!e){eventsMenu();return;}
    if(!e.type)e.type="custom";if(!e.region)e.region="all";if(!e.color)e.color=defaultColor(e.type);
    if(e.blink===undefined)e.blink=false;
    var isRange=!!(e.from&&e.to),p=parseEventDate(e);
    var menu={"":{title:e.label||TYPE_NAMES[typeIndex(e.type)]},"< Back":function(){write(EVENTS,doc);eventsMenu();}};
    if(!isRange){
      menu["Repeat"]={value:e.repeat==="yearly",format:function(v){return v?"Yearly":"Once";},onchange:function(v){
        e.repeat=v?"yearly":undefined;writeEventDate(e,p);write(EVENTS,doc);setTimeout(function(){editEvent(i);},10);
      }};
      if(e.repeat!=="yearly")menu["Year"]={value:p.y,min:2020,max:2100,step:1,onchange:function(v){p.y=v;writeEventDate(e,p);write(EVENTS,doc);}};
      menu["Month"]={value:p.m,min:1,max:12,step:1,wrap:true,onchange:function(v){p.m=v;p.d=clampDay(p.y,p.m,p.d);writeEventDate(e,p);write(EVENTS,doc);}};
      menu["Day"]={value:p.d,min:1,max:31,step:1,wrap:true,onchange:function(v){p.d=clampDay(p.y,p.m,v);writeEventDate(e,p);write(EVENTS,doc);}};
    }else menu["Range"]={value:0,min:0,max:0,format:function(){return String(e.from)+".."+String(e.to);}};
    menu["Type"]={value:typeIndex(e.type),min:0,max:TYPES.length-1,step:1,format:function(v){return TYPE_NAMES[v];},onchange:function(v){
      e.type=TYPES[v];e.color=defaultColor(e.type);write(EVENTS,doc);setTimeout(function(){editEvent(i);},10);
    }};
    menu["Region"]={value:regionIndex(e.region),min:0,max:REGIONS.length-1,step:1,format:function(v){return REGION_NAMES[v];},onchange:function(v){e.region=REGIONS[v];write(EVENTS,doc);}};
    menu["Color"]={value:colorIndex(e.color),min:0,max:COLORS.length-1,step:1,format:function(v){return COLORS[v];},onchange:function(v){e.color=COLORS[v];write(EVENTS,doc);}};
    menu["Blink"]={value:!!e.blink,format:function(v){return v?"On":"Off";},onchange:function(v){e.blink=!!v;write(EVENTS,doc);}};
    if(hasTextInput())menu["Label"]=function(){
      require("textinput").input({text:e.label||""}).then(function(t){if(t!==undefined)e.label=t;write(EVENTS,doc);editEvent(i);},function(){editEvent(i);});
    };
    menu["Delete"]=function(){
      E.showPrompt("Delete "+(e.label||"event")+"?").then(function(ok){if(ok){doc.events.splice(i,1);write(EVENTS,doc);eventsMenu();}else editEvent(i);});
    };
    E.showMenu(menu);
  }
  function addEvent(kind){
    var doc=eventDoc(),now=new Date(),c=calCfg();
    var e={
      date:kind==="holiday"?(now.getFullYear()+"-"+pad2(now.getMonth()+1)+"-"+pad2(now.getDate())):(pad2(now.getMonth()+1)+"-"+pad2(now.getDate())),
      repeat:kind==="holiday"?undefined:"yearly",
      type:kind==="holiday"?"holiday":"family",
      label:kind==="holiday"?"Holiday":"Anniversary",
      region:kind==="holiday"?activeRegion(c):"all",
      color:kind==="holiday"?"red":"yellow",
      blink:kind==="holiday"?false:true
    };
    doc.events.push(e);write(EVENTS,doc);editEvent(doc.events.length-1);
  }
  function eventsMenu(){
    var doc=eventDoc(),m={"":{title:"Events"},"< Back":calendarMenu,
      "Add anniversary":function(){addEvent("family");},
      "Add holiday":function(){addEvent("holiday");}
    };
    for(var i=0;i<doc.events.length;i++)(function(idx){
      var key=eventTitle(doc.events[idx],idx);m[key]=function(){editEvent(idx);};
    })(i);
    E.showMenu(m);
  }

  function showExitFrame(){
    // First-frame acknowledgement before reloading the large orbit clock.
    try{
      var w=g.getWidth(),h=g.getHeight();
      g.reset().setBgColor(0).setColor(0).fillRect(0,24,w-1,h-1);
      g.setColor(0xFFFF).setFont("6x8",2).setFontAlign(0,0)
        .drawString("Orbit...",w>>1,(h+24)>>1);
      try{g.flip();}catch(e){}
    }catch(e){}
  }
  function exitWithFrame(continuation){
    stopGPS();releasePlaceData();
    try{E.removeListener("kill",onKill);}catch(e){}
    showExitFrame();
    setTimeout(continuation,0);
  }
  function leave(){exitWithFrame(back);}
  function exitToOrbit(){
    exitWithFrame(function(){load("orbit.app.js");});
  }
  function onKill(){stopGPS();releasePlaceData();}

  function dialMenu(s){
    E.showMenu({"":{title:"Dial"},"< Back":main,
      "Enabled":{value:s.orbitHourEnabled,onchange:function(v){s.orbitHourEnabled=!!v;write(CFG,s);}},
      "Hour size":{value:s.orbitHourSize,min:6,max:12,step:1,onchange:function(v){s.orbitHourSize=v;write(CFG,s);}},
      "Hour color":{value:Math.max(0,DIAL_COLOR_VALUES.indexOf(s.orbitHourColor)),
        min:0,max:DIAL_COLOR_NAMES.length-1,step:1,
        format:function(v){return DIAL_COLOR_NAMES[v];},
        onchange:function(v){s.orbitHourColor=DIAL_COLOR_VALUES[v];write(CFG,s);}
      },
      "Hour step":{value:[1,2,3,6].indexOf(s.orbitHourStep),min:0,max:3,step:1,
        format:function(v){return [1,2,3,6][v]+" h";},
        onchange:function(v){s.orbitHourStep=[1,2,3,6][v];write(CFG,s);}
      }
    });
  }

  function dateTimeMenu(s){
    E.showMenu({"":{title:"Date/time"},"< Back":main,
      "Exit to tenkyu":exitToOrbit,
      "Time source":{value:s.timeSource,min:0,max:1,step:1,
        format:function(v){return v?"Place":"Bangle";},
        onchange:function(v){
          s.timeSource=v?1:0;
          if(s.timeSource===1&&s.locationSource==="place"&&!isFinite(s.tzBase))saveSelectedPlace(s);
          write(CFG,s);releasePlaceData();
        }
      }
    });
  }

  function bodiesMenu(s){
    var minOrbit=s.earthSize+s.moonSize+4;
    if(s.moonOrbit<minOrbit){s.moonOrbit=minOrbit;write(CFG,s);}
    E.showMenu({"":{title:"Bodies"},"< Back":main,
      "View side":{value:s.viewSide,min:0,max:1,step:1,
        format:function(v){return v?"South":"North";},
        onchange:function(v){s.viewSide=v?1:0;write(CFG,s);}
      },
      "Earth texture":{value:s.earthTexture|0,min:0,max:2,step:1,
        format:function(v){return ["Solid","Land","30deg mesh"][v];},
        onchange:function(v){s.earthTexture=v|0;write(CFG,s);}
      },
      "Sun size":{value:s.sunSize,min:6,max:15,step:1,onchange:function(v){s.sunSize=v;write(CFG,s);}},
      "Earth size":{value:s.earthSize,min:25,max:50,step:1,onchange:function(v){
        s.earthSize=v;var mn=s.earthSize+s.moonSize+4;if(s.moonOrbit<mn)s.moonOrbit=mn;
        write(CFG,s);setTimeout(function(){bodiesMenu(s);},10);
      }},
      "Moon size":{value:s.moonSize,min:14,max:16,step:1,onchange:function(v){
        s.moonSize=v;var mn=s.earthSize+s.moonSize+4;if(s.moonOrbit<mn)s.moonOrbit=mn;
        write(CFG,s);setTimeout(function(){bodiesMenu(s);},10);
      }},
      "Moon orbit":{value:s.moonOrbit,min:minOrbit,max:70,step:1,onchange:function(v){s.moonOrbit=v;write(CFG,s);}}
    });
  }

  function eclipseMenu(s){
    E.showMenu({"":{title:"Solar eclipse"},"< Back":main,
      "Enabled":{value:s.eclipseEnabled,format:function(v){return v?"On":"Off";},
        onchange:function(v){s.eclipseEnabled=v;write(CFG,s);}}
    });
  }

  function applyRest(s){
    write(CFG,s);
    if(!Bangle.orbitRest&&s.restEnabled){
      var source=Storage.read("orbit.rest");
      if(source){var exports={};(new Function("exports",source))(exports);exports.install(Bangle,Storage,E);}
    }
    if(Bangle.orbitRest)Bangle.orbitRest.configure(s);
  }
  function thresholdMenu(s,key){return {value:thresholdIndex(s[key]),min:0,max:6,step:1,
    format:function(v){return REST_THRESHOLDS[v].toFixed(3)+" g";},
    onchange:function(v){s[key]=REST_THRESHOLDS[v];applyRest(s);}};}
  function wearMenu(s){
    E.showMenu({"":{title:"Non-wear"},"< Back":function(){restMenu(s);},
      "Enabled":{value:s.restWearEnabled,onchange:function(v){s.restWearEnabled=!!v;applyRest(s);}},
      "Keep until move":{value:s.restWearHold,format:function(v){return v?"On":"Off";},
        onchange:function(v){s.restWearHold=!!v;applyRest(s);}},
      "3D drift":thresholdMenu(s,"restWearThreshold"),
      "Probe seconds":{value:s.restProbeSeconds,min:10,max:60,step:5,
        onchange:function(v){s.restProbeSeconds=v;applyRest(s);}},
      "Pulse confidence":{value:s.restPulseConfidence,min:1,max:100,step:1,
        format:function(v){return "> "+v+" %";},
        onchange:function(v){s.restPulseConfidence=v;applyRest(s);}}
    });
  }
  function showRestDiagnostics(s){
    var api=Bangle.orbitRest,d=api&&api.getDiagnostics&&api.getDiagnostics();
    var list=d&&d.recent,last=list&&list.length?list[list.length-1]:undefined;
    var hr=["Pending","Detected","Absent","Failed"];
    var reasons={
      accel_missing:"No accel",nonwear_disabled:"Disabled",
      motion:"Motion",pulse_detected_still:"Pulse+still",
      nonwear_hrm_failed:"HRM failed",hrm_retry_wait:"Retry wait",
      nonwear_hrm_unknown:"HRM unknown",
      nonwear:"No pulse",nonwear_held:"Held unworn",
      pulse_pending_rest5:"Pulse pending",rest_1_to_4:"Rest 1-4",
      pulse_held_still:"Held worn",accel_uncertain:"Uncertain",
      charging:"Charging"
    };
    // E.showAlert does not scroll on Bangle.js 2. Use read-only
    // menu rows for a scrollable diagnostic display instead.
    function readOnly(value){
      return {value:0,min:0,max:0,format:function(){return String(value);}};
    }
    var m={"":{title:"Last check"},"< Back":function(){restMenu(s);}};
    if(!last)m["Status"]=readOnly("No 5-min bin");
    m["Result"]=readOnly(!last?"--":last.result>=101&&last.result<=201?
      "Charge "+(last.result-101)+"%":last.result===254?"Unworn":
      last.result===253?"HRM failed":
      last.result===255?"Unknown":"Rest "+(1+Math.min(4,Math.floor(Math.min(99,last.result)/20))));
    m["Reason"]=readOnly(last?(reasons[last.reason]||last.reason):"--");
    m["Pulse"]=readOnly(last?(hr[last.pulse]||"?"):"--");
    m["Hold"]=readOnly(d&&d.holdState===1?"Worn":
      d&&d.holdState===2?"Unworn":
      d&&d.holdState===3?"HRM failed":"Unknown");
    m["Shared HRM"]=readOnly(d?d.sharedPulseCount||0:0);
    m["Charging"]=readOnly(d&&d.charging?"Yes":"No");
    if(d&&d.charging)m["Battery"]=readOnly(d.chargePercent+"%");
    m["Conf."]=readOnly(last&&last.confidence>=0?last.confidence+"%":"--");
    m["3D drift"]=readOnly(last&&isFinite(last.driftG)?last.driftG+" g":"--");
    m["Peak sum"]=readOnly(last&&typeof last.activity300==="number"&&isFinite(last.activity300)?
      last.activity300.toFixed(3)+" g":
      last&&isFinite(last.activity)?last.activity.toFixed(3)+" g":"--");
    if(last&&typeof last.activity300==="number"&&isFinite(last.activity300))
      m["Raw sum"]=readOnly(isFinite(last.activity)?last.activity.toFixed(3)+" g":"--");
    m["Data"]=readOnly(last?last.coverageSec+" s":"--");
    E.showMenu(m);
  }
  function showRenderDiagnostics(s){
    var p=Bangle.orbitPerf||{full:{},staged:{},restParts:{}};
    function row(v){return {value:0,min:0,max:0,
      format:function(){return v===undefined?"--":String(v)+" ms";}};}
    var m={"":{title:"Draw timing"},"< Back":function(){restMenu(s);}};
    if(!p)m["Status"]=row("Not measured");
    else{
      var f=p.full||{},q=p.staged||{};
      m["Full total"]=row(f.total);
      m["Full Earth"]=row(f.earth);
      m["Full Moon"]=row(f.moon);
      m["Full Dial"]=row(f.dial);
      m["Full Rest"]=row(f.rest);
      var z=p.restParts||{};
      // High-frequency diagnostic timers are disabled for performance.
      m["Rest detail"]={value:0,min:0,max:0,format:function(){return "Off";}};
      m["Rest bars"]={value:0,min:0,max:0,format:function(){return String(z.bars||0);}};
      m["Saved full"]={value:0,min:0,max:0,format:function(){
        var c=Storage.readJSON("orbit.perfdiag.json",1);
        return c&&typeof c.fullRest==="number"?Math.round(c.fullRest)+" ms":"--";}};
      m["No lines"]={value:0,min:0,max:0,format:function(){
        var c=Storage.readJSON("orbit.perfdiag.json",1);return c&&typeof c.noLines==="number"?Math.round(c.noLines)+" ms":"--";}};
      var names=[["Visit only","visit"],["Classify","classify"],
        ["Geometry","geometry"],["Daylight","daylight"]];
      names.forEach(function(pair){
        m[pair[0]]={value:0,min:0,max:0,format:function(){
          var c=Storage.readJSON("orbit.perfdiag.json",1);
          return c&&typeof c[pair[1]]==="number"?
            Math.round(c[pair[1]])+" ms":"--";}};
      });
      m["Run staged test"]=function(){
        Storage.erase("orbit.perfdiag.json");
        Storage.write("orbit.perfrequest","1");
        E.showAlert("Test queued. Return to tenkyu, then reopen Draw timing.", "Draw timing").then(function(){showRenderDiagnostics(s);});
      };
      m["Stage total"]=row(q.total);
      m["Stage Earth"]=row(q.earth);
      m["Stage Moon"]=row(q.moon);
      m["Stage Dial"]=row(q.dial);
      m["Stage Rest"]=row(q.rest);
    }
    E.showMenu(m);
  }
  function activityDigitMenu(s,k){
    var cuts=restActivityCuts(s),key="restActivityT"+(k+1),n=cuts[k];
    var m={"":{title:"Boundary "+(k+1)},"< Back":function(){activityMenu(s);}};
    (k===0?[100,10,1,0.1]:[100,10,1]).forEach(function(place){
      var label=place===100?"Hundreds":place===10?"Tens":
        place===1?"Ones":"Tenths";
      var digit=place===0.1?Math.round(n*10)%10:Math.floor(n/place)%10;
      m[label]={value:digit,min:0,max:9,step:1,wrap:true,
        format:function(v){return String(v);},
        onchange:function(v){
          var all=restActivityCuts(s),old=all[k];
          var oldDigit=place===0.1?Math.round(old*10)%10:
            Math.floor(old/place)%10;
          var next=Math.round((old+(v-oldDigit)*place)*10)/10;
          var low=k?Math.floor(all[k-1])+1:0.1;
          var high=k<3?all[k+1]-(k===0?0.1:1):999;
          if(next<low-0.000001||next>high+0.000001){
            E.showAlert("Allowed: "+low+" to "+high,"Boundary")
              .then(function(){activityDigitMenu(s,k);});
            return;
          }
          s[key]=next;applyRest(s);
          setTimeout(function(){activityDigitMenu(s,k);},10);
        }
      };
    });
    m["Value"]={value:0,min:0,max:0,
      format:function(){return activityCutLabel(restActivityCuts(s)[k],k);}};
    E.showMenu(m);
  }
  function activityMenu(s){
    var cuts=restActivityCuts(s);
    var m={"":{title:"Rest levels"},"< Back":function(){restMenu(s);}};
    for(var i=0;i<4;i++)(function(k){
      m["L"+(5-k)+"/"+(4-k)+"  "+activityCutLabel(cuts[k],k)]=function(){
        activityDigitMenu(s,k);
      };
    })(i);
    E.showMenu(m);
  }
  function restMenu(s){
    E.showMenu({"":{title:"Rest graph"},"< Back":main,
      "Enabled":{value:s.restEnabled,onchange:function(v){s.restEnabled=!!v;applyRest(s);}},
      "Eco sampling":{value:s.restEco,format:function(v){return v?"5 Hz":"Full";},
        onchange:function(v){s.restEco=!!v;applyRest(s);}},
      "Max bar height":{value:s.restBarHeight,min:1,max:14,step:1,
        format:function(v){return v+" px";},onchange:function(v){s.restBarHeight=v;write(CFG,s);}},
      "Peak gate":thresholdMenu(s,"restThreshold"),
      "Stage boundaries":function(){activityMenu(s);},
      "Non-wear":function(){wearMenu(s);},
      "Last check":function(){showRestDiagnostics(s);},
      "Draw timing":function(){showRenderDiagnostics(s);}
    });
  }

  function digitalMenu(s){
    E.showMenu({"":{title:"Digital clock"},"< Back":main,
      "Date pos":{value:s.datePos,min:0,max:2,step:1,
        format:function(v){return ["Header","Top left","Below Sun"][v];},
        onchange:function(v){s.datePos=v;write(CFG,s);}
      },
      "Time pos":{value:s.timePos,min:0,max:2,step:1,
        format:function(v){return ["Header","Top left","Below Sun"][v];},
        onchange:function(v){s.timePos=v;write(CFG,s);}
      },
      "Date size":{value:s.dateSize,min:12,max:30,step:2,onchange:function(v){s.dateSize=v;write(CFG,s);}},
      "Time size":{value:s.timeSize,min:12,max:30,step:2,onchange:function(v){s.timeSize=v;write(CFG,s);}}
    });
  }

  function calendarMenu(){
    var c=calCfg();
    E.showMenu({"":{title:"Calendar"},"< Back":main,
      "Calendar region":{value:calRegion(c),min:0,max:3,step:1,format:function(v){return ["Japan","England/Wales","Scotland","N. Ireland"][v];},onchange:function(v){setCalRegion(c,v);}},
      "Auto return":{value:c.timeout,min:15,max:120,step:15,format:function(v){return v+" s";},onchange:function(v){c.timeout=v;write(CAL,c);}},
      "Events":eventsMenu,
      "Holiday cache":cacheMenu
    });
  }

  function main(){
    stopGPS();releasePlaceData();
    var s=appCfg();
    E.showMenu({"":{title:"tenkyu v"+VERSION},"< Back":leave,
      "Location":function(){locationMenu(s);},
      "Date/time":function(){dateTimeMenu(s);},
      "Bodies":function(){bodiesMenu(s);},
      "Solar eclipse":function(){eclipseMenu(s);},
      "Rest graph":function(){restMenu(s);},
      "Dial":function(){dialMenu(s);},
      "Digital clock":function(){digitalMenu(s);},
      "Calendar":calendarMenu
    });
  }

  // Release any stale settings-owned GPS request on entry.
  try{Bangle.setGPSPower(0,GPS_ID);}catch(e){}
  E.on("kill",onKill);
  main();
})


