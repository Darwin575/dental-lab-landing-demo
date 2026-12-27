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
const DRAFT_STORAGE_KEY = 'novadent_case_draft_v2';
const MAX_PREVIEW_FILE_BYTES = 10 * 1024 * 1024;
const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_W = 720;
const VIEW_H = 920;

const STEP_LABELS = {
  1: '1. Clinic & PRC',
  2: '2. Restoration Specs',
  3: '3. Rx, Scan & Review',
};

const TOOTH_SHAPES = {
  incisor: {
    outline:
      'M -28 -11 C -26 -24 26 -24 28 -11 C 28 3 16 19 0 21 C -16 19 -28 3 -28 -11 Z',
    fissure:
      'M -18 -9 C -18 -13 -8 -14 0 -14 C 8 -14 18 -13 18 -9 C 18 -5 11 -3 5 -2 C 5 4 6 12 1 13 C -4 13 -5 5 -5 -2 C -11 -3 -18 -5 -18 -9 Z',
  },
  canine: {
    outline:
      'M -25 -8 C -23 -23 23 -23 25 -8 C 26 7 12 20 0 23 C -12 20 -26 7 -25 -8 Z',
    fissure:
      'M -15 -5 C -12 -12 -4 -14 0 -13 C 4 -14 12 -12 15 -5 C 14 -1 8 2 4 4 C 4 9 3 14 0 15 C -3 14 -4 9 -4 4 C -8 2 -14 -1 -15 -5 Z',
  },
  premolar: {
    outline:
      'M -30 -5 C -30 -18 -14 -21 0 -21 C 14 -21 30 -18 30 -5 C 30 9 16 20 0 20 C -16 20 -30 9 -30 -5 Z',
    fissure:
      'M -14 -10 C -9 -10 -4 -7 0 -7 C 4 -7 9 -10 14 -10 C 16 -8 14 -5 9 -4 C 6 -2 6 2 9 4 C 14 5 16 8 14 10 C 9 10 4 7 0 7 C -4 7 -9 10 -14 10 C -16 8 -14 5 -9 4 C -6 2 -6 -2 -9 -4 C -14 -5 -16 -8 -14 -10 Z',
  },
  molar6: {
    outline:
      'M -34 -14 C -28 -27 -8 -29 8 -26 C 24 -25 36 -14 35 2 C 36 16 24 27 8 27 C -8 29 -28 27 -34 12 C -38 2 -38 -4 -34 -14 Z',
    fissure:
      'M -12 -14 C -5 -19 4 -15 6 -9 C 11 -8 16 -4 14 2 C 12 7 7 9 6 14 C 3 19 -5 20 -10 15 C -14 11 -11 5 -8 1 C -11 -2 -16 -6 -12 -14 Z',
  },
  molar7: {
    outline:
      'M -33 -12 C -31 -25 -13 -28 2 -27 C 19 -26 33 -19 34 -4 C 35 12 25 26 8 27 C -9 28 -29 24 -33 10 C -36 2 -36 -4 -33 -12 Z',
    fissure:
      'M -2 -20 C 1 -20 3 -14 3 -8 C 9 -11 16 -14 18 -11 C 20 -8 13 -4 7 -1 C 14 0 21 2 20 6 C 19 9 12 7 6 5 C 10 10 13 17 10 19 C 7 21 3 14 0 9 C -3 14 -7 19 -10 17 C -13 15 -9 9 -6 5 C -11 7 -17 8 -18 5 C -19 2 -13 0 -7 -1 C -13 -4 -19 -8 -17 -11 C -15 -14 -9 -11 -4 -8 C -4 -14 -5 -20 -2 -20 Z',
  },
  molar8: {
    outline:
      'M -31 -11 C -27 -24 -11 -26 4 -25 C 20 -25 32 -16 32 -1 C 32 14 21 25 5 25 C -12 26 -28 23 -32 9 C -35 1 -34 -3 -31 -11 Z',
    fissure:
      'M -3 -16 C 1 -17 4 -11 3 -5 C 8 -7 15 -9 17 -6 C 19 -2 12 1 6 3 C 11 7 16 12 13 15 C 10 18 5 12 2 7 C -1 12 -5 18 -9 16 C -12 14 -9 8 -6 3 C -11 2 -17 0 -17 -4 C -17 -7 -10 -7 -5 -5 C -6 -11 -7 -15 -3 -16 Z',
  },
};

