import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { auth } from '../../firebase/auth-service.js';
import { db } from '../../firebase/firebase-config.js';
import { renderHeader } from '../../components/header.js';
import { renderFooter } from '../../components/footer.js';
import { getStageMeta } from '../cases/case-status.js';

renderHeader('#header-slot');
renderFooter('#footer-slot');

const els = {
  clinicName: document.querySelector('#dash-clinic-name'),
  clinicMeta: document.querySelector('#dash-clinic-meta'),
  submitBtn: document.querySelector('#dash-submit-case'),
  casesCount: document.querySelector('#dash-cases-count'),
  casesList: document.querySelector('#dash-cases-list'),
  dialog: document.querySelector('#clinic-case-dialog'),
  dialogBody: document.querySelector('#clinic-case-dialog-body'),
  dialogTrackLink: document.querySelector('#clinic-dialog-track-link'),
};

const casesById = new Map();

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDetailsHtml(id, data) {
  const clinic = data.clinic || {};
  const restoration = data.restoration || {};
  const attachments = data.attachments || {};
  const files = Array.isArray(attachments.metadata) ? attachments.metadata : [];
  const stage = getStageMeta(data.status || 'received');

  const teeth =
    Array.isArray(restoration.selectedTeeth) && restoration.selectedTeeth.length
      ? restoration.selectedTeeth.join(', ')
      : restoration.toothNumbers || '—';

  const rx =
    Array.isArray(restoration.rxChecklist) && restoration.rxChecklist.length
      ? restoration.rxChecklist.join(', ')
      : '—';

  return `
    <h3>${escapeHtml(data.trackingCode || id)} · ${escapeHtml(restoration.caseType || 'Case')}</h3>
    <p class="muted">Ref: <code>${escapeHtml(id)}</code> · Status: <strong>${escapeHtml(stage.label)}</strong></p>
    <dl class="dash-detail-grid">
      <div><dt>Patient Ref</dt><dd>${escapeHtml(restoration.patientRef || '—')}</dd></div>
      <div><dt>Teeth (FDI)</dt><dd>${escapeHtml(teeth)}</dd></div>
      <div><dt>Shade / Stump</dt><dd>${escapeHtml(restoration.shade || '—')} / ${escapeHtml(restoration.stumpShade || '—')}</dd></div>
      <div><dt>Due Date</dt><dd>${escapeHtml(restoration.dueDate || 'Not set')}</dd></div>
      <div><dt>Dentist / PRC</dt><dd>${escapeHtml(clinic.dentistName || '—')} · ${escapeHtml(clinic.prcLicenseNumber || '—')}</dd></div>
      <div><dt>Rx Checklist</dt><dd>${escapeHtml(rx)}</dd></div>
      <div><dt>External Link</dt><dd>${attachments.externalFileLink ? escapeHtml(attachments.externalFileLink) : '—'}</dd></div>
      <div><dt>Files</dt><dd>${files.length ? files.map((f) => escapeHtml(f.name)).join(', ') : 'Metadata only / none'}</dd></div>
      <div><dt>Notes</dt><dd>${escapeHtml(restoration.notes || '—')}</dd></div>
    </dl>
  `;
}

function renderCases(docs) {
  casesById.clear();

  if (els.casesCount) {
    els.casesCount.textContent = `${docs.length} case${docs.length === 1 ? '' : 's'}`;
  }

  if (!docs.length) {
    els.casesList.innerHTML = '<p class="muted">No cases linked to this clinic account yet.</p>';
    return;
  }

  els.casesList.innerHTML = docs
    .map((snap) => {
      const data = snap.data() || {};
      casesById.set(snap.id, data);

      const code = data.trackingCode || snap.id;
      const type = data.restoration?.caseType || 'Case';
      const patient = data.restoration?.patientRef || 'No ref';
      const stage = getStageMeta(data.status || 'received');
      const trackHref = `./track-case.html?ref=${encodeURIComponent(snap.id)}`;

      return `
        <article class="dash-case-row" data-case-id="${escapeHtml(snap.id)}">
          <div class="dash-case-main">
            <strong>${escapeHtml(code)}</strong>
            <span class="badge">${escapeHtml(stage.label)}</span>
            <div class="muted">${escapeHtml(type)} · Patient: ${escapeHtml(patient)}</div>
          </div>
          <div class="dash-case-actions">
            <button type="button" class="btn btn-secondary btn-small" data-open-details="${escapeHtml(snap.id)}">
              Details
            </button>
            <a class="btn btn-small" href="${trackHref}">Track</a>
          </div>
        </article>
      `;
    })
    .join('');
}

