/* Star Moles! — game engine and UI wiring.
 *
 * Time:   `run.elapsed` is real play time (pauses stop it).
 *         `run.moleClock` is game time for moles; it runs slower during a Freeze.
 * Spawns: a schedule decides when/where/what pops up. It depends only on the
 *         random generator and the mole clock — never on what the player does —
 *         so the seeded Daily Challenge is the same garden for everyone.
 */
(() => {
  const { Storage, Sound, Fx, ACHIEVEMENTS, Balance } = window.StarMoles;
  const save = Storage.data;
  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------- Tuning
  const HOLE_COUNT = 10;
  const KEYS = ["q", "w", "e", "r", "t", "a", "s", "d", "f", "g"];
  const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

  // How long each after-state lasts (mole clock ms)
  const TIMING = { fed: 450, missed: 520, woken: 650, leaving: 330 };
  // After a mole's "up" time ends, its hole is busy for at most this long
  const CLEAR_MS = TIMING.woken + TIMING.leaving + 120;

  const COMBO_STEP = 5;      // every 5 feeds in a row adds ×1
  const MAX_MULT = 5;
  const QUICK_MS = 400;      // feed faster than this for a bonus
  const QUICK_BONUS = 5;
  const NAP_BONUS = 5;       // sleepy mole left alone
  const WAKE_PENALTY = 15;   // sleepy mole woken (non-survival modes)
  const FRENZY_MS = 6000;
  const FREEZE_MS = 5000;
  const FREEZE_SCALE = 0.4;  // moles move at 40% speed while frozen
  const LEVEL_MS = 10000;    // a new level every 10 s of mole time
  const MAX_LEVEL = 10;
  const LIGHTNING_MS = 300;  // "Lightning Paws" achievement threshold
  const SEGMENT_MS = 10000;  // daily result grid: one square per 10 seconds
  const SEGMENTS = 6;
  const DAILY_EPOCH = Date.UTC(2026, 11, 1); // the day of Daily #1

  const TYPES = {
    normal: { points: 10, sprite: "mole", name: "star mole", color: "#ffe29a" },
    king: { points: 20, sprite: "king-mole", name: "king mole", color: "#ffd23f" },
    golden: { points: 50, sprite: "golden-mole", name: "golden mole", color: "#ffc400", upScale: 0.8 },
    ice: { points: 15, sprite: "ice-mole", name: "ice mole", color: "#8fe3ff" },
    sleepy: { points: 0, sprite: "sleepy-mole", name: "sleepy mole", color: "#b9a8ff", upScale: 1.35, avoid: true },
  };

  const MODES = {
    classic: { name: "Classic", icon: "🌱", desc: "Reach 150 points as fast as you can.", target: 150 },
    timeAttack: { name: "Time Attack", icon: "⏱️", desc: "Score as much as you can in 60 seconds.", duration: 60000 },
    survival: { name: "Survival", icon: "❤️", desc: "3 lives. Every hungry mole you miss costs one.", lives: 3 },
    daily: { name: "Daily Challenge", icon: "📅", desc: "Same garden for everyone today. 60 seconds.", duration: 60000, seeded: true },
  };

  const lerp = (a, b, t) => a + (b - a) * t;
  const levelT = (level) => (level - 1) / (MAX_LEVEL - 1);
  const levelAt = (moleTime) => Math.min(MAX_LEVEL, 1 + Math.floor(moleTime / LEVEL_MS));
  const upTime = (level) => lerp(1900, 800, levelT(level));
  const spawnGap = (level, rng) => lerp(800, 300, levelT(level)) + rng() * lerp(800, 250, levelT(level));
  const typeWeights = (level) => ({
    normal: 70,
    king: 12,
    golden: 3,
    ice: 4,
    sleepy: lerp(6, 26, levelT(level)),
  });

  // ------------------------------------------------------------ Random
  const hashString = (str) => {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return h >>> 0;
  };
  const mulberry32 = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const pickType = (level, rng) => {
    const weights = typeWeights(level);
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    let roll = rng() * total;
    for (const [type, w] of Object.entries(weights)) {
      roll -= w;
      if (roll < 0) return type;
    }
    return "normal";
  };

  // ------------------------------------------------------------ DOM
  const DOM = {
    board: $("board"),
    grid: $("grid"),
    fx: $("fx"),
    countdown: $("countdown"),
    toasts: $("toasts"),
    modeLabel: $("mode-label"),
    scoreValue: $("score-value"),
    scoreTotal: $("score-total"),
    scoreStat: document.querySelector(".stat-score"),
    timeStat: $("stat-time"),
    timeLabel: $("time-label"),
    timeValue: $("time-value"),
    livesStat: $("stat-lives"),
    livesValue: $("lives-value"),
    comboStat: $("stat-combo"),
    comboValue: $("combo-value"),
    multiplier: $("multiplier"),
    meter: $("meter"),
    meterFill: $("meter-fill"),
    meterLabel: $("meter-label"),
    meterGoal: $("meter-goal"),
    levelChip: $("level-chip"),
    tip: $("tip"),
    puFrenzy: $("pu-frenzy"),
    puFreeze: $("pu-freeze"),
    btnSound: $("btn-sound"),
    btnPause: $("btn-pause"),
    // dialogs
    menu: $("menu"),
    modeList: $("mode-list"),
    btnHowto: $("btn-howto"),
    achSummary: $("ach-summary"),
    resultsMore: $("results-more"),
    pauseStatus: $("pause-status"),
    achCount: $("ach-count"),
    achList: $("ach-list"),
    lifetime: $("lifetime"),
    settings: $("settings"),
    setSound: $("set-sound"),
    setHaptics: $("set-haptics"),
    setKeys: $("set-keys"),
    setFullscreen: $("set-fullscreen"),
    rowFullscreen: $("row-fullscreen"),
    pause: $("pause"),
    results: $("results"),
    resultsArt: $("results-art"),
    resultsMode: $("results-mode"),
    resultsTitle: $("results-title"),
    resultsBig: $("results-big"),
    resultsBest: $("results-best"),
    resultsStats: $("results-stats"),
    resultsAch: $("results-ach"),
    resultsGrid: $("results-grid"),
    lab: $("lab"),
    labBody: $("lab-body"),
  };

  // Build the holes
  DOM.grid.innerHTML = Array.from({ length: HOLE_COUNT }, (_, i) => `
    <div class="hole-container">
      <button class="hole" type="button" data-index="${i}" data-state="gone" aria-disabled="true" aria-label="Hole ${i + 1}: empty">
        <span class="mole-wrap"><img class="mole gone" src="./assets/img/mole-hungry.webp" alt="" draggable="false"></span>
        <kbd class="key-hint" aria-hidden="true">${KEYS[i].toUpperCase()}</kbd>
      </button>
    </div>`).join("");

  const moles = [...DOM.grid.querySelectorAll(".hole")].map((button, index) => ({
    index,
    button,
    image: button.querySelector(".mole"),
    type: "normal",
    state: "gone",
    until: Infinity,
    upAtReal: 0,
  }));

  // ------------------------------------------------------------ Run state
  let run = null;          // current game (or menu demo)
  let rafId = 0;
  let lastFrame = 0;
  let countdownTimers = [];

  const newRun = (mode, status) => ({
    mode,
    status,              // "demo" | "countdown" | "playing" | "paused" | "over"
    rng: MODES[mode]?.seeded ? mulberry32(hashString(`star-moles-${Storage.today()}`)) : Math.random,
    score: 0,
    combo: 0,
    bestCombo: 0,
    lives: MODES[mode]?.lives ?? null,
    level: 1,
    elapsed: 0,
    moleClock: 0,
    frenzyUntil: 0,
    freezeUntil: 0,
    fed: 0,
    misses: 0,
    wrongTaps: 0,
    whiffs: 0,
    naps: 0,
    reactions: [],
    types: { normal: 0, king: 0, golden: 0, ice: 0 },
    lastTick: -1,
    won: false,
    newAchievements: [],
    spawn: { next: 700, holeFree: new Array(HOLE_COUNT).fill(0) },
    levels: {},          // per-level counts for the balance log
    segments: Array.from({ length: SEGMENTS }, () => ({ targets: 0, fed: 0, missed: 0, woken: 0 })),
  });

  // Counters for the level a mole spawned at / the 10-second block it spawned in
  const levelBucket = (level) =>
    (run.levels[level] ||= { targets: 0, fed: 0, missed: 0, sleepy: 0, woken: 0, napped: 0 });
  const currentSegment = () => run.segments[Math.min(SEGMENTS - 1, Math.floor(run.elapsed / SEGMENT_MS))];

  const isPlaying = () => run && run.status === "playing";
  const multiplier = () => Math.min(MAX_MULT, 1 + Math.floor(run.combo / COMBO_STEP));
  const frenzyOn = () => run.elapsed < run.frenzyUntil;
  const freezeOn = () => run.elapsed < run.freezeUntil;
  const secs = (ms) => (ms / 1000).toFixed(1);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  const vibrate = (pattern) => {
    // Browsers block vibration until the user has interacted with the page
    const activated = navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
    if (save.settings.haptics && navigator.vibrate && activated) navigator.vibrate(pattern);
  };

  // ------------------------------------------------------------ Moles
  const VISUAL = { gone: "hungry", up: "hungry", fed: "fed", missed: "sad", woken: "hungry", leaving: "leaving" };
  const LABEL = {
    gone: () => "empty",
    up: (t) => (t === "sleepy" ? "sleepy mole, leave it alone" : `hungry ${TYPES[t].name}, feed it`),
    fed: (t) => `fed ${TYPES[t].name}`,
    missed: (t) => `sad ${TYPES[t].name}`,
    woken: () => "grumpy sleepy mole",
    leaving: (t) => `${TYPES[t].name} leaving`,
  };

  const renderMole = (m) => {
    const { button, image, state, type } = m;
    image.className = `mole ${state}`;
    if (state !== "gone") {
      // Sleepy moles show the eyes-closed sprite while napping
      const visual = type === "sleepy" && state === "up" ? "sad" : VISUAL[state];
      image.src = `./assets/img/${TYPES[type].sprite}-${visual}.webp`;
    }
    button.dataset.state = state;
    button.dataset.type = type;
    button.classList.toggle("is-target", state === "up" && type !== "sleepy");
    button.setAttribute("aria-disabled", String(state !== "up"));
    button.setAttribute("aria-label", `Hole ${m.index + 1}: ${LABEL[state](type)}`);
  };

  const setState = (m, state, duration = Infinity) => {
    m.state = state;
    m.until = run ? run.moleClock + duration : Infinity;
    renderMole(m);
  };

  const clearMoles = () => moles.forEach((m) => {
    m.state = "gone";
    m.until = Infinity;
    m.tracked = false;
    renderMole(m);
  });

  const spawnMole = (m, type, at, up) => {
    m.type = type;
    m.state = "up";
    m.until = at + up;
    m.upAtReal = run.elapsed;
    m.tracked = run.status === "playing";
    renderMole(m);
    if (!m.tracked) return; // menu demo moles aren't counted
    Sound.pop();
    m.level = levelAt(at);
    m.segment = currentSegment();
    if (type === "sleepy") levelBucket(m.level).sleepy += 1;
    else {
      levelBucket(m.level).targets += 1;
      m.segment.targets += 1;
    }
  };

  // Record what happened to a mole: "fed" | "missed" | "woken" | "napped"
  const track = (m, outcome) => {
    if (!m.tracked) return;
    levelBucket(m.level)[outcome] += 1;
    if (outcome !== "napped") m.segment[outcome] += 1;
  };

  // Plan and release spawns up to the current mole time
  const runSpawner = () => {
    const sp = run.spawn;
    while (run.moleClock >= sp.next) {
      const at = sp.next;
      const level = levelAt(at);
      const free = [];
      for (let i = 0; i < HOLE_COUNT; i++) if (sp.holeFree[i] <= at) free.push(i);
      if (!free.length) {
        sp.next += 120;
        continue;
      }
      const hole = free[Math.floor(run.rng() * free.length)];
      const type = pickType(level, run.rng);
      const up = upTime(level) * (TYPES[type].upScale || 1);
      sp.holeFree[hole] = at + up + CLEAR_MS;
      sp.next = at + spawnGap(level, run.rng);
      if (moles[hole].state === "gone") spawnMole(moles[hole], type, at, up);
    }
  };

  const updateMoles = () => {
    for (const m of moles) {
      if (m.state === "gone" || run.moleClock < m.until) continue;
      switch (m.state) {
        case "up":
          if (run.status === "demo") setState(m, "leaving", TIMING.leaving);
          else if (m.type === "sleepy") napDone(m);
          else missed(m);
          break;
        case "fed":
        case "missed":
        case "woken":
          setState(m, "leaving", TIMING.leaving);
          break;
        case "leaving":
          setState(m, "gone");
          break;
      }
    }
  };

  // ------------------------------------------------------------ Scoring events
  const setTip = (text) => { DOM.tip.textContent = text; };

  const addScore = (points) => {
    run.score = Math.max(0, run.score + points);
    DOM.scoreStat.classList.remove("score-pop");
    void DOM.scoreStat.offsetWidth;
    DOM.scoreStat.classList.add("score-pop");
    renderHud();
  };

  const breakCombo = () => {
    if (run.combo >= COMBO_STEP) setTip(`Combo of ${run.combo} lost. Start a new one!`);
    run.combo = 0;
    renderHud();
  };

  const feed = (m) => {
    const type = m.type;
    const reaction = run.elapsed - m.upAtReal;
    const oldMult = multiplier();

    run.combo += 1;
    run.bestCombo = Math.max(run.bestCombo, run.combo);
    const mult = multiplier() * (frenzyOn() ? 2 : 1);
    const quick = reaction < QUICK_MS;
    const points = TYPES[type].points * mult + (quick ? QUICK_BONUS : 0);

    run.fed += 1;
    run.types[type] += 1;
    run.reactions.push(reaction);
    track(m, "fed");
    setState(m, "fed", TIMING.fed);
    addScore(points);

    // Lifetime stats
    const s = save.stats;
    s.fed += 1;
    if (type === "king") s.kings += 1;
    if (type === "golden") s.goldens += 1;
    if (type === "ice") s.ices += 1;
    s.bestCombo = Math.max(s.bestCombo, run.combo);
    s.fastest = s.fastest === null ? reaction : Math.min(s.fastest, reaction);

    // Feedback
    Fx.popup(DOM.fx, m.button, mult > 1 ? `+${points} ×${mult}` : `+${points}`, `pop-${type}`);
    if (quick) Fx.popup(DOM.fx, m.button, "⚡ Quick!", "pop-quick");
    Fx.burst(DOM.fx, m.button, { color: TYPES[type].color, count: type === "golden" ? 16 : 9, glyph: type === "ice" ? "❄" : "★" });
    vibrate(type === "normal" ? 15 : [20, 30, 30]);

    if (type === "golden") {
      Sound.golden();
      run.frenzyUntil = run.elapsed + FRENZY_MS;
      setTip("FRENZY! Double points for 6 seconds!");
    } else if (type === "ice") {
      Sound.freeze();
      run.freezeUntil = run.elapsed + FREEZE_MS;
      setTip("Freeze! The garden slows down for 5 seconds.");
    } else if (type === "king") {
      Sound.king(run.combo);
      setTip(`King mole fed! ${points} points.`);
    } else {
      Sound.feed(run.combo);
      if (multiplier() > oldMult) setTip(`Combo ×${multiplier()}! Keep it going!`);
      else if (!quick) setTip(pick(["Nice catch!", "Yum!", "Snack delivered!", "Good feeding!", "Tasty!"]));
      else setTip(`Lightning fast: ${Math.round(reaction)} ms!`);
    }

    checkAchievements("feed", { type, reaction, lightningMs: LIGHTNING_MS });

    const target = MODES[run.mode].target;
    if (target && run.score >= target) finish("win");
  };

  const wake = (m) => {
    run.wrongTaps += 1;
    breakCombo();
    track(m, "woken");
    setState(m, "woken", TIMING.woken);
    Sound.wake();
    vibrate([60, 40, 60]);
    Fx.shake(DOM.board);
    if (run.lives !== null) {
      Fx.popup(DOM.fx, m.button, "💔", "pop-bad");
      setTip("Shh! You woke a sleepy mole. That cost a life.");
      loseLife();
    } else {
      Fx.popup(DOM.fx, m.button, `-${WAKE_PENALTY}`, "pop-bad");
      addScore(-WAKE_PENALTY);
      setTip(`Shh! Sleepy moles want to nap. -${WAKE_PENALTY}`);
    }
  };

  const missed = (m) => {
    run.misses += 1;
    breakCombo();
    track(m, "missed");
    setState(m, "missed", TIMING.missed);
    Sound.miss();
    if (run.lives !== null) {
      Fx.popup(DOM.fx, m.button, "💔", "pop-bad");
      setTip("Too slow! That mole went hungry.");
      loseLife();
    }
  };

  const napDone = (m) => {
    run.naps += 1;
    save.stats.naps += 1;
    track(m, "napped");
    setState(m, "leaving", TIMING.leaving);
    Fx.popup(DOM.fx, m.button, `+${NAP_BONUS} 💤`, "pop-nap");
    Sound.nap();
    addScore(NAP_BONUS);
  };

  const whiff = (m) => {
    run.whiffs += 1;
    Sound.whiff();
    Fx.flash(m.button, "whiffed", 220);
    breakCombo();
  };

  const loseLife = () => {
    run.lives = Math.max(0, run.lives - 1);
    Fx.shake(DOM.board);
    renderHud();
    if (run.lives === 0) finish("out");
  };

  // Tap/click/keypress on a hole
  const hit = (index) => {
    if (!isPlaying()) return;
    const m = moles[index];
    if (!m) return;
    if (m.state === "up") {
      if (m.type === "sleepy") wake(m);
      else feed(m);
    } else if (m.state === "gone") {
      whiff(m);
    }
    // Tapping a mole that is mid-animation (fed/leaving) is ignored.
  };

  // ------------------------------------------------------------ Achievements
  const checkAchievements = (on, extra = {}) => {
    const ctx = { run, stats: save.stats, ...extra };
    for (const a of ACHIEVEMENTS) {
      if (a.on !== on || save.achievements[a.id]) continue;
      if (!a.test(ctx)) continue;
      save.achievements[a.id] = Date.now();
      run.newAchievements.push(a);
      Storage.save();
      Sound.achievement();
      Fx.toast(DOM.toasts, `<b>Achievement unlocked</b>${a.name}`, { icon: a.icon });
    }
  };

  // ------------------------------------------------------------ HUD
  const setVisible = (el, on) => { el.hidden = !on; };

  const setupHud = () => {
    const mode = MODES[run.mode] || MODES.classic;
    const playing = run.status !== "demo";
    DOM.board.dataset.mode = run.mode;
    DOM.modeLabel.textContent = !playing
      ? "Garden snack time"
      : run.mode === "daily" ? `Daily Challenge #${dailyNumber()}` : mode.name;
    DOM.scoreTotal.textContent = mode.target ? ` / ${mode.target}` : "";
    setVisible(DOM.livesStat, run.lives !== null);
    DOM.timeLabel.textContent = mode.duration ? "Left" : "Time";
    DOM.board.classList.remove("frenzy", "frozen", "urgent");
    setVisible(DOM.puFrenzy, false);
    setVisible(DOM.puFreeze, false);
    setTip(playing ? "Tap hungry moles. Let sleepy ones nap!" : "Pick a mode to start feeding!");

    if (run.mode === "classic") {
      DOM.meterLabel.textContent = "Worm meter";
      DOM.meterGoal.textContent = `Reach ${mode.target} to win`;
    } else if (mode.duration) {
      DOM.meterLabel.textContent = "Time left";
      const best = run.mode === "daily" ? save.daily[Storage.today()] || 0 : save.best.timeAttack;
      DOM.meterGoal.textContent = best ? `Best: ${best}` : "Set a best score!";
    } else {
      DOM.meterLabel.textContent = "Next level";
      DOM.meterGoal.textContent = save.best.survival ? `Best: ${save.best.survival}` : "Set a best score!";
    }
    renderHud();
  };

  const renderHud = () => {
    if (!run) return;
    const mode = MODES[run.mode] || MODES.classic;
    DOM.scoreValue.textContent = run.score;

    const mult = multiplier();
    DOM.comboValue.textContent = run.combo;
    DOM.multiplier.textContent = `×${mult * (frenzyOn() ? 2 : 1)}`;
    DOM.comboStat.dataset.mult = String(Math.min(mult, MAX_MULT));
    DOM.comboStat.classList.toggle("is-hot", mult > 1 || frenzyOn());

    if (run.lives !== null && DOM.livesValue.dataset.lives !== String(run.lives)) {
      const max = mode.lives;
      DOM.livesValue.dataset.lives = String(run.lives);
      DOM.livesValue.innerHTML = Array.from({ length: max }, (_, i) =>
        `<span class="heart${i < run.lives ? "" : " is-lost"}">♥</span>`).join("");
      DOM.livesStat.setAttribute("aria-label", `Lives: ${run.lives} of ${max}`);
    }

    // Meter
    let fraction;
    if (run.mode === "classic") fraction = run.score / mode.target;
    else if (mode.duration) fraction = Math.max(0, mode.duration - run.elapsed) / mode.duration;
    else fraction = run.level >= MAX_LEVEL ? 1 : (run.moleClock % LEVEL_MS) / LEVEL_MS;
    fraction = Math.min(1, Math.max(0, fraction));
    DOM.meterFill.style.width = `${fraction * 100}%`;
    DOM.meter.setAttribute("aria-valuenow", String(Math.round(fraction * 100)));
    DOM.meter.setAttribute("aria-label", DOM.meterLabel.textContent);
    DOM.levelChip.textContent = `Level ${run.level}`;
    renderClock();
  };

  const renderClock = () => {
    const mode = MODES[run.mode] || MODES.classic;
    const ms = mode.duration ? Math.max(0, mode.duration - run.elapsed) : run.elapsed;
    DOM.timeValue.textContent = mode.duration ? Math.ceil(ms / 1000) : secs(ms);
  };

  const renderPowerups = () => {
    const f = frenzyOn();
    const z = freezeOn();
    DOM.board.classList.toggle("frenzy", f);
    DOM.board.classList.toggle("frozen", z);
    setVisible(DOM.puFrenzy, f);
    setVisible(DOM.puFreeze, z);
    if (f) DOM.puFrenzy.querySelector("b").textContent = Math.ceil((run.frenzyUntil - run.elapsed) / 1000);
    if (z) DOM.puFreeze.querySelector("b").textContent = Math.ceil((run.freezeUntil - run.elapsed) / 1000);
  };

  // ------------------------------------------------------------ Main loop
  const tick = (dt) => {
    run.elapsed += dt;
    run.moleClock += dt * (freezeOn() ? FREEZE_SCALE : 1);

    const level = levelAt(run.moleClock);
    if (level > run.level) {
      run.level = level;
      if (run.status === "playing") {
        Sound.levelUp();
        Fx.toast(DOM.toasts, `<b>Level ${level}</b>The moles are getting quicker!`, { icon: "⬆️", ms: 1800 });
      }
    }

    runSpawner();
    updateMoles();
    if (run.status !== "playing") return; // a mole event may have ended the game

    renderPowerups();
    renderHud();

    const mode = MODES[run.mode];
    if (mode.duration) {
      const left = mode.duration - run.elapsed;
      const sec = Math.ceil(left / 1000);
      DOM.board.classList.toggle("urgent", left <= 5000);
      if (left <= 5000 && sec !== run.lastTick && sec > 0) {
        run.lastTick = sec;
        Sound.tick();
      }
      if (left <= 0) finish("time");
    }
  };

  const loop = (now) => {
    if (!run || (run.status !== "playing" && run.status !== "demo")) return;
    const dt = Math.min(now - lastFrame, 100); // cap so a slow frame can't skip ahead
    lastFrame = now;
    if (run.status === "demo") {
      run.elapsed += dt;
      run.moleClock = Math.min(run.moleClock + dt, LEVEL_MS - 1); // demo stays at level 1
      runSpawner();
      updateMoles();
    } else {
      tick(dt);
    }
    rafId = requestAnimationFrame(loop);
  };

  const startLoop = () => {
    cancelAnimationFrame(rafId);
    lastFrame = performance.now();
    rafId = requestAnimationFrame(loop);
  };

  // ------------------------------------------------------------ Phones & tablets
  // Holes are sized by width in CSS. This caps them (--hole-max) so every row
  // also fits in the height left under the HUD and meter: no scrolling, on any
  // screen shape. Re-runs on rotation/resize and when the HUD changes height.
  const hudEl = document.querySelector(".hud");
  const meterCard = document.querySelector(".meter-card");
  const outerHeight = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none") return 0;
    return el.getBoundingClientRect().height + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
  };
  const fitHoles = () => {
    const boardCs = getComputedStyle(DOM.board);
    const gridCs = getComputedStyle(DOM.grid);
    const rows = parseFloat(gridCs.getPropertyValue("--rows")) || 2;
    const gap = parseFloat(gridCs.rowGap) || 0;
    const free = window.innerHeight
      - parseFloat(boardCs.paddingTop) - parseFloat(boardCs.paddingBottom)
      - outerHeight(hudEl) - outerHeight(meterCard);
    // 1.12: room for the moles' heads, which pop out above the top row
    const size = Math.max(56, Math.floor((free - gap * (rows - 1)) / rows / 1.12));
    DOM.grid.style.setProperty("--hole-max", `${size}px`);
  };
  let fitFrame = 0;
  const queueFit = () => {
    if (!fitFrame) fitFrame = requestAnimationFrame(() => { fitFrame = 0; fitHoles(); });
  };
  window.addEventListener("resize", queueFit);
  window.addEventListener("orientationchange", queueFit);
  if ("ResizeObserver" in window) {
    const watcher = new ResizeObserver(queueFit);
    watcher.observe(hudEl);
    watcher.observe(meterCard);
  }

  // Keep the screen on during a run (a phone dimming mid-game is a lost run).
  let wakeLock = null;
  let wantAwake = false;
  const keepAwake = async (on) => {
    wantAwake = on;
    if (!("wakeLock" in navigator)) return;
    try {
      if (on && !wakeLock) {
        const lock = await navigator.wakeLock.request("screen");
        if (!wantAwake) { lock.release(); return; }
        wakeLock = lock;
        lock.addEventListener("release", () => { if (wakeLock === lock) wakeLock = null; });
      } else if (!on && wakeLock) {
        const lock = wakeLock;
        wakeLock = null;
        await lock.release();
      }
    } catch { /* denied (battery saver, iframe...): the game still works */ }
  };

  // Full screen (Android & desktop; iOS Safari has no Fullscreen API for pages)
  const canFullscreen = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
  const syncFullscreen = () => { DOM.setFullscreen.checked = Boolean(document.fullscreenElement); };
  DOM.rowFullscreen.hidden = !canFullscreen;
  if (canFullscreen) {
    DOM.setFullscreen.addEventListener("change", () => {
      const req = DOM.setFullscreen.checked
        ? document.documentElement.requestFullscreen({ navigationUI: "hide" })
        : document.exitFullscreen();
      Promise.resolve(req).catch(syncFullscreen);
    });
    document.addEventListener("fullscreenchange", () => { syncFullscreen(); queueFit(); });
  }

  // ------------------------------------------------------------ Game flow
  const closeAllDialogs = () => document.querySelectorAll("dialog[open]").forEach((d) => d.close());

  const clearCountdown = () => {
    countdownTimers.forEach(clearTimeout);
    countdownTimers = [];
    DOM.countdown.className = "countdown";
    DOM.countdown.textContent = "";
  };

  const startGame = (mode) => {
    Sound.unlock();
    closeAllDialogs();
    clearCountdown();
    cancelAnimationFrame(rafId);
    DOM.fx.replaceChildren();

    run = newRun(mode, "countdown");
    delete DOM.livesValue.dataset.lives;
    clearMoles();
    setupHud();
    DOM.board.classList.add("is-live");

    const steps = ["3", "2", "1", "Go!"];
    steps.forEach((label, i) => {
      countdownTimers.push(setTimeout(() => {
        DOM.countdown.textContent = label;
        DOM.countdown.className = "countdown";
        void DOM.countdown.offsetWidth;
        DOM.countdown.className = `countdown show${label === "Go!" ? " go" : ""}`;
        if (label === "Go!") Sound.go();
        else Sound.count();
      }, i * 650));
    });
    countdownTimers.push(setTimeout(() => {
      clearCountdown();
      run.status = "playing";
      startLoop();
      keepAwake(true);
      if (document.hidden) pauseGame();
    }, steps.length * 650));
  };

  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const pauseStatus = () => {
    const mode = MODES[run.mode];
    if (run.mode === "classic") return `${run.score} of ${mode.target} points, ${secs(run.elapsed)} s in`;
    if (mode.duration) return `${plural(run.score, "point")}, ${Math.ceil((mode.duration - run.elapsed) / 1000)} s left`;
    return `${plural(run.score, "point")}, ${run.lives} ${run.lives === 1 ? "life" : "lives"} left`;
  };

  const pauseGame = () => {
    if (!isPlaying()) return;
    run.status = "paused";
    cancelAnimationFrame(rafId);
    keepAwake(false);
    DOM.pauseStatus.textContent = pauseStatus();
    DOM.pause.showModal();
  };

  const resumeGame = () => {
    if (!run || run.status !== "paused") return;
    if (DOM.pause.open) DOM.pause.close();
    run.status = "playing";
    startLoop();
    keepAwake(true);
  };

  const startDemo = () => {
    keepAwake(false);
    cancelAnimationFrame(rafId);
    clearCountdown();
    DOM.fx.replaceChildren();
    run = newRun("classic", "demo");
    clearMoles();
    setupHud();
    DOM.board.classList.remove("is-live");
    startLoop();
  };

  const showMenu = () => {
    closeAllDialogs();
    startDemo();
    renderMenu();
    DOM.menu.showModal();
  };

  const finish = (reason) => {
    if (!run || run.status !== "playing") return;
    run.status = "over";
    run.won = reason === "win";
    cancelAnimationFrame(rafId);
    keepAwake(false);
    DOM.board.classList.remove("frenzy", "frozen", "urgent", "is-live");
    moles.forEach((m) => {
      m.button.setAttribute("aria-disabled", "true");
      // A mole still up when the game ends had no fair chance: don't count it
      if (m.tracked && m.state === "up") {
        if (m.type === "sleepy") levelBucket(m.level).sleepy -= 1;
        else {
          levelBucket(m.level).targets -= 1;
          m.segment.targets -= 1;
        }
      }
    });

    // Records
    const today = Storage.today();
    let newBest = false;
    let best = null;
    let streak = Storage.currentStreak();
    save.stats.games += 1;

    if (run.mode === "classic") {
      if (run.won && (save.best.classic === null || run.elapsed < save.best.classic)) {
        save.best.classic = run.elapsed;
        newBest = true;
      }
      best = save.best.classic;
    } else if (run.mode === "daily") {
      newBest = run.score > (save.daily[today] || 0);
      streak = Storage.recordDailyPlay(run.score);
      best = save.daily[today];
    } else {
      newBest = run.score > save.best[run.mode];
      if (newBest) save.best[run.mode] = run.score;
      best = save.best[run.mode];
    }

    checkAchievements("end", { streak });
    Storage.save();

    Balance.record({
      mode: run.mode,
      reason,
      won: run.won,
      score: run.score,
      elapsed: Math.round(run.elapsed),
      level: run.level,
      fed: run.fed,
      misses: run.misses,
      wrongTaps: run.wrongTaps,
      whiffs: run.whiffs,
      naps: run.naps,
      bestCombo: run.bestCombo,
      reactions: run.reactions,
      levels: run.levels,
      tuning: {
        quickMs: QUICK_MS,
        lightningMs: LIGHTNING_MS,
        comboStep: COMBO_STEP,
        maxMult: MAX_MULT,
        classicTarget: MODES.classic.target,
      },
    });

    if (run.won || newBest) Sound.win();
    else Sound.lose();
    vibrate(run.won ? [30, 50, 30, 50, 80] : [120]);

    const result = { reason, newBest, best, streak };
    countdownTimers.push(setTimeout(() => showResults(result), 650));
  };

  // ------------------------------------------------------------ Results
  const TITLES = {
    win: "You fed the star moles!",
    time: "Time's up!",
    out: "Out of lives!",
  };

  const showResults = ({ reason, newBest, best, streak }) => {
    const mode = MODES[run.mode];
    const r = run.reactions;
    const avg = r.length ? r.reduce((a, b) => a + b, 0) / r.length : null;
    const fastest = r.length ? Math.min(...r) : null;
    const taps = run.fed + run.wrongTaps + run.whiffs;
    const accuracy = taps ? Math.round((run.fed / taps) * 100) : 0;

    DOM.resultsMode.textContent = run.mode === "daily" ? `Daily Challenge #${dailyNumber()}` : mode.name;
    DOM.resultsTitle.textContent = TITLES[reason] || "Game over";
    DOM.resultsBig.textContent = run.mode === "classic" ? `${secs(run.elapsed)} s` : `${run.score} pts`;

    if (newBest) {
      DOM.resultsBest.innerHTML = `<span class="badge-new">New best!</span>`;
    } else if (run.mode === "classic") {
      DOM.resultsBest.textContent = best !== null ? `Best time: ${secs(best)} s` : "";
    } else {
      DOM.resultsBest.textContent = `Best: ${best}`;
    }
    if (run.mode === "daily" && streak > 1) DOM.resultsBest.innerHTML += ` <span class="streak">🔥 ${streak}-day streak</span>`;

    // Daily: one coloured square per 10 seconds
    const isDaily = run.mode === "daily";
    DOM.resultsGrid.hidden = !isDaily;
    if (isDaily) {
      const tiers = run.segments.map(segmentTier);
      DOM.resultsGrid.innerHTML = `
        <div class="grid-squares" role="img" aria-label="${tiers.map((t) => TIER_WORDS[t]).join(", ")}">
          ${tiers.map((t, i) => `<span class="sq sq-${t}" style="animation-delay:${0.15 + i * 0.09}s"></span>`).join("")}
        </div>
        <p class="grid-caption">Your garden: one square per 10 seconds</p>`;
    }
    $("btn-share").textContent = isDaily ? "Share result" : "Share";

    const stats = [
      ["Moles fed", run.fed],
      ["Accuracy", `${accuracy}%`],
      ["Best combo", run.bestCombo],
      ["Fastest", fastest === null ? "–" : `${Math.round(fastest)} ms`],
    ];
    DOM.resultsStats.innerHTML = stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    const more = [
      ["Level", run.level],
      [run.misses === 1 ? "miss" : "misses", run.misses],
      [run.naps === 1 ? "nap" : "naps", run.naps],
      avg === null ? null : ["avg reaction", `${Math.round(avg)} ms`],
      run.mode === "classic" ? null : ["played", `${secs(run.elapsed)} s`],
    ].filter(Boolean);
    DOM.resultsMore.innerHTML = more
      .map(([k, v]) => (k === "Level" ? `<li>${k} <b>${v}</b></li>` : `<li><b>${v}</b> ${k}</li>`))
      .join("");

    DOM.resultsAch.innerHTML = run.newAchievements
      .map((a, i) => `<li title="${a.desc}" style="animation-delay:${0.2 + i * 0.08}s"><span aria-hidden="true">${a.icon}</span> <b>${a.name}</b><span class="visually-hidden">, unlocked: ${a.desc}</span></li>`)
      .join("");
    DOM.resultsAch.hidden = !run.newAchievements.length;

    const celebrate = run.won || newBest;
    DOM.resultsArt.hidden = !celebrate;
    DOM.results.classList.toggle("is-celebrating", celebrate);
    DOM.results.showModal();
    if (celebrate) Fx.confetti($("confetti"), 50);
    $("btn-again").focus();

    lastShare = {
      text: isDaily
        ? dailyShareText(fastest)
        : `🌟 Star Moles! · ${mode.name}\n${DOM.resultsBig.textContent} · best combo ${run.bestCombo} · ${accuracy}% accuracy`,
    };
  };

  let lastShare = null;

  // ------------------------------------------------------------ Daily share grid
  const dailyNumber = () => {
    const [y, mo, d] = Storage.today().split("-").map(Number);
    return Math.floor((Date.UTC(y, mo - 1, d) - DAILY_EPOCH) / 86400000) + 1;
  };

  // 2 = fed 80%+ of the hungry moles, 1 = 50%+, 0 = fewer; waking a sleepy mole drops a tier
  const segmentTier = (seg) => {
    if (!seg.targets) return "empty";
    const ratio = seg.fed / seg.targets;
    let tier = ratio >= 0.8 ? 2 : ratio >= 0.5 ? 1 : 0;
    if (seg.woken) tier = Math.max(0, tier - 1);
    return tier;
  };
  const TIER_EMOJI = { 2: "🟩", 1: "🟨", 0: "🟥", empty: "⬜" };
  const TIER_WORDS = { 2: "great", 1: "okay", 0: "rough", empty: "quiet" };

  const dailyShareText = (fastest) => {
    const squares = run.segments.map((seg) => TIER_EMOJI[segmentTier(seg)]).join("");
    const extras = [
      `🔥 ${run.bestCombo} combo`,
      fastest !== null ? `⚡ ${Math.round(fastest)} ms` : null,
      run.types.king ? `👑${run.types.king}` : null,
      run.types.golden ? `✨${run.types.golden}` : null,
      run.types.ice ? `❄️${run.types.ice}` : null,
      run.naps ? `💤${run.naps}` : null,
    ].filter(Boolean).join(" · ");
    const tries = Storage.triesToday();
    return [
      `🌟 Star Moles Daily #${dailyNumber()} · ${run.score.toLocaleString("en-US")} pts${tries > 1 ? ` (try ${tries})` : ""}`,
      squares,
      extras,
    ].join("\n");
  };

  const share = async () => {
    if (!lastShare) return;
    const url = /^https?:/.test(location.protocol) ? location.origin + location.pathname : "";
    const { text } = lastShare;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Star Moles!", text, url: url || undefined });
        return;
      }
      await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
      Fx.toast(DOM.toasts, "<b>Copied!</b>Paste it anywhere to share.", { icon: "📋", ms: 2200 });
    } catch (err) {
      if (err && err.name === "AbortError") return; // user closed the share sheet
      Fx.toast(DOM.toasts, "<b>Couldn't share</b>Your browser blocked it.", { icon: "⚠️", ms: 2200 });
    }
  };

  // ------------------------------------------------------------ Menu & panels
  // [text, isEmpty] for the right-hand side of a mode row
  const bestText = (mode) => {
    if (mode === "classic") return save.best.classic === null ? ["Not won yet", true] : [`Best ${secs(save.best.classic)} s`, false];
    if (mode === "daily") {
      const today = save.daily[Storage.today()];
      return today ? [`Today ${today}`, false] : ["Not played yet", true];
    }
    return save.best[mode] ? [`Best ${save.best[mode]}`, false] : ["No score yet", true];
  };

  const modeBest = (id) => {
    const [text, empty] = bestText(id);
    return `<span class="mode-best${empty ? " is-empty" : ""}">${text}</span>`;
  };

  const renderMenu = () => {
    const firstGame = save.stats.games === 0;
    const rows = ["classic", "timeAttack", "survival"].map((id) => {
      const m = MODES[id];
      const tag = firstGame && id === "classic" ? `<span class="tag">Start here</span>` : "";
      return `
      <button class="mode-card" type="button" data-mode="${id}">
        <span class="mode-icon" aria-hidden="true">${m.icon}</span>
        <span class="mode-text"><b>${m.name}${tag}</b><span>${m.desc}</span></span>
        ${modeBest(id)}
      </button>`;
    }).join("");

    const [y, mo, d] = Storage.today().split("-").map(Number);
    const month = new Date(y, mo - 1, d).toLocaleDateString(undefined, { month: "short" });
    const streak = Storage.currentStreak();
    const daily = MODES.daily;
    DOM.modeList.innerHTML = `
      <div class="mode-group">${rows}</div>
      <button class="mode-card mode-card-daily" type="button" data-mode="daily">
        <span class="date-tile" aria-hidden="true"><small>${month}</small><b>${d}</b></span>
        <span class="mode-text"><b>${daily.name} #${dailyNumber()}</b><span>${daily.desc}</span>${streak > 1 ? `<span class="streak-chip">🔥 ${streak}-day streak</span>` : ""}</span>
        ${modeBest("daily")}
      </button>`;

    // New players: point them at the rules first
    DOM.btnHowto.classList.toggle("btn-ghost", !firstGame);

    const unlocked = ACHIEVEMENTS.filter((a) => save.achievements[a.id]).length;
    DOM.achCount.textContent = `${unlocked}/${ACHIEVEMENTS.length}`;
  };

  const renderAchievements = () => {
    const ctx = { stats: save.stats, streak: Storage.currentStreak() };
    const unlocked = ACHIEVEMENTS.filter((a) => save.achievements[a.id]).length;
    const pct = Math.round((unlocked / ACHIEVEMENTS.length) * 100);
    DOM.achSummary.innerHTML = `
      <p><b>${unlocked}</b> of ${ACHIEVEMENTS.length} unlocked</p>
      <div class="bar" role="progressbar" aria-label="Achievements unlocked" aria-valuemin="0" aria-valuemax="${ACHIEVEMENTS.length}" aria-valuenow="${unlocked}"><i style="width:${pct}%"></i></div>`;

    DOM.achList.innerHTML = ACHIEVEMENTS.map((a) => {
      const got = save.achievements[a.id];
      let progress = "";
      if (!got && a.progress) {
        const [now, goal] = a.progress(ctx);
        const shown = Math.min(now, goal);
        progress = `
          <div class="bar" aria-hidden="true"><i style="width:${(shown / goal) * 100}%"></i></div>
          <span class="ach-progress">${shown.toLocaleString()} / ${goal.toLocaleString()}</span>`;
      }
      return `<li class="${got ? "is-unlocked" : ""}">
        <span class="ach-icon" aria-hidden="true">${a.icon}</span>
        <span><b>${a.name}</b><small>${a.desc}</small>${progress}</span>
        <span class="visually-hidden">${got ? "Unlocked" : "Locked"}</span>
      </li>`;
    }).join("");

    const s = save.stats;
    const rows = [
      ["Games played", s.games],
      ["Moles fed", s.fed],
      ["King moles", s.kings],
      ["Golden moles", s.goldens],
      ["Naps allowed", s.naps],
      ["Best combo", s.bestCombo],
      ["Fastest feed", s.fastest === null ? "–" : `${Math.round(s.fastest)} ms`],
    ];
    DOM.lifetime.innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  };

  // ------------------------------------------------------------ Balance Lab (hidden; open with ?lab)
  const ms = (v) => (v === null || v === undefined ? "–" : `${Math.round(v)} ms`);
  const percent = (v) => (v === null || v === undefined ? "–" : `${Math.round(v * 100)}%`);

  const renderLab = () => {
    const r = Balance.report();
    const cards = [
      ["Games logged", r.games],
      ["Feeds measured", r.feeds],
      ["Median reaction", ms(r.reaction.median)],
      ["Middle 50%", r.reaction.p25 === null ? "–" : `${Math.round(r.reaction.p25)}–${Math.round(r.reaction.p75)} ms`],
      [`Quick (< ${r.quickMs} ms)`, percent(r.quickRate)],
      [`Lightning (< ${r.lightningMs} ms)`, percent(r.lightningRate)],
      ["Sleepy moles woken", percent(r.wakeRate)],
      ["Avg best combo", r.avgBestCombo === null ? "–" : r.avgBestCombo.toFixed(1)],
      ["Classic median win", r.classic.medianTime === null ? "–" : `${secs(r.classic.medianTime)} s`],
      ["60 s modes avg", r.timed.avg === null ? "–" : Math.round(r.timed.avg)],
    ];
    const rows = r.levels.length
      ? r.levels.map((l) => `<tr><td>${l.level}</td><td>${l.targets}</td><td>${percent(l.missRate)}</td><td>${l.sleepy}</td><td>${percent(l.wakeRate)}</td></tr>`).join("")
      : `<tr><td colspan="5">No games logged yet. Play a few rounds first.</td></tr>`;
    DOM.labBody.innerHTML = `
      <dl class="lifetime lab-cards">${cards.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
      <h3 class="lab-heading">Difficulty by level</h3>
      <div class="lab-table-wrap"><table class="lab-table">
        <thead><tr><th>Level</th><th>Hungry</th><th>Missed</th><th>Sleepy</th><th>Woken</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <h3 class="lab-heading">Suggestions</h3>
      <ul class="lab-tips">${r.tips.map((t) => `<li>${t}</li>`).join("") || "<li>Nothing to suggest yet.</li>"}</ul>`;
  };

  const labEnabled = new URLSearchParams(location.search).has("lab") || location.hash === "#lab";
  $("btn-lab").hidden = !labEnabled;

  $("btn-lab-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(Balance.exportJSON());
      Fx.toast(DOM.toasts, "<b>Copied</b>Balance data is on your clipboard.", { icon: "📋", ms: 2200 });
    } catch {
      Fx.toast(DOM.toasts, "<b>Couldn't copy</b>Use Download instead.", { icon: "⚠️", ms: 2200 });
    }
  });
  $("btn-lab-download").addEventListener("click", () => {
    const blob = new Blob([Balance.exportJSON()], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `star-moles-balance-${Storage.today()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  $("btn-lab-clear").addEventListener("click", () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm("Clear the balance log? Best scores and achievements are not affected.")) return;
    Balance.clear();
    renderLab();
  });

  // ------------------------------------------------------------ Settings
  const autoKeyHints = window.matchMedia("(hover: hover) and (pointer: fine)");

  const applySettings = () => {
    Sound.setEnabled(save.settings.sound);
    DOM.btnSound.setAttribute("aria-pressed", String(save.settings.sound));
    DOM.btnSound.setAttribute("aria-label", save.settings.sound ? "Sound on" : "Sound off");
    const showKeys = save.settings.keyHints === null ? autoKeyHints.matches : save.settings.keyHints;
    DOM.board.classList.toggle("show-keys", showKeys);
    DOM.setSound.checked = save.settings.sound;
    DOM.setHaptics.checked = save.settings.haptics;
    DOM.setKeys.checked = showKeys;
  };

  const toggleSound = () => {
    save.settings.sound = !save.settings.sound;
    Storage.save();
    applySettings();
    if (save.settings.sound) Sound.click();
  };

  // ------------------------------------------------------------ Input
  DOM.grid.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const hole = event.target.closest(".hole");
    if (!hole) return;
    Sound.unlock();
    hit(Number(hole.dataset.index));
  });

  // Keyboard activation of a focused hole (Enter/Space) arrives as a click with detail 0.
  // Mouse/touch clicks are already handled on pointerdown, so they're ignored here.
  DOM.grid.addEventListener("click", (event) => {
    if (event.detail !== 0) return;
    const hole = event.target.closest(".hole");
    if (hole) hit(Number(hole.dataset.index));
  });

  DOM.board.addEventListener("contextmenu", (event) => event.preventDefault());

  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();

    if (key === "m" && !event.repeat) {
      toggleSound();
      return;
    }
    if (key === "p" && DOM.pause.open) {
      resumeGame();
      return;
    }
    if (document.querySelector("dialog[open]")) return; // dialogs handle their own keys

    if (key === "p" || key === "escape") {
      event.preventDefault();
      pauseGame();
      return;
    }

    let index = KEYS.indexOf(key);
    if (index === -1) index = DIGITS.indexOf(key);
    if (index === -1 || event.repeat) return;
    event.preventDefault();
    Fx.flash(moles[index].button, "pressed", 120);
    hit(index);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseGame();
  });
  window.addEventListener("pagehide", () => Storage.save());

  // HUD buttons
  DOM.btnSound.addEventListener("click", toggleSound);
  DOM.btnPause.addEventListener("click", pauseGame);

  // Menu
  DOM.modeList.addEventListener("click", (event) => {
    const card = event.target.closest(".mode-card");
    if (card) startGame(card.dataset.mode);
  });

  document.addEventListener("click", (event) => {
    const opener = event.target.closest("[data-open]");
    if (opener) {
      Sound.unlock();
      const dlg = $(opener.dataset.open);
      if (dlg.id === "achievements") renderAchievements();
      if (dlg.id === "lab") renderLab();
      dlg.showModal();
      return;
    }
    const closer = event.target.closest("[data-close]");
    if (closer) closer.closest("dialog").close();
  });

  // Escape handling: menu and results can't be dismissed, pause resumes
  DOM.menu.addEventListener("cancel", (e) => e.preventDefault());
  DOM.results.addEventListener("cancel", (e) => {
    e.preventDefault();
    showMenu();
  });
  DOM.pause.addEventListener("cancel", (e) => {
    e.preventDefault();
    resumeGame();
  });

  // Pause panel
  $("btn-resume").addEventListener("click", resumeGame);
  $("btn-restart").addEventListener("click", () => startGame(run.mode));
  $("btn-quit").addEventListener("click", showMenu);

  // Results panel
  $("btn-again").addEventListener("click", () => startGame(run.mode));
  $("btn-menu").addEventListener("click", showMenu);
  $("btn-share").addEventListener("click", share);

  // Settings panel
  DOM.setSound.addEventListener("change", () => {
    save.settings.sound = DOM.setSound.checked;
    Storage.save();
    applySettings();
  });
  DOM.setHaptics.addEventListener("change", () => {
    save.settings.haptics = DOM.setHaptics.checked;
    Storage.save();
    if (save.settings.haptics) vibrate(30);
  });
  DOM.setKeys.addEventListener("change", () => {
    save.settings.keyHints = DOM.setKeys.checked;
    Storage.save();
    applySettings();
  });
  $("btn-reset").addEventListener("click", () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm("Reset all best scores, stats and achievements? Settings are kept.")) return;
    Storage.reset();
    renderMenu();
    Fx.toast(DOM.toasts, "<b>Progress reset</b>A fresh garden awaits.", { icon: "🧹", ms: 2200 });
  });

  // ------------------------------------------------------------ Boot
  const preload = () => {
    Object.values(TYPES).forEach(({ sprite }) => {
      ["hungry", "fed", "sad", "leaving"].forEach((state) => {
        new Image().src = `./assets/img/${sprite}-${state}.webp`;
      });
    });
    new Image().src = "./assets/img/win.webp";
  };

  applySettings();
  fitHoles();
  showMenu();
  if (document.readyState === "complete") preload();
  else window.addEventListener("load", preload, { once: true });

  // Offline support (only works when served over http/https)
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => { /* offline mode unavailable */ });
    });
  }

  // Handy for debugging in the console
  window.StarMoles.debug = { get run() { return run; }, MODES, TYPES, startGame, finish, dailyNumber };
})();
