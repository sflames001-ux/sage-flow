let activeTimers = [];
let currentPlan = [];
let countdownInterval = null;
let rainCtx = null;
let rainGain = null;
let isRaining = false;
let playlist = [];
let currentTrackIndex = 0;

window.onload = function() {
  setNow();
  loadThemeAndXP();
  renderGoals();

  const savedChime = localStorage.getItem("sage_chime_style");
  if (savedChime) document.getElementById("chimeStyle").value = savedChime;

  const savedPlan = localStorage.getItem("sage_saved_plan");
  if (savedPlan) {
    try {
      const plan = JSON.parse(savedPlan);
      renderSavedPlan(plan);
      document.getElementById("statusText").textContent = "Restored your saved schedule.";
    } catch (e) {
      localStorage.removeItem("sage_saved_plan");
    }
  }
};

function getSavedGoals() {
  try {
    return JSON.parse(localStorage.getItem("sage_long_goals") || "[]");
  } catch (e) {
    return [];
  }
}

function saveGoals(goals) {
  localStorage.setItem("sage_long_goals", JSON.stringify(goals));
}

function addGoal() {
  const titleInput = document.getElementById("goalTitle");
  const amountInput = document.getElementById("goalAmount");
  const unitInput = document.getElementById("goalUnit");

  const title = titleInput.value.trim();
  const amount = parseInt(amountInput.value, 10);
  const unit = unitInput.value;

  if (!title || isNaN(amount) || amount < 1) {
    document.getElementById("statusText").textContent = "Enter a goal name and valid duration first.";
    return;
  }

  const targetDate = new Date();
  if (unit === "days") {
    targetDate.setDate(targetDate.getDate() + amount);
  } else if (unit === "months") {
    targetDate.setMonth(targetDate.getMonth() + amount);
  } else {
    targetDate.setFullYear(targetDate.getFullYear() + amount);
  }

  const goals = getSavedGoals();
  goals.push({
    title: title,
    durationLabel: amount + " " + (amount === 1 ? unit.slice(0, -1) : unit),
    targetTimestamp: targetDate.getTime(),
    progress: 0
  });

  saveGoals(goals);
  titleInput.value = "";
  renderGoals();
  document.getElementById("statusText").textContent = "Long-term horizon added!";
}

function stepGoalProgress(index, delta) {
  const goals = getSavedGoals();
  if (!goals[index]) return;
  const oldProg = goals[index].progress;
  const newProg = Math.min(100, Math.max(0, oldProg + delta));
  goals[index].progress = newProg;
  saveGoals(goals);
  renderGoals();

  if (oldProg < 100 && newProg === 100) {
    addXP(100);
    playChime();
    document.getElementById("statusText").textContent = "Milestone 100% Complete! +100 XP earned!";
  }
}

function deleteGoal(index) {
  const goals = getSavedGoals();
  goals.splice(index, 1);
  saveGoals(goals);
  renderGoals();
}

function renderGoals() {
  const container = document.getElementById("goalsOutput");
  if (!container) return;
  const goals = getSavedGoals();
  container.innerHTML = "";

  const nowMs = Date.now();

  goals.forEach(function(goal, index) {
    const msLeft = goal.targetTimestamp - nowMs;
    const daysLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
    const targetDateStr = new Date(goal.targetTimestamp).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });

    const card = document.createElement("div");
    card.className = "goal-card";

    card.innerHTML =
      '<div class="goal-top">' +
        '<div>' +
          '<div class="goal-title">' + goal.title + '</div>' +
          '<div class="goal-meta">' + goal.durationLabel + ' • ' + daysLeft + ' days left (Target: ' + targetDateStr + ')</div>' +
        '</div>' +
        '<span class="time">' + goal.progress + '%</span>' +
      '</div>' +
      '<div class="progress-track">' +
        '<div class="progress-fill" style="width:' + goal.progress + '%;"></div>' +
      '</div>' +
      '<div class="goal-actions">' +
        '<button type="button" class="chip" onclick="stepGoalProgress(' + index + ', 10)">+10% Progress</button>' +
        '<button type="button" class="chip" onclick="stepGoalProgress(' + index + ', -10)">-10%</button>' +
        '<button type="button" class="chip" onclick="deleteGoal(' + index + ')">Remove</button>' +
      '</div>';

    container.appendChild(card);
  });
}

function savePlanToStorage(plan) {
  localStorage.setItem("sage_saved_plan", JSON.stringify(plan));
}

function loadThemeAndXP() {
  const savedTheme = localStorage.getItem("sage_theme") || "gold";
  setTheme(savedTheme);
  updateXPDisplay();
}