async function guardClinicAccess() {
  const mod = await import('../auth/auth-guard.js');
  if (typeof mod.requireRole === 'function') {
    const session = await mod.requireRole('clinic-approved');
    if (session?.user) return session.user;
  }
  const currentUser = auth.currentUser;
  if (typeof mod.getUserAccess === 'function' && currentUser) {
    const access = await mod.getUserAccess(currentUser.uid, currentUser.email);
    if (access.role === 'admin') {
      window.location.replace('./admin.html');
      return null;
    }
    if (access.clinicStatus === 'approved') {
      return currentUser;
    }
  }
  window.location.replace('./login.html');
  return null;
}

async function safeGetDoc(ref) {
  try {
    const snap = await getDoc(ref);
    return snap.exists() ? snap.data() : {};
  } catch {
    return {};
  }
}

async function loadClinicCases(user) {
  const casesCol = collection(db, 'cases');
  const email = (user.email || '').trim().toLowerCase();

  const queries = [
    { label: 'submittedByUid', q: query(casesCol, where('submittedByUid', '==', user.uid)) },
    { label: 'ownerUid', q: query(casesCol, where('ownerUid', '==', user.uid)) },
  ];

  if (email) {
    queries.push(
      { label: 'clinic.contactEmail', q: query(casesCol, where('clinic.contactEmail', '==', email)) },
      { label: 'clinic.email', q: query(casesCol, where('clinic.email', '==', email)) },
      { label: 'clinicEmail', q: query(casesCol, where('clinicEmail', '==', email)) }
    );
  }

  const docsById = new Map();
  const errors = [];

  for (const item of queries) {
    try {
      const snap = await getDocs(item.q);
      for (const d of snap.docs) {
        docsById.set(d.id, d);
      }
    } catch (err) {
      console.warn(`[dashboard] ${item.label} query failed:`, err);
      errors.push(`${item.label}: ${err?.code || err?.message || 'error'}`);
    }
  }

  return {
    docs: Array.from(docsById.values()),
    hadPermissionError: errors.some((e) => e.includes('permission-denied')),
    errors,
  };
}

async function initDashboard() {
  const user = await guardClinicAccess();
  if (!user) return;

  const email = (user.email || '').trim().toLowerCase();
  const [u, c, a] = await Promise.all([
    safeGetDoc(doc(db, 'users', user.uid)),
    safeGetDoc(doc(db, 'clinics', user.uid)),
    email ? safeGetDoc(doc(db, 'approved_emails', email)) : Promise.resolve({}),
  ]);

  const clinicName =
    c.clinicName || c.name || a.clinicName || a.practiceName || u.clinicName || 'Approved Clinic';
  const dentist = c.dentistName || a.dentistName || u.dentistName || user.email || '';
  const prc = c.prcLicenseNumber || c.prcLicense || a.prcLicense || '';

  if (els.clinicName) els.clinicName.textContent = clinicName;
  if (els.clinicMeta) {
    els.clinicMeta.textContent = [dentist, prc ? `PRC ${prc}` : ''].filter(Boolean).join(' · ');
  }

  if (els.submitBtn) els.submitBtn.href = './submit-case.html';

  const { docs, hadPermissionError, errors } = await loadClinicCases(user);
  if (docs.length || !hadPermissionError) {
    renderCases(docs);
  } else {
    if (els.casesCount) els.casesCount.textContent = '';
    els.casesList.innerHTML = `<p class="muted">My Cases query is waiting on Firestore rules for clinic case reads (${escapeHtml(errors.join(' | '))}).</p>`;
  }
}

els.casesList?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-open-details]');
  if (!btn) return;

  const id = btn.dataset.openDetails;
  const data = casesById.get(id);
  if (!data || !els.dialog || !els.dialogBody) return;

  els.dialogBody.innerHTML = formatDetailsHtml(id, data);
  if (els.dialogTrackLink) {
    els.dialogTrackLink.href = `./track-case.html?ref=${encodeURIComponent(id)}`;
  }
  els.dialog.showModal();
});

initDashboard();
