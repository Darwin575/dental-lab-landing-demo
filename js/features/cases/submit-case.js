import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { renderHeader } from '../../components/header.js';
import { auth } from '../../firebase/auth-service.js';

const db = getFirestore();
const DRAFT_STORAGE_KEY = 'novadent_case_draft_v1';
const MAX_PREVIEW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB note threshold

const STEP_LABELS = {
  1: '1. Clinic & PRC',
  2: '2. Restoration Specs',
  3: '3. Scans & Review',
};

const state = {
  currentStep: 1,
  user: null,
  access: {
    role: 'guest',
    clinicStatus: 'none',
    clinicId: null,
    clinicName: '',
    dentistName: '',
    prcLicense: '',
    contactEmail: '',
    contactPhone: '',
    region: '',
  },
  selectedFiles: [],
};

const els = {};

function cacheElements() {
  els.form = document.getElementById('case-form');
  els.draftStatus = document.getElementById('draft-status');
  els.formResult = document.getElementById('form-result');
  els.reviewSummary = document.getElementById('review-summary');
  els.fileInput = document.getElementById('scan-files');
  els.filePreviewList = document.getElementById('file-preview-list');
  els.saveDraftBtn = document.getElementById('save-draft-btn');
  els.submitBtn = els.form?.querySelector('button[type="submit"]') || null;

  els.stepTabs = Array.from(document.querySelectorAll('.step-tab[data-step-target]'));
  els.steps = Array.from(document.querySelectorAll('.wizard-step[data-step]'));

  els.fields = {
    clinicName: document.getElementById('clinic-name'),
    dentistName: document.getElementById('dentist-name'),
    prcLicense: document.getElementById('prc-license'),
    contactEmail: document.getElementById('contact-email'),
    contactPhone: document.getElementById('contact-phone'),
    region: document.getElementById('region'),
    patientRef: document.getElementById('patient-ref'),
    caseType: document.getElementById('case-type'),
    toothNumbers: document.getElementById('tooth-numbers'),
    shade: document.getElementById('shade'),
    notes: document.getElementById('case-notes'),
    externalFileLink: document.getElementById('external-file-link'),
  };
}

function setDraftStatus(message, tone = 'neutral') {
  if (!els.draftStatus) return;
  els.draftStatus.textContent = message;
  els.draftStatus.classList.remove('is-success', 'is-error');
  if (tone === 'success') els.draftStatus.classList.add('is-success');
  if (tone === 'error') els.draftStatus.classList.add('is-error');
}

function setResultMessage(html, tone = 'neutral') {
  if (!els.formResult) return;
  els.formResult.innerHTML = html;
  els.formResult.classList.remove('is-success', 'is-error');
  if (tone === 'success') els.formResult.classList.add('is-success');
  if (tone === 'error') els.formResult.classList.add('is-error');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

function collectFormData() {
  return {
    clinicName: els.fields.clinicName?.value.trim() || '',
    dentistName: els.fields.dentistName?.value.trim() || '',
    prcLicense: els.fields.prcLicense?.value.trim() || '',
    contactEmail: els.fields.contactEmail?.value.trim() || '',
    contactPhone: els.fields.contactPhone?.value.trim() || '',
    region: els.fields.region?.value || '',
    patientRef: els.fields.patientRef?.value.trim() || '',
    caseType: els.fields.caseType?.value || '',
    toothNumbers: els.fields.toothNumbers?.value.trim() || '',
    shade: els.fields.shade?.value.trim() || '',
    notes: els.fields.notes?.value.trim() || '',
    externalFileLink: els.fields.externalFileLink?.value.trim() || '',
  };
}

function saveDraftToStorage(showConfirmation = false) {
  try {
    const payload = {
      savedAt: new Date().toISOString(),
      step: state.currentStep,
      data: collectFormData(),
    };
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    setDraftStatus(
      showConfirmation
        ? 'Draft saved locally on this device.'
        : 'Draft auto-saved locally on this device',
      'success'
    );
  } catch {
    setDraftStatus('Could not save draft locally (storage unavailable).', 'error');
  }
}

function restoreDraftFromStorage() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const data = parsed?.data;
    if (!data || typeof data !== 'object') return;

    Object.entries({
      clinicName: data.clinicName,
      dentistName: data.dentistName,
      prcLicense: data.prcLicense,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
      region: data.region,
      patientRef: data.patientRef,
      caseType: data.caseType,
      toothNumbers: data.toothNumbers,
      shade: data.shade,
      notes: data.notes,
      externalFileLink: data.externalFileLink,
    }).forEach(([key, val]) => {
      const el = els.fields[key];
      if (el && typeof val === 'string' && !el.value) {
        el.value = val;
      }
    });

    if (parsed.savedAt) {
      const time = new Date(parsed.savedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setDraftStatus(`Draft restored from ${time} (local device).`);
    }
  } catch {
    // Ignore malformed draft payloads
  }
}