function setTheme(themeName) {
  document.body.classList.remove(
    "theme-gold",
    "theme-emerald",
    "theme-crimson",
    "theme-amethyst",
    "theme-cobalt",
    "theme-sunset"
  );
  if (themeName !== "gold") {
    document.body.classList.add("theme-" + themeName);
  }
  localStorage.setItem("sage_theme", themeName);
}

function addXP(points) {
  let xp = parseInt(localStorage.getItem("sage_xp") || "0", 10);
  xp = Math.max(0, xp + points);
  localStorage.setItem("sage_xp", String(xp));
  updateXPDisplay();
}

function updateXPDisplay() {
  const xp = parseInt(localStorage.getItem("sage_xp") || "0", 10);
  const level = Math.floor(xp / 100) + 1;
  const ranks = ["NOVICE", "APPRENTICE", "CREATOR", "ARCHITECT", "VIRTUOSO", "MASTERMIND"];
  const rank = ranks[Math.min(level - 1, ranks.length - 1)];
  const badge = document.getElementById("xpBadge");
  if (badge) badge.textContent = "LVL " + level + " • " + rank + " (" + xp + " XP)";
}

function toggleRain() {
  const btn = document.getElementById("rainBtn");
  if (isRaining) {
    if (rainCtx) rainCtx.close();
    rainCtx = null;
    isRaining = false;
    btn.classList.remove("active-rain");
    btn.textContent = "🌧 RAIN";
    return;
  }

  rainCtx = new (window.AudioContext || window.webkitAudioContext)();
  const bufferSize = 2 * rainCtx.sampleRate;
  const noiseBuffer = rainCtx.createBuffer(1, bufferSize, rainCtx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  let lastOut = 0.0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    output[i] = (lastOut + (0.02 * white)) / 1.02;
    lastOut = output[i];
    output[i] *= 2.5;
  }

  const whiteNoise = rainCtx.createBufferSource();
  whiteNoise.buffer = noiseBuffer;
  whiteNoise.loop = true;

  const filter = rainCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;

  rainGain = rainCtx.createGain();
  rainGain.gain.value = 0.14;

  whiteNoise.connect(filter);
  filter.connect(rainGain);
  rainGain.connect(rainCtx.destination);
  whiteNoise.start(0);

  isRaining = true;
  btn.classList.add("active-rain");
  btn.textContent = "🌧 RAIN ON";
}

function loadCustomPlaylist(event) {
  const files = Array.from(event.target.files);
  if (files.length === 0) return;

  playlist.forEach(function(track) { URL.revokeObjectURL(track.url); });

  playlist = files.map(function(file) {
    return {
      name: file.name.replace(/\.[^/.]+$/, ""),
      url: URL.createObjectURL(file)
    };
  });

  currentTrackIndex = 0;
  document.getElementById("musicPlayBtn").style.display = "inline-block";
  const showSkip = playlist.length > 1 ? "inline-block" : "none";
  document.getElementById("prevTrackBtn").style.display = showSkip;
  document.getElementById("nextTrackBtn").style.display = showSkip;

  playTrackAtIndex(0);
}

function playTrackAtIndex(index) {
  if (playlist.length === 0) return;
  currentTrackIndex = (index + playlist.length) % playlist.length;

  const audio = document.getElementById("customAudio");
  const titleLabel = document.getElementById("trackTitle");
  const playBtn = document.getElementById("musicPlayBtn");

  audio.src = playlist[currentTrackIndex].url;
  audio.play();

  const countTag = playlist.length > 1 ? " (" + (currentTrackIndex + 1) + "/" + playlist.length + ")" : "";
  titleLabel.textContent = "🎵 " + playlist[currentTrackIndex].name + countTag;
  playBtn.textContent = "⏸ Pause";
  document.getElementById("statusText").textContent = "Playing: " + playlist[currentTrackIndex].name;
}

function toggleCustomSong() {
  if (playlist.length === 0) return;
  const audio = document.getElementById("customAudio");
  const playBtn = document.getElementById("musicPlayBtn");

  if (audio.paused) {
    audio.play();
    playBtn.textContent = "⏸ Pause";
  } else {
    audio.pause();
    playBtn.textContent = "▶ Play";
  }
}

function nextTrack() {
  if (playlist.length === 0) return;
  playTrackAtIndex(currentTrackIndex + 1);
}

function prevTrack() {
  if (playlist.length === 0) return;
  playTrackAtIndex(currentTrackIndex - 1);
}

