(() => {
  const button = document.querySelector(".kge-storefront-play[data-clip]");
  if (!button) return;

  const figure = button.closest("figure");
  const frame = figure.querySelector(".kge-storefront-frame");
  const still = frame.querySelector("img");
  const status = figure.querySelector('[role="status"]');
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  const dataPreference = matchMedia("(prefers-reduced-data: reduce)");
  const connection = navigator.connection;
  const demo = document.documentElement.hasAttribute("data-kge-demo");
  const playLabel = button.textContent;
  let video;
  let failed = false;

  function restoreStill(message = "") {
    if (!video) return;
    const previous = video;
    video = undefined;
    const restoreFocus = document.activeElement === previous;
    previous.pause();
    previous.removeAttribute("src");
    previous.load();
    previous.remove();
    still.removeAttribute("aria-hidden");
    button.textContent = playLabel;
    status.textContent = message;
    if (restoreFocus) button.focus();
  }

  function updateAvailability() {
    const restricted = !demo && (motionPreference.matches || dataPreference.matches ||
      connection?.saveData || ["slow-2g", "2g", "3g"].includes(connection?.effectiveType));
    if (restricted) restoreStill();
    const unavailable = Boolean(restricted || failed);
    button.hidden = unavailable && document.activeElement !== button;
    button.setAttribute("aria-disabled", String(unavailable));
  }

  button.addEventListener("click", () => {
    if (button.getAttribute("aria-disabled") === "true") return;
    if (video) {
      restoreStill();
      return;
    }

    const current = document.createElement("video");
    const unavailable = () => {
      if (video !== current) return;
      failed = true;
      restoreStill("Storefront clip unavailable. The exterior photo is shown.");
      updateAvailability();
    };

    current.controls = true;
    current.muted = true;
    current.playsInline = true;
    current.preload = "none";
    current.hidden = true;
    current.poster = still.getAttribute("src");
    current.setAttribute("aria-label", "Kings Grant Exxon storefront exterior clip");
    current.addEventListener("playing", () => {
      if (video !== current) return;
      current.hidden = false;
      still.setAttribute("aria-hidden", "true");
      button.textContent = "Close storefront clip";
    });
    current.addEventListener("loadedmetadata", () => {
      if (!Number.isFinite(current.duration) || Math.abs(current.duration - 4) > 0.2) {
        unavailable();
      }
    });
    current.addEventListener("ended", () => {
      if (video === current) restoreStill();
    });
    current.addEventListener("error", unavailable);
    video = current;
    button.textContent = "Cancel storefront clip";
    frame.append(current);
    current.src = button.dataset.clip;
    current.play().catch(unavailable);
  });

  button.addEventListener("blur", updateAvailability);
  motionPreference.addEventListener("change", updateAvailability);
  dataPreference.addEventListener("change", updateAvailability);
  connection?.addEventListener("change", updateAvailability);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) restoreStill();
  });
  updateAvailability();
})();

