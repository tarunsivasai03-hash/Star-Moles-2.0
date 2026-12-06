# 🌟 Star Moles!

A fast, friendly browser reaction game. Feed the hungry star moles, let the sleepy ones nap, chain combos, grab power-ups and beat today's Daily Challenge.

Pure HTML, CSS and JavaScript: no frameworks, no build step, no external libraries. It even works offline and installs like an app.

![Star Moles preview](assets/og-image.jpg)

---

## 🎮 Live Demo

👉 **Play now:** https://tarunsivasai03-hash.github.io/Star-Moles-2.0/

---

## ✨ Features

- **4 game modes**: Classic, Time Attack, Survival and a seeded **Daily Challenge**
- **5 kinds of mole**, including power-up moles and sleepy moles you must *not* tap
- **Combo multiplier** up to ×5, a **Quick bonus** for fast reactions, and difficulty that ramps up over 10 levels
- **Power-ups**: 🔥 *Frenzy* (double points) and ❄️ *Freeze* (slow motion)
- **Synthesized sound effects** (Web Audio, no audio files): the feeding chime climbs a musical scale as your combo grows
- **15 achievements** with progress bars, lifetime stats, best scores and a daily streak, all saved in your browser
- **Detailed results**: accuracy, best combo, average and fastest reaction time, plus a **Share** button
- **Shareable daily grid**: your Daily Challenge as six coloured squares, ready to paste anywhere
- **Keyboard play**: every hole has its own key; pause and mute shortcuts
- **Offline & installable** (PWA): add it to your home screen and play without a connection
- **Accessible**: real buttons with spoken labels, visible focus, auto-pause when you switch tabs, reduced-motion support
- **Lawn above, burrow below**: you play on the sunny lawn, and every menu is the soil underneath, with a strip of turf on top and grainy loam that matches the sprites. A mole pops out of its burrow on the main menu, and holes have dug-out clay rims. Type is *Gluten* (squishy, worm-like display) and *Atkinson Hyperlegible* (labels you can read mid-game). Fonts load from Google Fonts, are cached for offline play, and fall back to system fonts if blocked
- **Made for phones too**: full-screen garden on any screen shape. Upright screens get a staggered 3-2-3-2 layout, and the holes resize so every row fits without scrolling. Menus open as bottom sheets, tap targets are 44 px+, and the screen stays awake mid-run. There's an optional full-screen mode on Android and desktop

---

## 🕹️ Game modes

| Mode | Goal | Best score saved |
|---|---|---|
| 🌱 **Classic** | Reach **150 points** as fast as you can | Fastest time |
| ⏱️ **Time Attack** | Score as much as possible in **60 seconds** | Highest score |
| ❤️ **Survival** | **3 lives**. Every hungry mole you miss (or sleepy mole you wake) costs one | Highest score |
| 📅 **Daily Challenge** | 60 seconds in a garden that is **the same for everyone today** | Today's best + streak |

## 🐹 The moles

| Mole | Points | What it does |
|---|---|---|
| Star mole | 10 | The regular hungry mole |
| King mole 👑 | 20 | Royalty eats double |
| Golden mole ✨ | 50 | Starts a **Frenzy**: double points for 6 s |
| Ice mole ❄️ | 15 | Starts a **Freeze**: everything slows to 40% for 5 s |
| Sleepy mole 💤 | **Don't tap!** | Let it nap for **+5**. Waking it costs 15 points (or a life in Survival) |

**Scoring extras**
- **Combo:** every 5 feeds in a row adds ×1 (max ×5). A miss, a wrong tap or tapping an empty hole resets it.
- **Quick bonus:** +5 for feeding a mole within 0.4 s of it appearing.
- **Levels:** every 10 seconds the moles pop up more often and stay up for less time.

### 📅 Sharing your Daily Challenge

