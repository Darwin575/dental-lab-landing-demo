import {
  doc,
  getDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { db } from '../../firebase/firebase-config.js';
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

const auth = getAuth();
const googleProvider = new GoogleAuthProvider();

const form = document.querySelector('#login-form');
const emailInput = document.querySelector('#login-email');
const submitBtn = document.querySelector('#login-submit');
const googleBtn = document.querySelector('#google-login-btn');
const defaultSubmitLabel = submitBtn?.textContent?.trim() || 'Send Sign-In Link';
const defaultGoogleLabel = googleBtn?.textContent?.trim() || 'Continue with Google';
let countdownTimer = null;

function setStatus(message, stateClass = '') {
  const el = document.querySelector('#login-result');
  if (!el) return;
  el.textContent = message;
  el.className = stateClass ? `auth-result ${stateClass}` : 'auth-result';
}

function setBusy(isBusy) {
  if (submitBtn && !countdownTimer) submitBtn.disabled = isBusy;
  if (googleBtn) googleBtn.disabled = isBusy;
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

  if (access?.role === 'admin') {
    if (nextUrl.includes('admin.html')) return nextUrl;
    return './admin.html';
  }

  if (access?.clinicStatus === 'approved') {
    if (nextUrl.includes('dashboard.html')) return nextUrl;
    // Swap to './dashboard.html' once published.
    return './submit-case.html';
  }

  return './login.html';
}

async function checkApprovedEmail(email) {
  const accessSnap = await getDoc(doc(db, 'approved_emails', email));

  if (!accessSnap.exists()) {
    return {
      allowed: false,
      message:
        'No clinic record found for that email yet. Submit a guest case first to request access.',
    };
  }

  const data = accessSnap.data() || {};
  const role = String(data.role || '').toLowerCase();
  const status = String(data.status || 'pending').toLowerCase();

  if (role === 'admin' || status === 'admin' || status === 'approved') {
    return { allowed: true, data };
  }

  if (status === 'pending') {
    return {
      allowed: false,
      message:
        'Your email is in our system and pending admin approval. You can still submit a guest case and track it using your Reference ID.',
    };
  }

  if (status === 'rejected') {
    return {
      allowed: false,
      message:
        'This clinic email was not approved. Please contact the lab administrator.',
    };
  }

  return {
    allowed: false,
    message: 'Account status is not eligible for sign-in.',
  };
}

async function finishSignedInUser(user) {
  const email = (user?.email || '').trim().toLowerCase();
  if (!email) {
    await signOut(auth);
    setStatus('No email address was returned by your Google account.', 'is-error');
    return;
  }

  const approval = await checkApprovedEmail(email);
  if (!approval.allowed) {
    await signOut(auth);
    setStatus(approval.message, 'is-error');
    return;
  }

  let access = null;
  try {
    access = await getUserAccess(user.uid, email);
  } catch (err) {
    console.warn('[login] getUserAccess fallback:', err);
  }

  const resolvedAccess = {
    ...access,
    role: access?.role || approval.data?.role,
    clinicStatus:
      access?.clinicStatus ||
      (approval.data?.status === 'approved' ? 'approved' : access?.clinicStatus),
  };

  const destination = resolveDestination(resolvedAccess);
  setStatus(`Signed in as ${email}. Redirecting...`, 'is-success');
  window.location.replace(destination);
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

googleBtn?.addEventListener('click', async () => {
  setBusy(true);
  if (googleBtn) googleBtn.textContent = 'Signing in...';
  setStatus('Opening Google sign-in...');

  try {
    const result = await signInWithPopup(auth, googleProvider);
    await finishSignedInUser(result.user);
  } catch (error) {
    console.error('[login] Google sign-in failed:', error);
    const code = error?.code ? `${error.code}: ` : '';
    setStatus(`${code}${error?.message || 'Google sign-in failed.'}`, 'is-error');
  } finally {
    if (googleBtn) googleBtn.textContent = defaultGoogleLabel;
    setBusy(false);
  }
});

form?.addEventListener('submit', async (event) => {
  event.preventDefault();

  const email = (emailInput?.value || '').trim().toLowerCase();
  if (!email) {
    setStatus('Please enter a valid email address.', 'is-error');
    emailInput?.focus();
    return;
  }

  setBusy(true);
  setStatus('Checking approval status...');

  try {
    const approval = await checkApprovedEmail(email);
    if (!approval.allowed) {
      clearCooldown();
      setStatus(approval.message, 'is-error');
      return;
    }

    setStatus('Sending sign-in link...');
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
  } finally {
    setBusy(false);
  }
});

async function handleIncomingLink() {
  let user = null;

  try {
    setStatus('Verifying your sign-in link...');
    const result = await completeMagicLinkSignIn();
    if (!result?.attempted) {
      setStatus('');
      return;
    }
    user = result.user;
  } catch (error) {
    console.error('[login] completeMagicLinkSignIn failed:', error);
    emailInput?.focus();
    setStatus(
      `${error?.message || 'Could not complete magic-link sign-in.'} If you pasted the link into another browser, enter your email above and try again.`,
      'is-error'
    );
    return;
  }

  try {
    await finishSignedInUser(user);
  } catch (error) {
    console.error('[login] finishSignedInUser failed after sign-in:', error);
    setStatus(
      `Signed in as ${user?.email ?? 'account'}, but profile lookup failed: ${error?.message || 'Missing or insufficient permissions.'}`,
      'is-error'
    );
  }
}

handleIncomingLink();