function clearDraftStorage() {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function validateStep(stepNumber) {
  const data = collectFormData();
  const errors = [];

  if (stepNumber === 1) {
    if (!data.clinicName) errors.push('Clinic Name is required.');
    if (!data.dentistName) errors.push('Dentist Name is required.');
    if (!/^\d{4,10}$/.test(data.prcLicense)) {
      errors.push('PRC License Number must be 4–10 digits.');
    }
    if (!data.contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contactEmail)) {
      errors.push('Valid Contact Email is required.');
    }
  }

  if (stepNumber === 2) {
    if (!data.patientRef) errors.push('Patient Reference / Code is required.');
    if (!data.caseType) errors.push('Restoration Type is required.');
  }

  if (stepNumber === 3) {
    if (data.externalFileLink) {
      try {
        const parsed = new URL(data.externalFileLink);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          errors.push('External file link must start with http:// or https://.');
        }
      } catch {
        errors.push('External file link must be a valid URL.');
      }
    }
  }

  return errors;
}

function syncStepReadiness() {
  const s1Valid = validateStep(1).length === 0;
  const s2Valid = validateStep(2).length === 0;
  const s3Valid = validateStep(3).length === 0;
  const statusMap = { 1: s1Valid, 2: s2Valid, 3: s3Valid };

  els.stepTabs.forEach((tab) => {
    const stepNum = Number(tab.dataset.stepTarget);
    const isComplete = Boolean(statusMap[stepNum]);
    tab.classList.toggle('is-complete', isComplete);
    tab.dataset.complete = String(isComplete);
    tab.textContent = isComplete ? `✓ ${STEP_LABELS[stepNum]}` : STEP_LABELS[stepNum];
  });

  if (els.submitBtn) {
    const allComplete = s1Valid && s2Valid && s3Valid;
    els.submitBtn.disabled = !allComplete;
    els.submitBtn.title = allComplete
      ? 'Submit demo case'
      : 'Complete Steps 1, 2, and 3 (checkmarks) to enable submission.';
  }
}

function renderFilePreviews() {
  if (!els.filePreviewList) return;

  if (!state.selectedFiles.length) {
    els.filePreviewList.innerHTML = '';
    return;
  }

  els.filePreviewList.innerHTML = state.selectedFiles
    .map((file) => {
      const overLimit = file.size > MAX_PREVIEW_FILE_BYTES;
      const note = overLimit
        ? ' — over 10 MB (include a share link above for lab transfer)'
        : '';
      return `<li><strong>${escapeHtml(file.name)}</strong> (${formatBytes(file.size)})${escapeHtml(note)}</li>`;
    })
    .join('');
}

function renderReviewSummary() {
  if (!els.reviewSummary) return;

  const data = collectFormData();
  const isVerifiedClinic =
    Boolean(state.user) &&
    (state.access.role === 'admin' || state.access.clinicStatus === 'approved');
  const intakeLabel = isVerifiedClinic
    ? 'Verified Clinic Account'
    : 'Guest Intake (no account required)';

  const fileNames = state.selectedFiles.length
    ? state.selectedFiles.map((f) => `${f.name} (${formatBytes(f.size)})`).join(', ')
    : 'None selected (Spark Plan stores metadata only)';

  const missingSteps = [1, 2, 3].filter((n) => validateStep(n).length > 0);
  const readinessNote = missingSteps.length
    ? `<p class="is-error"><strong>Still incomplete:</strong> Step${missingSteps.length > 1 ? 's' : ''} ${missingSteps.join(', ')}. Complete required fields to enable Submit.</p>`
    : '<p class="is-success"><strong>All steps checked.</strong> Ready to submit.</p>';

  els.reviewSummary.innerHTML = `
    <h3>Review Before Submitting</h3>
    ${readinessNote}
    <dl>
      <div><dt>Submission Mode</dt><dd>${escapeHtml(intakeLabel)}</dd></div>
      <div><dt>Clinic</dt><dd>${escapeHtml(data.clinicName || '—')}</dd></div>
      <div><dt>Dentist</dt><dd>${escapeHtml(data.dentistName || '—')}</dd></div>
      <div><dt>PRC License</dt><dd>${escapeHtml(data.prcLicense || '—')}</dd></div>
      <div><dt>Contact</dt><dd>${escapeHtml(data.contactEmail || '—')}${data.contactPhone ? ` · ${escapeHtml(data.contactPhone)}` : ''}</dd></div>
      <div><dt>Region</dt><dd>${escapeHtml(data.region || '—')}</dd></div>
      <div><dt>Patient Ref</dt><dd>${escapeHtml(data.patientRef || '—')}</dd></div>
      <div><dt>Restoration</dt><dd>${escapeHtml(data.caseType || '—')}</dd></div>
      <div><dt>Teeth (FDI)</dt><dd>${escapeHtml(data.toothNumbers || '—')}</dd></div>
      <div><dt>Shade</dt><dd>${escapeHtml(data.shade || '—')}</dd></div>
      <div><dt>Files</dt><dd>${escapeHtml(fileNames)}</dd></div>
      <div><dt>External Link</dt><dd>${escapeHtml(data.externalFileLink || '—')}</dd></div>
    </dl>
  `;
}

