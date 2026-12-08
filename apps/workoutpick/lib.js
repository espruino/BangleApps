// Workout type picker: favourites and recent types first, then all types in categories.
// A type is the activity kind name that Amazfish and Gadgetbridge use, for example "Running".
const SETTINGS = "workoutpick.json";
const TYPES = "workoutpick.types.json";
const ICONS = "workoutpick.icons.bin"; // 24x24 images, 76 bytes each
const ICON_INDEX = "workoutpick.icons.json"; // {id: image number}
const H = 40; // row height, as in E.showMenu
const RECENT = 3; // recent types shown below the favourites

// Display names of the categories and types. The App Loader translates the /*LANG*/ strings when it uploads the
// app; the keys stay English: they are stored, written in the track and sent to the phone. The object is built
// only for a moment, in exports.names(), so it doesn't stay in RAM.
function names() {
  return {
    // categories
    Running: /*LANG*/"Running", Walking: /*LANG*/"Walking", Cycling: /*LANG*/"Cycling", Swimming: /*LANG*/"Swimming",
    "Water sports": /*LANG*/"Water sports", Gym: /*LANG*/"Gym", Strength: /*LANG*/"Strength", Dance: /*LANG*/"Dance",
    "Mind & body": /*LANG*/"Mind & body", "Martial arts": /*LANG*/"Martial arts", "Team sports": /*LANG*/"Team sports",
    "Racket sports": /*LANG*/"Racket sports", Winter: /*LANG*/"Winter", Outdoor: /*LANG*/"Outdoor",
    "Air & motor": /*LANG*/"Air & motor", Games: /*LANG*/"Games", Other: /*LANG*/"Other",
    // Running
    TrailRun: /*LANG*/"Trail run", Treadmill: /*LANG*/"Treadmill", IndoorTrack: /*LANG*/"Indoor track",
    CrossCountryRunning: /*LANG*/"Cross country running", Orienteering: /*LANG*/"Orienteering",
    ObstacleRace: /*LANG*/"Obstacle race", TrackAndField: /*LANG*/"Track and field", Athletics: /*LANG*/"Athletics",
    // Walking
    Hiking: /*LANG*/"Hiking", IndoorWalking: /*LANG*/"Indoor walking", Trekking: /*LANG*/"Trekking",
    MountainHike: /*LANG*/"Mountain hike", Mountaineering: /*LANG*/"Mountaineering",
    RaceWalking: /*LANG*/"Race walking", Snowshoe: /*LANG*/"Snowshoe", Stairs: /*LANG*/"Stairs",
    // Cycling
    IndoorCycling: /*LANG*/"Indoor cycling", Spinning: /*LANG*/"Spinning", EBike: /*LANG*/"E-bike",
    BikeCommute: /*LANG*/"Bike commute", Bmx: /*LANG*/"BMX", DynamicCycle: /*LANG*/"Dynamic cycle",
    Handcycling: /*LANG*/"Handcycling", HandcyclingIndoor: /*LANG*/"Handcycling indoor",
    // Swimming
    PoolSwim: /*LANG*/"Pool swim", OpenSwimming: /*LANG*/"Open swimming", Diving: /*LANG*/"Diving",
    Snorkeling: /*LANG*/"Snorkeling", Finswimming: /*LANG*/"Finswimming", ArtisticSwimming: /*LANG*/"Artistic swimming",
    WaterPolo: /*LANG*/"Water polo",
    // Water sports
    Rowing: /*LANG*/"Rowing", Kayaking: /*LANG*/"Kayaking", Canoeing: /*LANG*/"Canoeing", Paddling: /*LANG*/"Paddling",
    StandUpPaddleboarding: /*LANG*/"Paddleboarding", Surfing: /*LANG*/"Surfing", Windsurfing: /*LANG*/"Windsurfing",
    Kitesurfing: /*LANG*/"Kitesurfing", Sailing: /*LANG*/"Sailing", SailRace: /*LANG*/"Sail race",
    SailExpedition: /*LANG*/"Sail expedition", Grinding: /*LANG*/"Grinding", Wakeboarding: /*LANG*/"Wakeboarding",
    Wakesurfing: /*LANG*/"Wakesurfing", WaterSkiing: /*LANG*/"Water skiing", Rafting: /*LANG*/"Rafting",
    DragonBoat: /*LANG*/"Dragon boat", WaterTubing: /*LANG*/"Water tubing", Flowriding: /*LANG*/"Flowriding",
    JetSkiing: /*LANG*/"Jet skiing", WaterScooter: /*LANG*/"Water scooter", Powerboating: /*LANG*/"Powerboating",
    Boating: /*LANG*/"Boating", Marine: /*LANG*/"Marine", OtherWaterSports: /*LANG*/"Other water sports",
    // Gym
    FreeTraining: /*LANG*/"Free training", Hiit: /*LANG*/"HIIT", Crossfit: /*LANG*/"Crossfit",
    FunctionalTraining: /*LANG*/"Functional training", CrossTraining: /*LANG*/"Cross training",
    CrossTrainer: /*LANG*/"Cross trainer", EllipticalTrainer: /*LANG*/"Elliptical trainer",
    RowingMachine: /*LANG*/"Rowing machine", StairStepper: /*LANG*/"Stair stepper",
    StairClimber: /*LANG*/"Stair climber", Stepper: /*LANG*/"Stepper", AirWalker: /*LANG*/"Air walker",
    IndoorFitness: /*LANG*/"Indoor fitness", FitnessEquipment: /*LANG*/"Fitness equipment",
    JumpRope: /*LANG*/"Jump rope", Trampoline: /*LANG*/"Trampoline", HulaHoop: /*LANG*/"Hula hoop",
    PhysicalTraining: /*LANG*/"Physical training", FitnessExercises: /*LANG*/"Fitness exercises",
    Cardio: /*LANG*/"Cardio", Training: /*LANG*/"Training", Cooldown: /*LANG*/"Cooldown", Rolling: /*LANG*/"Rolling",
    // Strength
    StrengthTraining: /*LANG*/"Strength training", CoreTraining: /*LANG*/"Core training",
    Weightlifting: /*LANG*/"Weightlifting", Barbell: /*LANG*/"Barbell", Dumbbell: /*LANG*/"Dumbbell",
    Deadlift: /*LANG*/"Deadlift", SmithMachine: /*LANG*/"Smith machine", UpperBody: /*LANG*/"Upper body",
    LowerBody: /*LANG*/"Lower body", Abs: /*LANG*/"Abs", Back: /*LANG*/"Back muscles", PushUps: /*LANG*/"Push-ups",
    PullUps: /*LANG*/"Pull-ups", SitUps: /*LANG*/"Sit-ups", Plank: /*LANG*/"Plank", Burpee: /*LANG*/"Burpee",
    BattleRope: /*LANG*/"Battle rope", WallBall: /*LANG*/"Wall ball", HorizontalBar: /*LANG*/"Horizontal bar",
    ParallelBars: /*LANG*/"Parallel bars",
    // Dance
    Aerobics: /*LANG*/"Aerobics", AerobicExercise: /*LANG*/"Aerobic exercise", AerobicCombo: /*LANG*/"Aerobic combo",
    StepAerobics: /*LANG*/"Step aerobics", Zumba: /*LANG*/"Zumba", CardioCombat: /*LANG*/"Cardio combat",
    BodyCombat: /*LANG*/"Body combat", Ballet: /*LANG*/"Ballet", BallroomDance: /*LANG*/"Ballroom dance",
    BellyDance: /*LANG*/"Belly dance", Breaking: /*LANG*/"Breaking", FolkDance: /*LANG*/"Folk dance",
    HipHop: /*LANG*/"Hip-hop", JazzDance: /*LANG*/"Jazz dance", LatinDance: /*LANG*/"Latin dance",
    ModernDance: /*LANG*/"Modern dance", PoleDance: /*LANG*/"Pole dance", SquareDance: /*LANG*/"Square dance",
    StreetDance: /*LANG*/"Street dance", PlazaDancing: /*LANG*/"Plaza dancing",
    // Mind & body
    Yoga: /*LANG*/"Yoga", Pilates: /*LANG*/"Pilates", Stretching: /*LANG*/"Stretching",
    Flexibility: /*LANG*/"Flexibility", Breathwork: /*LANG*/"Breathwork", Meditation: /*LANG*/"Meditation",
    TaiChi: /*LANG*/"Tai chi", MindAndBody: /*LANG*/"Mind and body", Gymnastics: /*LANG*/"Gymnastics",
    MassGymnastics: /*LANG*/"Mass gymnastics",
    // Martial arts
    Boxing: /*LANG*/"Boxing", Kickboxing: /*LANG*/"Kickboxing", MartialArts: /*LANG*/"Martial arts",
    MixedMartialArts: /*LANG*/"MMA", Karate: /*LANG*/"Karate", Judo: /*LANG*/"Judo", Jujitsu: /*LANG*/"Jujitsu",
    Taekwondo: /*LANG*/"Taekwondo", TaeBo: /*LANG*/"Tae Bo", MuayThai: /*LANG*/"Muay Thai", Kendo: /*LANG*/"Kendo",
    Fencing: /*LANG*/"Fencing", Wrestling: /*LANG*/"Wrestling", FreeSparring: /*LANG*/"Free sparring",
    // Team sports
    Soccer: /*LANG*/"Soccer", Futsal: /*LANG*/"Futsal", BeachSoccer: /*LANG*/"Beach soccer",
    Basketball: /*LANG*/"Basketball", Volleyball: /*LANG*/"Volleyball", BeachVolleyball: /*LANG*/"Beach volleyball",
    Handball: /*LANG*/"Handball", AmericanFootball: /*LANG*/"American football",
    AustralianFootball: /*LANG*/"Australian football", Rugby: /*LANG*/"Rugby", Baseball: /*LANG*/"Baseball",
    Softball: /*LANG*/"Softball", SoftballSlowPitch: /*LANG*/"Softball slow pitch", Cricket: /*LANG*/"Cricket",
    Hockey: /*LANG*/"Hockey", Lacrosse: /*LANG*/"Lacrosse", UltimateDisc: /*LANG*/"Ultimate disc",
    Dodgeball: /*LANG*/"Dodgeball", Kabaddi: /*LANG*/"Kabaddi", SepakTakraw: /*LANG*/"Sepak takraw",
    Gateball: /*LANG*/"Gateball", TeamSport: /*LANG*/"Team sport",
    // Racket sports
    Tennis: /*LANG*/"Tennis", TableTennis: /*LANG*/"Table tennis", Badmington: /*LANG*/"Badminton",
    Squash: /*LANG*/"Squash", Padel: /*LANG*/"Padel", Pickleball: /*LANG*/"Pickleball",
    Racquetball: /*LANG*/"Racquetball", PlatformTennis: /*LANG*/"Platform tennis", JaiAlai: /*LANG*/"Jai alai",
    Shuttlecock: /*LANG*/"Shuttlecock", Racket: /*LANG*/"Racket",
    // Winter
    Skiing: /*LANG*/"Skiing", CrossCountrySkiing: /*LANG*/"Cross country skiing",
    XcClassicSki: /*LANG*/"Classic XC ski", Snowboarding: /*LANG*/"Snowboarding", IceSkating: /*LANG*/"Ice skating",
    IndoorIceSkating: /*LANG*/"Indoor ice skating", IceHockey: /*LANG*/"Ice hockey", Curling: /*LANG*/"Curling",
    Biathlon: /*LANG*/"Biathlon", Luge: /*LANG*/"Luge", Bobsleigh: /*LANG*/"Bobsleigh", Sledding: /*LANG*/"Sledding",
    Snowmobiling: /*LANG*/"Snowmobiling", SnowSports: /*LANG*/"Snow sports", WinterSport: /*LANG*/"Winter sport",
    OtherWinterSports: /*LANG*/"Other winter sports",
    // Outdoor
    RockClimbing: /*LANG*/"Rock climbing", ClimbIndoor: /*LANG*/"Climb indoor", Bouldering: /*LANG*/"Bouldering",
    FloorClimbing: /*LANG*/"Floor climbing", InlineSkating: /*LANG*/"Inline skating",
    RollerSkating: /*LANG*/"Roller skating", Skateboarding: /*LANG*/"Skateboarding", Skating: /*LANG*/"Skating",
    Parkour: /*LANG*/"Parkour", HorseRiding: /*LANG*/"Horse riding", Equestrian: /*LANG*/"Equestrian",
    Golf: /*LANG*/"Golf", DiscGolf: /*LANG*/"Disc golf", Frisbee: /*LANG*/"Frisbee", DiscSports: /*LANG*/"Disc sports",
    Archery: /*LANG*/"Archery", Shooting: /*LANG*/"Shooting", Hunting: /*LANG*/"Hunting", Fishing: /*LANG*/"Fishing",
    KiteFlying: /*LANG*/"Kite flying", Swing: /*LANG*/"Swing", Tactical: /*LANG*/"Tactical",
    Jumpmaster: /*LANG*/"Jumpmaster",
    // Air & motor
    Flying: /*LANG*/"Flying", HangGliding: /*LANG*/"Hang gliding", Paragliding: /*LANG*/"Paragliding",
    SkyDiving: /*LANG*/"Sky diving", Parachuting: /*LANG*/"Parachuting", BungeeJumping: /*LANG*/"Bungee jumping",
    Motorcycling: /*LANG*/"Motorcycling", Driving: /*LANG*/"Driving", AutoRacing: /*LANG*/"Auto racing",
    Karting: /*LANG*/"Karting", Atv: /*LANG*/"ATV",
    // Games
    Billiards: /*LANG*/"Billiards", Bowling: /*LANG*/"Bowling", Darts: /*LANG*/"Darts", Bocce: /*LANG*/"Bocce",
    Shuffleboard: /*LANG*/"Shuffleboard", TableFootball: /*LANG*/"Table football", TugOfWar: /*LANG*/"Tug of war",
    HackySack: /*LANG*/"Hacky sack", LaserTag: /*LANG*/"Laser tag", FitnessGaming: /*LANG*/"Fitness gaming",
    SomatosensoryGame: /*LANG*/"Somatosensory game", VideoGaming: /*LANG*/"Video gaming", Esports: /*LANG*/"Esports",
    Chess: /*LANG*/"Chess", Checkers: /*LANG*/"Checkers", Weiqi: /*LANG*/"Go (weiqi)", Bridge: /*LANG*/"Bridge",
    BoardGame: /*LANG*/"Board game",
    // Other
    Multisport: /*LANG*/"Multisport", Triathlon: /*LANG*/"Triathlon", ParaSport: /*LANG*/"Para sport",
    PushWalkSpeed: /*LANG*/"Push walk speed", IndoorPushWalkSpeed: /*LANG*/"Indoor push walk speed",
    PushRunSpeed: /*LANG*/"Push run speed", IndoorPushRunSpeed: /*LANG*/"Indoor push run speed",
    Exercise: /*LANG*/"Exercise", Activity: /*LANG*/"Other", LongJump: /*LANG*/"Long jump",
    HighJump: /*LANG*/"High jump", Javelin: /*LANG*/"Javelin", Shot: /*LANG*/"Shot put",
  };
}

