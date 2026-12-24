let playlist = [];
let trackIndex = 0;
let currentFilter = "all";
let activeTimers = [];
let calDate = new Date();
let selectedDateStr = formatDateKey(new Date());
let slideIndex = 0;
let slideTimer = null;
let touchStartX = 0;
let touchEndX = 0;

window.onload = function() {
  applySavedTheme();
  loadSettingsUI();
  updateXP(false);
  initMusicDB();
  renderTodos();
  renderSchedule();
  renderReminders();
  renderCalendar();
  setNow();
  startHeroSlider();
};

function formatDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + d;
}

/* --- SLIDING WELCOME HERO (WITH SWIPE SUPPORT) --- */
function startHeroSlider() {
  const viewport = document.getElementById("sliderViewport");
  if (viewport) {
    viewport.addEventListener("touchstart", function(e) {
      touchStartX = e.changedTouches[0].screenX;
      clearInterval(slideTimer);
    }, { passive: true });

    viewport.addEventListener("touchend", function(e) {
      touchEndX = e.changedTouches[0].screenX;
      handleSwipe();
      resetSlideTimer();
    }, { passive: true });
  }
  resetSlideTimer();
}

function resetSlideTimer() {
  if (slideTimer) clearInterval(slideTimer);
  slideTimer = setInterval(function() {
    goToSlide((slideIndex + 1) % 3);
  }, 5500);
}

function handleSwipe() {
  const diff = touchStartX - touchEndX;
  if (Math.abs(diff) < 40) return;
  if (diff > 0) {
    goToSlide((slideIndex + 1) % 3);
  } else {
    goToSlide((slideIndex + 2) % 3);
  }
}

function goToSlide(idx) {
  slideIndex = idx;
  const track = document.getElementById("sliderTrack");
  if (track) {
    track.style.transform = "translateX(-" + (idx * 33.3333) + "%)";
  }
  document.querySelectorAll(".s-dot").forEach(function(dot, i) {
    dot.classList.toggle("active", i === idx);
  });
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
  setTheme(localStorage.getItem("mp_theme") || "dark");
}

function updateThemeButtons(mode) {
  const lightBtn = document.getElementById("lightThemeBtn");
  const darkBtn = document.getElementById("darkThemeBtn");
  if (!lightBtn || !darkBtn) return;
  lightBtn.className = mode === "light" ? "btn-primary" : "btn-outline";
  darkBtn.className = mode === "dark" ? "btn-primary" : "btn-outline";
}

function loadSettingsUI() {
  const soundEl = document.getElementById("alarmSoundSelect");
  const keyEl = document.getElementById("personalApiKey");
  const countryEl = document.getElementById("holidayCountry");
  if (soundEl) soundEl.value = localStorage.getItem("mp_alarm_sound") || "bell";
  if (keyEl) keyEl.value = localStorage.getItem("mp_api_key") || "";
  if (countryEl) countryEl.value = localStorage.getItem("mp_country") || "NG";
}

function saveAlarmSound() {
  localStorage.setItem("mp_alarm_sound", document.getElementById("alarmSoundSelect").value);
}

function savePersonalKey() {
  localStorage.setItem("mp_api_key", document.getElementById("personalApiKey").value.trim());
  alert("Personal API Key saved locally!");
}

/* --- XP & LEVEL-UP CELEBRATION --- */
function addXP(pts) {
  const oldXP = parseInt(localStorage.getItem("mp_xp") || "0", 10);
  const oldLvl = Math.floor(oldXP / 100) + 1;
  const newXP = Math.max(0, oldXP + pts);
  const newLvl = Math.floor(newXP / 100) + 1;

  localStorage.setItem("mp_xp", String(newXP));
  updateXP(newLvl > oldLvl);
}

function updateXP(leveledUp) {
  const xp = parseInt(localStorage.getItem("mp_xp") || "0", 10);
  const lvl = Math.floor(xp / 100) + 1;
  const pill = document.getElementById("xpPill");
  if (pill) pill.textContent = "LVL " + lvl + " • " + xp + " XP";

  if (leveledUp) {
    playSoundByType("chord");
    const toast = document.getElementById("levelUpToast");
    if (toast) {
      toast.textContent = "🎉 Congratulations! You've attained Level " + lvl + ", keep smashing your tasks!";
      toast.style.display = "block";
      setTimeout(function() { toast.style.display = "none"; }, 4500);
    }
  }
}

