/* Star Moles! — save data (settings, best scores, stats, achievements).
   Everything lives in one localStorage entry. If storage is unavailable
   (private mode, blocked cookies) the game still works; progress just isn't kept. */
(() => {
  const NS = (window.StarMoles = window.StarMoles || {});
  const KEY = "starMoles.save.v1";

  const defaults = () => ({
    settings: {
      sound: true,
      haptics: true,
      // null = automatic: show key hints only on devices with a mouse/trackpad
      keyHints: null,
    },
    best: {
      classic: null,   // fastest time in ms (lower is better)
      timeAttack: 0,   // highest score
      survival: 0,     // highest score
    },
    daily: {},          // { "2026-12-05": bestScore }
    dailyTries: {},     // { "2026-12-05": finishedAttempts }
    streak: { last: null, count: 0 },
    stats: {
      games: 0,
      fed: 0,
      kings: 0,
      goldens: 0,
      ices: 0,
      naps: 0,
      bestCombo: 0,
      fastest: null,    // fastest reaction in ms
    },
    achievements: {},   // { id: unlockedAtTimestamp }
  });

  // Merge saved data over defaults so new fields appear after updates.
  const merge = (base, saved) => {
    if (!saved || typeof saved !== "object") return base;
    for (const key of Object.keys(base)) {
      const b = base[key];
      const s = saved[key];
      if (s === undefined) continue;
      base[key] = b && typeof b === "object" && !Array.isArray(b) && Object.keys(b).length
        ? merge(b, s)
        : s;
    }
    return base;
  };

  const read = () => {
    try {
      return merge(defaults(), JSON.parse(localStorage.getItem(KEY)));
    } catch {
      return defaults();
    }
  };

  const data = read();

  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* storage full or blocked: ignore */
    }
  };

  const reset = () => {
    const fresh = defaults();
    fresh.settings = data.settings; // keep the player's settings
    Object.assign(data, fresh);
    save();
  };

  // Local calendar date, e.g. "2026-12-05"
  const today = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  const yesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return today(d);
  };

  // Call when a daily challenge finishes; returns the current streak.
  const recordDailyPlay = (score) => {
    const day = today();
    data.daily[day] = Math.max(data.daily[day] || 0, score);
    data.dailyTries[day] = (data.dailyTries[day] || 0) + 1;
    if (data.streak.last !== day) {
      data.streak.count = data.streak.last === yesterday() ? data.streak.count + 1 : 1;
      data.streak.last = day;
    }
    // Keep only the last 60 days of daily scores
    const days = Object.keys(data.daily).sort();
    days.slice(0, Math.max(0, days.length - 60)).forEach((k) => {
      delete data.daily[k];
      delete data.dailyTries[k];
    });
    save();
    return data.streak.count;
  };

  // Streak still alive if last played today or yesterday
  const currentStreak = () =>
    data.streak.last === today() || data.streak.last === yesterday() ? data.streak.count : 0;

  const triesToday = () => data.dailyTries[today()] || 0;

  NS.Storage = { data, save, reset, today, recordDailyPlay, currentStreak, triesToday };
})();