// The display names of the ids, for example ["Running", "Trail run"]
exports.names = function(ids) {
  let all = names();
  return ids.map(id => all[id] || id);
};

exports.getSettings = function() {
  let settings = require("Storage").readJSON(SETTINGS, true) || {};
  if (!settings.fav) settings.fav = ["Running", "Walking", "Cycling", "Hiking", "StrengthTraining", "Yoga"];
  if (!settings.recent) settings.recent = [];
  return settings;
};

function saveSettings(settings) {
  require("Storage").writeJSON(SETTINGS, settings);
}

// Seconds between GPS fixes for the type ID: -1 = no GPS (indoor), 0 = every second (the GPS stays on).
// workoutpick.json "gps" ({id: seconds}) overrides these defaults.
exports.gpsInterval = function(id) {
  let settings = exports.getSettings();
  if (settings.gps && settings.gps[id] !== undefined) return settings.gps[id];
  // Indoor types: the GPS finds no fix and drains the battery
  const INDOOR = ["Treadmill", "IndoorTrack", "IndoorWalking", "Stairs", "IndoorCycling", "Spinning",
    "HandcyclingIndoor", "PoolSwim", "EllipticalTrainer", "RowingMachine", "StairStepper", "StairClimber",
    "IndoorFitness", "StrengthTraining", "Yoga", "Gymnastics", "IndoorIceSkating", "ClimbIndoor",
    "FloorClimbing", "IndoorPushWalkSpeed", "IndoorPushRunSpeed"];
  // Slow outdoor types: one fix a minute is enough for the track, and the GPS sleeps in between
  const SLOW = ["Hiking", "Trekking", "MountainHike", "Mountaineering", "Snowshoe", "Fishing", "Hunting",
    "SailExpedition", "Golf"];
  if (INDOOR.includes(id)) return -1;
  if (SLOW.includes(id)) return 60;
  return 0;
};

