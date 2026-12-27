import {
  onAuthStateChanged,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { auth } from '../firebase/auth-service.js';
import { getUserAccess } from '../features/auth/auth-guard.js';

let unsubscribeAuth = null;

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

  // Hide auth buttons until Firebase resolves initial auth state.
  authLink.hidden = true;
  signOutBtn.hidden = true;

  if (unsubscribeAuth) {
    unsubscribeAuth();
  }

  unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
    if (!user) {
      setSignedOut();
      return;
    }

    signOutBtn.hidden = false;
    authLink.hidden = false;

    try {
      const access = await getUserAccess(user.uid);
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
    } catch {
      authLink.href = './pending.html';
      authLink.textContent = 'Pending';
    }
  });

  signOutBtn.addEventListener('click', async () => {
    signOutBtn.disabled = true;
    try {
      await signOut(auth);
      setSignedOut();
      window.location.replace('./index.html');
    } finally {
      signOutBtn.disabled = false;
    }
  }, { once: true });
}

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
        <a id="nav-auth-link" href="./login.html" class="btn btn-small btn-secondary" hidden>Sign In</a>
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

  bindAuthNavState(target);
}
