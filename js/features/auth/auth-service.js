export function renderHeader(targetSelector = '#header-slot') {
  const target = document.querySelector(targetSelector);
  if (!target) return;

  target.innerHTML = `
    <header class="site-header">
      <a href="./index.html#hero" class="logo" aria-label="Dental Lab Demo homepage">
        Dental Lab Demo
      </a>

      <nav aria-label="Main navigation">
        <a href="./index.html#services">Services</a>
        <a href="./track-case.html">Track Case</a>
        <a href="./login.html">Sign In</a>
        <a href="./submit-case.html" class="btn btn-small">Submit Case</a>
        <button
          id="theme-toggle"
          type="button"
          aria-label="Switch to dark mode"
          aria-pressed="false"
        >
          🌙
        </button>
      </nav>
    </header>
  `;
}