// Starts the Recorder for the type ID; recorder.js writes ID in the column "Activity" of every row. While the workout
// records, the column "workoutpickgps" (GPS with HDOP and satellites, and the GPS interval of the type) takes the
// place of the Recorder's "gps"; recorder.js puts "gps" back when the workout stops.
exports.record = function(id, options) {
  let storage = require("Storage");
  let recorderSettings = storage.readJSON("recorder.json", true) || {};
  if (!recorderSettings.record) recorderSettings.record = ["gps"]; // the Recorder's default
  let record = recorderSettings.record;
  if (!record.includes("workoutpick")) record.push("workoutpick");
  let settings = exports.getSettings();
  settings.activity = {id: id};
  // "gps" on in the Recorder means GPS for the workout; "workoutpickgps" is left by a workout that did not stop
  // cleanly and means the same
  ["gps", "workoutpickgps"].forEach(name => {
    let i = record.indexOf(name);
    if (i < 0) return;
    record.splice(i, 1);
    settings.activity.gps = true;
  });
  let interval = exports.gpsInterval(id);
  if (settings.activity.gps && interval >= 0) {
    record.push("workoutpickgps");
    settings.activity.gpsInterval = interval;
  }
  storage.writeJSON("recorder.json", recorderSettings);
  saveSettings(settings);
  return require("recorder").setRecording(true, options);
};

