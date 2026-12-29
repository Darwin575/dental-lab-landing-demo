import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { renderHeader } from '../../components/header.js';
import { renderFooter } from '../../components/footer.js';
import { auth } from '../../firebase/auth-service.js';
import {
  createOdontogramController,
  formatTeethSummaryHtml,
  renderReviewOdontogramHtml,
} from './odontogram.js';
import {
  FILE_SLOTS,
  clearDraft,
  createFileSlotManager,
  formatBytes,
  restoreDraft,
  saveDraft,
} from './case-draft.js';
import {
  createGuestAccess,
  isVerifiedClinicAccess,
  resolveUserAccess,
  submitCaseRecord,
  validateCaseStep,
} from './case-submission.js';

const STEP_LABELS = {
  1: 'Basic Information',
  2: 'Patient Information',
  3: 'Scans & Review',
};

const state = {
  currentStep: 1,
  user: null,
  access: createGuestAccess(),
};

const els = {};
let odontogram = null;
let slotManager = null;

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function cacheElements() {
  els.form = document.getElementById('case-form');
  els.signinHint = document.getElementById('signin-hint');
  els.draftStatus = document.getElementById('draft-status');
  els.formResult = document.getElementById('form-result');
  els.reviewSummary = document.getElementById('review-summary');
  els.dueDateWarning = document.getElementById('due-date-warning');
  els.saveDraftBtn = document.getElementById('save-draft-btn');
  els.submitBtn = els.form?.querySelector('button[type="submit"]') || null;
  els.clearAllBtn = document.getElementById('clearAllBtn');
  els.stepTabs = Array.from(document.querySelectorAll('.step-tab[data-step-target]'));
  els.steps = Array.from(document.querySelectorAll('.wizard-step[data-step]'));

  els.fields = {
    country: document.getElementById('country'),
    region: document.getElementById('region'),
    clinicName: document.getElementById('clinic-name'),
    dentistName: document.getElementById('dentist-name'),
    contactEmail: document.getElementById('contact-email'),
    contactPhone: document.getElementById('contact-phone'),
    patientRef: document.getElementById('patient-ref'),
    practiceName: document.getElementById('practice-name'),
    prcLicense: document.getElementById('prc-license'),
    practiceAddress: document.getElementById('practice-address'),
    monthlyVolume: document.getElementById('monthly-volume'),
    caseType: document.getElementById('case-type'),
    dueDate: document.getElementById('due-date'),
    toothNumbers: document.getElementById('tooth-numbers'),
    shade: document.getElementById('shade'),
    stumpShade: document.getElementById('stump-shade'),
    externalFileLink: document.getElementById('external-file-link'),
    notes: document.getElementById('case-notes'),
  };

  els.fileInputs = {};
  els.filePreviews = {};
  FILE_SLOTS.forEach((slot) => {
    els.fileInputs[slot.key] = document.getElementById(slot.inputId);
    els.filePreviews[slot.key] = document.getElementById(slot.previewId);
  });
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

function syncAuthHint() {
  if (!els.signinHint) return;
  els.signinHint.hidden = Boolean(state.user);
}

function collectFormData() {
  const rxChecklist = Array.from(document.querySelectorAll('input[name="rx_specs"]:checked')).map(
    (input) => input.value
  );

  return {
    country: els.fields.country?.value || 'Philippines',
    region: els.fields.region?.value || '',
    clinicName: els.fields.clinicName?.value.trim() || '',
    dentistName: els.fields.dentistName?.value.trim() || '',
    contactEmail: els.fields.contactEmail?.value.trim() || '',
    contactPhone: els.fields.contactPhone?.value.trim() || '',
    patientRef: els.fields.patientRef?.value.trim() || '',
    practiceName: els.fields.practiceName?.value.trim() || '',
    prcLicense: els.fields.prcLicense?.value.trim() || '',
    practiceAddress: els.fields.practiceAddress?.value.trim() || '',
    monthlyVolume: els.fields.monthlyVolume?.value || '',
    caseType: els.fields.caseType?.value || '',
    dueDate: els.fields.dueDate?.value || '',
    toothNumbers: els.fields.toothNumbers?.value.trim() || '',
    selectedTeeth: odontogram?.getSelectedToothIds() || [],
    shade: els.fields.shade?.value.trim() || '',
    stumpShade: els.fields.stumpShade?.value.trim() || '',
    rxChecklist,
    fileMetadata: slotManager?.getMetadataList() || [],
    externalFileLink: els.fields.externalFileLink?.value.trim() || '',
    notes: els.fields.notes?.value.trim() || '',
  };
}

function persistDraft(showConfirmation = false) {
  const res = saveDraft(state.currentStep, collectFormData());
  setDraftStatus(
    res.ok
      ? showConfirmation
        ? 'Draft saved locally on this device.'
        : 'Draft auto-saved locally on this device'
      : 'Could not save draft locally (storage unavailable).',
    res.ok ? 'success' : 'error'
  );
}

function updateDueDateWarning() {
  if (!els.dueDateWarning) return;
  const val = els.fields.dueDate?.value;
  if (!val) {
    els.dueDateWarning.textContent = '';
    return;
  }

  const target = new Date(`${val}T00:00:00`);
  if (Number.isNaN(target.getTime())) return;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  const minDays = els.fields.caseType?.value === 'ortho_appliance' ? 2 : 5;
  els.dueDateWarning.textContent =
    diffDays < minDays
      ? `Tighter than standard ${minDays}-day turnaround — note urgency in Step 3.`
      : '';
}

function syncStepReadiness() {
  const data = collectFormData();
  const hasFile = slotManager?.hasAnyFile() || false;
  const statusMap = {
    1: validateCaseStep(1, data, hasFile).length === 0,
    2: validateCaseStep(2, data, hasFile).length === 0,
    3: validateCaseStep(3, data, hasFile).length === 0,
  };

  els.stepTabs.forEach((tab) => {
    const stepNum = Number(tab.dataset.stepTarget);
    const isComplete = Boolean(statusMap[stepNum]);
    tab.classList.toggle('is-complete', isComplete);
    tab.dataset.complete = String(isComplete);
    tab.textContent = STEP_LABELS[stepNum];
  });

  if (els.submitBtn) {
    const allComplete = statusMap[1] && statusMap[2] && statusMap[3];
    els.submitBtn.disabled = !allComplete;
    els.submitBtn.title = allComplete
      ? 'Send demo case'
      : 'Complete Steps 1, 2, and attach a file or share link in Step 3.';
  }
}

function renderReviewSummary() {
  if (!els.reviewSummary) return;
  const data = collectFormData();
  const hasFile = slotManager?.hasAnyFile() || false;
  const verified = isVerifiedClinicAccess(state.user, state.access);
  const intakeLabel = verified ? 'Verified Clinic Account' : 'Guest Intake (no account required)';

  const fileListText = data.fileMetadata.length
    ? data.fileMetadata.map((f) => `${f.label}: ${f.name} (${formatBytes(f.size)})`).join(' · ')
    : 'None selected (attach a file or share link to mark Step 3 complete)';

  const missingSteps = [1, 2, 3].filter(
    (n) => validateCaseStep(n, data, hasFile).length > 0
  );
  const readinessNote = missingSteps.length
    ? `<p class="is-error"><strong>Still incomplete:</strong> Step${missingSteps.length > 1 ? 's' : ''} ${missingSteps.join(', ')}. Complete required fields and attach a file or share link to enable Send Case.</p>`
    : '<p class="is-success"><strong>All steps checked.</strong> Ready to send.</p>';

  els.reviewSummary.innerHTML = `
    <h3>Review Before Sending</h3>
    ${readinessNote}
    <dl>
      <div><dt>Submission Mode</dt><dd>${escapeHtml(intakeLabel)}</dd></div>
      <div><dt>Location</dt><dd>${escapeHtml(data.country)}${data.region ? ` · ${escapeHtml(data.region)}` : ''}</dd></div>
      <div><dt>Clinic / Practice</dt><dd>${escapeHtml(data.clinicName || '—')}${data.practiceName ? ` (${escapeHtml(data.practiceName)})` : ''}</dd></div>
      <div><dt>Dentist / PRC</dt><dd>${escapeHtml(data.dentistName || '—')} · PRC ${escapeHtml(data.prcLicense || '—')}</dd></div>
      <div><dt>Contact</dt><dd>${escapeHtml(data.contactEmail || '—')}${data.contactPhone ? ` · ${escapeHtml(data.contactPhone)}` : ''}</dd></div>
      <div><dt>Patient Ref</dt><dd>${escapeHtml(data.patientRef || '—')}</dd></div>
      <div><dt>Category</dt><dd>${escapeHtml(data.caseType || '—')}</dd></div>
      <div>
        <dt>Teeth (FDI)</dt>
        <dd>
          ${formatTeethSummaryHtml(data.selectedTeeth, data.toothNumbers, escapeHtml)}
          ${renderReviewOdontogramHtml(data.selectedTeeth, data.toothNumbers)}
        </dd>
      </div>
      <div><dt>Shade / Stump</dt><dd>${escapeHtml(data.shade || '—')} / ${escapeHtml(data.stumpShade || '—')}</dd></div>
      <div><dt>Due Date</dt><dd>${escapeHtml(data.dueDate || '—')}</dd></div>
      <div><dt>Web Rx Specs</dt><dd>${escapeHtml(data.rxChecklist.join(', ') || '—')}</dd></div>
      <div><dt>Files (Metadata)</dt><dd>${escapeHtml(fileListText)}</dd></div>
      <div><dt>External Link</dt><dd>${escapeHtml(data.externalFileLink || '—')}</dd></div>
      <div><dt>Notes</dt><dd>${escapeHtml(data.notes || '—')}</dd></div>
    </dl>
  `;
}

function goToStep(targetStep, { validateCurrent = false, save = true } = {}) {
  const stepNum = Math.min(3, Math.max(1, Number(targetStep) || 1));
  const data = collectFormData();
  const hasFile = slotManager?.hasAnyFile() || false;

  if (validateCurrent && stepNum > state.currentStep) {
    for (let s = state.currentStep; s < stepNum; s += 1) {
      const errs = validateCaseStep(s, data, hasFile);
      if (errs.length) {
        setResultMessage(`<strong>Check Step ${s}:</strong> ${errs.map(escapeHtml).join(' ')}`, 'error');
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
    if (isMatch) tab.setAttribute('aria-current', 'step');
    else tab.removeAttribute('aria-current');
  });

  syncStepReadiness();
  if (stepNum === 3) renderReviewSummary();
  if (save) persistDraft(false);
}

async function handleSubmit(event) {
  event.preventDefault();
  const data = collectFormData();
  const hasFile = slotManager?.hasAnyFile() || false;

  for (const stepNum of [1, 2, 3]) {
    const errs = validateCaseStep(stepNum, data, hasFile);
    if (errs.length) {
      goToStep(stepNum, { validateCurrent: false });
      setResultMessage(`<strong>Check Step ${stepNum}:</strong> ${errs.map(escapeHtml).join(' ')}`, 'error');
      return;
    }
  }

  if (els.submitBtn) els.submitBtn.disabled = true;
  setResultMessage('Submitting demo case to Firestore...', 'neutral');

  try {
    const result = await submitCaseRecord(data, state.user, state.access);
    clearDraft();
    slotManager.resetAll();
    els.form.reset();
    odontogram.clearAll();
    updateDueDateWarning();
    goToStep(1, { validateCurrent: false, save: false });

    setResultMessage(
      `<strong>Case submitted (${escapeHtml(result.submissionType)}).</strong>
       Reference ID: <code>${escapeHtml(result.id)}</code>
       · Tracking Code: <code>${escapeHtml(result.trackingCode)}</code>.
       <a href="./track-case.html?id=${encodeURIComponent(result.id)}">Track this case</a>`,
      'success'
    );
  } catch (err) {
    const isGuest = !isVerifiedClinicAccess(state.user, state.access);
    if (isGuest && err?.code === 'permission-denied') {
      setResultMessage(
        `<strong>Unable to submit with this email address.</strong>
         <br>Please <a href="./login.html">sign in</a> if you have an account, or enter a different contact email in Step 1 and try again.
         <br>You can still check existing cases on <a href="./track-case.html">Track Case</a>.`,
        'error'
      );
    } else {
      setResultMessage(
        `<strong>Submission failed:</strong> ${escapeHtml(err?.message || 'Unable to save case.')}`,
        'error'
      );
    }
    syncStepReadiness();
  }
}

function bindEvents() {
  document.addEventListener('click', (event) => {
    const nextBtn = event.target.closest('[data-next-step]');
    if (nextBtn) return goToStep(nextBtn.dataset.nextStep, { validateCurrent: true });

    const prevBtn = event.target.closest('[data-prev-step]');
    if (prevBtn) return goToStep(prevBtn.dataset.prevStep, { validateCurrent: false });

    const tabBtn = event.target.closest('.step-tab[data-step-target]');
    if (tabBtn) goToStep(Number(tabBtn.dataset.stepTarget), { validateCurrent: false });
  });

  els.clearAllBtn?.addEventListener('click', () => {
    odontogram.clearAll();
    syncStepReadiness();
    if (state.currentStep === 3) renderReviewSummary();
    persistDraft(false);
  });

  els.fields.toothNumbers?.addEventListener('input', () => odontogram.syncFromInput());

  FILE_SLOTS.forEach((slot) => {
    const input = els.fileInputs[slot.key];
    input?.addEventListener('change', () => {
      slotManager.setSlotFile(slot.key, input.files?.[0] || null);
      syncStepReadiness();
      if (state.currentStep === 3) renderReviewSummary();
      persistDraft(false);
    });
  });

  els.saveDraftBtn?.addEventListener('click', () => persistDraft(true));

  let draftTimer = null;
  els.form?.addEventListener('input', () => {
    updateDueDateWarning();
    syncStepReadiness();
    if (state.currentStep === 3) renderReviewSummary();
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => persistDraft(false), 300);
  });

  els.form?.addEventListener('change', (event) => {
    if (
      event.target.matches('input[name="rx_specs"]') ||
      event.target === els.fields.dueDate ||
      event.target === els.fields.caseType
    ) {
      updateDueDateWarning();
      syncStepReadiness();
      if (state.currentStep === 3) renderReviewSummary();
      persistDraft(false);
    }
  });

  els.form?.addEventListener('submit', handleSubmit);
}

function init() {
  renderHeader('#header-slot');
  renderFooter('#footer-slot');
  cacheElements();

  slotManager = createFileSlotManager(els.fileInputs, els.filePreviews, escapeHtml);
  odontogram = createOdontogramController({
    teethLayer: document.getElementById('teethLayer'),
    numbersLayer: document.getElementById('numbersLayer'),
    checkboxLayer: document.getElementById('checkboxLayer'),
    selectionSummary: document.getElementById('selectionSummary'),
    clearAllBtn: els.clearAllBtn,
    toothNumbersInput: els.fields.toothNumbers,
    onSelectionChange: () => {
      syncStepReadiness();
      if (state.currentStep === 3) renderReviewSummary();
      persistDraft(false);
    },
  });

  odontogram.render();
  restoreDraft(els.fields, slotManager, (savedAt) => {
    odontogram.syncFromInput();
    updateDueDateWarning();
    if (savedAt) {
      const time = new Date(savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setDraftStatus(`Draft restored from ${time} (local device).`);
    }
  });

  bindEvents();
  goToStep(state.currentStep, { validateCurrent: false, save: false });
  syncAuthHint();

  onAuthStateChanged(auth, async (user) => {
    state.user = user;
    state.access = await resolveUserAccess(user);
    const verified = isVerifiedClinicAccess(state.user, state.access);
    syncAuthHint();

    if (els.fields.contactEmail) {
      els.fields.contactEmail.readOnly = verified;
    }

    if (verified) {
      const autofill = {
        clinicName: state.access.clinicName,
        dentistName: state.access.dentistName,
        prcLicense: state.access.prcLicense,
        contactEmail: state.access.contactEmail,
        contactPhone: state.access.contactPhone,
        region: state.access.region,
      };
            Object.entries(autofill).forEach(([key, val]) => {
        if (els.fields[key] && val && (key === 'contactEmail' || !els.fields[key].value)) {
          els.fields[key].value = val;
        }
      });

    }

    syncStepReadiness();
    if (state.currentStep === 3) renderReviewSummary();
  });
}

init();
