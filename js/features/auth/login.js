import { renderHeader } from '../../components/header.js';
import { renderFooter } from '../../components/footer.js';
import { getUserAccess } from './auth-guard.js';
import {
  completeMagicLinkSignIn,
  getSafeNextUrl,
  requestMagicLink,
} from './magic-link.js';

// Mount shell immediately so header/footer never depend on auth or Firestore.
renderHeader('#header-slot');
renderFooter('#footer-slot');

const form = document.querySelector('#login-form');
const emailInput = document.querySelector('#login-email');
const submitBtn = document.querySelector('#login-submit');
const defaultSubmitLabel = submitBtn?.textContent?.trim() || 'Send Sign-In Link';
let countdownTimer = null;

function setStatus(message, stateClass = '') {
  const el = document.querySelector('#login-result');
  if (!el) return;
  el.textContent = message;
  el.className = stateClass ? `auth-result ${stateClass}` : 'auth-result';
}

function clearCooldown() {
  clearInterval(countdownTimer);
  countdownTimer = null;
  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = defaultSubmitLabel;
  }
}

function startCooldown(seconds = 60) {
  clearCooldown();
  if (!submitBtn) return;

  let remaining = seconds;
  submitBtn.disabled = true;
  submitBtn.textContent = `Resend in ${remaining}s`;

  countdownTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      clearCooldown();
      return;
    }
    submitBtn.textContent = `Resend in ${remaining}s`;
  }, 1000);
}

function resolveDestination(access) {
  const nextUrl = getSafeNextUrl('');

  if (access.role === 'admin') {
    if (nextUrl.includes('admin.html')) return nextUrl;
    return './admin.html';
  }

  if (access.clinicStatus === 'approved') {
    if (nextUrl.includes('dashboard.html')) return nextUrl;
    // Swap to './dashboard.html' once published.
    return './submit-case.html';
  }

  return './pending.html';
}

// Recover and strip any leaked ?email= query param from an earlier native reload.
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
    window.history.replaceState({}, document.title, cleanUrl);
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
    const sentEmail = await requestMagicLink(email);
    setStatus(
      `Sign-in link sent to ${sentEmail}. Check your inbox and spam folder.`,
      'is-success'
    );
    startCooldown(60);
  } catch (error) {
    clearCooldown();
    console.error('[login] requestMagicLink failed:', error);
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
