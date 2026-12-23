let activeTimers = [];
let currentPlan = [];
let countdownInterval = null;

window.onload = function() {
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

function savePlanToStorage(plan) {
  localStorage.setItem("sage_saved_plan", JSON.stringify(plan));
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

    if (activeIndex !== -1) {
      const endM = timeToMinutes(currentPlan[activeIndex].end);
      const totalSecsLeft = (endM - nowMins) * 60 - nowSecs;
      const minsLeft = Math.floor(totalSecsLeft / 60);
      const secsLeft = totalSecsLeft % 60;
      document.getElementById("liveLabel").textContent = "NOW FOCUSING";
      document.getElementById("liveTask").textContent = currentPlan[activeIndex].task;
      document.getElementById("liveTimer").textContent = minsLeft + "m " + (secsLeft < 10 ? "0" : "") + secsLeft + "s";
    } else if (nextIndex !== -1) {
      const startM = timeToMinutes(currentPlan[nextIndex].start);
      const totalSecsLeft = (startM - nowMins) * 60 - nowSecs;
      const minsLeft = Math.floor(totalSecsLeft / 60);
      const secsLeft = totalSecsLeft % 60;
      document.getElementById("liveLabel").textContent = "UP NEXT IN";
      document.getElementById("liveTask").textContent = currentPlan[nextIndex].task;
      document.getElementById("liveTimer").textContent = minsLeft + "m " + (secsLeft < 10 ? "0" : "") + secsLeft + "s";
    } else {
      document.getElementById("liveLabel").textContent = "DAY COMPLETE";
      document.getElementById("liveTask").textContent = "All scheduled blocks finished";
      document.getElementById("liveTimer").textContent = "DONE";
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
      savePlanToStorage(plan);
      updateProgress();
    };

    const label = document.createElement("span");
    label.textContent = item.task;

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
