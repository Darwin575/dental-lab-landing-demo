import { getUserAccess } from './auth-guard.js';

function resolveDestination(access) {
  const nextUrl = getSafeNextUrl('');

  if (access.role === 'admin') {
    if (nextUrl.includes('admin.html')) return nextUrl;
    return './admin.html';
  }

  if (access.clinicStatus === 'approved') {
    if (nextUrl.includes('dashboard.html')) return nextUrl;
    return './dashboard.html';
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