function goToStep(targetStep, { validateCurrent = false, saveDraft = true } = {}) {
  const stepNum = Math.min(3, Math.max(1, Number(targetStep) || 1));

  if (validateCurrent && stepNum > state.currentStep) {
    for (let s = state.currentStep; s < stepNum; s += 1) {
      const errs = validateStep(s);
      if (errs.length) {
        setResultMessage(
          `<strong>Check Step ${s}:</strong> ${errs.map(escapeHtml).join(' ')}`,
          'error'
        );
        return;
      }
    }
  }

  setResultMessage('');
  state.currentStep = stepNum;

  els.steps.forEach((fieldset) => {
    const isMatch = Number(fieldset.dataset.step) === stepNum;
    fieldset.hidden = !isMatch;
    fieldset.classList.toggle('is-active', isMatch);
  });

  els.stepTabs.forEach((tab) => {
    const isMatch = Number(tab.dataset.stepTarget) === stepNum;
    tab.classList.toggle('is-active', isMatch);
    if (isMatch) {
      tab.setAttribute('aria-current', 'step');
    } else {
      tab.removeAttribute('aria-current');
    }
  });

  syncStepReadiness();

  if (stepNum === 3) {
    renderReviewSummary();
  }

  if (saveDraft) {
    saveDraftToStorage(false);
  }
}

async function resolveUserAccess(user) {
  if (!user) {
    state.user = null;
    state.access = {
      role: 'guest',
      clinicStatus: 'none',
      clinicId: null,
      clinicName: '',
      dentistName: '',
      prcLicense: '',
      contactEmail: '',
      contactPhone: '',
      region: '',
    };
    return;
  }

  state.user = user;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    const profile = snap.exists() ? snap.data() : {};
    state.access = {
      role: profile.role || 'clinic',
      clinicStatus: profile.clinicStatus || 'pending',
      clinicId: profile.clinicId || user.uid,
      clinicName: profile.clinicName || '',
      dentistName: profile.dentistName || user.displayName || '',
      prcLicense: profile.prcLicenseNumber || '',
      contactEmail: profile.contactEmail || user.email || '',
      contactPhone: profile.contactPhone || '',
      region: profile.region || '',
    };

    if (state.access.clinicStatus === 'approved' || state.access.role === 'admin') {
      if (els.fields.clinicName && !els.fields.clinicName.value && state.access.clinicName) {
        els.fields.clinicName.value = state.access.clinicName;
      }
      if (els.fields.dentistName && !els.fields.dentistName.value && state.access.dentistName) {
        els.fields.dentistName.value = state.access.dentistName;
      }
      if (els.fields.prcLicense && !els.fields.prcLicense.value && state.access.prcLicense) {
        els.fields.prcLicense.value = state.access.prcLicense;
      }
      if (els.fields.contactEmail && !els.fields.contactEmail.value && state.access.contactEmail) {
        els.fields.contactEmail.value = state.access.contactEmail;
      }
      if (els.fields.contactPhone && !els.fields.contactPhone.value && state.access.contactPhone) {
        els.fields.contactPhone.value = state.access.contactPhone;
      }
      if (els.fields.region && !els.fields.region.value && state.access.region) {
        els.fields.region.value = state.access.region;
      }
      syncStepReadiness();
    }
  } catch {
    state.access.role = 'clinic';
    state.access.clinicStatus = 'pending';
  }
}

