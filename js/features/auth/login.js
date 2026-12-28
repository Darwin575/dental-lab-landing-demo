import { renderHeader } from '../../components/header.js';
import { renderFooter } from '../../components/footer.js';
import { getUserAccess } from './auth-guard.js';
import {
  completeMagicLinkSignIn,
  sendMagicLinkSignIn, // check exact export name in ./magic-link.js
} from './magic-link.js';

// Mount shell immediately so header/footer never depend on auth or Firestore
renderHeader('#header-slot');
renderFooter('#footer-slot');

const form = document.querySelector('#login-form');
const emailInput = document.querySelector('#login-email');
const submitBtn = document.querySelector('#login-submit');
const defaultSubmitLabel = submitBtn?.textContent?.trim() || 'Send Sign-In Link';
let countdownTimer = null;

function getSafeNextUrl(fallback = '') {
  const params = new URLSearchParams(window.location.search);
  const next = params.get('next') || '';
  if (!next.startsWith('./') || next.startsWith('//')) return fallback;
  return next;
}

function setStatus(message, stateClass = '') {
  const el = document.querySelector('#login-result');
  if (!el) return;
  el.textContent = message;
  el.className = stateClass ? `auth-result ${stateClass}` : 'auth-result';
}

function startCooldown(seconds = 60) {
  clearInterval(countdownTimer);
  if (!submitBtn) return;

  let remaining = seconds;
  submitBtn.disabled = true;
  submitBtn.textContent = `Resend in ${remaining}s`;

  countdownTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      clearInterval(countdownIdSafe());
      return;
    }
    submitBtn.textContent = `Resend in ${remaining}s`;
  }, 1000);
}

function countdownIdSafe() {
  clearInterval(countdownTimer);
  countdownTimer = null;
  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = defaultSubmitLabel;
  }
  return countdownTimer;
}

function resolveDestination(access) {
  const nextUrl = getSafeNextUrl('');

  if (access.role === 'admin') {
    if (nextUrl.includes('admin.html')) return nextUrl;
    return './admin.html';
  }

  if (access.clinicStatus === 'approved') {
    if (nextUrl.includes('dashboard.html')) return nextUrl;
    // Swap to './dashboard.html' once published
    return './submit-case.html';
  }

  return './pending.html';
}

// Recover email if a previous native reload left ?email= in the URL, then strip it
(() => {
  const params = new URLSearchParams(window.location.search);
  const leakedEmail = params.get('email');
  if (leakedEmail && emailInput && !emailInput.value) {
    emailInput.value = leakedEmail;
  }
  if (params.has('email')) {
    params.delete('email');
    const cleanQuery = params.toString();
    const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);
  }
})();

form?.addEventListener('submit', async (event) => {
  event.preventDefault();

  const email = emailInput?.value.trim() || '';
  if (!email) {
    setStatus('Please enter a valid email address.', 'is-error');
    emailInput?.focus();
    return;
  }

  if (submitBtn) submitBtn.disabled = true;
  setStatus('Sending sign-in link...');

  try {
    await sendMagicLinkSignIn(email);
    setStatus(`Sign-in link sent to ${email}. Check your inbox and spam folder.`, 'is-success');
    startCooldown(60);
  } catch (error) {
    if (submitBtn) submitBtn.disabled = false;
    console.error('[login] sendMagicLinkSignIn failed:', error);
    const code = error?.code ? `${error.code}: ` : '';
    setStatus(`${code}${error?.message || 'Could not send sign-in link.'}`, 'is-error');
  }
});

async function handleIncomingLink() {
  try {
    setStatus('Verifying your sign-in link...');
    const { attempted, user } = await completeMagicLinkSignIn();
    if (!attempted) {
      setStatus('');
      return;
    }

    const access = await getUserAccess(user.uid);
    const destination = resolveDestination(access);

    setStatus(`Signed in as ${user?.email ?? 'account'}. Redirecting...`, 'is-success');
    window.location.replace(destination);
  } catch (error) {
    setStatus(error?.message || 'Could not complete magic-link sign-in.', 'is-error');
  }
}

handleIncomingLink();
