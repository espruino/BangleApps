(function(back){
  var storage=require("Storage"), file="nphosphore.json", saved=storage.readJSON(file,1)||{};
  function save(key,value){saved[key]=value;storage.writeJSON(file,saved);}
  E.showMenu({"":{title:"Phosphore"},"< Back":back,
    "Colour":{value:saved.palette||0,min:0,max:2,format:function(v){return ["Sage","Amber","Azure"][v];},onchange:function(v){save("palette",v);}},
    "Animation":{value:saved.motion||0,min:0,max:2,format:function(v){return ["On","Gentle","Off"][v];},onchange:function(v){save("motion",v);}},
    "Data":{value:saved.field||0,min:0,max:2,format:function(v){return ["Battery","Steps","Hidden"][v];},onchange:function(v){save("field",v);}},
    "Date":{value:saved.date!==false,onchange:function(v){save("date",v);}}
  });
})
