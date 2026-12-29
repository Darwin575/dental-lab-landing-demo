const DRAFT_STORAGE_KEY = 'novadent_case_draft_v3';
const MAX_PREVIEW_FILE_BYTES = 10 * 1024 * 1024;

export const FILE_SLOTS = [
  { key: 'rx', inputId: 'rx-file', previewId: 'rx-file-preview', label: 'Rx Sheet' },
  { key: 'bite', inputId: 'bite-scan-file', previewId: 'bite-scan-preview', label: 'Bite Registration' },
  { key: 'upper', inputId: 'upper-scan-file', previewId: 'upper-scan-preview', label: 'Upper Scan' },
  { key: 'lower', inputId: 'lower-scan-file', previewId: 'lower-scan-preview', label: 'Lower Scan' },
  { key: 'preop', inputId: 'preop-scan-file', previewId: 'preop-scan-preview', label: 'Pre-Op Scan' },
  { key: 'photo', inputId: 'photo-file', previewId: 'photo-file-preview', label: 'Case Photo' },
];

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function createFileSlotManager(fileInputs, filePreviews, escapeHtml) {
  const files = { rx: null, bite: null, upper: null, lower: null, preop: null, photo: null };
  const previewUrls = { rx: null, bite: null, upper: null, lower: null, preop: null, photo: null };
  let draftMetadata = [];

  function setDraftMetadata(list) {
    draftMetadata = Array.isArray(list) ? list : [];
    draftMetadata.forEach((meta) => {
      const previewEl = filePreviews[meta.slot];
      if (previewEl && !files[meta.slot]) {
        previewEl.innerHTML = `<p>Draft filename: <strong>${escapeHtml(meta.name)}</strong> (${formatBytes(meta.size)}) · re-select file for session preview</p>`;
      }
    });
  }

  function setSlotFile(slotKey, file) {
    if (previewUrls[slotKey]) {
      URL.revokeObjectURL(previewUrls[slotKey]);
      previewUrls[slotKey] = null;
    }

    files[slotKey] = file || null;
    if (file) {
      draftMetadata = draftMetadata.filter((item) => item.slot !== slotKey);
    }

    const previewEl = filePreviews[slotKey];
    if (!previewEl) return;

    if (!file) {
      previewEl.innerHTML = '';
      return;
    }

    const limitNote = file.size > MAX_PREVIEW_FILE_BYTES ? ' · over 10 MB (add share link)' : '';
    const isImage = /^image\/(jpeg|png|webp|gif)$/i.test(file.type);
    let thumbHtml = '';

    if (isImage) {
      const url = URL.createObjectURL(file);
      previewUrls[slotKey] = url;
      thumbHtml = `<img class="file-preview-thumb" src="${url}" alt="Preview of ${escapeHtml(file.name)}">`;
    }

    previewEl.innerHTML = `
      <p><strong>${escapeHtml(file.name)}</strong> (${formatBytes(file.size)}${escapeHtml(limitNote)}) · metadata only on Spark</p>
      ${thumbHtml}
    `;
  }

  function getMetadataList() {
    const active = FILE_SLOTS.map((slot) => {
      const file = files[slot.key];
      if (!file) return null;
      return {
        slot: slot.key,
        label: slot.label,
        name: file.name,
        size: file.size,
        type: file.type || 'application/octet-stream',
      };
    }).filter(Boolean);

    return active.length ? active : draftMetadata;
  }

  function hasAnyFile() {
    return FILE_SLOTS.some((slot) => Boolean(files[slot.key])) || draftMetadata.length > 0;
  }

  function resetAll() {
    draftMetadata = [];
    FILE_SLOTS.forEach((slot) => {
      if (fileInputs[slot.key]) fileInputs[slot.key].value = '';
      setSlotFile(slot.key, null);
    });
  }

  return { setDraftMetadata, setSlotFile, getMetadataList, hasAnyFile, resetAll };
}

export function saveDraft(step, data) {
  try {
    const payload = { savedAt: new Date().toISOString(), step, data };
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true, savedAt: payload.savedAt };
  } catch {
    return { ok: false };
  }
}

export function restoreDraft(fields, slotManager, onRestored) {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const data = parsed?.data;
    if (!data || typeof data !== 'object') return;

    Object.entries({
      country: data.country,
      region: data.region,
      clinicName: data.clinicName,
      dentistName: data.dentistName,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
      patientRef: data.patientRef,
      practiceName: data.practiceName,
      prcLicense: data.prcLicense,
      practiceAddress: data.practiceAddress,
      monthlyVolume: data.monthlyVolume,
      caseType: data.caseType,
      dueDate: data.dueDate,
      toothNumbers: data.toothNumbers,
      shade: data.shade,
      stumpShade: data.stumpShade,
      externalFileLink: data.externalFileLink,
      notes: data.notes,
    }).forEach(([key, val]) => {
      const el = fields[key];
      if (el && typeof val === 'string' && !el.value) el.value = val;
    });

    if (Array.isArray(data.rxChecklist)) {
      const checkedSet = new Set(data.rxChecklist);
      document.querySelectorAll('input[name="rx_specs"]').forEach((cb) => {
        if (checkedSet.has(cb.value)) cb.checked = true;
      });
    }

    if (Array.isArray(data.fileMetadata) && data.fileMetadata.length) {
      slotManager.setDraftMetadata(data.fileMetadata);
    }

    onRestored?.(parsed.savedAt);
  } catch {
    // Ignore malformed draft payloads
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
