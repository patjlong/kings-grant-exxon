(() => {
  "use strict";
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const officialReview = location.origin === "https://patjlong.github.io" &&
    location.pathname.startsWith("/kings-grant-exxon/");
  if (!local && !officialReview) return;
  const params = new URLSearchParams(location.search);
  if (params.get("demo") !== "1") return;

  document.documentElement.setAttribute("data-kge-demo", "");
})();