/* --- PERMANENT SONG STORAGE (INDEXEDDB) --- */
function openSongsDB() {
  return new Promise(function(resolve, reject) {
    const req = indexedDB.open("MasterPlannerSongsDB", 1);
    req.onupgradeneeded = function(e) {
      e.target.result.createObjectStore("songs", { keyPath: "id", autoIncrement: true });
    };
    req.onsuccess = function(e) { resolve(e.target.result); };
    req.onerror = function(e) { reject(e.target.error); };
  });
}

async function initMusicDB() {
  try {
    const db = await openSongsDB();
    const tx = db.transaction("songs", "readonly");
    const store = tx.objectStore("songs");
    const req = store.getAll();
    req.onsuccess = function() {
      const saved = req.result || [];
      if (saved.length > 0) {
        playlist = saved.map(function(s) {
          return { name: s.name, url: URL.createObjectURL(s.blob) };
        });
        document.getElementById("trackTitle").textContent = "🎵 Saved: " + playlist[0].name + " (1/" + playlist.length + ")";
      }
    };
  } catch (e) {}
}

async function loadPlaylist(event) {
  const files = Array.from(event.target.files);
  if (files.length === 0) return;

  playlist.forEach(function(item) { URL.revokeObjectURL(item.url); });
  playlist = files.map(function(f) {
    return { name: f.name.replace(/\.[^/.]+$/, ""), url: URL.createObjectURL(f), blob: f };
  });

  try {
    const db = await openSongsDB();
    const tx = db.transaction("songs", "readwrite");
    const store = tx.objectStore("songs");
    store.clear();
    playlist.forEach(function(item) {
      store.add({ name: item.name, blob: item.blob });
    });
  } catch (e) {}

  trackIndex = 0;
  playTrack(0);
}

function playTrack(idx) {
  if (playlist.length === 0) return;
  trackIndex = (idx + playlist.length) % playlist.length;
  const audio = document.getElementById("audioPlayer");
  audio.src = playlist[trackIndex].url;
  audio.play();
  document.getElementById("trackTitle").textContent = "🎵 " + playlist[trackIndex].name + " (" + (trackIndex + 1) + "/" + playlist.length + ")";
  document.getElementById("playPauseBtn").textContent = "⏸ Pause";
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

function nextTrack() { if (playlist.length > 0) playTrack(trackIndex + 1); }
function prevTrack() { if (playlist.length > 0) playTrack(trackIndex - 1); }

/* --- TO-DO LIST --- */
function getTodos() { return JSON.parse(localStorage.getItem("mp_todos") || "[]"); }
function saveTodos(list) { localStorage.setItem("mp_todos", JSON.stringify(list)); }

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
  saveTodos(getTodos().filter(function(item) { return item.id !== id; }));
  renderTodos();
}

