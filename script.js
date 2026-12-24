let playlist = [];
let trackIndex = 0;
let currentFilter = "all";
let activeTimers = [];
let calDate = new Date();
let selectedDateStr = formatDateKey(new Date());

window.onload = function() {
  applySavedTheme();
  loadSettingsUI();
  updateXP();
  renderTodos();
  renderSchedule();
  renderReminders();
  renderCalendar();
  setNow();
};

function formatDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + d;
}

/* --- PAGE NAVIGATION --- */
function showPage(pageId) {
  document.querySelectorAll(".page").forEach(function(p) {
    p.classList.remove("active");
  });
  document.querySelectorAll(".nav-btn").forEach(function(b) {
    b.classList.toggle("active", b.getAttribute("data-page") === pageId);
  });
  const target = document.getElementById("page-" + pageId);
  if (target) target.classList.add("active");
  if (pageId === "calendar") renderCalendar();
}

/* --- THEME & SETTINGS --- */
function setTheme(mode) {
  if (mode === "light") {
    document.body.classList.add("light-theme");
  } else {
    document.body.classList.remove("light-theme");
  }
  localStorage.setItem("mp_theme", mode);
  updateThemeButtons(mode);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", mode === "light" ? "#f8fafc" : "#090d16");
  }
}

function applySavedTheme() {
  const saved = localStorage.getItem("mp_theme") || "dark";
  setTheme(saved);
}

function updateThemeButtons(mode) {
  const lightBtn = document.getElementById("lightThemeBtn");
  const darkBtn = document.getElementById("darkThemeBtn");
  if (!lightBtn || !darkBtn) return;
  lightBtn.className = mode === "light" ? "btn-primary" : "btn-outline";
  darkBtn.className = mode === "dark" ? "btn-primary" : "btn-outline";
}

function loadSettingsUI() {
  const sound = localStorage.getItem("mp_alarm_sound") || "bell";
  const key = localStorage.getItem("mp_api_key") || "";
  const soundEl = document.getElementById("alarmSoundSelect");
  const keyEl = document.getElementById("personalApiKey");
  if (soundEl) soundEl.value = sound;
  if (keyEl) keyEl.value = key;
}

function saveAlarmSound() {
  const sound = document.getElementById("alarmSoundSelect").value;
  localStorage.setItem("mp_alarm_sound", sound);
}

function savePersonalKey() {
  const key = document.getElementById("personalApiKey").value.trim();
  localStorage.setItem("mp_api_key", key);
  alert("Personal API Key saved locally!");
}

/* --- XP SYSTEM --- */
function addXP(pts) {
  let xp = parseInt(localStorage.getItem("mp_xp") || "0", 10);
  xp = Math.max(0, xp + pts);
  localStorage.setItem("mp_xp", String(xp));
  updateXP();
}

function updateXP() {
  const xp = parseInt(localStorage.getItem("mp_xp") || "0", 10);
  const lvl = Math.floor(xp / 100) + 1;
  const pill = document.getElementById("xpPill");
  if (pill) pill.textContent = "LVL " + lvl + " • " + xp + " XP";
}

/* --- MUSIC PLAYER (PREV, PLAY/PAUSE, NEXT) --- */
function loadPlaylist(event) {
  const files = Array.from(event.target.files);
  if (files.length === 0) return;

  playlist.forEach(function(item) { URL.revokeObjectURL(item.url); });
  playlist = files.map(function(f) {
    return {
      name: f.name.replace(/\.[^/.]+$/, ""),
      url: URL.createObjectURL(f)
    };
  });
  trackIndex = 0;
  playTrack(0);
}

function playTrack(idx) {
  if (playlist.length === 0) return;
  trackIndex = (idx + playlist.length) % playlist.length;
  const audio = document.getElementById("audioPlayer");
  const title = document.getElementById("trackTitle");
  const btn = document.getElementById("playPauseBtn");

  audio.src = playlist[trackIndex].url;
  audio.play();
  title.textContent = "🎵 " + playlist[trackIndex].name + " (" + (trackIndex + 1) + "/" + playlist.length + ")";
  btn.textContent = "⏸ Pause";
}

