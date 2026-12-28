import {
  onAuthStateChanged,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { auth } from '../firebase/auth-service.js';

const THEME_STORAGE_KEY = 'novadent_theme';
let unsubscribeAuth = null;
let headerResizeObserver = null;
let boundResizeSync = null;

function getPreferredTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme, button) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle('theme-dark', isDark);
  document.documentElement.classList.toggle('dark', isDark);

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }

  if (button) {
    button.textContent = isDark ? '☀️' : '🌙';
    button.setAttribute('aria-pressed', String(isDark));
    button.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  }

  document.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
}

function bindThemeToggle(target) {
  const toggleBtn = target.querySelector('#theme-toggle');
  if (!toggleBtn) return;

  const currentTheme = getPreferredTheme();
  applyTheme(currentTheme, toggleBtn);

  if (toggleBtn.dataset.bound) return;
  toggleBtn.dataset.bound = '1';

  toggleBtn.addEventListener('click', () => {
    const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme, toggleBtn);
  });
}

function syncHeaderHeight(target, headerEl) {
  if (!headerEl) return;

  const utilityEl = document.querySelector('.utility-strip');
  const utilityHeight = utilityEl ? Math.ceil(utilityEl.getBoundingClientRect().height) : 0;
  document.documentElement.style.setProperty('--utility-height', `${utilityHeight}px`);

  const height = Math.ceil(headerEl.getBoundingClientRect().height);
  if (height <= 0) return;

  const px = `${height}px`;
  document.documentElement.style.setProperty('--header-height', px);
  if (target) {
    target.style.minHeight = '0px';
  }
}

function bindHeaderHeightSync(target, headerEl) {
  if (headerResizeObserver) {
    headerResizeObserver.disconnect();
    headerResizeObserver = null;
  }
  if (boundResizeSync) {
    window.removeEventListener('resize', boundResizeSync);
    window.removeEventListener('orientationchange', boundResizeSync);
    boundResizeSync = null;
  }

  if (!headerEl) return;

  const runSync = () => syncHeaderHeight(target, headerEl);
  runSync();

  if (typeof ResizeObserver !== 'undefined') {
    headerResizeObserver = new ResizeObserver(runSync);
    headerResizeObserver.observe(headerEl);
    const utilityEl = document.querySelector('.utility-strip');
    if (utilityEl) headerResizeObserver.observe(utilityEl);
  }

  boundResizeSync = runSync;
  window.addEventListener('resize', boundResizeSync, { passive: true });
  window.addEventListener('orientationchange', boundResizeSync, { passive: true });
}

function isAccountPage() {
  return /(?:dashboard|admin|profile)(?:\.html)?$/i.test(window.location.pathname);
}

async function loadUserAccess(uid) {
  try {
    const mod = await import('../features/auth/auth-guard.js');
    if (typeof mod.getUserAccess === 'function') {
      return await mod.getUserAccess(uid);
    }
  } catch (err) {
    console.warn('[header] auth-guard import failed, falling back:', err);
  }
  return { role: 'clinic', clinicStatus: 'approved' };
}

function bindAuthNavState(target) {
  const authLink = target.querySelector('#nav-auth-link');
  const signOutBtn = target.querySelector('#nav-signout-btn');
  if (!authLink || !signOutBtn) return;

  const setSignedOut = () => {
    authLink.href = './login.html';
    authLink.textContent = 'Sign In';
    authLink.hidden = false;
    signOutBtn.hidden = true;
    syncHeaderHeight(target, target.querySelector('.site-header'));
  };

  setSignedOut();

  if (!signOutBtn.dataset.bound) {
    signOutBtn.dataset.bound = '1';
    signOutBtn.addEventListener('click', async () => {
      signOutBtn.disabled = true;
      try {
        await signOut(auth);
        setSignedOut();
        window.location.replace('./index.html');
      } finally {
        signOutBtn.disabled = false;
      }
    });
  }

  if (unsubscribeAuth) {
    unsubscribeAuth();
  }

  unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
    if (!user) {
      setSignedOut();
      return;
    }

    authLink.hidden = false;
    signOutBtn.hidden = !isAccountPage();

    const access = await loadUserAccess(user.uid);
    if (access.role === 'admin') {
      authLink.href = './admin.html';
      authLink.textContent = 'Admin';
    } else if (access.clinicStatus === 'approved') {
      authLink.href = './dashboard.html';
      authLink.textContent = 'Dashboard';
    } else {
      authLink.href = './pending.html';
      authLink.textContent = 'Pending';
    }

    syncHeaderHeight(target, target.querySelector('.site-header'));
  });
}

export function renderHeader(targetSelector = '#header-slot') {
  const target = document.querySelector(targetSelector);
  if (!target) {
    console.warn('[header] target not found:', targetSelector);
    return;
  }

  target.innerHTML = `
    <header class="site-header">
      <a href="./index.html#hero" class="logo" aria-label="Dental Lab Demo homepage">
        Dental Lab Demo
      </a>

      <nav aria-label="Main navigation">
        <a href="./index.html#services">Services</a>
        <a href="./track-case.html">Track Case</a>
        <a id="nav-auth-link" href="./login.html" class="btn btn-small btn-secondary">Sign In</a>
        <button id="nav-signout-btn" type="button" class="btn btn-small btn-secondary" hidden>
          Sign Out
        </button>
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

  const headerEl = target.querySelector('.site-header');
  bindHeaderHeightSync(target, headerEl);

  try {
    bindThemeToggle(target);
  } catch (err) {
    console.error('[header] bindThemeToggle failed:', err);
  }

  try {
    bindAuthNavState(target);
  } catch (err) {
    console.error('[header] bindAuthNavState failed:', err);
  }
}
