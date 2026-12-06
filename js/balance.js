/* Star Moles! — local balance log.
 *
 * Every finished game is summarised (reaction times, misses per level, etc.)
 * and kept in this browser only — nothing is ever sent anywhere. The hidden
 * Balance Lab panel (open the game with ?lab) and the console helper
 * `StarMoles.Balance.report()` turn the log into tuning suggestions.
 */
(() => {
  const NS = (window.StarMoles = window.StarMoles || {});
  const KEY = "starMoles.balance.v1";
  const MAX_GAMES = 60;
  const MAX_REACTIONS_PER_GAME = 300;
  // Faster than this isn't a reaction to the mole appearing (a lucky pre-tap
  // or an automated test), so the report leaves it out.
  const MIN_HUMAN_MS = 100;

  const load = () => {
    try {
      const list = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  };

  let entries = load();

  const persist = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(entries));
    } catch {
      /* storage full or blocked: keep the log in memory only */
    }
  };

  const record = (summary) => {
    entries.push({
      v: 1,
      at: Date.now(),
      ...summary,
      reactions: (summary.reactions || []).slice(0, MAX_REACTIONS_PER_GAME).map(Math.round),
    });
    if (entries.length > MAX_GAMES) entries = entries.slice(-MAX_GAMES);
    persist();
  };

  const clear = () => {
    entries = [];
    persist();
  };

  // ---------------------------------------------------------------- stats helpers
  const percentile = (sorted, p) => {
    if (!sorted.length) return null;
    const i = Math.min(sorted.length - 1, Math.max(0, Math.round((p / 100) * (sorted.length - 1))));
    return sorted[i];
  };
  const median = (list) => percentile([...list].sort((a, b) => a - b), 50);
  const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  const round25 = (ms) => Math.max(150, Math.round(ms / 25) * 25);
  const pct = (x) => `${Math.round(x * 100)}%`;

  // ---------------------------------------------------------------- report
  const report = () => {
    const games = entries;
    const tuning = games.length ? games[games.length - 1].tuning || {} : {};
    const quickMs = tuning.quickMs ?? 400;
    const lightningMs = tuning.lightningMs ?? 300;
    const comboStep = tuning.comboStep ?? 5;
    const classicTarget = tuning.classicTarget ?? 150;

    const allReactions = games.flatMap((g) => g.reactions || []);
    const reactions = allReactions.filter((r) => r >= MIN_HUMAN_MS).sort((a, b) => a - b);
    const anticipated = allReactions.length - reactions.length;
    const quickRate = reactions.length ? reactions.filter((r) => r < quickMs).length / reactions.length : null;
    const lightningRate = reactions.length ? reactions.filter((r) => r < lightningMs).length / reactions.length : null;

    // Per-level totals
    const levels = {};
    for (const g of games) {
      for (const [lv, c] of Object.entries(g.levels || {})) {
        const t = (levels[lv] ||= { targets: 0, fed: 0, missed: 0, sleepy: 0, woken: 0 });
        t.targets += c.targets || 0;
        t.fed += c.fed || 0;
        t.missed += c.missed || 0;
        t.sleepy += c.sleepy || 0;
        t.woken += c.woken || 0;
      }
    }
    const levelRows = Object.entries(levels)
      .map(([lv, t]) => ({
        level: Number(lv),
        targets: t.targets,
        missRate: t.targets ? t.missed / t.targets : null,
        sleepy: t.sleepy,
        wakeRate: t.sleepy ? t.woken / t.sleepy : null,
      }))
      .sort((a, b) => a.level - b.level);

    const totalSleepy = levelRows.reduce((a, r) => a + r.sleepy, 0);
    const totalWoken = Object.values(levels).reduce((a, t) => a + t.woken, 0);
    const wakeRate = totalSleepy ? totalWoken / totalSleepy : null;

    const byMode = (mode) => games.filter((g) => g.mode === mode);
    const classicWins = byMode("classic").filter((g) => g.won).map((g) => g.elapsed);
    const timedScores = [...byMode("timeAttack"), ...byMode("daily")].map((g) => g.score);
    const survivalScores = byMode("survival").map((g) => g.score);
    const bestCombos = games.map((g) => g.bestCombo || 0);

    // ------------------------------------------------------------ suggestions
    const tips = [];
    if (games.length < 3 || reactions.length < 30) {
      tips.push(`Play a few more games for reliable numbers (${games.length} games, ${reactions.length} feeds logged so far).`);
    }
    if (anticipated) {
      tips.push(`${anticipated} feed${anticipated === 1 ? "" : "s"} faster than ${MIN_HUMAN_MS} ms were left out as pre-taps, not real reactions.`);
    }
    if (quickRate !== null && reactions.length >= 30) {
      const p25 = percentile(reactions, 25);
      if (quickRate < 0.15 || quickRate > 0.45) {
        tips.push(`Quick bonus is earned on ${pct(quickRate)} of feeds (aim for 20–35%). Try QUICK_MS ≈ ${round25(p25)} in js/game.js.`);
      } else {
        tips.push(`Quick bonus rate looks healthy (${pct(quickRate)} of feeds).`);
      }
      const p5 = percentile(reactions, 5);
      if (lightningRate < 0.02 || lightningRate > 0.12) {
        tips.push(`"Lightning Paws" (< ${lightningMs} ms) happens on ${pct(lightningRate)} of feeds (aim for ~5%). Try LIGHTNING_MS ≈ ${round25(p5)} in js/game.js.`);
      }
    }
    const hardLevel = levelRows.find((r) => r.targets >= 8 && r.missRate > 0.35);
    if (hardLevel) {
      tips.push(`Level ${hardLevel.level}: ${pct(hardLevel.missRate)} of hungry moles are missed. The difficulty ramp may be too steep there (see upTime / spawnGap in js/game.js).`);
    }
    const l1 = levels[1];
    if (l1 && l1.targets >= 10 && l1.missed / l1.targets > 0.2) {
      tips.push(`Level 1 misses ${pct(l1.missed / l1.targets)} of moles; the warm-up may be too fast for new players.`);
    }
    const deepRows = levelRows.filter((r) => r.level >= 5 && r.targets >= 8);
    if (deepRows.length && deepRows.every((r) => r.missRate < 0.05)) {
      tips.push("Even level 5+ moles are rarely missed: the game could get harder faster.");
    }
    if (classicWins.length >= 3) {
      const med = median(classicWins) / 1000;
      if (med < 40 || med > 90) {
        const suggested = Math.max(50, Math.round((classicTarget * (60 / med)) / 50) * 50);
        tips.push(`Classic wins take a median of ${med.toFixed(1)} s (aim for 45–75 s). Try a target of about ${suggested} points.`);
      } else {
        tips.push(`Classic length looks good (median win ${med.toFixed(1)} s).`);
      }
    }
    if (wakeRate !== null && totalSleepy >= 10) {
      if (wakeRate > 0.3) tips.push(`Players wake ${pct(wakeRate)} of sleepy moles; they may be too hard to tell apart.`);
      else if (wakeRate < 0.03) tips.push(`Only ${pct(wakeRate)} of sleepy moles get woken; they could be a sneakier trap.`);
    }
    if (bestCombos.length >= 3 && avg(bestCombos) < comboStep) {
      tips.push(`Average best combo is ${avg(bestCombos).toFixed(1)}, so most games never reach ×2. Consider COMBO_STEP = ${Math.max(3, Math.round(avg(bestCombos)))}.`);
    }

    return {
      games: games.length,
      feeds: reactions.length,
      anticipated,
      reaction: {
        p10: percentile(reactions, 10),
        p25: percentile(reactions, 25),
        median: percentile(reactions, 50),
        p75: percentile(reactions, 75),
        p90: percentile(reactions, 90),
      },
      quickMs,
      lightningMs,
      quickRate,
      lightningRate,
      wakeRate,
      avgBestCombo: avg(bestCombos),
      classic: { wins: classicWins.length, medianTime: classicWins.length ? median(classicWins) : null },
      timed: { games: timedScores.length, avg: avg(timedScores), best: timedScores.length ? Math.max(...timedScores) : null },
      survival: { games: survivalScores.length, avg: avg(survivalScores), best: survivalScores.length ? Math.max(...survivalScores) : null },
      levels: levelRows,
      tips,
    };
  };

  const exportJSON = () => JSON.stringify({ exportedAt: new Date().toISOString(), games: entries }, null, 2);

  NS.Balance = {
    record,
    clear,
    report,
    exportJSON,
    get entries() { return entries.slice(); },
  };
})();
