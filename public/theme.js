// Run before the app stylesheet and React to prevent a flash of the wrong theme.
(function () {
  var preference = "system";
  try {
    var saved = window.localStorage.getItem("on-my-plate:theme:v1");
    if (saved === "light" || saved === "dark") preference = saved;
  } catch (_) {
    // A blocked preference store must never prevent the meal planner from opening.
  }
  var dark =
    preference === "dark" ||
    (preference === "system" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  var theme = dark ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  var manifest = document.getElementById("app-manifest");
  if (manifest)
    manifest.setAttribute(
      "href",
      dark ? "/manifest-dark.webmanifest" : "/manifest.webmanifest",
    );
  var statusBar = document.querySelector(
    'meta[name="apple-mobile-web-app-status-bar-style"]',
  );
  if (statusBar)
    statusBar.setAttribute("content", dark ? "black-translucent" : "default");
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#000000" : "#F2F2F7");
})();
