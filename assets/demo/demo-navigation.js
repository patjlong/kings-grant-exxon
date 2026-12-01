(() => {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return;
  const params = new URLSearchParams(location.search);
  if (params.get("demo") !== "1") return;

  const root = document.documentElement;
  root.setAttribute("data-kge-demo", "");

  document.addEventListener("DOMContentLoaded", () => {
    for (const anchor of document.querySelectorAll("a[href]:not([download])")) {
      const href = anchor.getAttribute("href").trim();
      // Keep same-page jumps, external URLs and protocol links as authored.
      if (!href || /^(?:#|[/\\]{2}|[a-z][a-z\d+.-]*:)/i.test(href)) continue;
      const url = new URL(href, location.href);
      if (url.origin !== location.origin) continue;
      const query = url.search.slice(1).split("&").filter(entry => {
        const key = new URLSearchParams(entry).keys().next().value;
        return entry && key !== "demo" && key !== "buttons";
      });
      query.push("demo=1");
      anchor.href = `${url.pathname}?${query.join("&")}${url.hash}`;
    }

    const progress = document.querySelector(".kge-motion-progress");
    if (!progress || CSS.supports("animation-timeline", "scroll(root block)")) return;

    const scroller = document.scrollingElement;
    let framePending = false;
    function scheduleProgress() {
      if (framePending) return;
      framePending = true;
      requestAnimationFrame(() => {
        framePending = false;
        const range = scroller.scrollHeight - scroller.clientHeight;
        const fraction = range > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / range)) : 0;
        progress.style.setProperty("--kge-demo-progress", fraction);
      });
    }

    window.addEventListener("scroll", scheduleProgress, { passive: true });
    window.addEventListener("resize", scheduleProgress);
    if ("ResizeObserver" in window) new ResizeObserver(scheduleProgress).observe(document.body);
    scheduleProgress();
  }, { once: true });
})();
