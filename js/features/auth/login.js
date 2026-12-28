import { renderHeader } from '../../components/header.js';
import { renderFooter } from '../../components/footer.js';
import { getUserAccess } from './auth-guard.js';
import { completeMagicLinkSignIn } from './magic-link.js';

// Mount shell immediately so header/footer never depend on auth or Firestore
renderHeader('#header-slot');
renderFooter('#footer-slot');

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
