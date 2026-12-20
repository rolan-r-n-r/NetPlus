// CSP-safe pre-hydration theme script (served from 'self', zero 'unsafe-inline').
(function () {
  try {
    var pref = localStorage.getItem("netpulse.theme");
    var isDark =
      pref === "dark" ||
      (pref === "system" &&
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (isDark) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  } catch (e) {
    // Storage unavailable — default to light theme.
  }
})();