function generateTrackingCode() {
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `ND-${suffix}`;
}

async function handleSubmit(event) {
  event.preventDefault();

  for (const stepNum of [1, 2, 3]) {
    const errs = validateStep(stepNum);
    if (errs.length) {
      goToStep(stepNum, { validateCurrent: false });
      setResultMessage(
        `<strong>Check Step ${stepNum}:</strong> ${errs.map(escapeHtml).join(' ')}`,
        'error'
      );
      return;
    }
  }

  const data = collectFormData();
  const isVerifiedClinic =
    Boolean(state.user) &&
    (state.access.role === 'admin' || state.access.clinicStatus === 'approved');
  const submissionType = isVerifiedClinic ? 'verified_clinic' : 'guest_intake';
  const trackingCode = generateTrackingCode();

  const attachmentMetadata = state.selectedFiles.map((file) => ({
    name: file.name,
    size: file.size,
    type: file.type || 'application/octet-stream',
  }));

  const caseDoc = {
    trackingCode,
    status: 'received',
    submissionType,
    clinic: {
      name: data.clinicName,
      dentistName: data.dentistName,
      prcLicenseNumber: data.prcLicense,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
      region: data.region,
      clinicId: isVerifiedClinic ? state.access.clinicId : null,
    },
    restoration: {
      patientRef: data.patientRef,
      caseType: data.caseType,
      toothNumbers: data.toothNumbers,
      shade: data.shade,
      notes: data.notes,
    },
    attachments: {
      metadata: attachmentMetadata,
      externalFileLink: data.externalFileLink || null,
    },
    submittedByUid: state.user ? state.user.uid : null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (els.submitBtn) els.submitBtn.disabled = true;
  setResultMessage('Submitting demo case to Firestore...', 'neutral');

  try {
    const docRef = await addDoc(collection(db, 'cases'), caseDoc);
    clearDraftStorage();
    state.selectedFiles = [];
    if (els.fileInput) els.fileInput.value = '';
    renderFilePreviews();
    els.form.reset();
    goToStep(1, { validateCurrent: false, saveDraft: false });

    setResultMessage(
      `<strong>Case submitted (${escapeHtml(submissionType)}).</strong>
       Tracking Code: <code>${escapeHtml(trackingCode)}</code>
       · Reference: <code>${escapeHtml(docRef.id)}</code>.
       <a href="./track-case.html?code=${encodeURIComponent(trackingCode)}">Track this case</a>`,
      'success'
    );
  } catch (err) {
    setResultMessage(
      `<strong>Submission failed:</strong> ${escapeHtml(err?.message || 'Unable to save case.')}`,
      'error'
    );
    syncStepReadiness();
  }
}

function bindEvents() {
  document.addEventListener('click', (event) => {
    const nextBtn = event.target.closest('[data-next-step]');
    if (nextBtn) {
      goToStep(nextBtn.dataset.nextStep, { validateCurrent: true });
      return;
    }

    const prevBtn = event.target.closest('[data-prev-step]');
    if (prevBtn) {
      goToStep(prevBtn.dataset.prevStep, { validateCurrent: false });
      return;
    }

    const tabBtn = event.target.closest('.step-tab[data-step-target]');
    if (tabBtn) {
      goToStep(Number(tabBtn.dataset.stepTarget), { validateCurrent: false });
    }
  });

  els.fileInput?.addEventListener('change', () => {
    state.selectedFiles = Array.from(els.fileInput.files || []);
    renderFilePreviews();
    syncStepReadiness();
    if (state.currentStep === 3) {
      renderReviewSummary();
    }
  });

  els.saveDraftBtn?.addEventListener('click', () => {
    saveDraftToStorage(true);
  });

  let draftTimer = null;
  els.form?.addEventListener('input', () => {
    syncStepReadiness();
    if (state.currentStep === 3) {
      renderReviewSummary();
    }
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => saveDraftToStorage(false), 300);
  });

  els.form?.addEventListener('submit', handleSubmit);
}

function init() {
  renderHeader('#header-slot');
  cacheElements();
  restoreDraftFromStorage();
  bindEvents();
  goToStep(state.currentStep, { validateCurrent: false, saveDraft: false });

  onAuthStateChanged(auth, async (user) => {
    await resolveUserAccess(user);
    syncStepReadiness();
    if (state.currentStep === 3) {
      renderReviewSummary();
    }
  });
}

init();
