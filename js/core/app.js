import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { initThemeToggle } from '../components/theme-toggle.js';

export function initApp() {
  renderHeader();
  renderFooter();
  initThemeToggle();
}

initApp();