function togglePlay() {
  if (playlist.length === 0) {
    document.getElementById("songPicker").click();
    return;
  }
  const audio = document.getElementById("audioPlayer");
  const btn = document.getElementById("playPauseBtn");
  if (audio.paused) {
    audio.play();
    btn.textContent = "⏸ Pause";
  } else {
    audio.pause();
    btn.textContent = "▶ Play";
  }
}

function nextTrack() {
  if (playlist.length === 0) return;
  playTrack(trackIndex + 1);
}

function prevTrack() {
  if (playlist.length === 0) return;
  playTrack(trackIndex - 1);
}

/* --- TO-DO LIST --- */
function getTodos() {
  return JSON.parse(localStorage.getItem("mp_todos") || "[]");
}

function saveTodos(list) {
  localStorage.setItem("mp_todos", JSON.stringify(list));
}

function addTodo() {
  const input = document.getElementById("todoInput");
  const prio = document.getElementById("todoPriority").value;
  const text = input.value.trim();
  if (!text) return;

  const list = getTodos();
  list.unshift({ id: Date.now(), text: text, priority: prio, done: false });
  saveTodos(list);
  input.value = "";
  renderTodos();
}

function toggleTodo(id) {
  const list = getTodos();
  list.forEach(function(item) {
    if (item.id === id) {
      item.done = !item.done;
      addXP(item.done ? 20 : -20);
    }
  });
  saveTodos(list);
  renderTodos();
}

function deleteTodo(id) {
  const list = getTodos().filter(function(item) { return item.id !== id; });
  saveTodos(list);
  renderTodos();
}

function clearCompletedTodos() {
  const list = getTodos().filter(function(item) { return !item.done; });
  saveTodos(list);
  renderTodos();
}

function filterTodos(mode, btn) {
  currentFilter = mode;
  document.querySelectorAll(".filter-row .chip").forEach(function(c) { c.classList.remove("active"); });
  if (btn) btn.classList.add("active");
  renderTodos();
}

function renderTodos() {
  const container = document.getElementById("todoList");
  const counter = document.getElementById("todoCounter");
  if (!container) return;

  const all = getTodos();
  const doneCount = all.filter(function(t) { return t.done; }).length;
  if (counter) counter.textContent = doneCount + " of " + all.length + " completed";

  const filtered = all.filter(function(t) {
    if (currentFilter === "active") return !t.done;
    if (currentFilter === "done") return t.done;
    return true;
  });

  container.innerHTML = "";
  if (filtered.length === 0) {
    container.innerHTML = '<p class="muted" style="text-align:center; padding:16px;">No tasks here yet.</p>';
    return;
  }

  filtered.forEach(function(item) {
    const card = document.createElement("div");
    card.className = "list-card" + (item.done ? " done" : "");
    card.innerHTML =
      '<div class="list-left">' +
        '<input type="checkbox" ' + (item.done ? "checked" : "") + ' onchange="toggleTodo(' + item.id + ')" />' +
        '<span>' + item.text + '</span>' +
      '</div>' +
      '<div style="display:flex; align-items:center; gap:8px;">' +
        '<span class="tag ' + item.priority + '">' + item.priority + '</span>' +
        '<button type="button" class="del-btn" onclick="deleteTodo(' + item.id + ')">✕</button>' +
      '</div>';
    container.appendChild(card);
  });
}

/* --- AI SCHEDULE PLANNER --- */
function setNow() {
  const now = new Date();
  let h = now.getHours();
  const m = Math.floor(now.getMinutes() / 15) * 15;
  const period = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const hEl = document.getElementById("startHour");
  const mEl = document.getElementById("startMin");
  const pEl = document.getElementById("startPeriod");
  if (hEl) hEl.value = String(h);
  if (mEl) mEl.value = m < 10 ? "0" + m : String(m);
  if (pEl) pEl.value = period;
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

function addMinutes(time24, minsToAdd) {
  const parts = time24.split(":");
  let total = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10) + minsToAdd;
  total = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return (h < 10 ? "0" + h : String(h)) + ":" + (m < 10 ? "0" + m : String(m));
}

