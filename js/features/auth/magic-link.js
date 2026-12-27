import {
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { auth } from '../../firebase/auth-service.js';

const PENDING_EMAIL_KEY = 'dental-lab-pending-email';

export function getSafeNextUrl(fallback = './dashboard.html') {
  const params = new URLSearchParams(window.location.search);
  const next = params.get('next');

  // Allow only relative local paths to prevent open redirects.
  if (next && next.startsWith('./') && !next.startsWith('//')) {
    return next;
  }

  return fallback;
}

export async function requestMagicLink(email) {
  const normalized = email.trim().toLowerCase();
  const redirectUrl = new URL(window.location.href);
  redirectUrl.search = '';
  redirectUrl.hash = '';

  const actionCodeSettings = {
    url: redirectUrl.toString(),
    handleCodeInApp: true
  };

  await sendSignInLinkToEmail(auth, normalized, actionCodeSettings);
  localStorage.setItem(PENDING_EMAIL_KEY, normalized);
  return normalized;
}

export async function completeMagicLinkSignIn() {
  const href = window.location.href;
  if (!isSignInWithEmailLink(auth, href)) {
    return { attempted: false, user: null };
  }

  let email = localStorage.getItem(PENDING_EMAIL_KEY);
  if (!email) {
    email = window.prompt('Confirm your clinic email to finish signing in:')?.trim().toLowerCase() ?? '';
  }

  if (!email) {
    throw new Error('Email confirmation is required to complete magic-link sign-in.');
  }

  const credential = await signInWithEmailLink(auth, email, href);
  localStorage.removeItem(PENDING_EMAIL_KEY);

  // Strip the one-time sign-in query params from the address bar.
  window.history.replaceState({}, document.title, window.location.pathname);

  return { attempted: true, user: credential.user };
}