function clearCompletedTodos() {
  saveTodos(getTodos().filter(function(item) { return !item.done; }));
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

/* --- LOGICAL CHRONOLOGICAL AI SCHEDULE PLANNER --- */
function setNow() {
  const now = new Date();
  let h = now.getHours();
  const m = now.getMinutes();
  const period = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  if (document.getElementById("startHour")) document.getElementById("startHour").value = String(h);
  if (document.getElementById("startMin")) document.getElementById("startMin").value = m < 10 ? "0" + m : String(m);
  if (document.getElementById("startPeriod")) document.getElementById("startPeriod").value = period;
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

function smartChronologicalFallback(rawText, startTime) {
  const items = rawText.split(/[\n,]+/).map(function(s) { return s.trim(); }).filter(Boolean);
  function getPriorityRank(t) {
    const l = t.toLowerCase();
    if (l.includes("wake") || l.includes("pray") || l.includes("meditat")) return 1;
    if (l.includes("brush") || l.includes("bath") || l.includes("shower")) return 2;
    if (l.includes("dress") || l.includes("breakfast") || l.includes("eat")) return 3;
    if (l.includes("drive") || l.includes("commute") || l.includes("travel")) return 4;
    return 5;
  }
  function estimateMins(t) {
    const l = t.toLowerCase();
    const hrMatch = l.match(/(\d+(\.\d+)?)\s*(hr|hour)/);
    if (hrMatch) return Math.round(parseFloat(hrMatch[1]) * 60);
    const minMatch = l.match(/(\d+)\s*(min)/);
    if (minMatch) return parseInt(minMatch[1], 10);
    if (l.includes("wake")) return 10;
    if (l.includes("bath") || l.includes("shower")) return 20;
    if (l.includes("breakfast") || l.includes("eat")) return 25;
    if (l.includes("drive") || l.includes("commute")) return 30;
    return 45;
  }

  items.sort(function(a, b) { return getPriorityRank(a) - getPriorityRank(b); });
  let cursor = startTime;
  return items.map(function(task) {
    const dur = estimateMins(task);
    const end = addMinutes(cursor, dur);
    const block = { start: cursor, end: end, task: task, done: false };
    cursor = end;
    return block;
  });
}

async function generateAISchedule() {
  const rawText = document.getElementById("aiTaskInput").value.trim();
  const status = document.getElementById("plannerStatus");
  const btn = document.getElementById("arrangeBtn");
  if (!rawText) { status.textContent = "Please enter at least one task first."; return; }

  let h24 = parseInt(document.getElementById("startHour").value, 10);
  const min = document.getElementById("startMin").value;
  const period = document.getElementById("startPeriod").value;
  if (period === "PM" && h24 !== 12) h24 += 12;
  if (period === "AM" && h24 === 12) h24 = 0;
  const startTime = (h24 < 10 ? "0" + h24 : String(h24)) + ":" + min;

  btn.disabled = true;
  status.textContent = "Ordering tasks logically & estimating realistic durations...";
  const personalKey = localStorage.getItem("mp_api_key") || "";

  const strictPrompt =
    "You are an intelligent human daily planner. First, reorder these tasks into true real-life chronological logic " +
    "(for example: waking up MUST come before brushing/bathing, bathing before dressing/breakfast, and getting ready before driving/commuting or working). " +
    "Second, assign realistic human durations in minutes (e.g., 10 mins to wake up, 20 mins to bath, 30 mins to drive, 1-2 hrs for deep work) starting at " + startTime +
    ' (24-hour HH:MM). Return ONLY a valid JSON array: [{"start":"06:00","end":"06:20","task":"Take a bath"}]. Tasks: ' + rawText;

  try {
    let plan = null;
    if (personalKey) {
      const base = "https://generativelanguage." + "googleapis.com";
      const path = "/v1beta/models/gemini-3.5-flash-lite:generateContent?key=";
      const res = await fetch(base + path + personalKey, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: strictPrompt }] }],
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
        body: JSON.stringify({ tasks: strictPrompt, startTime: startTime })
      });
      const rawBody = await res.text();
      if (!res.ok || rawBody.trim().startsWith("<")) throw new Error("Offline mode");
      const data = JSON.parse(rawBody);
      if (data.error) throw new Error(data.error);
      plan = data.plan;
    }
    localStorage.setItem("mp_schedule", JSON.stringify(plan));
    renderSchedule();
    status.textContent = "Schedule arranged! Tip: Click any time badge to adjust it manually.";
  } catch (err) {
    const fallback = smartChronologicalFallback(rawText, startTime);
    localStorage.setItem("mp_schedule", JSON.stringify(fallback));
    renderSchedule();
    status.textContent = "Smart chronological schedule ready! Click any time badge to edit.";
  } finally {
    btn.disabled = false;
  }
}

function editSlotTime(idx) {
  const plan = JSON.parse(localStorage.getItem("mp_schedule") || "[]");
  if (!plan[idx]) return;
  const newStart = prompt("Enter new start time (24-hour HH:MM, e.g., 07:30):", plan[idx].start);
  const newEnd = prompt("Enter new end time (24-hour HH:MM, e.g., 08:00):", plan[idx].end);
  if (newStart && newEnd && newStart.includes(":") && newEnd.includes(":")) {
    plan[idx].start = newStart.trim();
    plan[idx].end = newEnd.trim();
    localStorage.setItem("mp_schedule", JSON.stringify(plan));
    renderSchedule();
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
      '<div class="list-left">' +
        '<input type="checkbox" ' + (item.done ? "checked" : "") + ' onchange="toggleScheduleItem(' + idx + ')" />' +
        '<span>' + item.task + '</span>' +
      '</div>' +
      '<button type="button" class="tag" style="border:none; cursor:pointer;" title="Click to adjust time" onclick="editSlotTime(' + idx + ')">' +
        format12Hour(item.start) + ' - ' + format12Hour(item.end) + ' ✎' +
      '</button>';
    container.appendChild(card);
  });
}