const UPPER_RIGHT_DATA = [
  { d: 1, type: 'incisor', tx: 325, ty: 112, rot: -10, nx: 332, ny: 155, cx: 322, cy: 62 },
  { d: 2, type: 'incisor', tx: 271, ty: 127, rot: -26, nx: 298, ny: 171, cx: 236, cy: 86 },
  { d: 3, type: 'canine', tx: 226, ty: 157, rot: -45, nx: 270, ny: 201, cx: 184, cy: 122 },
  { d: 4, type: 'premolar', tx: 196, ty: 198, rot: -65, nx: 245, ny: 231, cx: 144, cy: 172 },
  { d: 5, type: 'premolar', tx: 178, ty: 244, rot: -78, nx: 231, ny: 268, cx: 114, cy: 228 },
  { d: 6, type: 'molar6', tx: 164, ty: 293, rot: -84, nx: 225, ny: 322, cx: 92, cy: 286 },
  { d: 7, type: 'molar7', tx: 154, ty: 349, rot: -88, nx: 220, ny: 374, cx: 79, cy: 348 },
  { d: 8, type: 'molar8', tx: 146, ty: 407, rot: -90, nx: 213, ny: 423, cx: 68, cy: 412 },
];

const ALL_TEETH = [
  ...UPPER_RIGHT_DATA.map((t) => ({ ...t, id: 10 + t.d, scaleX: 1, scaleY: 1 })),
  ...UPPER_RIGHT_DATA.map((t) => ({
    ...t,
    id: 20 + t.d,
    tx: VIEW_W - t.tx,
    rot: -t.rot,
    scaleX: -1,
    scaleY: 1,
    nx: VIEW_W - t.nx,
    cx: VIEW_W - t.cx,
  })),
  ...UPPER_RIGHT_DATA.map((t) => ({
    ...t,
    id: 40 + t.d,
    ty: VIEW_H - t.ty,
    rot: -t.rot,
    scaleX: 1,
    scaleY: -1,
    ny: VIEW_H - t.ny,
    cy: VIEW_H - t.cy,
  })),
  ...UPPER_RIGHT_DATA.map((t) => ({
    ...t,
    id: 30 + t.d,
    tx: VIEW_W - t.tx,
    ty: VIEW_H - t.ty,
    scaleX: -1,
    scaleY: -1,
    nx: VIEW_W - t.nx,
    ny: VIEW_H - t.ny,
    cx: VIEW_W - t.cx,
    cy: VIEW_H - t.cy,
  })),
];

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
  rxFile: null,
  scanFile: null,
};

const els = {};
const toothRefs = new Map();

function cacheElements() {
  els.form = document.getElementById('case-form');
  els.draftStatus = document.getElementById('draft-status');
  els.formResult = document.getElementById('form-result');
  els.reviewSummary = document.getElementById('review-summary');
  els.rxFileInput = document.getElementById('rx-file');
  els.scanFileInput = document.getElementById('scan-file');
  els.rxFilePreview = document.getElementById('rx-file-preview');
  els.scanFilePreview = document.getElementById('scan-file-preview');
  els.saveDraftBtn = document.getElementById('save-draft-btn');
  els.submitBtn = els.form?.querySelector('button[type="submit"]') || null;

  els.teethLayer = document.getElementById('teethLayer');
  els.numbersLayer = document.getElementById('numbersLayer');
  els.checkboxLayer = document.getElementById('checkboxLayer');
  els.selectionSummary = document.getElementById('selectionSummary');
  els.clearAllBtn = document.getElementById('clearAllBtn');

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
    stumpShade: document.getElementById('stump-shade'),
    dueDate: document.getElementById('due-date'),
    notes: document.getElementById('case-notes'),
    externalFileLink: document.getElementById('external-file-link'),
  };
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

