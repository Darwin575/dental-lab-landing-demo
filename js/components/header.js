import {
  onAuthStateChanged,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { auth } from '../firebase/auth-service.js';

function bindAuthNavState() {
  const authLink = document.getElementById('nav-auth-link');
  const signOutBtn = document.getElementById('nav-signout-btn');
  if (!authLink || !signOutBtn) return;

  onAuthStateChanged(auth, (user) => {
    if (user) {
      authLink.href = './dashboard.html';
      authLink.textContent = 'Dashboard';
      signOutBtn.hidden = false;
    } else {
      authLink.href = './login.html';
      authLink.textContent = 'Sign In';
      signOutBtn.hidden = true;
    }
  });

  signOutBtn.addEventListener('click', async () => {
    await signOut(auth);
    window.location.href = './index.html';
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

  bindAuthNavState();
}
