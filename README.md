# 🌟 Star Moles!

A fast, friendly browser reaction game. Feed the hungry star moles, let the sleepy ones nap, chain combos, grab power-ups and beat today's Daily Challenge.

Pure HTML, CSS and JavaScript: no frameworks, no build step, no external libraries. It even works offline and installs like an app.

![Star Moles preview](assets/og-image.jpg)

---

## 🎮 Live Demo

👉 **Play now:** https://tarunsivasai03-hash.github.io/Star-Moles-/

---

## ✨ Features

- **4 game modes**: Classic, Time Attack, Survival and a seeded **Daily Challenge**
- **5 kinds of mole**, including power-up moles and sleepy moles you must *not* tap
- **Combo multiplier** up to ×5, a **Quick bonus** for fast reactions, and difficulty that ramps up over 10 levels
- **Power-ups**: 🔥 *Frenzy* (double points) and ❄️ *Freeze* (slow motion)
- **Synthesized sound effects** (Web Audio, no audio files): the feeding chime climbs a musical scale as your combo grows
- **15 achievements**, lifetime stats, best scores and a daily streak, all saved in your browser
- **Detailed results**: accuracy, best combo, average and fastest reaction time, plus a **Share** button
- **Keyboard play**: every hole has its own key; pause and mute shortcuts
- **Offline & installable** (PWA): add it to your home screen and play without a connection
- **Accessible**: real buttons with spoken labels, visible focus, auto-pause when you switch tabs, reduced-motion support
- **Responsive**: desktop, tablet, phone (portrait & landscape) with safe-area support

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
│   └── game.js             # Game engine, modes, input and UI
└── assets/
    ├── img/                # Sprites (WebP), background, worm meter, cursors
    ├── icons/              # App icons & favicon
    └── og-image.jpg        # Social sharing preview
```

### How it works (for contributors)

- **Two clocks.** `run.elapsed` is real play time (pausing stops it); `run.moleClock` drives the moles and runs at 40% speed during a Freeze.
- **Spawn schedule.** When, where and which mole pops up depends only on the random generator and the mole clock, never on what the player does. The Daily Challenge seeds the generator with the date, so everyone gets an identical garden.
- **Tuning** lives at the top of `js/game.js` (`TYPES`, `MODES`, timings and the difficulty curve).
- **Debugging:** `StarMoles.debug` in the browser console exposes the current run and `startGame("survival")` etc.

---

## 🚀 Run locally

```bash
git clone https://github.com/tarunsivasai03-hash/Star-Moles-.git
cd Star-Moles-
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

Your game will be at **https://tarunsivasai03-hash.github.io/Star-Moles-/**

> When you change the list of files in `assets/`, bump `VERSION` in `sw.js` so returning players get the new files.

---

## 🛠️ Built with

HTML5 · CSS3 (container queries, `<dialog>`, popover) · Vanilla JavaScript · Web Audio API · Service Worker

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
