import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { db } from '../../firebase/firebase-config.js';
import { auth } from '../../firebase/auth-service.js';
import { renderHeader } from '../../components/header.js';
import { renderFooter } from '../../components/footer.js';
import { renderCaseTimeline } from '../../components/case-timeline.js';
import { getStageMeta } from './case-status.js';

renderHeader('#header-slot');
renderFooter('#footer-slot');

const form = document.querySelector('#track-form');
const input = document.querySelector('#track-ref-input');
const feedback = document.querySelector('#track-feedback');
const view = document.querySelector('#track-view');
const stepper = document.querySelector('#track-stepper');
const backLink = document.querySelector('#track-back-link');

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function setFeedback(message, isError = false) {
  if (!feedback) return;
  if (!message) {
    feedback.innerHTML = '';
    return;
  }
  const cls = isError ? 'tracker-error' : 'muted';
  feedback.innerHTML = `<p class="${cls}">${escapeHtml(message)}</p>`;
}

function normalizeRefInput(rawRef = '') {
  const ref = String(rawRef || '').trim();
  if (!ref) {
    return { ok: false, message: 'Enter a Case Reference ID from your submission receipt.' };
  }

  if (/^ND-[A-Z0-9]{4,8}$/i.test(ref)) {
    return {
      ok: false,
      message:
        'This demo tracks by Case Reference ID (the Firestore document ID on your receipt), not the short ND- code.',
    };
  }

  return { ok: true, id: ref };
}

function renderCase(id, data) {
  setFeedback('');
  if (view) view.hidden = false;

  const clinic = data.clinic || {};
  const restoration = data.restoration || {};
  const stage = getStageMeta(data.status || 'received');

  const clinicEl = document.querySelector('#track-clinic');
  const typeEl = document.querySelector('#track-case-type');
  const metaEl = document.querySelector('#track-meta');
  const pillEl = document.querySelector('#track-status-pill');
  const etaEl = document.querySelector('#track-eta-title');

  if (clinicEl) {
    clinicEl.textContent = clinic.clinicName || clinic.name || 'Clinic Intake';
  }
  if (typeEl) {
    typeEl.textContent = restoration.caseType || 'Dental Case';
  }
  if (metaEl) {
    const patientRef = restoration.patientRef || data.patientRef || '';
    const parts = [
      `Ref: ${id}`,
      data.trackingCode ? `Code: ${data.trackingCode}` : '',
      patientRef ? `Patient: ${patientRef}` : '',
    ].filter(Boolean);
    metaEl.textContent = parts.join(' · ');
  }
  if (pillEl) pillEl.textContent = stage.label;
  if (etaEl) {
    etaEl.textContent = restoration.dueDate
      ? `Requested due date: ${restoration.dueDate}`
      : 'Estimated completion: Not available';
  }

  renderCaseTimeline(stepper, {
    status: data.status || 'received',
    timeline: data.timeline || [],
  });
}

async function lookupCase(rawRef) {
  const check = normalizeRefInput(rawRef);
  if (!check.ok) {
    if (view) view.hidden = true;
    setFeedback(check.message, true);
    return;
  }

  if (view) view.hidden = true;
  setFeedback('Looking up case…');

  try {
    const snap = await getDoc(doc(db, 'cases', check.id));
    if (!snap.exists()) {
      setFeedback(
        'No case found for that Reference ID. Check the ID from your submission receipt.',
        true,
      );
      return;
    }
    renderCase(snap.id, snap.data() || {});
  } catch (err) {
    setFeedback(err?.message || 'Unable to load case right now.', true);
  }
}

// Keep back link safe for guests; upgrade when signed in as admin/approved clinic
onAuthStateChanged(auth, async (user) => {
  if (!user || !backLink) return;
  try {
    const mod = await import('../auth/auth-guard.js');
    if (typeof mod.getUserAccess !== 'function') return;
    const access = await mod.getUserAccess(user.uid);
    if (access.role === 'admin') {
      backLink.href = './admin.html';
      backLink.textContent = '← Admin';
    } else if (access.clinicStatus === 'approved') {
      backLink.href = './dashboard.html';
      backLink.textContent = '← Dashboard';
    }
  } catch {
    // Keep ./index.html fallback
  }
});

form?.addEventListener('submit', (event) => {
  event.preventDefault();
  const ref = input?.value.trim() || '';
  if (!ref) {
    setFeedback('Enter a Case Reference ID from your submission receipt.', true);
    return;
  }

  const url = new URL(window.location.href);
  url.searchParams.set('id', ref);
  url.searchParams.delete('ref');
  window.history.replaceState({}, '', url);
  lookupCase(ref);
});

const params = new URLSearchParams(window.location.search);
const initialRef = params.get('id') || params.get('ref') || '';
if (initialRef) {
  if (input) input.value = initialRef;
  lookupCase(initialRef);
}
