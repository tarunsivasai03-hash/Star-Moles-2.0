/* Star Moles! — visual effects: floating score text, particle bursts,
   board shake, confetti and toast notifications. All effects are plain
   DOM elements animated by CSS and removed when their animation ends. */
(() => {
  const NS = (window.StarMoles = window.StarMoles || {});

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const removeOnEnd = (el, fallbackMs = 1500) => {
    const done = () => el.remove();
    el.addEventListener("animationend", done, { once: true });
    setTimeout(done, fallbackMs); // in case animations are disabled
  };

  // Centre of `target` in the coordinate space of `layer`
  const centerIn = (layer, target) => {
    const l = layer.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    return { x: t.left - l.left + t.width / 2, y: t.top - l.top + t.height * 0.3 };
  };

  const Fx = {
    get reducedMotion() { return reducedMotion.matches; },

    // Floating "+20 ×2" text above a hole
    popup(layer, target, text, variant = "") {
      const { x, y } = centerIn(layer, target);
      const el = document.createElement("span");
      el.className = `fx-popup ${variant}`;
      el.textContent = text;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      layer.append(el);
      removeOnEnd(el);
    },

    // Burst of little stars from a hole
    burst(layer, target, { color = "#ffe29a", count = 9, glyph = "★" } = {}) {
      if (reducedMotion.matches) return;
      const { x, y } = centerIn(layer, target);
      for (let i = 0; i < count; i++) {
        const el = document.createElement("span");
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const dist = 40 + Math.random() * 45;
        el.className = "fx-particle";
        el.textContent = glyph;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        el.style.color = color;
        el.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
        el.style.setProperty("--dy", `${Math.sin(angle) * dist - 20}px`);
        el.style.setProperty("--rot", `${Math.random() * 360 - 180}deg`);
        el.style.fontSize = `${10 + Math.random() * 10}px`;
        layer.append(el);
        removeOnEnd(el);
      }
    },

    shake(el) {
      if (reducedMotion.matches) return;
      el.classList.remove("shake");
      void el.offsetWidth;
      el.classList.add("shake");
    },

    // Short-lived class toggle, e.g. a hole "pressed" flash
    flash(el, className, ms = 160) {
      el.classList.add(className);
      setTimeout(() => el.classList.remove(className), ms);
    },

    // Falling confetti inside a container (results screen)
    confetti(container, count = 40) {
      if (reducedMotion.matches) return;
      const colors = ["#ffe29a", "#ea8734", "#8fd16a", "#6cc6f0", "#ff6f7d", "#fff8c8"];
      for (let i = 0; i < count; i++) {
        const el = document.createElement("span");
        el.className = "fx-confetti";
        el.style.left = `${Math.random() * 100}%`;
        el.style.background = colors[i % colors.length];
        el.style.animationDelay = `${Math.random() * 0.6}s`;
        el.style.animationDuration = `${1.6 + Math.random() * 1.4}s`;
        el.style.setProperty("--drift", `${Math.random() * 120 - 60}px`);
        el.style.setProperty("--spin", `${Math.random() * 720 - 360}deg`);
        container.append(el);
        removeOnEnd(el, 4000);
      }
    },

    // `html` must be trusted markup written by the game, never user input.
    toast(container, html, { icon = "🏆", ms = 3200 } = {}) {
      const el = document.createElement("div");
      el.className = "toast";
      el.innerHTML = `<span class="toast-icon" aria-hidden="true">${icon}</span><span class="toast-body">${html}</span>`;
      container.append(el);
      // Re-open the popover so it sits above any dialog that opened since
      if (container.showPopover) {
        try {
          if (container.matches(":popover-open")) container.hidePopover();
          container.showPopover();
        } catch { /* popover unsupported: falls back to a fixed element */ }
      }
      setTimeout(() => {
        el.classList.add("toast-out");
        const done = () => {
          el.remove();
          if (!container.childElementCount && container.hidePopover) {
            try { container.hidePopover(); } catch { /* ignore */ }
          }
        };
        el.addEventListener("animationend", done, { once: true });
        setTimeout(done, 600);
      }, ms);
    },
  };

  NS.Fx = Fx;
})();