function buildSmartFallbackPlan(rawText, startTime) {
  const items = rawText.split(/[\n,]+/).map(function(s) { return s.trim(); }).filter(Boolean);
  let cursor = startTime;
  return items.map(function(task) {
    const end = addMinutes(cursor, 45);
    const block = { start: cursor, end: end, task: task, done: false };
    cursor = addMinutes(end, 10);
    return block;
  });
}

async function generateAISchedule() {
  const rawText = document.getElementById("aiTaskInput").value.trim();
  const status = document.getElementById("plannerStatus");
  const btn = document.getElementById("arrangeBtn");

  if (!rawText) {
    status.textContent = "Please enter at least one task first.";
    return;
  }

  let h24 = parseInt(document.getElementById("startHour").value, 10);
  const min = document.getElementById("startMin").value;
  const period = document.getElementById("startPeriod").value;
  if (period === "PM" && h24 !== 12) h24 += 12;
  if (period === "AM" && h24 === 12) h24 = 0;
  const startTime = (h24 < 10 ? "0" + h24 : String(h24)) + ":" + min;

  btn.disabled = true;
  status.textContent = "Arranging your schedule...";

  const personalKey = localStorage.getItem("mp_api_key") || "";

  try {
    let plan = null;

    if (personalKey) {
      const prompt = 'Arrange these tasks into a realistic daily schedule starting at ' + startTime +
        ' (24-hour HH:MM). Return ONLY a valid JSON array: [{"start":"09:00","end":"09:45","task":"Task"}]. Tasks: ' + rawText;
      const base = "https://generativelanguage." + "googleapis.com";
      const path = "/v1beta/models/gemini-3.5-flash-lite:generateContent?key=";
const res = await fetch(base + path + personalKey, {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({
contents: [{ parts: [{ text: prompt }] }],
generationConfig: { responseMimeType: "application/json" }
})
});
const data = await res.json();
if (data.error) throw new Error(data.error.message);
let txt = data.candidates[0].content.parts[0].text;
txt = txt.slice(txt.indexOf("["), txt.lastIndexOf("]") + 1);
plan = JSON.parse(txt);
} else {
const res = await fetch("/api/schedule", {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({ tasks: rawText, startTime: startTime })
});
const rawBody = await res.text();
if (!res.ok || rawBody.trim().startsWith("<")) {
throw new Error("Server route unavailable");
}
const data = JSON.parse(rawBody);
if (data.error) throw new Error(data.error);
plan = data.plan;
}
localStorage.setItem("mp_schedule", JSON.stringify(plan));
renderSchedule();
status.textContent = "Schedule arranged and saved!";
} catch (err) {
const fallbackPlan = buildSmartFallbackPlan(rawText, startTime);
localStorage.setItem("mp_schedule", JSON.stringify(fallbackPlan));
renderSchedule();
status.textContent = "Arranged using offline smart planner (add a free API key in Settings for AI durations).";
} finally {
btn.disabled = false;
}
}
function toggleScheduleItem(idx) {
const plan = JSON.parse(localStorage.getItem("mp_schedule") || "[]");
if (!plan[idx]) return;
plan[idx].done = !plan[idx].done;
addXP(plan[idx].done ? 25 : -25);
localStorage.setItem("mp_schedule", JSON.stringify(plan));
renderSchedule();
}
function clearSchedule() {
localStorage.removeItem("mp_schedule");
renderSchedule();
document.getElementById("plannerStatus").textContent = "Schedule cleared.";
}
function renderSchedule() {
const container = document.getElementById("scheduleList");
if (!container) return;
const plan = JSON.parse(localStorage.getItem("mp_schedule") || "[]");
container.innerHTML = "";
plan.forEach(function(item, idx) {
const card = document.createElement("div");
card.className = "list-card" + (item.done ? " done" : "");
card.innerHTML =
'' +
'<input type="checkbox" ' + (item.done ? "checked" : "") + ' onchange="toggleScheduleItem(' + idx + ')" />' +
'' + item.task + '' +
'' +
'' + format12Hour(item.start) + ' - ' + format12Hour(item.end) + '';
container.appendChild(card);
});
}
function exportScheduleICS() {
const plan = JSON.parse(localStorage.getItem("mp_schedule") || "[]");
if (plan.length === 0) {
alert("Generate a schedule first before exporting.");
return;
}
const now = new Date();
const datePrefix = now.getFullYear() + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");
let ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SAGE//Master Planner//EN"];
plan.forEach(function(item, i) {
const s = item.start.replace(":", "") + "00";
const e = item.end.replace(":", "") + "00";
ics.push("BEGIN:VEVENT", "UID:mp-" + datePrefix + "-" + i + "@sage", "DTSTART:" + datePrefix + "T" + s, "DTEND:" + datePrefix + "T" + e, "SUMMARY:" + item.task, "END:VEVENT");
});
ics.push("END:VCALENDAR");
const blob = new Blob([ics.join("\r\n")], { type: "text/calendar;charset=utf-8" });
const a = document.createElement("a");
a.href = URL.createObjectURL(blob);
a.download = "master-planner-schedule.ics";
a.click();
}
/* --- REMINDERS & ALARMS --- */
function getReminders() {
return JSON.parse(localStorage.getItem("mp_reminders") || "[]");
}
function saveReminders(list) {
localStorage.setItem("mp_reminders", JSON.stringify(list));
}
function addReminder() {
const title = document.getElementById("remTitle").value.trim();
const timeVal = document.getElementById("remTime").value;
if (!title || !timeVal) {
alert("Please enter both a reminder title and date/time.");
return;
}
const list = getReminders();
list.push({ id: Date.now(), title: title, time: timeVal, triggered: false });
saveReminders(list);
document.getElementById("remTitle").value = "";
renderReminders();
}
function deleteReminder(id) {
const list = getReminders().filter(function(r) { return r.id !== id; });
saveReminders(list);
renderReminders();
}
function renderReminders() {
const container = document.getElementById("reminderList");
if (!container) return;
const list = getReminders();
container.innerHTML = "";
activeTimers.forEach(clearTimeout);
activeTimers = [];
if (list.length === 0) {
container.innerHTML = 'No active reminders set.';
return;
}
const nowMs = Date.now();
list.forEach(function(rem) {
const targetMs = new Date(rem.time).getTime();
const delay = targetMs - nowMs;
if (delay > 0) {
const tid = setTimeout(function() {
playAlarmSound();
alert("⏰ Master Planner Reminder: " + rem.title);
}, delay);
activeTimers.push(tid);
}
const formatted = new Date(rem.time).toLocaleString();
const card = document.createElement("div");
card.className = "list-card";
card.innerHTML =
'' + rem.title + '' + formatted + '' +
'✕';
container.appendChild(card);
});
}
function playAlarmSound() {
const sound = localStorage.getItem("mp_alarm_sound") || "bell";
if (sound === "custom" && playlist.length > 0) {
playTrack(trackIndex);
return;
}
const ctx = new (window.AudioContext || window.webkitAudioContext)();
const now = ctx.currentTime;
function note(freq, offset, dur) {
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.frequency.setValueAtTime(freq, now + offset);
gain.gain.setValueAtTime(0.2, now + offset);
gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(now + offset);
osc.stop(now + offset + dur);
}
if (sound === "chord") {
note(349.23, 0, 1.5); note(440, 0.12, 1.5); note(523.25, 0.24, 1.5); note(659.25, 0.36, 1.8);
} else if (sound === "pulse") {
note(587.33, 0, 0.3); note(880, 0.18, 0.5);
} else {
note(528, 0, 1.4);
}
}
/* --- MONTHLY CALENDAR --- */
function getCalEvents() {
return JSON.parse(localStorage.getItem("mp_cal_events") || "{}");
}
function saveCalEvents(obj) {
localStorage.setItem("mp_cal_events", JSON.stringify(obj));
}
function changeMonth(delta) {
calDate.setMonth(calDate.getMonth() + delta);
renderCalendar();
}
function renderCalendar() {
const grid = document.getElementById("calendarGrid");
const title = document.getElementById("calMonthYear");
if (!grid || !title) return;
const year = calDate.getFullYear();
const month = calDate.getMonth();
title.textContent = calDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
const firstDay = new Date(year, month, 1).getDay();
const daysInMonth = new Date(year, month + 1, 0).getDate();
const todayKey = formatDateKey(new Date());
const eventsMap = getCalEvents();
grid.innerHTML = "";
for (let i = 0; i < firstDay; i++) {
const empty = document.createElement("div");
grid.appendChild(empty);
}
for (let day = 1; day <= daysInMonth; day++) {
const dateKey = year + "-" + String(month + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0");
const cell = document.createElement("button");
cell.type = "button";
cell.className = "cal-day" + (dateKey === todayKey ? " today" : "") + (dateKey === selectedDateStr ? " selected" : "");
const hasEvents = eventsMap[dateKey] && eventsMap[dateKey].length > 0;
cell.innerHTML = '' + day + '' + (hasEvents ? '' : '');
cell.onclick = function() {
selectedDateStr = dateKey;
renderCalendar();
};
grid.appendChild(cell);
}
renderSelectedDateEvents();
}
function renderSelectedDateEvents() {
const label = document.getElementById("selectedDateLabel");
const listEl = document.getElementById("calEventList");
if (!label || !listEl) return;
label.textContent = "Events for " + selectedDateStr;
const eventsMap = getCalEvents();
const dayEvents = eventsMap[selectedDateStr] || [];
listEl.innerHTML = "";
if (dayEvents.length === 0) {
listEl.innerHTML = 'No events scheduled on this date.';
return;
}
dayEvents.forEach(function(evText, idx) {
const row = document.createElement("div");
row.className = "list-card";
row.innerHTML =
'📌 ' + evText + '' +
'✕';
listEl.appendChild(row);
});
}
function addCalendarEvent() {
const input = document.getElementById("calEventInput");
const text = input.value.trim();
if (!text) return;
const eventsMap = getCalEvents();
if (!eventsMap[selectedDateStr]) eventsMap[selectedDateStr] = [];
eventsMap[selectedDateStr].push(text);
saveCalEvents(eventsMap);
input.value = "";
renderCalendar();
}
function deleteCalEvent(idx) {
const eventsMap = getCalEvents();
if (!eventsMap[selectedDateStr]) return;
eventsMap[selectedDateStr].splice(idx, 1);
saveCalEvents(eventsMap);
renderCalendar();
}
/* --- CONTACT US FORM --- */
async function submitContact() {
const name = document.getElementById("contactName").value.trim();
const email = document.getElementById("contactEmail").value.trim();
const msg = document.getElementById("contactMsg").value.trim();
const status = document.getElementById("contactStatus");
if (!name || !email || !msg) {
status.textContent = "Please fill in your name, email, and message.";
return;
}
const ACCESS_KEY = "YOUR_WEB3FORMS_ACCESS_KEY";
status.textContent = "Sending message...";
if (ACCESS_KEY === "YOUR_WEB3FORMS_ACCESS_KEY") {
const subject = encodeURIComponent("Master Planner Contact from " + name);
const body = encodeURIComponent("From: " + name + " (" + email + ")\n\n" + msg);
window.location.href = "mailto:your-email@example.com" + subject + "&body=" + body;
status.textContent = "Opening your email app to send message...";
return;
}
try {
const response = await fetch("web3forms.com", {
method: "POST",
headers: { "Content-Type": "application/json", "Accept": "application/json" },
body: JSON.stringify({
access_key: ACCESS_KEY,
subject: "Master Planner Feedback from " + name,
name: name,
email: email,
message: msg
})
});
const result = await response.json();
if (result.success) {
document.getElementById("contactName").value = "";
document.getElementById("contactEmail").value = "";
document.getElementById("contactMsg").value = "";
status.textContent = "Message sent! SAGE will get back to you soon.";
} else {
throw new Error(result.message || "Could not send message.");
}
} catch (err) {
status.textContent = "Error sending message: " + err.message;
}
}