function getCheckedRxSpecs() {
  return Array.from(document.querySelectorAll('input[name="rx_specs"]:checked')).map(
    (input) => input.value
  );
}

function getSelectedToothIds() {
  const ids = [];
  toothRefs.forEach(({ checkbox }, id) => {
    if (checkbox.checked) ids.push(id);
  });
  return ids.sort((a, b) => a - b);
}

function syncChartFromToothInput() {
  const raw = els.fields.toothNumbers?.value || '';
  const parsedIds = new Set(
    raw
      .split(/[\s,;]+/)
      .map((token) => Number(token.trim()))
      .filter((num) => toothRefs.has(num))
  );

  toothRefs.forEach(({ group, checkbox }, id) => {
    const checked = parsedIds.has(id);
    checkbox.checked = checked;
    group.classList.toggle('is-selected', checked);
  });

  updateChartSummary();
}

function syncToothInputFromChart() {
  const ids = getSelectedToothIds();
  if (els.fields.toothNumbers) {
    els.fields.toothNumbers.value = ids.join(', ');
  }
  updateChartSummary();
}

function updateChartSummary() {
  const ids = getSelectedToothIds();
  if (els.selectionSummary) {
    els.selectionSummary.textContent = ids.length
      ? `Selected: ${ids.join(', ')} (${ids.length})`
      : 'Selected: None (0)';
  }
  if (els.clearAllBtn) {
    els.clearAllBtn.disabled = ids.length === 0;
  }
}