Every day has a numbered garden (Daily #1 was 1 December 2026). After a Daily game, **Share result** gives you a spoiler-free summary:

```text
🌟 Star Moles Daily #6 · 750 pts
🟩🟨🟨🟩🟩🟨
🔥 18 combo · ⚡ 241 ms · 👑3 · ✨1 · ❄️2 · 💤8
```

Each square is 10 seconds of play: 🟩 you fed 80%+ of the hungry moles, 🟨 50%+, 🟥 fewer. Waking a sleepy mole drops that square one colour. Replays are marked `(try 2)`, so everyone can see whose score came first time.

---

## ⌨️ Controls

| Action | Control |
|---|---|
| Feed a mole | Click / tap the hole |
| Feed with the keyboard | `Q` `W` `E` `R` `T` / `A` `S` `D` `F` `G` (or `1`–`0`) |
| Focus a hole and feed it | `Tab` then `Enter` / `Space` |
| Pause / resume | `P` or `Esc` |
| Mute / unmute | `M` |

Key hints appear on the holes automatically when you have a mouse (toggle them in **Settings**).
On touch screens each hole's hit area also covers the mole's head, and long-press menus and double-tap zoom are turned off on the board.

---

## 🏆 Achievements

First Snack · Royal Treat · Midas Touch · Brain Freeze · On a Roll · Unstoppable · Lightning Paws · Mole Whisperer · Lullaby · Flawless · Speed Snacker · Feeding Frenzy · Survivor · Daily Digger · Regular Visitor

Open **Achievements** from the main menu to see how to unlock each one, plus your lifetime stats.

---

## 📂 Project structure

```text
.
├── index.html              # The game page (menus, HUD, board, dialogs)
├── mole.html               # Redirect to index.html (keeps old links working)
├── manifest.webmanifest    # Install-as-app metadata
├── sw.js                   # Service worker for offline play
├── favicon.ico
├── css/
│   └── style.css           # All styling & animations
├── js/
│   ├── storage.js          # Save data: settings, bests, stats, achievements
│   ├── audio.js            # Synthesized sound effects (Web Audio API)
│   ├── effects.js          # Score popups, particles, confetti, toasts
│   ├── achievements.js     # Achievement definitions
│   ├── balance.js          # Local balance log + tuning suggestions (Balance Lab)
│   └── game.js             # Game engine, modes, input and UI
└── assets/
    ├── img/                # Sprites (WebP), background, worm meter, cursors
    ├── icons/              # App icons & favicon
    └── og-image.jpg        # Social sharing preview
```

### How it works (for contributors)

- **Two clocks.** `run.elapsed` is real play time (pausing stops it); `run.moleClock` drives the moles and runs at 40% speed during a Freeze.
- **Spawn schedule.** When, where and which mole pops up depends only on the random generator and the mole clock, never on what the player does. The Daily Challenge seeds the generator with the date, so everyone gets an identical garden.
- **Fitting the screen.** CSS sizes the holes by width. `fitHoles()` in `js/game.js` then caps them (`--hole-max`) to the height left under the HUD, reading the row count from `--rows` on `.grid-container`. It re-runs on rotate and resize, and whenever the HUD changes size.
- **Tuning** lives at the top of `js/game.js` (`TYPES`, `MODES`, timings and the difficulty curve).
- **Debugging:** `StarMoles.debug` in the browser console exposes the current run and `startGame("survival")` etc.

### 🧪 Balance Lab (tuning with real play data)

Every finished game is summarised and kept **only in your browser** (last 60 games): reaction times, and for each level how many hungry moles were fed or missed and how many sleepy moles were woken. Nothing is sent anywhere.

1. Play normally (or ask friends to play on your device).
2. Open the game with `?lab` at the end of the address, e.g. `http://localhost:8000/?lab`.
3. Click **🧪 Balance lab** in the menu to see reaction percentiles, miss rates by level and concrete suggestions such as *"Try QUICK_MS ≈ 375 in js/game.js"*.
4. **Copy data** / **Download JSON** to share the raw log, or **Clear log** to start fresh.

Taps faster than 100 ms are ignored as pre-taps. You can also run `StarMoles.Balance.report()` in the console.

---

## 🚀 Run locally

```bash
git clone https://github.com/tarunsivasai03-hash/Star-Moles-2.0.git
cd Star-Moles-2.0
```

**Option 1:** open `index.html` directly in your browser. Everything works except offline mode.

**Option 2 (recommended):** run a local server, then open the URL it prints:

```bash
python -m http.server 8000
# or
npx serve .
```

---

## 🌐 Deploy to GitHub Pages

1. Open the repository → **Settings** → **Pages**.
2. Under **Source**, choose **Deploy from a branch**.
3. Select **Branch: `main`**, **Folder: `/ (root)`** and save.

Your game will be at **https://tarunsivasai03-hash.github.io/Star-Moles-2.0/**

> When you change the list of files in `assets/`, bump `VERSION` in `sw.js` so returning players get the new files.

---

## 🛠️ Built with

HTML5 · CSS3 (container queries, `<dialog>`, popover) · Vanilla JavaScript · Web Audio API · Service Worker · Google Fonts (Gluten, Atkinson Hyperlegible)

---

## 🤝 Contributing

1. Fork the repository
2. Create a branch: `git checkout -b feature-name`
3. Commit your changes: `git commit -m "Add awesome feature"`
4. Push: `git push origin feature-name`
5. Open a Pull Request

---

## 📄 License

No license has been specified yet. Consider adding one (for example MIT) if you plan to share or distribute this project.

---

⭐ If you enjoyed Star Moles!, consider giving it a star on GitHub. Happy feeding!