function exportScheduleICS() {
  const plan = JSON.parse(localStorage.getItem("mp_schedule") || "[]");
  if (plan.length === 0) { alert("Generate a schedule first."); return; }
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

/* --- ESCALATING PROXIMITY REMINDERS --- */
function getReminders() { return JSON.parse(localStorage.getItem("mp_reminders") || "[]"); }
function saveReminders(list) { localStorage.setItem("mp_reminders", JSON.stringify(list)); }

function addReminder() {
  const title = document.getElementById("remTitle").value.trim();
  const timeVal = document.getElementById("remTime").value;
  const soundType = document.getElementById("remSoundSelect").value;
  if (!title || !timeVal) { alert("Enter both a title and date/time."); return; }

  const list = getReminders();
  list.push({ id: Date.now(), title: title, time: timeVal, sound: soundType });
  saveReminders(list);
  document.getElementById("remTitle").value = "";
  renderReminders();
}

function deleteReminder(id) {
  saveReminders(getReminders().filter(function(r) { return r.id !== id; }));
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
    container.innerHTML = '<p class="muted" style="text-align:center; padding:16px;">No active reminders set.</p>';
    return;
  }

  const nowMs = Date.now();
  list.forEach(function(rem) {
    const targetMs = new Date(rem.time).getTime();
    const diffMs = targetMs - nowMs;
    const isUrgent = diffMs > 0 && diffMs <= 30 * 60 * 1000;

    // Escalating proximity checkpoints: 30m, 10m, 2m, and 0m
    const checkpoints = [
      { offset: 30 * 60 * 1000, label: "30 mins left", repeats: 1 },
      { offset: 10 * 60 * 1000, label: "10 mins left", repeats: 2 },
      { offset: 2 * 60 * 1000, label: "2 mins left!", repeats: 3 },
      { offset: 0, label: "TIME IS UP!", repeats: 4 }
    ];

    checkpoints.forEach(function(cp) {
      const triggerDelay = diffMs - cp.offset;
      if (triggerDelay > 0) {
        const tid = setTimeout(function() {
          for (let r = 0; r < cp.repeats; r++) {
            setTimeout(function() { playSoundByType(rem.sound || "bell"); }, r * 700);
          }
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification("⏰ " + cp.label, { body: rem.title });
                    } else if (cp.offset === 0) {
            startContinuousAlarm("⏰ DUE NOW: " + rem.title, rem.sound || "bell");
          }
        }, triggerDelay);
        activeTimers.push(tid);
      }
    });

    const formatted = new Date(rem.time).toLocaleString();
    const card = document.createElement("div");
    card.className = "list-card" + (isUrgent ? " urgency-high" : "");
    card.innerHTML =
      '<div><strong>' + rem.title + (isUrgent ? ' 🔥 (Due Soon)' : '') + '</strong><div class="muted">' + formatted + ' • Sound: ' + (rem.sound || 'bell') + '</div></div>' +
      '<button type="button" class="del-btn" onclick="deleteReminder(' + rem.id + ')">✕</button>';
    container.appendChild(card);
  });
}
let alarmLoopInterval = null;
let currentRingingInfo = null;

function startContinuousAlarm(title, soundType) {
  stopAlarm(); // Clear any previous alarm first
  currentRingingInfo = { title: title, sound: soundType || "bell" };

  const modal = document.getElementById("ringingModal");
  const titleEl = document.getElementById("ringingTitle");
  const subEl = document.getElementById("ringingSub");
  if (modal && titleEl && subEl) {
    titleEl.textContent = title;
    subEl.textContent = "Tap Stop to dismiss or Snooze for 5 minutes";
    modal.style.display = "flex";
  }

  // If user chose their own saved song, play it on loop until stopped
  if (soundType === "custom" && playlist.length > 0) {
    const audio = document.getElementById("audioPlayer");
    audio.loop = true;
    playTrack(trackIndex);
    return;
  }

  // Otherwise loop the synthesized alarm melody every 2.2 seconds until stopped
  playSoundByType(soundType);
  alarmLoopInterval = setInterval(function() {
    playSoundByType(soundType);
  }, 2200);
}

