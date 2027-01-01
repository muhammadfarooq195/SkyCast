// SkyCast theme manager
const ThemeManager = (() => {
  // 1. Storage Key: Browser ke localStorage mein theme ka naam kis key se save hoga
  const STORAGE_KEY = "skycast_theme";
  const DEFAULT_THEME = "dark";
  // 2. Apply Theme: <html> element par data-theme attribute set karta hai
  function applyTheme(theme) {
    const validTheme = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", validTheme);
    try {
      localStorage.setItem(STORAGE_KEY, validTheme);
    } catch {
      // Storage may be unavailable in restricted browser contexts.
    }
    updateThemeIcon(validTheme);
  }
  // 3. Icon Sync: Top bar ke theme toggle button ka icon (Sun/Moon) update karta hai
  function updateThemeIcon(theme) {
    const btn = document.getElementById("themeToggleBtn");
    if (!btn) return;
    const iconName = theme === "light" ? "moon" : "sun";
    btn.innerHTML = `<i data-lucide="${iconName}"></i>`;
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  }
  // 4. Toggle Action: Current theme ka ulta mode apply karta hai
  function toggleTheme() {
    const current = getTheme();
    applyTheme(current === "dark" ? "light" : "dark");
  }
  // 5. Read Current Theme: Saved preference ya default ("dark") return karta hai
  function getTheme() {
    try {
      return localStorage.getItem(STORAGE_KEY) || DEFAULT_THEME;
    } catch {
      return DEFAULT_THEME;
    }
  }
  // 6. Init: Page load hotay hi saved theme apply karta hai aur button listener lagata hai
  function init() {
    applyTheme(getTheme());
    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
      btn.addEventListener("click", toggleTheme);
    }
  }
  // Public API: Sirf zaroori functions bahar expose kiye gaye hain
  return {
    init,
    applyTheme,
    toggleTheme,
    getTheme,
  };
})();
