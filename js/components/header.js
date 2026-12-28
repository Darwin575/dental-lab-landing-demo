import {
  onAuthStateChanged,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { auth } from '../firebase/auth-service.js';

const THEME_STORAGE_KEY = 'novadent_theme';
let unsubscribeAuth = null;
let headerResizeObserver = null;
let boundResizeSync = null;
let authCheckSeq = 0;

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

  applyTheme(getPreferredTheme(), toggleBtn);

  if (toggleBtn.dataset.bound) return;
  toggleBtn.dataset.bound = '1';

  toggleBtn.addEventListener('click', () => {
    const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme, toggleBtn);
  });
}

function syncHeaderHeight(target, headerEl) {
  if (!headerEl) return;
  const height = Math.ceil(headerEl.getBoundingClientRect().height);
  if (height <= 0) return;
  document.documentElement.style.setProperty('--header-height', `${height}px`);
  if (target) target.style.minHeight = '0px';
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
  }

  boundResizeSync = runSync;
  window.addEventListener('resize', boundResizeSync, { passive: true });
  window.addEventListener('orientationchange', boundResizeSync, { passive: true });
}

function currentPageName() {
  const raw = window.location.pathname.split('/').pop() || 'index.html';
  return raw.endsWith('.html') ? raw.toLowerCase() : `${raw.toLowerCase()}.html`;
}

function isSamePage(targetHref) {
  const clean = targetHref.replace(/^\.\//, '').split('#')[0].toLowerCase();
  return currentPageName() === clean;
}

function setNavActiveStates(target) {
  target.querySelectorAll('nav a[href]').forEach((link) => {
    const href = link.getAttribute('href') || '';
    if (!href || href.startsWith('#')) return;
    const isCurrent = isSamePage(href);
    link.classList.toggle('is-active', isCurrent);
    if (isCurrent) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

function bindMobileMenu(target, headerEl) {
  const menuBtn = target.querySelector('#nav-menu-toggle');
  const nav = target.querySelector('#site-nav');
  if (!menuBtn || !nav) return;

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? '✕' : '☰';
    syncHeaderHeight(target, headerEl);
  };

  setOpen(false);

  if (!menuBtn.dataset.bound) {
    menuBtn.dataset.bound = '1';

    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setOpen(!nav.classList.contains('is-open'));
    });

    nav.addEventListener('click', (e) => {
      if (e.target.closest('a')) setOpen(false);
    });

    document.addEventListener('click', (e) => {
      if (!headerEl?.contains(e.target) && nav.classList.contains('is-open')) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        setOpen(false);
        menuBtn.focus();
      }
    });
  }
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
  return { role: 'unknown', clinicStatus: 'pending' };
}

function bindAuthNavState(target, headerEl) {
  const authLink = target.querySelector('#nav-auth-link');
  const signOutBtn = target.querySelector('#nav-signout-btn');
  if (!authLink || !signOutBtn) return;

  const setSignedOut = () => {
    authLink.href = './login.html';
    authLink.textContent = 'Sign In';
    authLink.hidden = isSamePage('./login.html');
    signOutBtn.hidden = true;
    setNavActiveStates(target);
    syncHeaderHeight(target, headerEl);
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

  if (unsubscribeAuth) unsubscribeAuth();

  unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
    const seq = ++authCheckSeq;

    if (!user) {
      setSignedOut();
      return;
    }

    signOutBtn.hidden = false;

    const access = await loadUserAccess(user.uid);
    if (seq !== authCheckSeq) return;

    let portalHref = './submit-case.html';
    let portalLabel = 'Submit Case';

    if (access.role === 'admin') {
      portalHref = './admin.html';
      portalLabel = 'Admin';
    } else if (access.clinicStatus === 'approved') {
      portalHref = './dashboard.html';
      portalLabel = 'Dashboard';
    } else {
      portalHref = './submit-case.html';
      portalLabel = 'Guest Intake';
    }

    authLink.href = portalHref;
    authLink.textContent = portalLabel;
    authLink.hidden = isSamePage(portalHref);

    setNavActiveStates(target);
    syncHeaderHeight(target, headerEl);
  });
}

export function renderHeader(targetSelector = '#header-slot') {
  const target = document.querySelector(targetSelector);
  if (!target) return;

  target.innerHTML = `
    <header class="site-header">
      <a href="./index.html#hero" class="logo" aria-label="Dental Lab Demo homepage">
        Dental Lab Demo
      </a>

      <div class="header-actions">
        <button
          id="theme-toggle"
          type="button"
          aria-label="Switch to dark mode"
          aria-pressed="false"
        >
          🌙
        </button>
        <button
          id="nav-menu-toggle"
          class="nav-menu-toggle"
          type="button"
          aria-label="Toggle navigation menu"
          aria-expanded="false"
          aria-controls="site-nav"
        >
          ☰
        </button>
      </div>

      <nav id="site-nav" class="site-nav" aria-label="Main navigation">
        <a href="./index.html">Home</a>
        <a href="./index.html#services">Services</a>
        <a href="./track-case.html">Track Case</a>
        <a href="./submit-case.html" class="btn btn-small">Submit Case</a>
        <a id="nav-auth-link" href="./login.html" class="btn btn-small btn-secondary">Sign In</a>
        <button id="nav-signout-btn" type="button" class="btn btn-small btn-secondary" hidden>
          Sign Out
        </button>
      </nav>
    </header>
  `;

  const headerEl = target.querySelector('.site-header');
  setNavActiveStates(target);
  bindHeaderHeightSync(target, headerEl);

  try {
    bindThemeToggle(target);
  } catch (err) {
    console.error('[header] bindThemeToggle failed:', err);
  }

  try {
    bindMobileMenu(target, headerEl);
  } catch (err) {
    console.error('[header] bindMobileMenu failed:', err);
  }

  try {
    bindAuthNavState(target, headerEl);
  } catch (err) {
    console.error('[header] bindAuthNavState failed:', err);
  }
}