function stopAlarm() {
  if (alarmLoopInterval) {
    clearInterval(alarmLoopInterval);
    alarmLoopInterval = null;
  }
  const audio = document.getElementById("audioPlayer");
  if (audio) {
    audio.loop = false;
    audio.pause();
  }
  const modal = document.getElementById("ringingModal");
  if (modal) modal.style.display = "none";
}

function snoozeAlarm() {
  const info = currentRingingInfo;
  stopAlarm();
  if (!info) return;
  setTimeout(function() {
    startContinuousAlarm("💤 Snoozed: " + info.title, info.sound);
  }, 5 * 60 * 1000);
}

function playSoundByType(sound) {
  if (sound === "custom" && playlist.length > 0) {
    playTrack(trackIndex);
    return;
  }
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const now = ctx.currentTime;

  function note(freq, offset, dur, type) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now + offset);
    gain.gain.setValueAtTime(0.001, now + offset);
    gain.gain.linearRampToValueAtTime(0.25, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + dur);
  }

  if (sound === "tiktok") {
    // Bouncy viral TikTok / Marimba wake-up melody
    const melody = [
      [523.25, 0.00], [659.25, 0.16], [783.99, 0.32], [1046.50, 0.48],
      [783.99, 0.68], [1046.50, 0.86], [880.00, 1.08], [783.99, 1.26],
      [659.25, 1.44], [523.25, 1.62]
    ];
    melody.forEach(function(pair) {
      note(pair[0], pair[1], 0.24, "triangle");
    });
  } else if (sound === "chord") {
    note(349.23, 0.00, 1.5, "triangle");
    note(440.00, 0.14, 1.5, "sine");
    note(523.25, 0.28, 1.5, "sine");
    note(659.25, 0.42, 1.7, "sine");
  } else if (sound === "pulse") {
    note(784.00, 0.00, 0.22, "square");
    note(987.77, 0.22, 0.22, "square");
    note(784.00, 0.44, 0.22, "square");
    note(987.77, 0.66, 0.35, "square");
  } else {
    // Extended Golden Bell
    note(528.00, 0.00, 1.8, "sine");
    note(1056.00, 0.10, 1.4, "sine");
  }
}
In renderReminders(), when cp.offset === 0 (exact due time), call startContinuousAlarm("⏰ DUE NOW: " + rem.title, rem.sound || "bell"); instead of alert(...)—and do the same inside addCalendarEvent() when a calendar event's time arrives!In renderReminders(), when cp.offset === 0 (exact due time), call startContinuousAlarm("⏰ DUE NOW: " + rem.title, rem.sound || "bell"); instead of alert(...)—and do the same inside addCalendarEvent() when a calendar event's time arrives!

function playAlarmSound() {
  playSoundByType(localStorage.getItem("mp_alarm_sound") || "bell");
}

/* --- CALENDAR, COUNTRY PUBLIC HOLIDAYS & EVENT ALARMS --- */
const HOLIDAYS_BY_COUNTRY = {
  NG: { "01-01": "New Year's Day", "05-01": "Workers' Day", "06-12": "Democracy Day", "10-01": "Independence Day", "12-25": "Christmas Day", "12-26": "Boxing Day" },
  US: { "01-01": "New Year's Day", "06-19": "Juneteenth", "07-04": "Independence Day", "11-11": "Veterans Day", "12-25": "Christmas Day" },
  GB: { "01-01": "New Year's Day", "05-04": "Early May Bank Holiday", "12-25": "Christmas Day", "12-26": "Boxing Day" },
  GH: { "01-01": "New Year's Day", "03-06": "Independence Day", "05-01": "May Day", "08-04": "Founders' Day", "12-25": "Christmas Day" },
  ZA: { "01-01": "New Year's Day", "03-21": "Human Rights Day", "04-27": "Freedom Day", "06-16": "Youth Day", "12-25": "Christmas Day" },
  CA: { "01-01": "New Year's Day", "07-01": "Canada Day", "09-30": "Truth & Reconciliation", "12-25": "Christmas Day" }
};

function saveCountryAndRender() {
  localStorage.setItem("mp_country", document.getElementById("holidayCountry").value);
  renderCalendar();
}

