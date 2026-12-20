/* Smoke test for apps/turnbyturn/lib.js using a Bangle.js mock (node). */
const fs = require("fs");
const vm = require("vm");

const storage = {
  files: {},
  readJSON(name) { return this.files[name]; },
  writeJSON(name, v) { this.files[name] = v; },
  erase(name) { delete this.files[name]; },
  read() { return undefined; },
};

const calls = { buzz: [], loads: [], listeners: {} };

/* Bangle mock, shared with the lib's execution context so tests can
  flip Bangle.CLOCK. load() resets the auto-open guard, like the app
  does once it has loaded (Bangle.load() itself does not reset state). */
const bangleMock = {
  CLOCK: true,
  on(evt, fn) { (calls.listeners[evt] = calls.listeners[evt] || []).push(fn); },
  load(f) { calls.loads.push(f); delete bangleMock._turnbyturnOpen; },
  buzz: async () => {},
};

function makeContext() {
  const ctx = {
    require(name) {
      if (name === "Storage") return storage;
      if (name === "buzz") return { pattern: (p) => calls.buzz.push(p) };
      throw new Error(`unexpected module ${name}`);
    },
    console,
    Date,
    isNaN,
    parseFloat,
    Array,
    JSON,
    String,
    Object,
    Math,
    RegExp,
    setTimeout(fn) { fn(); return 0; },
  };
  ctx.global = ctx;
  ctx.exports = {}; // Espruino modules get `exports` implicitly
  ctx.Bangle = bangleMock;
  return ctx;
}

// setting.json for quiet mode
storage.files["setting.json"] = {};

const lib = (() => {
  const ctx = makeContext();
  vm.createContext(ctx);
  const src = fs.readFileSync("apps/turnbyturn/lib.js", "utf8");
  vm.runInContext(src, ctx, { filename: "lib.js" });
  return ctx.exports;
})();

let failures = 0;
function check(name, cond) {
  if (!cond) { failures += 1; console.log(`FAIL: ${name}`); }
  else console.log(`ok: ${name}`);
}

function navMsg(extra) {
  return Object.assign({ t: "add", id: "nav", src: "maps", title: "Navigation", new: true }, extra);
}

// ---- parseDistance
check("number meters", lib.parseDistance(966) === 966);
check("57 m", lib.parseDistance("57 m") === 57);
check("966yd", Math.abs(lib.parseDistance("966yd") - 883.31) < 0.1);
check("12km", lib.parseDistance("12km") === 12000);
check("0.5 mi", Math.abs(lib.parseDistance("0.5 mi") - 804.67) < 0.1);
check("comma decimal", lib.parseDistance("1,5 km") === 1500);
check("garbage", lib.parseDistance("asd") === undefined);
check("undefined", lib.parseDistance(undefined) === undefined);

// ---- mode presets (settings.js Mode switch writes these into buzzDist)
check("default buzz distance is the car preset", lib.getSettings().buzzDist === 100);

// ---- nav start: state stored, handled set, auto-open (default mode 1)
let msg = navMsg({ instr: "High St towards Tollgate Rd", distance: "966 m", action: "left", eta: "08:39" });
lib.listener("text", msg);
check("handled set", msg.handled === true);
check("state saved", !!storage.files["turnbyturn.json"]);
check("nav in memory", lib.nav && lib.nav.instr === "High St towards Tollgate Rd");
check("auto-open on start", calls.loads.length === 1 && calls.loads[0] === "turnbyturn.app.js");

// ---- same turn update: no re-open, no buzz (still far away)
lib.listener("text", navMsg({ instr: "High St towards Tollgate Rd", distance: "300 m", action: "left", eta: "08:39" }));
check("no re-open on update", calls.loads.length === 1);

// ---- close to a turn: buzz once for this step
lib.listener("text", navMsg({ instr: "High St towards Tollgate Rd", distance: "95 m", action: "left", eta: "08:39" }));
check("buzz when close (left: long,short)", calls.buzz.length === 1 && calls.buzz[0] === "=:");
lib.listener("text", navMsg({ instr: "High St towards Tollgate Rd", distance: "50 m", action: "left", eta: "08:39" }));
check("no double buzz same step", calls.buzz.length === 1);