// 5-point star in a 20x20 box at x,y
function drawStar(x, y, filled) {
  let points = [];
  for (let i = 0; i < 10; i++) {
    let r = (i % 2) ? 4 : 10;
    let a = Math.PI * i / 5;
    points.push(x + 10 + r * Math.sin(a), y + 11 - r * Math.cos(a));
  }
  if (filled) g.fillPoly(points);
  else g.drawPoly(points, true);
}

// The icon of a type or category, or of the fallback id; the string stays in flash
function getIcon(index, id, fallback) {
  let n = index[id];
  if (n === undefined) n = index[fallback];
  if (n === undefined) return undefined;
  return require("Storage").read(ICONS, n * 76, 76);
}

// One row like E.showMenu: rounded box, an optional icon and the text on the left, an optional mark on the right
function drawRow(text, r, mark, icon) {
  g.setColor(g.theme.bg2).fillRect({x: r.x + 4, y: r.y + 2, w: r.w - 8, h: r.h - 4, r: 5});
  let textX = icon ? r.x + 38 : r.x + 12;
  let textWidth = r.x + r.w - (mark ? 40 : 12) - textX;
  let fitted = g.findFont(text, {w: textWidth, h: r.h - 4, wrap: 1, trim: 1});
  g.setColor(g.theme.fg2).setFontAlign(-1, 0).drawString(fitted.text, textX, r.y + H / 2);
  if (icon) g.drawImage(icon, r.x + 10, r.y + H / 2 - 12);
  let x = r.x + r.w - 32;
  let y = r.y + H / 2 - 10;
  if (mark == "fav") drawStar(x, y, true);
  if (mark == "nofav") drawStar(x, y, false);
  if (mark == "more") g.fillPoly([x + 6, y + 3, x + 14, y + 10, x + 6, y + 17]);
}

