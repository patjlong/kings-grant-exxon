(() => {
  "use strict";
  const frames = document.querySelectorAll("[data-kge-lift]");
  const root = document.documentElement;
  if (!frames.length || root.hasAttribute("data-kge-lift-runtime") ||
      !("IntersectionObserver" in window)) return;
  root.setAttribute("data-kge-lift-runtime", "");

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const allowed = () => !reduced.matches || root.hasAttribute("data-kge-demo");
  const nearby = new Set();
  const states = new Map();
  let pending = 0;

  function prepare(state) {
    const url = state.photo.currentSrc;
    if (!url || !state.photo.complete || !state.photo.naturalWidth) return;
    if (state.scene) {
      if (state.source.getAttribute("href") !== url) state.source.setAttribute("href", url);
      return;
    }
    const template = state.frame.querySelector("template[data-lift-template]");
    const scene = document.importNode(template.content.firstElementChild, true);
    // Keep the photo's actual responsive pixels, including on high-density displays.
    state.source = scene.querySelector("#kgl-photo");
    state.source.setAttribute("href", url);
    // Map the whole raster into scene coordinates, then back onto the IMG box.
    // The IMG already supplies its intrinsic aspect ratio. An extra contain or
    // cover fit here would crop or inset the 1800x1012 rendition by a fraction.
    state.source.setAttribute("preserveAspectRatio", "none");
    scene.setAttribute("preserveAspectRatio", "none");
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
    for (const state of nearby) {
      const box = state.frame.getBoundingClientRect();
      if (!box.height) continue;
      prepare(state);
      if (!state.loaded) continue;
      // The middle of the stroke passes through the middle of the viewport.
      // Heroes present on arrival get a full visible stroke from scrollY = 0.
      const pageTop = y + box.top;
      const start = Math.max(0, pageTop - (viewport * 0.80 - box.height * 0.30));
      const minStroke = Math.max(100, Math.min(box.height * 0.72, viewport * 0.32));
      const end = Math.max(start + minStroke, pageTop - (viewport * 0.20 - box.height * 0.35));
      // If the still is already on screen when its layers finish loading, keep
      // that exact pose until the visitor scrolls. A later pass uses the full stroke.
      const onScreen = box.bottom > 0 && box.top < viewport;
      if (!onScreen) state.entryY = 0;
      else if (state.painted === null) state.entryY = y;
      else state.entryY = Math.min(state.entryY, y);
      const activeStart = Math.max(start, state.entryY);
      const value = Math.max(0, Math.min(1, (y - activeStart) / (end - start))).toFixed(4);
      if (state.painted !== value) {
        state.scene.style.setProperty("--lift-front", value);
        state.scene.style.setProperty("--lift-rear", value);
        state.frame.dataset.liftReady = Number(value) ? "moving" : "rest";
        state.painted = value;
      }
    }
  }

  function schedule() {
    if (!pending && nearby.size && allowed() && !document.hidden) pending = requestAnimationFrame(draw);
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const state = states.get(entry.target);
      if (entry.isIntersecting) {
        nearby.add(state);
      } else {
        nearby.delete(state);
        state.entryY = 0;
      }
    }
    schedule();
  }, { rootMargin: "500px 0px" });
  for (const frame of frames) {
    const photo = frame.querySelector("img");
    photo.addEventListener("load", schedule);
    states.set(frame, { frame, photo, scene: null, loaded: false, painted: null, entryY: 0 });
    observer.observe(frame);
  }
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", schedule);
})();
