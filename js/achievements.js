/* Star Moles! — achievement definitions.
   `on` says when the check runs:
     "feed" — after every fed mole   ctx: { run, stats, type, reaction, lightningMs }
     "end"  — when a game finishes   ctx: { run, stats, streak }
   `progress` (optional) returns [current, goal] for the achievements panel. */
(() => {
  const NS = (window.StarMoles = window.StarMoles || {});

  const ACHIEVEMENTS = [
    { id: "first-snack", icon: "🪱", name: "First Snack", desc: "Feed your first mole.",
      on: "feed", test: () => true },
    { id: "royal-treat", icon: "👑", name: "Royal Treat", desc: "Feed a King mole.",
      on: "feed", test: ({ type }) => type === "king" },
    { id: "midas", icon: "✨", name: "Midas Touch", desc: "Feed a Golden mole.",
      on: "feed", test: ({ type }) => type === "golden" },
    { id: "brain-freeze", icon: "❄️", name: "Brain Freeze", desc: "Feed an Ice mole.",
      on: "feed", test: ({ type }) => type === "ice" },
    { id: "on-a-roll", icon: "🔥", name: "On a Roll", desc: "Reach a 10 combo.",
      on: "feed", test: ({ run }) => run.combo >= 10, progress: ({ stats }) => [stats.bestCombo, 10] },
    { id: "unstoppable", icon: "🚀", name: "Unstoppable", desc: "Reach a 30 combo.",
      on: "feed", test: ({ run }) => run.combo >= 30, progress: ({ stats }) => [stats.bestCombo, 30] },
    { id: "lightning", icon: "⚡", name: "Lightning Paws", desc: "Feed a mole within 0.3 s of it appearing.",
      on: "feed", test: ({ reaction, lightningMs }) => reaction < lightningMs },
    { id: "whisperer", icon: "🐾", name: "Mole Whisperer", desc: "Feed 500 moles in total.",
      on: "feed", test: ({ stats }) => stats.fed >= 500, progress: ({ stats }) => [stats.fed, 500] },
    { id: "lullaby", icon: "💤", name: "Lullaby", desc: "Let 8 sleepy moles nap in one game.",
      on: "end", test: ({ run }) => run.naps >= 8 },
    { id: "flawless", icon: "💎", name: "Flawless", desc: "Win Classic with no misses or wrong taps.",
      on: "end", test: ({ run }) => run.mode === "classic" && run.won && run.misses + run.wrongTaps + run.whiffs === 0 },
    { id: "speedy", icon: "⏱️", name: "Speed Snacker", desc: "Win Classic in under 40 seconds.",
      on: "end", test: ({ run }) => run.mode === "classic" && run.won && run.elapsed < 40000 },
    { id: "feast", icon: "🍽️", name: "Feeding Frenzy", desc: "Score 1,000 in a 60-second mode.",
      on: "end", test: ({ run }) => (run.mode === "timeAttack" || run.mode === "daily") && run.score >= 1000 },
    { id: "survivor", icon: "❤️", name: "Survivor", desc: "Reach level 7 in Survival.",
      on: "end", test: ({ run }) => run.mode === "survival" && run.level >= 7 },
    { id: "daily-digger", icon: "📅", name: "Daily Digger", desc: "Finish a Daily Challenge.",
      on: "end", test: ({ run }) => run.mode === "daily" },
    { id: "regular", icon: "🌞", name: "Regular Visitor", desc: "Play the Daily Challenge 3 days in a row.",
      on: "end", test: ({ run, streak }) => run.mode === "daily" && streak >= 3, progress: ({ streak }) => [streak, 3] },
  ];

  NS.ACHIEVEMENTS = ACHIEVEMENTS;
})();
