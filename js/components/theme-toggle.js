const STORAGE_KEY = 'dental-lab-theme';

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';

  const button = document.getElementById('theme-toggle');
  if (!button) return;

  button.setAttribute('aria-pressed', String(isDark));
  button.setAttribute(
    'aria-label',
    isDark ? 'Switch to light mode' : 'Switch to dark mode'
  );
  button.textContent = isDark ? '☀️' : '🌙';
}

export function initThemeToggle() {
  const button = document.getElementById('theme-toggle');
  if (!button) return;

  const saved = localStorage.getItem(STORAGE_KEY);
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = saved ?? (prefersDark ? 'dark' : 'light');

  applyTheme(initialTheme);

  button.addEventListener('click', () => {
    const nextTheme =
      document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(STORAGE_KEY, nextTheme);
    applyTheme(nextTheme);
  });
}