function getCalEvents() { return JSON.parse(localStorage.getItem("mp_cal_events") || "{}"); }
function saveCalEvents(obj) { localStorage.setItem("mp_cal_events", JSON.stringify(obj)); }
function changeMonth(delta) { calDate.setMonth(calDate.getMonth() + delta); renderCalendar(); }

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
  const country = localStorage.getItem("mp_country") || "NG";
  const holidays = HOLIDAYS_BY_COUNTRY[country] || {};

  grid.innerHTML = "";
  for (let i = 0; i < firstDay; i++) grid.appendChild(document.createElement("div"));

  for (let day = 1; day <= daysInMonth; day++) {
    const mmdd = String(month + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0");
    const dateKey = year + "-" + mmdd;
    const holidayName = holidays[mmdd];
    const hasEvents = eventsMap[dateKey] && eventsMap[dateKey].length > 0;

    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "cal-day" + (dateKey === todayKey ? " today" : "") + (dateKey === selectedDateStr ? " selected" : "") + (holidayName ? " holiday" : "");
    cell.innerHTML =
      '<span>' + day + '</span>' +
      (holidayName ? '<span class="holiday-tag">' + holidayName + '</span>' : '') +
      (hasEvents ? '<span class="cal-dot"></span>' : '');
    cell.onclick = function() { selectedDateStr = dateKey; renderCalendar(); };
    grid.appendChild(cell);
  }
  renderSelectedDateEvents();
}

function renderSelectedDateEvents() {
  const label = document.getElementById("selectedDateLabel");
  const listEl = document.getElementById("calEventList");
  if (!label || !listEl) return;

  const country = localStorage.getItem("mp_country") || "NG";
  const holidayName = (HOLIDAYS_BY_COUNTRY[country] || {})[selectedDateStr.slice(5)];
  label.textContent = "Events for " + selectedDateStr + (holidayName ? " • 🎉 " + holidayName : "");

  const dayEvents = getCalEvents()[selectedDateStr] || [];
  listEl.innerHTML = "";
  if (dayEvents.length === 0) {
    listEl.innerHTML = '<p class="muted">No personal events on this date.</p>';
    return;
  }

  dayEvents.forEach(function(ev, idx) {
    const row = document.createElement("div");
    row.className = "list-card";
    row.innerHTML =
      '<span>📌 ' + ev.text + (ev.time ? ' (' + format12Hour(ev.time) + ')' : '') + '</span>' +
      '<button type="button" class="del-btn" onclick="deleteCalEvent(' + idx + ')">✕</button>';
    listEl.appendChild(row);
  });
}

function addCalendarEvent() {
  const input = document.getElementById("calEventInput");
  const timeInput = document.getElementById("calEventTime");
  const text = input.value.trim();
  const timeVal = timeInput ? timeInput.value : "";
  if (!text) return;

  const eventsMap = getCalEvents();
  if (!eventsMap[selectedDateStr]) eventsMap[selectedDateStr] = [];
  eventsMap[selectedDateStr].push({ text: text, time: timeVal });
  saveCalEvents(eventsMap);

  if (timeVal) { 
const targetMs = new Date(selectedDateStr + "T" + timeVal).getTime();
const delay = targetMs - Date.now();
if (delay > 0) {
      setTimeout(function() {
        startContinuousAlarm("📅 Calendar Event: " + text, localStorage.getItem("mp_alarm_sound") || "bell");
      }, delay);
}
}
input.value = "";
if (timeInput) timeInput.value = "";
renderCalendar();
}
function deleteCalEvent(idx) {
const eventsMap = getCalEvents();
if (!eventsMap[selectedDateStr]) return;
eventsMap[selectedDateStr].splice(idx, 1);
saveCalEvents(eventsMap);
renderCalendar();
}
/* --- CONTACT US --- */
async function submitContact() {
  const name = document.getElementById("contactName").value.trim();
  const email = document.getElementById("contactEmail").value.trim();
  const msg = document.getElementById("contactMsg").value.trim();
  const status = document.getElementById("contactStatus");

  if (!name || !email || !msg) {
    status.textContent = "Please fill in all fields.";
    return;
  }

  const ACCESS_KEY ="64a0f61c-47df-4ff6-a68c-4dae5d4e84d1";
  status.textContent = "Sending message...";

  try {
        const url = "https://api." + "web3forms.com" + "/submit";
const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({
        access_key: ACCESS_KEY,
        subject: "Master Planner Contact from " + name,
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
    status.textContent = "Error: " + err.message;
  }
}




