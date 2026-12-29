import {
  arrayUnion,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { auth } from '../../firebase/auth-service.js';
import { db } from '../../firebase/firebase-config.js';
import { renderHeader } from '../../components/header.js';
import { renderFooter } from '../../components/footer.js';
import { getUserAccess } from '../auth/auth-guard.js';

// Mount shell immediately so header/footer never depend on auth or Firestore.
renderHeader('#header-slot');
renderFooter('#footer-slot');

const els = {
  refreshBtn: document.querySelector('#admin-refresh-btn'),
  gateSection: document.querySelector('#admin-gate'),
  gateMessage: document.querySelector('#admin-gate-message'),
  gateActions: document.querySelector('#admin-gate-actions'),
  workspace: document.querySelector('#admin-workspace'),
  feedback: document.querySelector('#admin-feedback'),

  kpiPendingClinics: document.querySelector('#kpi-pending-clinics'),
  kpiActiveCases: document.querySelector('#kpi-active-cases'),
  kpiGuestCases: document.querySelector('#kpi-guest-cases'),
  kpiMissingFiles: document.querySelector('#kpi-missing-files'),

  tabCases: document.querySelector('#tab-cases'),
  tabClinics: document.querySelector('#tab-clinics'),
  panelCases: document.querySelector('#panel-cases'),
  panelClinics: document.querySelector('#panel-clinics'),

  searchInput: document.querySelector('#admin-search-input'),
  casesFilters: document.querySelector('#cases-filters'),
  clinicsFilters: document.querySelector('#clinics-filters'),
  filterCaseStatus: document.querySelector('#filter-case-status'),
  filterSubmissionType: document.querySelector('#filter-submission-type'),
  filterClinicStatus: document.querySelector('#filter-clinic-status'),

  casesList: document.querySelector('#cases-list'),
  clinicsList: document.querySelector('#clinics-list'),

  inspector: document.querySelector('#case-inspector'),
  inspectorTitle: document.querySelector('#inspector-title'),
  inspectorSubtitle: document.querySelector('#inspector-subtitle'),
  inspectorBody: document.querySelector('#inspector-body'),
  inspectorTimeline: document.querySelector('#inspector-timeline'),
  inspectorStatusSelect: document.querySelector('#inspector-status-select'),
  inspectorStatusNote: document.querySelector('#inspector-status-note'),
  inspectorSaveBtn: document.querySelector('#inspector-save-status-btn'),
  inspectorCloseBtn: document.querySelector('#inspector-close-btn'),
};

let activeAdminUid = null;
let activeTab = 'cases';
let clinicsData = [];
let casesData = [];
let inspectedCaseId = null;

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normalizeEmail(value = '') {
  return String(value || '').trim().toLowerCase();
}

function normalizeStatus(value = '') {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized || 'pending';
}

function setFeedback(message = '', isError = false) {
  if (!els.feedback) return;
  els.feedback.textContent = message;
  els.feedback.classList.toggle('is-error', isError);
}

function setGateState(message, { showActions = false, hideGate = false } = {}) {
  if (els.gateMessage) els.gateMessage.textContent = message;
  if (els.gateActions) els.gateActions.hidden = !showActions;
  if (els.gateSection) els.gateSection.hidden = hideGate;
}

function switchTab(tabName) {
  activeTab = tabName === 'clinics' ? 'clinics' : 'cases';
  const isCases = activeTab === 'cases';

  els.tabCases?.classList.toggle('is-active', isCases);
  els.tabCases?.setAttribute('aria-selected', String(isCases));
  els.tabClinics?.classList.toggle('is-active', !isCases);
  els.tabClinics?.setAttribute('aria-selected', String(!isCases));

  if (els.panelCases) els.panelCases.hidden = !isCases;
  els.panelCases?.classList.toggle('is-active', isCases);
  if (els.panelClinics) els.panelClinics.hidden = isCases;
  els.panelClinics?.classList.toggle('is-active', !isCases);

  if (els.casesFilters) els.casesFilters.hidden = !isCases;
  if (els.clinicsFilters) els.clinicsFilters.hidden = isCases;

  renderActiveQueue();
}

function hasMissingFiles(item) {
  return item.filesMeta.length === 0 && !item.externalFileLink;
}

function matchesClinicFilter(status, filterValue) {
  const normalizedStatus = normalizeStatus(status);
  if (filterValue === 'all') return true;
  if (filterValue === 'approved') return normalizedStatus === 'approved';
  if (filterValue === 'rejected') return normalizedStatus === 'rejected';
  return normalizedStatus !== 'approved';
}

function updateKpis() {
  const pendingCount = clinicsData.filter(
    (c) => normalizeStatus(c.status) !== 'approved'
  ).length;
  const activeCount = casesData.filter((c) => (c.status || 'received') !== 'delivered').length;
  const guestCount = casesData.filter((c) => c.submissionType === 'guest_intake').length;
  const missingFilesCount = casesData.filter(hasMissingFiles).length;

  if (els.kpiPendingClinics) els.kpiPendingClinics.textContent = String(pendingCount);
  if (els.kpiActiveCases) els.kpiActiveCases.textContent = String(activeCount);
  if (els.kpiGuestCases) els.kpiGuestCases.textContent = String(guestCount);
  if (els.kpiMissingFiles) els.kpiMissingFiles.textContent = String(missingFilesCount);
}

function matchesSearch(fields, term) {
  if (!term) return true;
  return fields.some((f) => String(f || '').toLowerCase().includes(term));
}

function renderCasesQueue() {
  if (!els.casesList) return;
  const term = (els.searchInput?.value || '').trim().toLowerCase();
  const statusFilter = els.filterCaseStatus?.value || 'all';
  const intakeFilter = els.filterSubmissionType?.value || 'all';

  const filtered = casesData.filter((item) => {
    const statusOk = statusFilter === 'all' || (item.status || 'received') === statusFilter;
    const intakeOk = intakeFilter === 'all' || (item.submissionType || 'verified_clinic') === intakeFilter;
    const searchOk = matchesSearch(
      [
        item.trackingCode,
        item.patientRef,
        item.clinicName,
        item.dentistName,
        item.prcLicense,
        item.contactEmail,
        item.id,
      ],
      term
    );
    return statusOk && intakeOk && searchOk;
  });

  if (!filtered.length) {
    els.casesList.innerHTML = '<p class="muted">No matching cases in the queue.</p>';
    return;
  }

  els.casesList.innerHTML = '';
  for (const item of filtered) {
    const card = document.createElement('article');
    card.className = 'admin-queue-item';
    card.innerHTML = `
      <div class="queue-item-main">
        <strong>${escapeHtml(item.trackingCode || item.id)}</strong>
        <span class="badge">${escapeHtml(item.status || 'received')}</span>
        <span class="badge">${escapeHtml(item.submissionType || 'verified_clinic')}</span>
        <div class="muted">
          ${escapeHtml(item.clinicName || item.contactEmail || 'Clinic')}
          ${item.dentistName ? ` · Dr. ${escapeHtml(item.dentistName)}` : ''}
          ${item.patientRef ? ` · Ref: ${escapeHtml(item.patientRef)}` : ''}
        </div>
      </div>
      <div class="queue-item-actions">
        <button type="button" class="btn btn-small btn-secondary" data-inspect-case="${escapeHtml(item.id)}">
          Inspect
        </button>
      </div>
    `;
    card.querySelector('[data-inspect-case]')?.addEventListener('click', () => openInspector(item.id));
    els.casesList.append(card);
  }
}

function renderClinicsQueue() {
  if (!els.clinicsList) return;
  const term = (els.searchInput?.value || '').trim().toLowerCase();
  const statusFilter = els.filterClinicStatus?.value || 'pending';

  const filtered = clinicsData.filter((item) => {
    const statusOk = matchesClinicFilter(item.status, statusFilter);
    const searchOk = matchesSearch(
      [item.clinicName, item.dentistName, item.email, item.prcLicense, item.status, item.id],
      term
    );
    return statusOk && searchOk;
  });

  if (!filtered.length) {
    els.clinicsList.innerHTML = '<p class="muted">No clinics match this filter.</p>';
    return;
  }

  els.clinicsList.innerHTML = '';
  for (const item of filtered) {
    const status = normalizeStatus(item.status);
    const isApproved = status === 'approved';
    const card = document.createElement('article');
    card.className = 'admin-queue-item';
    card.innerHTML = `
      <div class="queue-item-main">
        <strong>${escapeHtml(item.clinicName || item.email || item.id)}</strong>
        <span class="badge">${escapeHtml(status)}</span>
        <div class="muted">
          ${escapeHtml(item.email || 'No email')}
          ${item.dentistName ? ` · Dr. ${escapeHtml(item.dentistName)}` : ''}
          ${item.prcLicense ? ` · PRC: ${escapeHtml(item.prcLicense)}` : ''}
        </div>
      </div>
      <div class="queue-item-actions">
        <button type="button" class="btn btn-small" data-action="approve" ${isApproved ? 'disabled' : ''}>
          ${isApproved ? 'Approved' : 'Approve'}
        </button>
        <button type="button" class="btn btn-small btn-secondary" data-action="reject">
          Reject
        </button>
      </div>
    `;

    card.querySelector('[data-action="approve"]')?.addEventListener('click', () =>
      setClinicStatus(item, 'approved')
    );
    card.querySelector('[data-action="reject"]')?.addEventListener('click', () =>
      setClinicStatus(item, 'rejected')
    );
    els.clinicsList.append(card);
  }
}

function renderActiveQueue() {
  if (activeTab === 'clinics') {
    renderClinicsQueue();
  } else {
    renderCasesQueue();
  }
}

async function setClinicStatus(clinic, nextStatus) {
  try {
    const emailKey = normalizeEmail(clinic.email || clinic.contactEmail || clinic.id);
    setFeedback(`Updating ${clinic.clinicName || emailKey || clinic.id} to ${nextStatus}...`);

    if (emailKey) {
      await setDoc(
        doc(db, 'approved_emails', emailKey),
        {
          email: emailKey,
          status: nextStatus,
          ...(clinic.clinicId ? { clinicId: clinic.clinicId } : {}),
          ...(clinic.clinicName && clinic.clinicName !== '—' ? { clinicName: clinic.clinicName } : {}),
          ...(clinic.dentistName && clinic.dentistName !== '—' ? { dentistName: clinic.dentistName } : {}),
          ...(clinic.prcLicense && clinic.prcLicense !== '—' ? { prcLicense: clinic.prcLicense } : {}),
          ...(clinic.region && clinic.region !== '—' ? { region: clinic.region } : {}),
          reviewedBy: activeAdminUid,
          updatedAt: serverTimestamp(),
          ...(nextStatus === 'approved' ? { approvedAt: serverTimestamp() } : {}),
          ...(nextStatus === 'rejected' ? { rejectedAt: serverTimestamp() } : {}),
        },
        { merge: true }
      );
    }

    if (clinic.clinicId) {
      await setDoc(
        doc(db, 'clinics', clinic.clinicId),
        {
          status: nextStatus,
          reviewedBy: activeAdminUid,
          reviewedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    if (clinic.userId) {
      await setDoc(
        doc(db, 'users', clinic.userId),
        {
          role: 'clinic',
          clinicStatus: nextStatus,
          ...(emailKey ? { email: emailKey } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    setFeedback(`Clinic marked as ${nextStatus}.`);
    await loadAdminQueues();
  } catch (error) {
    console.error('[admin] setClinicStatus failed:', error);
    setFeedback(error?.message || 'Failed to update clinic status.', true);
  }
}

function normalizeCaseForInspect(item = {}) {
  const fdiText = Array.isArray(item.teethFdi)
    ? item.teethFdi.length
      ? item.teethFdi.join(', ')
      : '—'
    : item.teethFdi || '—';

  const rxText = Array.isArray(item.rxChecklist) && item.rxChecklist.length
    ? item.rxChecklist.join(', ')
    : '—';

  const filesText = Array.isArray(item.filesMeta) && item.filesMeta.length
    ? item.filesMeta
        .map((f) => `${f.label || f.slot || 'File'}: ${f.name || 'unnamed'}`)
        .join(' · ')
    : 'None';

  return {
    id: item.id || '—',
    trackingCode: item.trackingCode || item.id || '—',
    status: item.status || 'received',
    submissionType: item.submissionType || 'guest_intake',
    clinicName: item.clinicName || '—',
    practiceName: item.practiceName || '—',
    dentistName: item.dentistName || '—',
    prcLicense: item.prcLicense || '—',
    contactEmail: item.contactEmail || '—',
    contactPhone: item.contactPhone || '—',
    region: item.region || '—',
    country: item.country || '—',
    patientRef: item.patientRef || '—',
    caseType: item.caseType || '—',
    teethFdi: fdiText,
    shade: item.shade || '—',
    stumpShade: item.stumpShade || '—',
    dueDate: item.dueDate || '—',
    rxChecklist: rxText,
    filesMeta: filesText,
    externalFileLink: item.externalFileLink || '—',
    notes: item.notes || '—',
  };
}

function openInspector(caseId) {
  const rawItem = casesData.find((c) => c.id === caseId);
  if (!rawItem || !els.inspector) return;

  const item = normalizeCaseForInspect(rawItem);
  inspectedCaseId = caseId;

  if (els.inspectorTitle) els.inspectorTitle.textContent = item.trackingCode;
  if (els.inspectorSubtitle) {
    els.inspectorSubtitle.textContent = `${item.clinicName} · Ref: ${item.id} · ${item.status}`;
  }

  if (els.inspectorBody) {
    els.inspectorBody.innerHTML = `
      <dl class="inspector-grid">
        <div><dt>Reference ID</dt><dd><code>${escapeHtml(item.id)}</code></dd></div>
        <div><dt>Intake Type</dt><dd>${escapeHtml(item.submissionType)}</dd></div>
        <div><dt>Clinic</dt><dd>${escapeHtml(item.clinicName)}</dd></div>
        <div><dt>Practice</dt><dd>${escapeHtml(item.practiceName)}</dd></div>
        <div><dt>Dentist</dt><dd>${escapeHtml(item.dentistName)}</dd></div>
        <div><dt>PRC License</dt><dd>${escapeHtml(item.prcLicense)}</dd></div>
        <div><dt>Email</dt><dd>${escapeHtml(item.contactEmail)}</dd></div>
        <div><dt>Phone / Viber</dt><dd>${escapeHtml(item.contactPhone)}</dd></div>
        <div><dt>Location</dt><dd>${escapeHtml(item.country)}${item.region !== '—' ? ` · ${escapeHtml(item.region)}` : ''}</dd></div>
        <div><dt>Patient Ref</dt><dd>${escapeHtml(item.patientRef)}</dd></div>
        <div><dt>Category</dt><dd>${escapeHtml(item.caseType)}</dd></div>
        <div><dt>FDI Teeth</dt><dd>${escapeHtml(item.teethFdi)}</dd></div>
        <div><dt>Shade / Stump</dt><dd>${escapeHtml(item.shade)} / ${escapeHtml(item.stumpShade)}</dd></div>
        <div><dt>Due Date</dt><dd>${escapeHtml(item.dueDate)}</dd></div>
        <div><dt>Web Rx Specs</dt><dd>${escapeHtml(item.rxChecklist)}</dd></div>
        <div><dt>Files</dt><dd>${escapeHtml(item.filesMeta)}</dd></div>
        <div><dt>External Link</dt><dd>${escapeHtml(item.externalFileLink)}</dd></div>
        <div><dt>Notes</dt><dd>${escapeHtml(item.notes)}</dd></div>
      </dl>
    `;
  }

  if (els.inspectorTimeline) {
    const events = Array.isArray(rawItem.timeline) ? rawItem.timeline : [];
    els.inspectorTimeline.innerHTML = events.length
      ? `<ul>${events
          .map(
            (ev) =>
              `<li><strong>${escapeHtml(ev.status || '')}</strong>${ev.note ? ` — ${escapeHtml(ev.note)}` : ''}</li>`
          )
          .join('')}</ul>`
      : '<p class="muted">No milestone notes recorded yet.</p>';
  }

  if (els.inspectorStatusSelect) els.inspectorStatusSelect.value = item.status;
  if (els.inspectorStatusNote) els.inspectorStatusNote.value = '';

  if (typeof els.inspector.showModal === 'function') {
    els.inspector.showModal();
  } else {
    els.inspector.setAttribute('open', '');
  }
}

function closeInspector() {
  inspectedCaseId = null;
  if (!els.inspector) return;
  if (typeof els.inspector.close === 'function' && els.inspector.open) {
    els.inspector.close();
  } else {
    els.inspector.removeAttribute('open');
  }
}

async function saveInspectorStatus() {
  if (!inspectedCaseId) return;
  const nextStatus = els.inspectorStatusSelect?.value || 'received';
  const note = (els.inspectorStatusNote?.value || '').trim();

  try {
    if (els.inspectorSaveBtn) els.inspectorSaveBtn.disabled = true;
    setFeedback('Saving case status...');

    const payload = {
      status: nextStatus,
      updatedBy: activeAdminUid,
      updatedAt: serverTimestamp(),
      timeline: arrayUnion({
        status: nextStatus,
        note,
        by: activeAdminUid,
        at: new Date().toISOString(),
      }),
    };

    await updateDoc(doc(db, 'cases', inspectedCaseId), payload);
    setFeedback(`Case updated to ${nextStatus}.`);
    closeInspector();
    await loadAdminQueues();
  } catch (error) {
    console.error('[admin] saveInspectorStatus failed:', error);
    setFeedback(error?.message || 'Failed to save case status.', true);
  } finally {
    if (els.inspectorSaveBtn) els.inspectorSaveBtn.disabled = false;
  }
}

function mergeClinicApprovals(approvedSnap, clinicsSnap, usersSnap) {
  const byKey = new Map();

  const upsert = (key, patch) => {
    const existing = byKey.get(key) || {
      id: key,
      email: key.includes('@') ? key : '',
      status: 'pending',
      clinicName: '—',
      practiceName: '—',
      dentistName: '—',
      prcLicense: '—',
      region: '—',
      clinicId: null,
      userId: null,
    };

    byKey.set(key, {
      ...existing,
      ...patch,
      email: patch.email || existing.email || (key.includes('@') ? key : ''),
      clinicName:
        patch.clinicName && patch.clinicName !== '—'
          ? patch.clinicName
          : existing.clinicName,
      practiceName:
        patch.practiceName && patch.practiceName !== '—'
          ? patch.practiceName
          : existing.practiceName,
      dentistName:
        patch.dentistName && patch.dentistName !== '—'
          ? patch.dentistName
          : existing.dentistName,
      prcLicense:
        patch.prcLicense && patch.prcLicense !== '—'
          ? patch.prcLicense
          : existing.prcLicense,
      region: patch.region && patch.region !== '—' ? patch.region : existing.region,
      clinicId: patch.clinicId || existing.clinicId,
      userId: patch.userId || existing.userId,
      status: patch.status ? normalizeStatus(patch.status) : normalizeStatus(existing.status),
    });
  };

  for (const d of approvedSnap.docs) {
    const raw = d.data() || {};
    const email = normalizeEmail(raw.email || d.id);
    const key = email || d.id;
    upsert(key, {
      id: key,
      email,
      status: normalizeStatus(raw.status || 'pending'),
      clinicName: raw.clinicName || raw.practiceName || '—',
      practiceName: raw.practiceName || raw.clinicName || '—',
      dentistName: raw.dentistName || '—',
      prcLicense: raw.prcLicense || '—',
      region: raw.region || '—',
      clinicId: raw.clinicId || null,
      userId: raw.userId || null,
    });
  }

  for (const d of clinicsSnap.docs) {
    const raw = d.data() || {};
    const email = normalizeEmail(raw.email || raw.contactEmail);
    const key = email || d.id;
    const existing = byKey.get(key);
    upsert(key, {
      id: key,
      email,
      clinicId: d.id,
      status: existing ? existing.status : normalizeStatus(raw.status || 'pending'),
      clinicName: raw.clinicName || raw.name || '—',
      practiceName: raw.practiceName || raw.clinicName || '—',
      dentistName: raw.dentistName || '—',
      prcLicense: raw.prcLicense || raw.prcLicenseNumber || '—',
      region: raw.region || '—',
    });
  }

  for (const d of usersSnap.docs) {
    const raw = d.data() || {};
    const email = normalizeEmail(raw.email);
    const role = String(raw.role || '').toLowerCase();
    const clinicStatus = normalizeStatus(raw.clinicStatus || '');
    if (!email && role !== 'clinic' && !raw.clinicStatus) continue;

    const key = email || d.id;
    const existing = byKey.get(key);
    const derivedStatus =
      existing?.status ||
      (role === 'clinic' && clinicStatus === 'pending' ? 'pending' : clinicStatus || 'pending');

    upsert(key, {
      id: key,
      email,
      userId: d.id,
      status: derivedStatus,
      clinicName: raw.clinicName || '—',
      dentistName: raw.dentistName || raw.name || '—',
      prcLicense: raw.prcLicense || '—',
    });
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const aApproved = normalizeStatus(a.status) === 'approved' ? 1 : 0;
    const bApproved = normalizeStatus(b.status) === 'approved' ? 1 : 0;
    if (aApproved !== bApproved) return aApproved - bApproved;
    return String(a.email || a.clinicName || a.id).localeCompare(
      String(b.email || b.clinicName || b.id)
    );
  });
}

async function loadAdminQueues() {
  if (els.refreshBtn) els.refreshBtn.disabled = true;
  setFeedback('Syncing queues...');

  try {
    const [approvedSnap, clinicsSnap, usersSnap, casesSnap] = await Promise.all([
      getDocs(collection(db, 'approved_emails')).catch(() => ({ docs: [] })),
      getDocs(collection(db, 'clinics')).catch(() => ({ docs: [] })),
      getDocs(collection(db, 'users')).catch(() => ({ docs: [] })),
      getDocs(query(collection(db, 'cases'), orderBy('createdAt', 'desc'))).catch(() =>
        getDocs(collection(db, 'cases'))
      ),
    ]);

    clinicsData = mergeClinicApprovals(approvedSnap, clinicsSnap, usersSnap);

    casesData = casesSnap.docs.map((d) => {
      const raw = d.data() || {};
      const clinic = raw.clinic || {};
      const restoration = raw.restoration || {};
      const attachments = raw.attachments || {};
      return {
        id: d.id,
        trackingCode: raw.trackingCode || d.id,
        status: raw.status || 'received',
        submissionType: raw.submissionType || 'guest_intake',
        clinicName: clinic.clinicName || clinic.name || raw.clinicName || '',
        practiceName: clinic.practiceName || raw.practiceName || '',
        dentistName: clinic.dentistName || raw.dentistName || '',
        prcLicense: clinic.prcLicense || clinic.prcLicenseNumber || raw.prcLicense || '',
        contactEmail: clinic.contactEmail || raw.contactEmail || '',
        contactPhone: clinic.contactPhone || raw.contactPhone || '',
        region: clinic.region || raw.region || '',
        country: clinic.country || raw.country || '',
        patientRef: restoration.patientRef || raw.patientRef || '',
        caseType: restoration.caseType || raw.caseType || '',
        teethFdi: restoration.selectedTeeth?.length
          ? restoration.selectedTeeth
          : restoration.toothNumbers || raw.teethFdi || [],
        shade: restoration.shade || raw.shade || '',
        stumpShade: restoration.stumpShade || raw.stumpShade || '',
        dueDate: restoration.dueDate || raw.dueDate || '',
        rxChecklist: Array.isArray(restoration.rxChecklist) ? restoration.rxChecklist : [],
        notes: restoration.notes || raw.notes || '',
        filesMeta: Array.isArray(attachments.files)
          ? attachments.files
          : Array.isArray(attachments.metadata)
            ? attachments.metadata
            : [],
        externalFileLink: attachments.externalFileLink || '',
        timeline: Array.isArray(raw.timeline) ? raw.timeline : [],
      };
    });

    updateKpis();
    renderActiveQueue();
    setFeedback('');
  } catch (error) {
    console.error('[admin] loadAdminQueues failed:', error);
    setFeedback(error?.message || 'Unable to load queues.', true);
  } finally {
    if (els.refreshBtn) els.refreshBtn.disabled = false;
  }
}

// Event wiring
els.refreshBtn?.addEventListener('click', () => loadAdminQueues());
els.tabCases?.addEventListener('click', () => switchTab('cases'));
els.tabClinics?.addEventListener('click', () => switchTab('clinics'));

els.searchInput?.addEventListener('input', renderActiveQueue);
els.filterCaseStatus?.addEventListener('change', renderCasesQueue);
els.filterSubmissionType?.addEventListener('change', renderCasesQueue);
els.filterClinicStatus?.addEventListener('change', renderClinicsQueue);

els.inspectorCloseBtn?.addEventListener('click', closeInspector);
els.inspectorSaveBtn?.addEventListener('click', saveInspectorStatus);

// Auth & role gate
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    setGateState('Please sign in with an administrator account to access this console.', {
      showActions: true,
    });
    if (els.workspace) els.workspace.hidden = true;
    return;
  }

  try {
    setGateState('Checking administrator access…');
    const access = await getUserAccess(user.uid);

    if (access?.role !== 'admin') {
      setGateState('Your account does not have administrator privileges.', {
        showActions: true,
      });
      if (els.workspace) els.workspace.hidden = true;
      return;
    }

    activeAdminUid = user.uid;
    setGateState('', { hideGate: true });
    if (els.workspace) els.workspace.hidden = false;
    if (els.refreshBtn) els.refreshBtn.disabled = false;

    await loadAdminQueues();
  } catch (error) {
    console.error('[admin] guard failed:', error);
    setGateState(error?.message || 'Failed to verify administrator access.', {
      showActions: true,
    });
  }
});
