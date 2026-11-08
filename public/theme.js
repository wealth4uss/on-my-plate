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
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#191919" : "#F7F7F5");
})();
