(() => {
  "use strict";
  const frames = document.querySelectorAll("[data-kge-lift]");
  const root = document.documentElement;
  if (!frames.length || root.hasAttribute("data-kge-lift-runtime") ||
      !("IntersectionObserver" in window)) return;
  root.setAttribute("data-kge-lift-runtime", "");

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const allowed = () => !reduced.matches || root.hasAttribute("data-kge-demo");
  const visible = new Set();
  const states = new Map();
  let pending = 0;

  function prepare(state) {
    if (state.scene) return;
    const template = state.frame.querySelector("template[data-lift-template]");
    const scene = document.importNode(template.content.firstElementChild, true);
    const images = Array.from(scene.querySelectorAll("image[href], image[*|href]"));
    state.scene = scene;
    // Listen before insertion, including for images served from cache. A failed
    // plate or cutout leaves the original photo visible through the whole scroll.
    let remaining = images.length;
    for (const image of images) {
      image.addEventListener("load", () => {
        if (--remaining === 0) {
          state.loaded = true;
          schedule();
        }
      }, { once: true });
    }
    state.frame.append(scene);
  }

  function draw() {
    pending = 0;
    if (!allowed() || document.hidden) return;
    const viewport = window.innerHeight;
    const y = window.scrollY;
    for (const state of visible) {
      const box = state.frame.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= viewport || !box.height) continue;
      prepare(state);
      if (!state.loaded) continue;
      // The middle of the stroke passes through the middle of the viewport.
      // Heroes present on arrival get a full visible stroke from scrollY = 0.
      const pageTop = y + box.top;
      const start = Math.max(0, pageTop - (viewport * 0.80 - box.height * 0.30));
      const minStroke = Math.max(100, Math.min(box.height * 0.72, viewport * 0.32));
      const end = Math.max(start + minStroke, pageTop - (viewport * 0.20 - box.height * 0.35));
      const value = Math.max(0, Math.min(1, (y - start) / (end - start))).toFixed(4);
      if (state.painted !== value) {
        state.scene.style.setProperty("--lift-front", value);
        state.scene.style.setProperty("--lift-rear", value);
        state.painted = value;
      }
      if (!state.frame.hasAttribute("data-lift-ready")) state.frame.setAttribute("data-lift-ready", "");
    }
  }

  function schedule() {
    if (!pending && visible.size && allowed() && !document.hidden) pending = requestAnimationFrame(draw);
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const state = states.get(entry.target);
      if (entry.isIntersecting) {
        visible.add(state);
      } else {
        visible.delete(state);
      }
    }
    schedule();
  });
  for (const frame of frames) {
    states.set(frame, { frame, scene: null, loaded: false, painted: null });
    observer.observe(frame);
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", schedule);
})();
