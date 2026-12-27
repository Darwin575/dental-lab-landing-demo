import {
  onAuthStateChanged,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { auth } from '../firebase/auth-service.js';

let unsubscribeAuth = null;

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

  try {
    bindAuthNavState(target);
  } catch (err) {
    console.error('[header] bindAuthNavState failed:', err);
  }
}