// ---- new turn, close: buzz again (right: short,long)
lib.listener("text", navMsg({ instr: "Tollgate Rd", distance: "80 m", action: "right", eta: "08:41" }));
check("buzz on next turn (right: short,long)", calls.buzz.length === 2 && calls.buzz[1] === ":=");

// ---- continue: never buzzes
lib.listener("text", navMsg({ instr: "Tollgate Rd", distance: "40 m", action: "continue", eta: "08:41" }));
check("no buzz for continue", calls.buzz.length === 2);

// ---- quiet mode: no buzz
storage.files["setting.json"] = { quiet: 1 };
lib.listener("text", navMsg({ instr: "Elsewhere St", distance: "40 m", action: "right", eta: "08:45" }));
check("no buzz in quiet mode", calls.buzz.length === 2);
storage.files["setting.json"] = {};

// ---- finish buzzes the arrival in direction mode
lib.listener("text", navMsg({ instr: "Destination", distance: "30 m", action: "finish", eta: "08:46" }));
check("buzz for arrival (one long)", calls.buzz.length === 3 && calls.buzz[2] === "=");

// ---- buzz pattern mapping (direction mode is the default)
check("pattern left family", lib.buzzPattern("left") === "=:"
  && lib.buzzPattern("left_slight") === "=:"
  && lib.buzzPattern("left_sharp") === "=:"
  && lib.buzzPattern("keep_left") === "=:"
  && lib.buzzPattern("roundabout_left") === "=:");
check("pattern right family", lib.buzzPattern("right") === ":="
  && lib.buzzPattern("right_slight") === ":="
  && lib.buzzPattern("right_sharp") === ":="
  && lib.buzzPattern("keep_right") === ":="
  && lib.buzzPattern("roundabout_right") === ":=");
check("pattern uturns", lib.buzzPattern("uturn_left") === "=="
  && lib.buzzPattern("uturn_right") === "=="
  && lib.buzzPattern("roundabout_uturn") === "==");
check("pattern roundabout straight", lib.buzzPattern("roundabout_straight") === ";");
check("pattern continue empty", lib.buzzPattern("continue") === "");
check("pattern unknown generic", lib.buzzPattern("weird") === ":");
storage.files["turnbyturn.settings.json"] = { buzzPattern: 0 };
check("pattern simple mode", lib.buzzPattern("left") === "::" && lib.buzzPattern("finish") === "::");

// ---- nav stop: state cleared
lib.listener("text", navMsg({ instr: "Destination", action: "finish" }));
lib.listener("text", { t: "remove", id: "nav" });
check("state cleared", lib.nav === undefined);
check("file erased", storage.files["turnbyturn.json"] === undefined);

// ---- auto-open never
storage.files["turnbyturn.settings.json"] = { autoOpen: 0 };
lib.nav = undefined; // simulate fresh boot
calls.loads.length = 0;
lib.listener("text", navMsg({ instr: "High St", distance: "1 km", action: "left", eta: "08:39" }));
check("no open when disabled", calls.loads.length === 0);

// ---- never auto-open on top of another app
storage.files["turnbyturn.settings.json"] = {};
lib.nav = undefined; // simulate fresh boot
bangleMock.CLOCK = false; // another app is showing
lib.listener("text", navMsg({ instr: "High St", distance: "1 km", action: "left", eta: "08:39" }));
check("no open off the clock", calls.loads.length === 0);
bangleMock.CLOCK = true;