function renderOdontogram() {
  if (!els.teethLayer || !els.numbersLayer || !els.checkboxLayer) return;

  ALL_TEETH.forEach((tooth) => {
    const shape = TOOTH_SHAPES[tooth.type];

    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'tooth-group');
    g.setAttribute(
      'transform',
      `translate(${tooth.tx}, ${tooth.ty}) rotate(${tooth.rot}) scale(${tooth.scaleX}, ${tooth.scaleY})`
    );
    g.setAttribute('role', 'button');
    g.setAttribute('tabindex', '0');
    g.setAttribute('aria-label', `Tooth ${tooth.id}`);

    const outline = document.createElementNS(SVG_NS, 'path');
    outline.setAttribute('d', shape.outline);
    outline.setAttribute('class', 'tooth-outline');

    const fissure = document.createElementNS(SVG_NS, 'path');
    fissure.setAttribute('d', shape.fissure);
    fissure.setAttribute('class', 'tooth-fissure');

    g.appendChild(outline);
    g.appendChild(fissure);
    els.teethLayer.appendChild(g);

    const text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('x', tooth.nx);
    text.setAttribute('y', tooth.ny);
    text.setAttribute('class', 'tooth-number');
    text.textContent = String(tooth.id);
    els.numbersLayer.appendChild(text);

    const wrap = document.createElement('label');
    wrap.className = 'tooth-checkbox-wrap';
    wrap.style.left = `${(tooth.cx / VIEW_W) * 100}%`;
    wrap.style.top = `${(tooth.cy / VIEW_H) * 100}%`;
    wrap.title = `Tooth ${tooth.id}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'tooth-checkbox';
    checkbox.value = String(tooth.id);
    checkbox.setAttribute('aria-label', `Select tooth ${tooth.id}`);

    wrap.appendChild(checkbox);
    els.checkboxLayer.appendChild(wrap);

    toothRefs.set(tooth.id, { group: g, checkbox });

    const onChange = () => {
      g.classList.toggle('is-selected', checkbox.checked);
      syncToothInputFromChart();
      syncStepReadiness();
      if (state.currentStep === 3) renderReviewSummary();
      saveDraftToStorage(false);
    };

    const toggleTooth = () => {
      checkbox.checked = !checkbox.checked;
      onChange();
    };

    checkbox.addEventListener('change', onChange);
    g.addEventListener('click', toggleTooth);
    text.addEventListener('click', toggleTooth);
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleTooth();
      }
    });
  });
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
    selectedTeeth: getSelectedToothIds(),
    shade: els.fields.shade?.value.trim() || '',
    stumpShade: els.fields.stumpShade?.value.trim() || '',
    dueDate: els.fields.dueDate?.value || '',
    notes: els.fields.notes?.value.trim() || '',
    rxChecklist: getCheckedRxSpecs(),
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
      stumpShade: data.stumpShade,
      dueDate: data.dueDate,
      notes: data.notes,
      externalFileLink: data.externalFileLink,
    }).forEach(([key, val]) => {
      const el = els.fields[key];
      if (el && typeof val === 'string' && !el.value) {
        el.value = val;
      }
    });

    if (Array.isArray(data.rxChecklist)) {
      const checkedSet = new Set(data.rxChecklist);
      document.querySelectorAll('input[name="rx_specs"]').forEach((cb) => {
        if (checkedSet.has(cb.value)) cb.checked = true;
      });
    }

    syncChartFromToothInput();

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
    if (!data.caseType) errors.push('Restoration Category is required.');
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
  const statusMap = {
    1: validateStep(1).length === 0,
    2: validateStep(2).length === 0,
    3: validateStep(3).length === 0,
  };

  els.stepTabs.forEach((tab) => {
    const stepNum = Number(tab.dataset.stepTarget);
    const isComplete = Boolean(statusMap[stepNum]);
    tab.classList.toggle('is-complete', isComplete);
    tab.dataset.complete = String(isComplete);
    tab.textContent = isComplete ? `✓ ${STEP_LABELS[stepNum]}` : STEP_LABELS[stepNum];
  });

  if (els.submitBtn) {
    const allComplete = statusMap[1] && statusMap[2] && statusMap[3];
    els.submitBtn.disabled = !allComplete;
    els.submitBtn.title = allComplete
      ? 'Submit demo case'
      : 'Complete Steps 1, 2, and 3 (checkmarks) to enable submission.';
  }
}

function renderSingleFilePreview(targetEl, file, label) {
  if (!targetEl) return;
  if (!file) {
    targetEl.innerHTML = '';
    return;
  }
  const overLimit = file.size > MAX_PREVIEW_FILE_BYTES;
  const note = overLimit ? ' — over 10 MB (include a share link below)' : '';
  targetEl.innerHTML = `<p>${escapeHtml(label)}: <strong>${escapeHtml(file.name)}</strong> (${formatBytes(file.size)})${escapeHtml(note)}</p>`;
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

  const rxMeta = state.rxFile
    ? `${state.rxFile.name} (${formatBytes(state.rxFile.size)})`
    : 'None selected';
  const scanMeta = state.scanFile
    ? `${state.scanFile.name} (${formatBytes(state.scanFile.size)})`
    : 'None selected';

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
      <div><dt>Category</dt><dd>${escapeHtml(data.caseType || '—')}</dd></div>
      <div><dt>Teeth (FDI)</dt><dd>${escapeHtml(data.toothNumbers || '—')}</dd></div>
      <div><dt>Shade / Stump</dt><dd>${escapeHtml(data.shade || '—')} / ${escapeHtml(data.stumpShade || '—')}</dd></div>
      <div><dt>Due Date</dt><dd>${escapeHtml(data.dueDate || '—')}</dd></div>
      <div><dt>Web Rx Specs</dt><dd>${escapeHtml(data.rxChecklist.join(', ') || '—')}</dd></div>
      <div><dt>Rx File</dt><dd>${escapeHtml(rxMeta)}</dd></div>
      <div><dt>Scan File</dt><dd>${escapeHtml(scanMeta)}</dd></div>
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
  if (stepNum === 3) renderReviewSummary();
  if (saveDraft) saveDraftToStorage(false);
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
      const autofill = {
        clinicName: state.access.clinicName,
        dentistName: state.access.dentistName,
        prcLicense: state.access.prcLicense,
        contactEmail: state.access.contactEmail,
        contactPhone: state.access.contactPhone,
        region: state.access.region,
      };
      Object.entries(autofill).forEach(([key, val]) => {
        if (els.fields[key] && !els.fields[key].value && val) {
          els.fields[key].value = val;
        }
      });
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

function fileToMetadata(file, slot) {
  if (!file) return null;
  return {
    slot,
    name: file.name,
    size: file.size,
    type: file.type || 'application/octet-stream',
  };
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

  const metadata = [
    fileToMetadata(state.rxFile, 'rx_file'),
    fileToMetadata(state.scanFile, 'scan_file'),
  ].filter(Boolean);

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
      selectedTeeth: data.selectedTeeth,
      shade: data.shade,
      stumpShade: data.stumpShade,
      dueDate: data.dueDate || null,
      notes: data.notes,
      rxChecklist: data.rxChecklist,
    },
    attachments: {
      metadata,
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
    state.rxFile = null;
    state.scanFile = null;
    if (els.rxFileInput) els.rxFileInput.value = '';
    if (els.scanFileInput) els.scanFileInput.value = '';
    renderSingleFilePreview(els.rxFilePreview, null, 'Rx File');
    renderSingleFilePreview(els.scanFilePreview, null, 'Scan File');
    els.form.reset();
    syncChartFromToothInput();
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

  els.clearAllBtn?.addEventListener('click', () => {
    toothRefs.forEach(({ group, checkbox }) => {
      checkbox.checked = false;
      group.classList.remove('is-selected');
    });
    syncToothInputFromChart();
    syncStepReadiness();
    if (state.currentStep === 3) renderReviewSummary();
    saveDraftToStorage(false);
  });

  els.fields.toothNumbers?.addEventListener('input', () => {
    syncChartFromToothInput();
  });

  els.rxFileInput?.addEventListener('change', () => {
    state.rxFile = els.rxFileInput.files?.[0] || null;
    renderSingleFilePreview(els.rxFilePreview, state.rxFile, 'Rx File');
    if (state.currentStep === 3) renderReviewSummary();
  });

  els.scanFileInput?.addEventListener('change', () => {
    state.scanFile = els.scanFileInput.files?.[0] || null;
    renderSingleFilePreview(els.scanFilePreview, state.scanFile, 'Scan File');
    if (state.currentStep === 3) renderReviewSummary();
  });

  els.saveDraftBtn?.addEventListener('click', () => {
    saveDraftToStorage(true);
  });

  let draftTimer = null;
  els.form?.addEventListener('input', () => {
    syncStepReadiness();
    if (state.currentStep === 3) renderReviewSummary();
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => saveDraftToStorage(false), 300);
  });

  els.form?.addEventListener('change', (event) => {
    if (event.target.matches('input[name="rx_specs"]')) {
      syncStepReadiness();
      if (state.currentStep === 3) renderReviewSummary();
      saveDraftToStorage(false);
    }
  });

  els.form?.addEventListener('submit', handleSubmit);
}

function init() {
  renderHeader('#header-slot');
  cacheElements();
  renderOdontogram();
  restoreDraftFromStorage();
  bindEvents();
  goToStep(state.currentStep, { validateCurrent: false, saveDraft: false });

  onAuthStateChanged(auth, async (user) => {
    await resolveUserAccess(user);
    syncStepReadiness();
    if (state.currentStep === 3) renderReviewSummary();
  });
}

init();
