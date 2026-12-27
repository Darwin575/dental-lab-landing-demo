import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { auth } from '../../firebase/auth-service.js';

function buildLoginRedirectUrl() {
  const fileName = window.location.pathname.split('/').pop() || 'dashboard.html';
  const currentTarget = `./${fileName}${window.location.search}`;
  const encodedNext = encodeURIComponent(currentTarget);
  return `./login.html?next=${encodedNext}`;
}

/**
 * Waits for Firebase Auth to resolve, redirects unauthenticated users to login.html,
 * and returns the current user on protected pages.
 */
export function requireAuth() {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();

      if (!user) {
        window.location.replace(buildLoginRedirectUrl());
        return;
      }

      resolve(user);
    });
  });
}
