(() => {
  const ticker = document.querySelector(".home-reviews");
  if (ticker?.dataset.rotation !== "on" || !Element.prototype.animate) return;

  const tools = ticker.querySelector(".home-reviews-tools");
  const button = tools.querySelector("button");
  const laneElements = [...ticker.querySelectorAll(".home-reviews-lane")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const canHover = matchMedia("(any-hover: hover)");
  const speeds = [24, 21];
  const startPhases = [.018, .64];
  let reading = false;
  let motionRequested = false;

  function createLane(lane, index) {
    const track = lane.firstElementChild;
    const group = track.firstElementChild;
    const reverse = index % 2 === 1;
    let copies = [];
    let animation;
    let distance = 0;
    let duration = 0;
    let viewportWidth = 0;
    let phase = startPhases[index];
    let hovering = false;
    let touchPointer;
    let inView = !("IntersectionObserver" in window);

    function updatePlayback() {
      if (!animation) return;
      const paused = hovering || touchPointer !== undefined || !inView || document.hidden
        || (lane.contains(document.activeElement) && document.activeElement.matches(":focus-visible"));
      if (paused && animation.playState !== "paused") animation.pause();
      if (!paused && animation.playState !== "running") animation.play();
    }

    function stop() {
      if (!animation) return;
      phase = ((animation.currentTime ?? 0) % duration) / duration;
      animation.cancel();
      animation = undefined;
      copies.forEach((copy) => copy.remove());
      copies = [];
    }

    function revealFocusedCard(link) {
      if (!animation || !group.contains(link)) return;
      if (!link.matches(".home-review")) return;

      const frame = lane.getBoundingClientRect();
      const bounds = link.getBoundingClientRect();
      const gutter = Math.min(12, (frame.width - bounds.width) / 2);
      if (bounds.left >= frame.left + gutter && bounds.right <= frame.right - gutter) return;

      const offset = link.offsetLeft - group.offsetLeft;
      const shift = Math.max(0, Math.min(distance, offset - gutter));
      const progress = reverse ? 1 - shift / distance : shift / distance;
      // The end of an infinite iteration and the start of the next have the
      // same painted sequence, but keyboard focus belongs to the original group.
      animation.currentTime = Math.min(duration - .01, progress * duration);
    }

    function layout() {
      if (!ticker.hasAttribute("data-moving")) return;
      const width = lane.getBoundingClientRect().width;
      const loop = group.getBoundingClientRect().width;
      if (!width || !loop || (animation && loop === distance && width === viewportWidth)) return;

      stop();
      viewportWidth = width;
      distance = loop;
      duration = distance / speeds[index] * 1000;
      // The original can move an entire group past the edge. Repeat enough of
      // the identical group to fill the widest visible span at that position.
      for (let i = 0; i < Math.ceil(viewportWidth / distance); i += 1) {
        const copy = group.cloneNode(true);
        copy.setAttribute("aria-hidden", "true");
        copy.setAttribute("data-review-copy", "");
        copy.querySelectorAll("a").forEach((link) => { link.tabIndex = -1; });
        track.append(copy);
        copies.push(copy);
      }

      animation = track.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(" + -distance + "px)" }],
        { duration, direction: reverse ? "reverse" : "normal", iterations: Infinity, easing: "linear" },
      );
      animation.currentTime = phase * duration;
      hovering = canHover.matches && lane.matches(":hover");
      updatePlayback();
      revealFocusedCard(document.activeElement);
    }

    lane.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") return;
      hovering = true;
      updatePlayback();
    });
    lane.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "touch") return;
      hovering = false;
      updatePlayback();
    });
    lane.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch") {
        touchPointer = event.pointerId;
        updatePlayback();
      }
    });
    for (const type of ["pointerup", "pointercancel"]) {
      document.addEventListener(type, (event) => {
        if (touchPointer !== event.pointerId) return;
        touchPointer = undefined;
        updatePlayback();
      }, true);
    }
    lane.addEventListener("focusin", (event) => {
      updatePlayback();
      if (event.target.matches(":focus-visible")) revealFocusedCard(event.target);
    });
    lane.addEventListener("focusout", () => queueMicrotask(updatePlayback));

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        updatePlayback();
      }).observe(lane);
    }
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(layout);
      observer.observe(lane);
      observer.observe(group);
    } else {
      window.addEventListener("resize", layout);
    }
    document.addEventListener("visibilitychange", updatePlayback);
    return { layout, stop };
  }

  const lanes = laneElements.map(createLane);

  function syncMode() {
    const demo = document.documentElement.hasAttribute("data-kge-demo");
    const motionAllowed = !reducedMotion.matches || demo || motionRequested;
    const move = motionAllowed && !reading;
    ticker.toggleAttribute("data-moving", move);
    if (move) lanes.forEach((lane) => lane.layout());
    else lanes.forEach((lane) => lane.stop());

    tools.hidden = false;
    button.textContent = move ? "Pause and read reviews"
      : motionAllowed ? "Resume moving reviews"
      : "Play moving reviews";
  }

  button.addEventListener("click", () => {
    reading = ticker.hasAttribute("data-moving");
    if (!reading && reducedMotion.matches) motionRequested = true;
    syncMode();
  });
  reducedMotion.addEventListener("change", () => {
    motionRequested = false;
    syncMode();
  });
  new MutationObserver(syncMode).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-kge-demo"],
  });
  syncMode();
})();
