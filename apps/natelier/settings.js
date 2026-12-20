(function(back) {
  var key="natelier.json", storage=require("Storage"), cfg=storage.readJSON(key,1)||{};
  var names=["Quai 08","Semaine","En marge","Balise","Plein jour","Magnetique","Siq","Palmette","Motel 59","Echappee","Eclisse","Impulsion","Banquise","Bauhaus","Ligne de fuite"];
  function save() { storage.writeJSON(key,cfg); }
  E.showMenu({
    "":{title:"Atelier"},
    "< Back":back,
    "Face":{value:cfg.face||0,min:0,max:14,wrap:true,format:function(v){return names[v];},onchange:function(v){cfg.face=v;save();}},
    "Swipe":{value:cfg.swipe!==false,onchange:function(v){cfg.swipe=v;save();}},
    "Motion":{value:cfg.motion!==false,onchange:function(v){cfg.motion=v;save();}}
  });
})
