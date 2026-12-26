document.body.innerHTML = `<main class="container grid-sm">
  <h1>Whistle setup</h1>
  <form id="setup">
    <label class="form-group">Sport
      <select class="form-select" id="sport"></select>
    </label>
    <label class="form-group">Team A <input class="form-input" id="team-a" maxlength="24" placeholder="Team A"></label>
    <label class="form-group">Team B <input class="form-input" id="team-b" maxlength="24" placeholder="Team B"></label>
    <fieldset id="timed">
      <legend>Match clock and penalties</legend>
      <label class="form-group">Minutes per period
        <input class="form-input" id="minutes" type="number" min="1" max="90" required>
      </label>
      <label class="form-group">Periods
        <input class="form-input" id="periods" type="number" min="1" max="9" required>
      </label>
      <label class="form-checkbox">
        <input id="count-up" type="checkbox"><i class="form-icon"></i> Count up
      </label>
      <label class="form-checkbox">
        <input id="stoppage" type="checkbox"><i class="form-icon"></i> Keep running for stoppage time
      </label>
      <label class="form-group">Point values (comma-separated)
        <input class="form-input" id="points" maxlength="25" required>
      </label>
      <div id="penalties"></div>
      <label class="form-checkbox">
        <input id="buzz-penalty" type="checkbox"><i class="form-icon"></i> Vibrate when a penalty expires
      </label>
    </fieldset>
    <fieldset id="untimed">
      <legend>Set scoring</legend>
      <p>Win by two points. The deciding set uses its own target.</p>
      <label class="form-group">Points per set <input class="form-input" id="set-target" type="number" min="2" max="99" required></label>
      <label class="form-group">Points in deciding set <input class="form-input" id="deciding-target" type="number" min="2" max="99" required></label>
      <label class="form-group">Sets to win <input class="form-input" id="sets-to-win" type="number" min="1" max="5" required></label>
    </fieldset>
    <label class="form-checkbox">
      <input id="buzz-game" type="checkbox"><i class="form-icon"></i> Vibrate at the end of a period or set
    </label>
    <button id="save" class="btn btn-primary" type="submit">Install Whistle</button>
  </form>
  <p id="status" role="status"></p>
</main>`;

const installed = document.body.dataset.mode === "installed";
const field = id => document.getElementById(id);
const form = field("setup");
const save = field("save");
const status = field("status");
const settingsFile = "refapp.settings.json";
if (installed) {
  save.textContent = "Save settings";
  save.disabled = true;
}

Object.keys(refProfiles).filter(id => id !== "custom").concat("custom").forEach(id => {
  field("sport").add(new Option(refProfiles[id].name, id));
});

field("penalties").innerHTML = [0, 1, 2].map(index => `
  <div class="form-group">
    <label for="name-${index}">${index ? "Penalty " + (index + 1) : "Default penalty"}</label>
    <input class="form-input" id="name-${index}" maxlength="20">
    <label for="seconds-${index}">Duration in seconds (0 to disable)</label>
    <input class="form-input" id="seconds-${index}" type="number" min="0" max="600" required>
  </div>`).join("");

function showProfile(id, saved) {
  const profile = refProfiles[id] || refProfiles.football;
  const values = Object.assign({}, profile, saved);
  const usesSets = !!profile.setTarget;
  field("timed").hidden = field("timed").disabled = usesSets;
  field("untimed").hidden = field("untimed").disabled = !usesSets;
  field("minutes").value = values.minutes || 30;
  field("periods").value = values.periods;
  field("count-up").checked = !!values.countUp;
  field("stoppage").checked = !!values.stoppage;
  field("points").value = values.points.join(", ");
  field("set-target").value = values.setTarget || 25;
  field("deciding-target").value = values.decidingTarget || 15;
  field("sets-to-win").value = values.setsToWin || 3;
  [0, 1, 2].forEach(index => {
    const penalty = values.penalties[index];
    field("name-" + index).value = penalty ? penalty.name : "";
    field("seconds-" + index).value = penalty ? penalty.seconds : 0;
  });
}

let edited = false;
field("sport").value = "football";
field("buzz-game").checked = field("buzz-penalty").checked = true;
showProfile("football");
form.addEventListener("input", () => { edited = true; });
field("sport").addEventListener("change", event => showProfile(event.target.value));

function onInit(device) {
  if (!device || !device.id) return;
  Util.readStorageJSON(settingsFile, settings => {
    save.disabled = false;
    if (!settings || edited) return;
    field("sport").value = refProfiles[settings.sport] ? settings.sport : "football";
    field("team-a").value = settings.a || "";
    field("team-b").value = settings.b || "";
    field("buzz-game").checked = settings.buzzGame !== false;
    field("buzz-penalty").checked = settings.buzzPenalty !== false;
    showProfile(field("sport").value, settings);
  });
}

function number(id) {
  return Number(field(id).value);
}

function report(id, message) {
  const input = field(id);
  input.setCustomValidity(message);
  input.reportValidity();
  input.setCustomValidity("");
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const sport = field("sport").value;
  const settings = {
    sport,
    a: field("team-a").value.trim() || "Team A",
    b: field("team-b").value.trim() || "Team B",
    buzzGame: field("buzz-game").checked,
    buzzPenalty: field("buzz-penalty").checked
  };
  if (refProfiles[sport].setTarget) {
    settings.setTarget = number("set-target");
    settings.decidingTarget = number("deciding-target");
    settings.setsToWin = number("sets-to-win");
  } else {
    settings.minutes = number("minutes");
    settings.periods = number("periods");
    settings.countUp = field("count-up").checked;
    settings.stoppage = settings.countUp && field("stoppage").checked;
    settings.points = [...new Set(field("points").value.split(",").map(value => Number(value.trim())))];
    if (settings.points.some(value => !Number.isInteger(value) || value < 1 || value > 10)) {
      report("points", "Enter values from 1 to 10, separated by commas.");
      return;
    }
    settings.penalties = [0, 1, 2].map(index => ({
      name: field("name-" + index).value.trim() || "Penalty " + (index + 1),
      seconds: number("seconds-" + index)
    }));
    const invalid = settings.penalties.findIndex(penalty => penalty.seconds > 0 && penalty.seconds < 15);
    if (invalid >= 0) {
      report("seconds-" + invalid, "Use 0 or at least 15 seconds.");
      return;
    }
  }

  const content = JSON.stringify(settings).replace(/[^\x20-\x7e]/g, character =>
    "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0")
  );
  if (!installed) {
    sendCustomizedApp({ storage: [{ name: settingsFile, content }] });
    return;
  }
  save.disabled = true;
  status.textContent = "Saving…";
  Util.writeStorage(settingsFile, content, () => {
    Util.readStorage(settingsFile, saved => {
      save.disabled = false;
      status.textContent = saved === content
        ? "Settings saved. Reopen Whistle on the watch."
        : "Could not verify settings on the watch.";
    });
  });
});
