/* eslint-env browser, es6 */
/* global refProfiles, teamColors, Util */
/* exported onInit */

const field = id => document.getElementById(id);
const form = field("setup");
const save = field("save");
const statusText = field("status");
const settingsFile = "refapp.settings.json";
const tabs = Array.from(document.querySelectorAll("nav button"));
const slots = [0, 1, 2];
let edited = false;

function selectPanel(id) {
  tabs.forEach(tab => {
    const panel = tab.getAttribute("aria-controls");
    field(panel).hidden = panel !== id;
    tab.setAttribute("aria-pressed", panel === id);
  });
}

tabs.forEach(tab => {
  tab.onclick = () => selectPanel(tab.getAttribute("aria-controls"));
});

// Reveal a required field before the browser tries to focus it.
form.addEventListener("invalid", event => {
  if (event.target === form.querySelector("input:invalid")) {
    selectPanel(event.target.closest("section").id);
  }
}, true);

function markEdited() {
  edited = true;
  if (!save.disabled) statusText.textContent = "Unsaved changes";
}

form.addEventListener("input", markEdited);
Object.keys(refProfiles).filter(id => id !== "custom").concat("custom").forEach(id => {
  field("sport").add(new Option(refProfiles[id].name, id));
});

const minutes = [10, 15, 20, 30, 45];
function highlightMinutes() {
  Array.from(field("presets").children).forEach((button, index) => {
    button.setAttribute("aria-pressed", minutes[index] === field("minutes").valueAsNumber);
  });
}
minutes.forEach(value => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = value + "′";
  button.onclick = () => {
    field("minutes").value = value;
    highlightMinutes();
    markEdited();
  };
  field("presets").appendChild(button);
});
field("minutes").oninput = highlightMinutes;

function setColor(side, name) {
  const select = field("color-" + side);
  select.value = name;
  if (!select.value) select.value = side === "a" ? "Blue" : "Red";
  select.style.setProperty("--team", teamColors[select.value]);
  select.title = select.value;
}

["a", "b"].forEach(side => {
  const select = field("color-" + side);
  Object.keys(teamColors).forEach(name => select.add(new Option(name, name)));
  select.onchange = () => setColor(side, select.value);
  setColor(side);
});

field("entries").innerHTML = slots.map(index => `
  <div class="entry">
    <label>Penalty ${index + 1}<input id="name-${index}" maxlength="20" placeholder="Optional name"></label>
    <label>Duration<select id="duration-${index}" aria-label="Penalty ${index + 1} duration">
      <option value="0">Off</option>
      <option value="60">1:00</option>
      <option value="120">2:00</option>
      <option value="300">5:00</option>
      <option value="600">10:00</option>
      <option value="custom">Custom</option>
    </select></label>
    <fieldset class="pair" id="custom-${index}">
      <label>Minutes<input id="min-${index}" type="number" min="0" max="10" required></label>
      <label>Seconds<input id="sec-${index}" type="number" min="0" max="59" required></label>
    </fieldset>
  </div>`).join("");

function showDuration(index) {
  const duration = field("duration-" + index).value;
  const custom = field("custom-" + index);
  custom.hidden = custom.disabled = duration !== "custom";
  if (custom.disabled) {
    field("min-" + index).value = Math.floor(duration / 60);
    field("sec-" + index).value = duration % 60;
  }
}
slots.forEach(index => {
  field("duration-" + index).onchange = () => showDuration(index);
});

function showDirection() {
  field("extra").hidden = !field("count-up").checked;
}
field("count-up").onchange = field("count-down").onchange = showDirection;

function showProfile(id, saved) {
  const profile = refProfiles[id];
  const values = Object.assign({}, profile, saved);
  const usesSets = !!profile.setTarget;
  selectPanel("match");
  field("sections").hidden = usesSets;
  field("timed").hidden = field("timed").disabled = usesSets;
  field("sets").hidden = field("sets").disabled = !usesSets;
  field("alert-label").textContent = usesSets ? "Vibrate at set end" : "Vibrate at period end";
  field("minutes").value = values.minutes || 30;
  highlightMinutes();
  field("periods").value = values.periods;
  field("count-up").checked = !!values.countUp;
  field("count-down").checked = !values.countUp;
  field("stoppage").checked = !!values.stoppage;
  showDirection();
  field("set-target").value = values.setTarget || 25;
  field("deciding-target").value = values.decidingTarget || 15;
  field("sets-to-win").value = values.setsToWin || 3;
  slots.forEach(index => {
    const penalty = values.penalties && values.penalties[index];
    const seconds = penalty ? penalty.seconds : 0;
    field("name-" + index).value = penalty ? penalty.name || "" : "";
    const select = field("duration-" + index);
    select.value = String(seconds);
    if (!select.value) select.value = "custom";
    field("min-" + index).value = Math.floor(seconds / 60);
    field("sec-" + index).value = seconds % 60;
    showDuration(index);
  });
}

field("sport").value = "football";
showProfile("football");
field("sport").onchange = event => showProfile(event.target.value);

function onInit(device) {
  if (!device || !device.id) return;
  statusText.textContent = "Reading watch…";
  Util.readStorageJSON(settingsFile, settings => {
    save.disabled = false;
    statusText.textContent = edited ? "Unsaved changes" : "";
    if (!settings || edited) return;
    field("sport").value = refProfiles[settings.sport] ? settings.sport : "football";
    field("team-a").value = settings.a || "";
    field("team-b").value = settings.b || "";
    setColor("a", settings.colorA);
    setColor("b", settings.colorB);
    field("buzz-game").checked = settings.buzzGame !== false;
    field("buzz-penalty").checked = settings.buzzPenalty !== false;
    showProfile(field("sport").value, settings);
  });
}

function number(id) {
  return field(id).valueAsNumber;
}

form.addEventListener("submit", event => {
  event.preventDefault();
  if (save.disabled) return;
  const sport = field("sport").value;
  const settings = {
    sport,
    a: field("team-a").value.trim() || "HOME",
    b: field("team-b").value.trim() || "AWAY",
    colorA: field("color-a").value,
    colorB: field("color-b").value,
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
    settings.penalties = slots.map(index => ({
      name: field("name-" + index).value.trim() || "Penalty " + (index + 1),
      seconds: number("min-" + index) * 60 + number("sec-" + index)
    }));
    const invalid = settings.penalties.findIndex(penalty => penalty.seconds > 600 ||
      (penalty.seconds > 0 && penalty.seconds < 15));
    if (invalid >= 0) {
      selectPanel("penalties");
      const input = field("sec-" + invalid);
      input.setCustomValidity("Use 0:15 to 10:00, or select Off.");
      input.reportValidity();
      input.setCustomValidity("");
      return;
    }
  }

  const content = JSON.stringify(settings).replace(/[^\x20-\x7e]/g, character =>
    "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0")
  );
  save.disabled = field("controls").disabled = true;
  statusText.textContent = "Saving…";
  Util.writeStorage(settingsFile, content, () => {
    Util.readStorage(settingsFile, saved => {
      save.disabled = field("controls").disabled = false;
      edited = saved !== content;
      statusText.textContent = edited ? "Could not verify settings. Try again." : "Saved. Reopen Whistle on the watch.";
    });
  });
});