function drawTitle(text, r) {
  let fitted = g.findFont(text, {w: r.w - 16, h: 24, max: 24});
  g.setColor(g.theme.fg).setFontAlign(0, 0).drawString(fitted.text, r.x + r.w / 2, r.y + H - 12);
}

// A list with a title row on top; rows = [{text, mark, icon}], onSelect(index, touch)
function showList(title, rows, onSelect, onBack) {
  return E.showScroller({
    h: H,
    c: rows.length,
    scrollMin: -24,
    scroll: -24, // title is 24px, as in E.showMenu
    back: onBack,
    draw: (idx, r) => {
      if (idx < 0) return drawTitle(title, r);
      drawRow(rows[idx].text, r, rows[idx].mark, rows[idx].icon);
    },
    select: (idx, touch) => {
      if (idx < 0) return;
      Bangle.haptic("touch");
      onSelect(idx, touch);
    }
  });
}

// Shows the picker; the promise gives the chosen type, or undefined after Back
exports.pick = function(options) {
  options = options || {};
  let settings = exports.getSettings();
  let types; // loaded only when "All types" is opened
  let icons = require("Storage").readJSON(ICON_INDEX, true) || {};
  let done;
  let promise = new Promise(resolve => { done = resolve; });

  function finish(id) {
    if (id) {
      settings.recent = [id].concat(settings.recent.filter(r => r != id)).slice(0, 5);
      saveSettings(settings);
    }
    E.showScroller(); // remove the handlers
    g.reset().clearRect(Bangle.appRect);
    done(id);
  }

  function showMain() {
    let ids = settings.fav.slice();
    settings.recent.forEach(id => {
      if (!ids.includes(id) && ids.length < settings.fav.length + RECENT) ids.push(id);
    });
    let texts = exports.names(ids);
    let rows = ids.map((id, n) => ({
      text: texts[n],
      mark: settings.fav.includes(id) ? "fav" : "",
      icon: getIcon(icons, id, "Activity")
    }));
    rows.push({text: /*LANG*/"All types", mark: "more"});
    showList(options.title || /*LANG*/"Workout", rows, idx => {
      if (idx < ids.length) finish(ids[idx]);
      else showCategories();
    }, () => finish());
  }

  function showCategories() {
    if (!types) types = require("Storage").readJSON(TYPES, true) || [];
    let texts = exports.names(types.map(c => c.n));
    let rows = types.map((c, n) => ({text: texts[n], mark: "more", icon: getIcon(icons, c.n)}));
    showList(/*LANG*/"All types", rows, idx => showCategory(idx, texts[idx]), showMain);
  }

  function showCategory(category, title) {
    let ids = types[category].i;
    let texts = exports.names(ids);
    let rows = ids.map((id, n) => ({
      text: texts[n],
      mark: settings.fav.includes(id) ? "fav" : "nofav",
      icon: getIcon(icons, id, types[category].n)
    }));
    let scroller = showList(title, rows, (idx, touch) => {
      let id = ids[idx];
      if (touch.x < g.getWidth() - 44) return finish(id);
      // tap on the star: add to or remove from the favourites
      if (settings.fav.includes(id)) settings.fav = settings.fav.filter(f => f != id);
      else settings.fav.push(id);
      saveSettings(settings);
      rows[idx].mark = settings.fav.includes(id) ? "fav" : "nofav";
      scroller.drawItem(idx);
    }, showCategories);
  }

  showMain();
  return promise;
};
