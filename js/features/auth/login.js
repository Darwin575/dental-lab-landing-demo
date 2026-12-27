import '../../core/app.js';
import {
  requestMagicLink,
  completeMagicLinkSignIn,
  getSafeNextUrl
} from './magic-link.js';

const COOLDOWN_SECONDS = 45;

const form = document.getElementById('login-form');
const emailInput = document.getElementById('login-email');
const submitBtn = document.getElementById('login-submit');
const resultEl = document.getElementById('login-result');

let cooldownTimer = null;

function setStatus(message, state = '') {
  if (!resultEl) return;
  resultEl.textContent = message;
  resultEl.classList.remove('is-success', 'is-error');
  if (state) {
    resultEl.classList.add(state);
  }
}

function startCooldown(seconds = COOLDOWN_SECONDS) {
  if (!submitBtn) return;
  window.clearInterval(cooldownTimer);

  let remaining = seconds;
  submitBtn.disabled = true;
  submitBtn.textContent = `Resend Link (${remaining}s)`;

  cooldownTimer = window.setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      window.clearInterval(cooldownTimer);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send Sign-In Link';
      return;
    }
    submitBtn.textContent = `Resend Link (${remaining}s)`;
  }, 1000);
}

async function handleIncomingLink() {
  try {
    setStatus('Verifying your sign-in link...');
    const { attempted, user } = await completeMagicLinkSignIn();
    if (!attempted) {
      setStatus('');
      return;
    }

    setStatus(`Signed in as ${user?.email ?? 'clinic account'}. Redirecting...`, 'is-success');
    window.location.replace(getSafeNextUrl('./dashboard.html'));
  } catch (error) {
    setStatus(error?.message || 'Could not complete magic-link sign-in.', 'is-error');
  }
}

form?.addEventListener('submit', async (event) => {
  event.preventDefault();

  const email = emailInput?.value.trim() ?? '';
  if (!email || !emailInput?.checkValidity()) {
    setStatus('Enter a valid clinic or dentist email address.', 'is-error');
    emailInput?.focus();
    return;
  }

  try {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending Link...';

    const sentTo = await requestMagicLink(email);
    setStatus(
      `Sign-in link sent to ${sentTo}. Open it on this device to continue.`,
      'is-success'
    );
    startCooldown();
  } catch (error) {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Send Sign-In Link';
    setStatus(error?.message || 'Failed to send sign-in link.', 'is-error');
  }
});

handleIncomingLink();
