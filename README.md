# Pomodoro Timer with Session Analytics

A lightweight, zero-dependency browser Pomodoro timer and productivity tracker built with HTML5, CSS3, and JavaScript. Designed to eliminate background-tab timer drift while tracking daily focus streaks, 7-day study trends, and categorized session logs locally.

## Features

- **Drift-Free Countdown Engine:** Computes remaining seconds from wall-clock `Date.now()` target timestamps instead of counting raw interval ticks, preventing drift when browser tabs are throttled.
- **Customizable Work/Break Cycles:** Configurable Focus, Short Break, and Long Break durations with automatic 4-session Pomodoro cycle transitions and live tab-title countdowns.
- **Task Tagging & Alerts:** Tag sessions by category (`DSA`, `Project`, `Coursework`, `Other`), receive synthesized Web Audio API completion chimes, and trigger desktop notifications.
- **Local Analytics & CSV Export:** Persists completed focus sessions in `localStorage` with defensive schema validation, tracks daily minutes and consecutive day streaks, renders a 7-day bar chart, and exports logs as RFC-compliant CSV.
- **Accessible & Responsive UI:** Supports `Space` (Start/Pause) and `R` (Reset) keyboard shortcuts alongside a persistent dark/light theme toggle.

## Run Locally

```bash
git clone https://github.com/null-valence/pomodoro-timer.git
cd pomodoro-timer
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in your browser.
