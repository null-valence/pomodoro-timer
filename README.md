# Pomodoro Timer with Session Analytics

A lightweight, zero-dependency browser Pomodoro timer and productivity tracker built with HTML5, CSS3, and JavaScript. Designed to eliminate background-tab timer drift while tracking tasks, daily focus goals, category breakdowns, streaks, and categorized session logs locally.

## Features

- **Drift-Free Countdown & Progress Ring:** Computes remaining seconds from wall-clock `Date.now()` target timestamps, displays a live circular SVG progress ring, updates the browser tab title, and restores running or paused timer state across page reloads.
- **Customizable Work/Break Cycles & Presets:** Switch between `Classic (25/5/15)`, `Deep (50/10/20)`, and `Sprint (15/3/10)` presets or configure custom durations, daily focus goal minutes, and automatic 4-session cycle transitions.
- **Task Queue & Custom Categories:** Build a mini task queue with estimated Pomodoros, link a queued task directly to the active timer so completed Focus sessions increment its progress, and create/manage custom task categories.
- **Web Audio Chimes & Ambient Focus Sounds:** Synthesizes completion chimes and loopable ambient focus soundscapes (`Brown Noise`, `White Noise`, `Rain`) with volume control and preview support via the Web Audio API, plus desktop notifications.
- **Expanded Analytics & Backups:** Tracks daily focus goal progress, consecutive day streaks, a 7-day bar chart, Today/7-day/All-time category breakdowns, manual session logging, searchable/filterable session history, RFC-compliant CSV export, JSON backup export/import, and confirmation before clearing history.
- **Accessible & Responsive UI:** Supports `Space` (Start/Pause), `R` (Reset), and `S` (Skip) keyboard shortcuts alongside a persistent dark/light theme toggle.

## Project Structure

- `index.html` — Application layout and controls
- `styles.css` — Responsive two-column styling and dark/light themes
- `src/storage.js` — `localStorage` persistence, schema validation, and JSON backup import/export
- `src/audio.js` — Web Audio completion chimes and ambient noise synthesizer
- `src/analytics.js` — Daily stats, streak calculation, category breakdown, filtering, and CSV builder
- `app.js` — Timer engine, task queue controller, UI rendering, and event wiring

## Run Locally

```bash
git clone https://github.com/null-valence/pomodoro-timer.git
cd pomodoro-timer
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in your browser.