// ---- auto-open every turn
storage.files["turnbyturn.settings.json"] = { autoOpen: 2 };
lib.nav = undefined; // simulate fresh boot
calls.loads.length = 0;
lib.listener("text", navMsg({ instr: "High St", distance: "1 km", action: "left", eta: "08:39" })); // start -> open
check("open on start (mode 2)", calls.loads.length === 1);
lib.listener("text", navMsg({ instr: "Second St", distance: "900 m", action: "right", eta: "08:40" })); // new turn -> open
check("open on new turn (mode 2)", calls.loads.length === 2);
lib.listener("text", navMsg({ instr: "Second St", distance: "800 m", action: "right", eta: "08:40" })); // same turn -> no open
check("no open same turn (mode 2)", calls.loads.length === 2);

// ---- already inside the turnbyturn app: the boot listener steps aside
bangleMock._turnbyturnShown = true; // the app sets this when it shows
lib.nav = undefined;
lib.listener("text", navMsg({ instr: "Third St", distance: "50 m", action: "left", eta: "08:41" }));
check("no self-load in app", calls.loads.length === 2);
check("boot listener leaves the state alone in app", lib.nav === undefined);
check("boot listener does not buzz in app", calls.buzz.length === 3);

// ---- the app's own listener calls handleMessage directly instead
lib.handleMessage(navMsg({ instr: "Third St", distance: "1 km", action: "left", eta: "08:41" }));
check("handleMessage updates state", lib.nav && lib.nav.instr === "Third St");
check("handleMessage never auto-opens", calls.loads.length === 2);
check("handleMessage persists", !!storage.files["turnbyturn.json"]);
lib.handleMessage(navMsg({ instr: "Third St", distance: "50 m", action: "left", eta: "08:41" }));
check("handleMessage buzzes near the turn", calls.buzz.length === 4 && calls.buzz[3] === "=:");
lib.handleMessage({ t: "remove", id: "nav" });
check("handleMessage clears on remove", lib.nav === undefined
  && storage.files["turnbyturn.json"] === undefined);
delete bangleMock._turnbyturnShown; // the app's cleanup removes the flag

// ---- non-nav messages ignored
const other = { t: "add", id: 42, title: "hello" };
lib.listener("text", other);
check("other message untouched", other.handled === undefined);

// ---- route is kept across updates without route
lib.nav = undefined;
lib.listener("text", navMsg({ instr: "Rte", distance: "1 km", action: "left", eta: "08:39", route: [{ instr: "next", action: "right", distance: "2 km" }] }));
check("route stored", Array.isArray(lib.nav.route) && lib.nav.route.length === 1);
lib.listener("text", navMsg({ instr: "Rte", distance: "900 m", action: "left", eta: "08:39" }));
check("route kept on update", Array.isArray(lib.nav.route) && lib.nav.route.length === 1);

// ---- flash wear: only written on start and when the instruction changes
const writesBefore = storage.files["turnbyturn.json"];
lib.listener("text", navMsg({ instr: "Rte", distance: "800 m", action: "left", eta: "08:39" }));
check("no rewrite on same-step update", storage.files["turnbyturn.json"] === writesBefore);
lib.listener("text", navMsg({ instr: "Next St", distance: "700 m", action: "left", eta: "08:39" }));
check("rewrite on new step", storage.files["turnbyturn.json"] !== writesBefore
  && storage.files["turnbyturn.json"].instr === "Next St");

// ---- staleness: the widget clears the state when updates stop
check("isStale: fresh state", lib.isStale({ instr: "x", time: Date.now() }) === false);
check("isStale: quiet for six minutes", lib.isStale({ instr: "x", time: Date.now() - 6 * 60 * 1000 }) === true);
check("isStale: state without a time", lib.isStale({ instr: "x" }) === true);
check("isStale: no state", lib.isStale(undefined) === true);
check("clearStale keeps a fresh navigation", lib.clearStale() === false && !!lib.nav
  && !!storage.files["turnbyturn.json"]);
lib.nav.time = Date.now() - 6 * 60 * 1000; // updates stopped six minutes ago
check("clearStale clears a quiet navigation", lib.clearStale() === true && lib.nav === undefined
  && storage.files["turnbyturn.json"] === undefined);

console.log(failures ? `\n${failures} FAILURES` : "\nALL PASS");
process.exitCode = failures ? 1 : 0;
