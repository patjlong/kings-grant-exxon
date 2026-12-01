(() => {
  "use strict";
  const frame = document.querySelector("[data-kg-garage]");
  if (!frame) return;
  const control = frame.querySelector(".kg-motion-control");
  const demo = document.documentElement.hasAttribute("data-kge-demo");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const stacked = matchMedia("(max-width: 46rem)");
  const visibleHeader = document.querySelector(".station-header");
  const cloudA = frame.querySelector('[data-cloud="a"]');
  const cloudB = frame.querySelector('[data-cloud="b"]');
  const pine = frame.querySelector("[data-pine]");
  const clamp = x => Math.max(0, Math.min(1, x));
  const closedEpsilon = .0001;
  const read = key => {
    if (demo) return null;
    try { return sessionStorage.getItem("kg-garage-" + key); }
    catch { return null; }
  };
  const write = (key, value) => {
    if (demo) return;
    try { sessionStorage.setItem("kg-garage-" + key, String(value)); }
    catch { /* Storage can be unavailable in private browsing. */ }
  };

  function doorGeometry(node, [tl, tr, br, bl]) {
    // Perspective weights of a unit square projected onto the photographed jambs.
    const dx1 = tr[0]-br[0], dx2 = bl[0]-br[0], dx3 = tl[0]-tr[0]+br[0]-bl[0];
    const dy1 = tr[1]-br[1], dy2 = bl[1]-br[1], dy3 = tl[1]-tr[1]+br[1]-bl[1];
    const det = dx1*dy2 - dx2*dy1;
    const g = (dx3*dy2 - dx2*dy3)/det;
    const h = (dx1*dy3 - dx3*dy1)/det;
    function side(right, v) {
      const start = right ? tr : tl, end = right ? br : bl;
      const weight = right ? 1+g : 1;
      const t = v*(weight+h)/(weight+h*v);
      return start.map((x, i) => x+(end[i]-x)*t);
    }
    return (open) => {
      if (open >= .9998) {
        node.setAttribute("visibility", "hidden");
        return;
      }
      node.removeAttribute("visibility");
      if (open < closedEpsilon) {
        node.removeAttribute("transform");
        return;
      }
      // Fit the moving raster to both ends of the physical bottom seal and
      // the left track at the lintel. Keep the front jamb and occlusions fixed.
      const srcTop = side(false, open);
      const l = side(false, 1-open), r = side(true, 1-open);
      const sx = br[0]-bl[0], sy = br[1]-bl[1];
      const tx = srcTop[0]-bl[0], ty = srcTop[1]-bl[1];
      const divisor = sx*ty-sy*tx;
      const ux = r[0]-l[0], uy = r[1]-l[1], vx = tl[0]-l[0], vy = tl[1]-l[1];
      const a = (ux*ty-vx*sy)/divisor, c = (vx*sx-ux*tx)/divisor;
      const b = (uy*ty-vy*sy)/divisor, d = (vy*sx-uy*tx)/divisor;
      const e = l[0]-a*bl[0]-c*bl[1], f = l[1]-b*bl[0]-d*bl[1];
      node.setAttribute("transform", `matrix(${a} ${b} ${c} ${d} ${e} ${f})`);
    };
  }
  const optics = frame.querySelector(".kg-optics");
  const doorNodes = [...optics.querySelectorAll("[data-door]")];
  const corners = doorNodes.map(node => node.dataset.door.split(" ").map(pair => pair.split(",").map(Number)));
  const doors = doorNodes.map((node, i) => doorGeometry(node, corners[i]));
  const doorYs = corners.flat().map(([, y]) => y);
  const sceneHeight = optics.viewBox.baseVal.height;
  const bankTop = Math.min(...doorYs) / sceneHeight;
  const bankBottom = Math.max(...doorYs) / sceneHeight;
  const delay = [330, 235, 135, 90, 0];
  const hold = demo ? 260 : 520;
  const duration = demo ? 2350 : 3500;
  const arrivalEnd = hold + Math.max(...delay) + duration;
  let visited = read("arrived") === "1", paused = read("paused") === "1";
  const navigation = performance.getEntriesByType("navigation")[0]?.type;
  const restoring = navigation === "reload" || navigation === "back_forward";
  const savedIntro = restoring ? read("intro-time") : null;
  let introTime = Number(savedIntro) || 0;
  let airTime = 0, lastWeather = -Infinity, lastPaint = "";
  let ready = false, visible = false, doorsVisible = false, scrollOpen = 1;
  let ticket = 0, previous = null;

  function opening(t) {
    // Short clutch take-up and braking, constant track travel between them.
    const ramp = .13;
    t = clamp(t);
    if (t < ramp) return t*t/(2*ramp*(1-ramp));
    if (t > 1-ramp) return 1-(1-t)*(1-t)/(2*ramp*(1-ramp));
    return (t-ramp/2)/(1-ramp);
  }
  function paintDoors() {
    const signature = [visited, introTime, scrollOpen].join("|");
    if (lastPaint === signature) return;
    lastPaint = signature;
    doors.forEach((draw, i) => {
      const arrival = visited ? 1 : opening((introTime-hold-delay[i])/duration);
      draw(arrival * scrollOpen);
    });
  }
  function weather(ms) {
    const t = ms/1000;
    const phase = (t/23)%1;
    const advect = p => `translate(${(p-.5)*32} ${(p-.5)*2.8})`;
    cloudA.setAttribute("transform", advect(phase));
    cloudB.setAttribute("transform", advect((phase+.5)%1));
    cloudB.setAttribute("opacity", (1+Math.cos(2*Math.PI*phase))/2);
    const gust = .48*Math.sin(t*1.28) + .17*Math.sin(t*2.19) + .13*Math.sin(t*.53);
    pine.setAttribute("transform", `rotate(${gust} 1250 482)`);
    lastWeather = ms;
  }
  function motionAllowed() {
    return demo || !reduced.matches;
  }
  function active() {
    return ready && visible && !document.hidden && motionAllowed() && !paused;
  }
  function tick(now) {
    ticket = 0;
    if (!active()) return;
    const dt = previous === null ? 0 : Math.min(100, now-previous);
    previous = now;
    // In the standard intro, hold the arrival pose while the user scrubs it.
    // The demo can finish the intro while scroll is still driving the doors.
    if (!visited && doorsVisible && (demo || scrollOpen === 1)) {
      introTime += dt;
      if (introTime >= arrivalEnd) {
        visited = true;
        write("arrived", 1);
      }
    }
    paintDoors();
    airTime += dt;
    if (airTime-lastWeather >= 48) weather(airTime);
    ticket = requestAnimationFrame(tick);
  }
  function sync() {
    if (active()) {
      // With no visible lift yet, a frozen intro pose leaves nothing to scrub.
      // Use the open baseline once visible scroll travel takes over.
      if (!demo && !visited && doorsVisible && scrollOpen < 1 &&
          opening((introTime-hold)/duration) < closedEpsilon) {
        visited = true;
        write("arrived", 1);
      }
      paintDoors();
      if (!ticket) ticket = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(ticket);
      ticket = 0;
      previous = null;
    }
  }
  function position(event) {
    const rect = frame.getBoundingClientRect();
    const headerPosition = visibleHeader && getComputedStyle(visibleHeader).position;
    const header = /^(sticky|fixed)$/.test(headerPosition) ? visibleHeader.getBoundingClientRect() : null;
    const pinned = header && header.top <= 1 ? Math.max(0, header.bottom) : 0;
    visible = Math.min(innerHeight, rect.bottom) > Math.max(pinned, rect.top) && rect.width > 0;

    const lintel = rect.top + rect.height * bankTop;
    const threshold = rect.top + rect.height * bankBottom;
    const seenDoors = Math.min(innerHeight, threshold) - Math.max(pinned, lintel);
    doorsVisible = seenDoors >= Math.min(demo ? 1 : 18, (threshold - lintel) * .3);
    const clearTop = header?.height ?? 0;
    const firstFullBank = Math.max(0, threshold + scrollY - innerHeight);
    const travel = Math.min(148, Math.max(88, rect.height * .32));
    // Start closing soon after the doors clear the viewport bottom, and finish
    // while the tops of the doors are still below the pinned header.
    const lead = stacked.matches ? Math.min(28, rect.height * .12) : 0;
    const lintelLimit = lintel + scrollY - clearTop - 12;
    const start = Math.ceil(Math.max(firstFullBank, Math.min(firstFullBank + lead, lintelLimit - travel)));
    const closingTravel = Math.max(24, Math.min(travel, lintelLimit - start));
    scrollOpen = 1 - clamp((scrollY - start) / closingTravel);
    // A deep link or an older restored page can start past the roll-up with no pose saved.
    if (!demo && event?.type === "pageshow" && !event.persisted && savedIntro === null &&
        scrollOpen < 1 && (restoring || location.hash)) visited = true;
    sync();
  }
  function preference() {
    control.hidden = !ready || !motionAllowed();
    frame.classList.toggle("kg-running", ready && motionAllowed());
    control.setAttribute("aria-pressed", String(paused));
    control.title = paused ? "Resume garage animation" : "Pause garage animation";
    position();
  }
  control.addEventListener("click", () => {
    paused = !paused;
    write("paused", paused ? 1 : 0);
    preference();
  });
  reduced.addEventListener("change", preference);
  document.addEventListener("visibilitychange", position);
  window.addEventListener("scroll", position, {passive:true});
  window.addEventListener("resize", position, {passive:true});
  window.addEventListener("pageshow", position);
  window.addEventListener("pagehide", () => {
    if (!visited) write("intro-time", introTime);
    cancelAnimationFrame(ticket);
    previous = null;
    ticket = 0;
  });
  if (typeof IntersectionObserver === "function") new IntersectionObserver(position).observe(frame);
  if (typeof ResizeObserver === "function") new ResizeObserver(position).observe(frame);

  async function prepareImage(image) {
    if (typeof image.decode === "function") {
      try {
        await image.decode();
        return;
      } catch { /* The browser can reject decode for a successfully loaded image. */ }
    }
    if (!image.complete) {
      await new Promise(resolve => {
        const finish = () => {
          image.removeEventListener("load", finish);
          image.removeEventListener("error", finish);
          resolve();
        };
        image.addEventListener("load", finish);
        image.addEventListener("error", finish);
      });
    }
    if (!image.naturalWidth) throw new Error("Garage image unavailable");
  }

  // Wait for the actual photographic material before starting the closed hold.
  const stock = new Image();
  stock.src = frame.querySelector("#kg-door-stock").getAttribute("href");
  Promise.all([prepareImage(stock), prepareImage(frame.querySelector("img"))]).then(() => {
    ready = true;
    preference();
    if (paused && motionAllowed()) paintDoors();
  }).catch(() => { /* The still and original hero links remain usable. */ });
})();