function exportCalendar() {
  if (currentPlan.length === 0) return;
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const datePrefix = yyyy + mm + dd;

  let ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SAGE FLOW//Daily Schedule//EN"
  ];

  currentPlan.forEach(function(item, idx) {
    const startClean = item.start.replace(":", "") + "00";
    const endClean = item.end.replace(":", "") + "00";
    ics.push("BEGIN:VEVENT");
    ics.push("UID:sage-" + datePrefix + "-" + idx + "@sageflow");
    ics.push("DTSTAMP:" + datePrefix + "T" + startClean);
    ics.push("DTSTART:" + datePrefix + "T" + startClean);
    ics.push("DTEND:" + datePrefix + "T" + endClean);
    ics.push("SUMMARY:" + item.task);
    ics.push("DESCRIPTION:Generated by SAGE // FLOW");
    ics.push("END:VEVENT");
  });

  ics.push("END:VCALENDAR");

  const blob = new Blob([ics.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "sage-flow-schedule.ics";
  link.click();
  document.getElementById("statusText").textContent = "Calendar file downloaded! Open it to import into your phone calendar.";
}

function loadPreset(type) {
const box = document.getElementById("taskInput");
if (type === "sage") {
box.value = "Code new web features for 1.5 hrs, short break, write song lyrics & melody ideas for 45 mins, read a book chapter for 30 mins";
} else if (type === "code") {
box.value = "Deep coding session for 2 hrs, 15 min walk & stretch, debug and refactor code for 1 hr, review notes for 30 mins";
} else {
box.value = "Tidy workspace for 20 mins, read for 40 mins, listen to inspiring music & journal for 30 mins, rest";
}
document.getElementById("statusText").textContent = "Preset loaded — click Arrange My Day With AI!";
}
function addMinutesToTime(timeStr, minsToAdd) {
const parts = timeStr.split(":");
let total = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10) + minsToAdd;
total = ((total % 1440) + 1440) % 1440;
const h = Math.floor(total / 60);
const m = total % 60;
return (h < 10 ? "0" + h : String(h)) + ":" + (m < 10 ? "0" + m : String(m));
}
function shiftSchedule(mins) {
if (currentPlan.length === 0) return;
currentPlan.forEach(function(item) {
if (!item.done) {
item.start = addMinutesToTime(item.start, mins);
item.end = addMinutesToTime(item.end, mins);
}
});
savePlanToStorage(currentPlan);
renderSavedPlan(currentPlan);
document.getElementById("statusText").textContent = "Shifted remaining tasks forward by " + mins + " mins.";
}
function copySchedule() {
if (currentPlan.length === 0) return;
const lines = ["✦ SAGE // FLOW SCHEDULE ✦", ""];
currentPlan.forEach(function(item) {
const mark = item.done ? "✅" : "⏳";
lines.push(mark + " " + format12Hour(item.start) + " - " + format12Hour(item.end) + " | " + item.task);
});
navigator.clipboard.writeText(lines.join("\n")).then(function() {
document.getElementById("statusText").textContent = "Schedule copied! Ready to paste into WhatsApp.";
});
}
function addManualTask() {
const name = prompt("Enter new task name:");
if (!name || !name.trim()) return;
const lastEnd = currentPlan.length > 0 ? currentPlan[currentPlan.length - 1].end : "09:00";
const newEnd = addMinutesToTime(lastEnd, 30);
currentPlan.push({ start: lastEnd, end: newEnd, task: name.trim(), done: false });
savePlanToStorage(currentPlan);
renderSavedPlan(currentPlan);
document.getElementById("statusText").textContent = "Added 30-min task to the end of your schedule.";
}
function updateProgress() {
const total = currentPlan.length;
if (total === 0) {
document.getElementById("progressWrap").style.display = "none";
return;
}
let done = 0;
currentPlan.forEach(function(item) { if (item.done) done++; });
const pct = Math.round((done / total) * 100);
document.getElementById("progressWrap").style.display = "block";
document.getElementById("progressText").textContent = done + " of " + total + " tasks completed";
document.getElementById("progressPercent").textContent = pct + "%";
document.getElementById("progressFill").style.width = pct + "%";
}
function timeToMinutes(timeStr) {
const parts = timeStr.split(":");
return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
}
function startLiveTracker() {
if (countdownInterval) clearInterval(countdownInterval);
const banner = document.getElementById("liveBanner");
if (currentPlan.length === 0) {
banner.style.display = "none";
return;
}
banner.style.display = "flex";
function tick() {
const now = new Date();
const nowMins = now.getHours() * 60 + now.getMinutes();
const nowSecs = now.getSeconds();
const slots = document.querySelectorAll("#scheduleOutput .slot");
let activeIndex = -1;
let nextIndex = -1;
for (let i = 0; i < currentPlan.length; i++) {
const startM = timeToMinutes(currentPlan[i].start);
const endM = timeToMinutes(currentPlan[i].end);
if (nowMins >= startM && nowMins < endM) {
activeIndex = i;
break;
}
if (nowMins < startM && nextIndex === -1) {
nextIndex = i;
}
}
slots.forEach(function(el, idx) {
el.classList.toggle("active-now", idx === activeIndex);
});
const timerBadge = document.getElementById("liveTimer");
if (activeIndex !== -1) {
const endM = timeToMinutes(currentPlan[activeIndex].end);
const totalSecsLeft = (endM - nowMins) * 60 - nowSecs;
const minsLeft = Math.floor(totalSecsLeft / 60);
const secsLeft = totalSecsLeft % 60;
document.getElementById("liveLabel").textContent = "NOW FOCUSING";
document.getElementById("liveTask").textContent = currentPlan[activeIndex].task;
timerBadge.textContent = minsLeft + "m " + (secsLeft < 10 ? "0" : "") + secsLeft + "s";
timerBadge.style.cursor = "default";
timerBadge.onclick = null;
} else if (nextIndex !== -1) {
const startM = timeToMinutes(currentPlan[nextIndex].start);
const totalSecsLeft = (startM - nowMins) * 60 - nowSecs;
const minsLeft = Math.floor(totalSecsLeft / 60);
const secsLeft = totalSecsLeft % 60;
document.getElementById("liveLabel").textContent = "UP NEXT IN";
document.getElementById("liveTask").textContent = currentPlan[nextIndex].task;
timerBadge.textContent = minsLeft + "m " + (secsLeft < 10 ? "0" : "") + secsLeft + "s";
timerBadge.style.cursor = "default";
timerBadge.onclick = null;
} else {
document.getElementById("liveLabel").textContent = "DAY COMPLETE";
document.getElementById("liveTask").textContent = "All scheduled blocks finished";
timerBadge.textContent = "MARK ALL DONE";
timerBadge.style.cursor = "pointer";
timerBadge.onclick = function() {
let newlyCompleted = 0;
currentPlan.forEach(function(item) {
if (!item.done) {
item.done = true;
newlyCompleted++;
}
});
if (newlyCompleted > 0) addXP(newlyCompleted * 25);
savePlanToStorage(currentPlan);
renderSavedPlan(currentPlan);
};
}
}
tick();
countdownInterval = setInterval(tick, 1000);
}
function clearSchedule() {
localStorage.removeItem("sage_saved_plan");
activeTimers.forEach(clearTimeout);
activeTimers = [];
currentPlan = [];
if (countdownInterval) clearInterval(countdownInterval);
document.getElementById("scheduleOutput").innerHTML = "";
document.getElementById("progressWrap").style.display = "none";
document.getElementById("liveBanner").style.display = "none";
const tools = document.getElementById("scheduleTools");
if (tools) tools.style.display = "none";
document.getElementById("statusText").textContent = "Schedule cleared for a fresh start.";
}
function renderSavedPlan(plan) {
currentPlan = plan;
const output = document.getElementById("scheduleOutput");
output.innerHTML = "";
activeTimers.forEach(clearTimeout);
activeTimers = [];
plan.forEach(function(item, index) {
const slot = document.createElement("div");
slot.className = "slot" + (item.done ? " done" : "");
const left = document.createElement("div");
left.className = "slot-left";
const checkbox = document.createElement("input");
checkbox.type = "checkbox";
checkbox.checked = Boolean(item.done);
checkbox.onchange = function() {
plan[index].done = checkbox.checked;
slot.classList.toggle("done", checkbox.checked);
addXP(checkbox.checked ? 25 : -25);
savePlanToStorage(plan);
updateProgress();
};
const label = document.createElement("span");
label.className = "task-text";
label.title = "Click to rename task";
label.textContent = item.task;
label.onclick = function() {
const updated = prompt("Edit task:", plan[index].task);
if (updated && updated.trim()) {
plan[index].task = updated.trim();
savePlanToStorage(plan);
renderSavedPlan(plan);
}
};
const timeBadge = document.createElement("span");
timeBadge.className = "time";
timeBadge.textContent = format12Hour(item.start) + " - " + format12Hour(item.end);
left.appendChild(checkbox);
left.appendChild(label);
slot.appendChild(left);
slot.appendChild(timeBadge);
output.appendChild(slot);
if (!item.done) {
scheduleAlarm(item.start, item.task);
}
});
const tools = document.getElementById("scheduleTools");
if (tools) tools.style.display = plan.length > 0 ? "flex" : "none";
updateProgress();
startLiveTracker();
}
function setNow() {
const now = new Date();
let h = now.getHours();
const m = Math.floor(now.getMinutes() / 5) * 5;
const period = h >= 12 ? "PM" : "AM";
h = h % 12 || 12;
document.getElementById("startHour").value = String(h);
document.getElementById("startMin").value = m < 10 ? "0" + m : String(m);
document.getElementById("startPeriod").value = period;
}
function format12Hour(time24) {
const parts = time24.split(":");
if (parts.length < 2) return time24;
let hours = parseInt(parts[0], 10);
const mins = parts[1];
const period = hours >= 12 ? "PM" : "AM";
hours = hours % 12 || 12;
return hours + ":" + mins + " " + period;
}
function saveChimeChoice() {
const style = document.getElementById("chimeStyle").value;
localStorage.setItem("sage_chime_style", style);
}
function playChime() {
const style = document.getElementById("chimeStyle").value;
if (style === "custom" && playlist.length > 0) {
playTrackAtIndex(currentTrackIndex);
return;
}
const ctx = new (window.AudioContext || window.webkitAudioContext)();
const now = ctx.currentTime;
function triggerNote(freq, startOffset, duration, type) {
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = type || "sine";
osc.frequency.setValueAtTime(freq, now + startOffset);
gain.gain.setValueAtTime(0.001, now + startOffset);
gain.gain.linearRampToValueAtTime(0.22, now + startOffset + 0.03);
gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(now + startOffset);
osc.stop(now + startOffset + duration);
}
if (style === "chord") {
triggerNote(349.23, 0.00, 1.8, "triangle");
triggerNote(440.00, 0.12, 1.8, "sine");
triggerNote(523.25, 0.24, 1.8, "sine");
triggerNote(659.25, 0.36, 2.0, "sine");
triggerNote(783.99, 0.48, 2.2, "sine");
} else if (style === "pulse") {
triggerNote(587.33, 0.00, 0.35, "sine");
triggerNote(880.00, 0.18, 0.65, "sine");
} else {
triggerNote(528.00, 0.00, 1.6, "sine");
}
}
function scheduleAlarm(timeStr, taskName) {
const parts = timeStr.split(":");
if (parts.length < 2) return;
const now = new Date();
const target = new Date();
target.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
const delay = target.getTime() - now.getTime();
if (delay > 0) {
const timerId = setTimeout(function() {
playChime();
if ("Notification" in window && Notification.permission === "granted") {
new Notification("SAGE // FLOW", { body: "Time for: " + taskName });
} else {
alert("SAGE // FLOW - Time for: " + taskName);
}
}, delay);
activeTimers.push(timerId);
}
}
async function buildSchedule() {
const rawText = document.getElementById("taskInput").value.trim();
const status = document.getElementById("statusText");
const btn = document.getElementById("generateBtn");
if (!rawText) {
status.textContent = "Please type at least one task first.";
return;
}
let h24 = parseInt(document.getElementById("startHour").value, 10);
const min = document.getElementById("startMin").value;
const period = document.getElementById("startPeriod").value;
if (period === "PM" && h24 !== 12) h24 += 12;
if (period === "AM" && h24 === 12) h24 = 0;
const startTime = (h24 < 10 ? "0" + h24 : String(h24)) + ":" + min;
if ("Notification" in window && Notification.permission === "default") {
Notification.requestPermission();
}
activeTimers.forEach(clearTimeout);
activeTimers = [];
btn.disabled = true;
status.textContent = "Arranging your schedule...";
const controller = new AbortController();
const timeoutId = setTimeout(function() { controller.abort(); }, 15000);
try {
const response = await fetch("/api/schedule", {
method: "POST",
headers: { "Content-Type": "application/json" },
signal: controller.signal,
body: JSON.stringify({ tasks: rawText, startTime: startTime })
});
clearTimeout(timeoutId);
const data = await response.json();
if (!response.ok || data.error) {
throw new Error(data.error || "Failed to generate schedule");
}
savePlanToStorage(data.plan);
renderSavedPlan(data.plan);
status.textContent = "Schedule ready & auto-saved! Alarms are active.";
} catch (err) {
clearTimeout(timeoutId);
status.textContent = "Note (" + err.name + "): " + err.message;
} finally {
btn.disabled = false;
}
}