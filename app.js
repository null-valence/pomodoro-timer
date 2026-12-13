const durations = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
};

let currentMode = "focus";
let remainingSeconds = durations.focus;
let endTimestamp = null;
let intervalId = null;
let isRunning = false;

const timeDisplay = document.getElementById("timeDisplay");
const toggleBtn = document.getElementById("toggleBtn");
const resetBtn = document.getElementById("resetBtn");
const skipBtn = document.getElementById("skipBtn");
const modeButtons = document.querySelectorAll(".mode-btn");

const focusInput = document.getElementById("focusInput");
const shortBreakInput = document.getElementById("shortBreakInput");
const longBreakInput = document.getElementById("longBreakInput");

function formatTime(totalSeconds) {
  const safeSec = Math.max(0, totalSeconds);
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function render() {
  const formatted = formatTime(remainingSeconds);
  timeDisplay.textContent = formatted;
  toggleBtn.textContent = isRunning ? "Pause" : "Start";

  const modeLabels = {
    focus: "Focus",
    shortBreak: "Short Break",
    longBreak: "Long Break",
  };
  document.title = isRunning
    ? `${formatted} · ${modeLabels[currentMode]}`
    : "Pomodoro Timer";

  modeButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === currentMode);
  });
}

function onTimerComplete() {
  pauseTimer();
  remainingSeconds = 0;
  render();
  // Phase 2 will hook sound, desktop alerts, and session logging here.
}

function tick() {
  if (!isRunning || endTimestamp === null) return;
  const diffSec = Math.ceil((endTimestamp - Date.now()) / 1000);
  if (diffSec <= 0) {
    onTimerComplete();
    return;
  }
  remainingSeconds = diffSec;
  render();
}

function startTimer() {
  if (isRunning) return;
  if (remainingSeconds <= 0) {
    remainingSeconds = durations[currentMode];
  }
  endTimestamp = Date.now() + remainingSeconds * 1000;
  isRunning = true;
  clearInterval(intervalId);
  intervalId = setInterval(tick, 200);
  render();
}

function pauseTimer() {
  if (isRunning && endTimestamp !== null) {
    remainingSeconds = Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000));
  }
  isRunning = false;
  endTimestamp = null;
  clearInterval(intervalId);
  intervalId = null;
  render();
}

function resetTimer() {
  pauseTimer();
  remainingSeconds = durations[currentMode];
  render();
}

function switchMode(nextMode) {
  pauseTimer();
  currentMode = nextMode;
  remainingSeconds = durations[currentMode];
  render();
}

function syncDurationsFromInputs() {
  const f = Math.max(1, Math.min(120, Number(focusInput.value) || 25));
  const s = Math.max(1, Math.min(60, Number(shortBreakInput.value) || 5));
  const l = Math.max(1, Math.min(90, Number(longBreakInput.value) || 15));

  durations.focus = f * 60;
  durations.shortBreak = s * 60;
  durations.longBreak = l * 60;

  if (!isRunning) {
    remainingSeconds = durations[currentMode];
    render();
  }
}

toggleBtn.addEventListener("click", () => {
  if (isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
});

resetBtn.addEventListener("click", resetTimer);

skipBtn.addEventListener("click", () => {
  const nextMode = currentMode === "focus" ? "shortBreak" : "focus";
  switchMode(nextMode);
});

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => switchMode(btn.dataset.mode));
});

[focusInput, shortBreakInput, longBreakInput].forEach((input) => {
  input.addEventListener("change", syncDurationsFromInputs);
});

render();