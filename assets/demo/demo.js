(() => {
  "use strict";
  if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return;
  const params = new URLSearchParams(location.search);
  if (params.get("demo") !== "1") return;

  document.documentElement.setAttribute("data-kge-demo", "");
})();
