import { CASE_STAGES, getStageIndex, normalizeCaseStatus } from './case-status.js';

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

function formatStamp(value) {
  if (!value) return 'Pending';
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function renderCaseTimeline(container, caseData = {}) {
  if (!container) return;

  const currentKey = normalizeCaseStatus(caseData.status);
  const currentIdx = getStageIndex(currentKey);
  const history = Array.isArray(caseData.statusHistory) ? caseData.statusHistory : [];

  const historyByStage = new Map();
  for (const entry of history) {
    if (entry?.status) {
      historyByStage.set(normalizeCaseStatus(entry.status), entry);
    }
  }

  const stepsHtml = CASE_STAGES.map((stage, idx) => {
    const state =
      idx < currentIdx ? 'is-done' : idx === currentIdx ? 'is-current' : 'is-upcoming';
    const entry = historyByStage.get(stage.key);
    const stamp =
      entry?.at
        ? formatStamp(entry.at)
        : idx === currentIdx && caseData.updatedAt
          ? formatStamp(caseData.updatedAt)
          : idx === 0 && caseData.createdAt
            ? formatStamp(caseData.createdAt)
            : 'Upcoming';

    const note =
      entry?.note ||
      (idx === currentIdx ? caseData.latestNote : '') ||
      stage.detail;

    const actor = entry?.by ? ` · ${esc(entry.by)}` : '';

    return `
      <li class="timeline-step ${state}" aria-current="${idx === currentIdx ? 'step' : 'false'}">
        <span class="timeline-marker" aria-hidden="true">
          ${idx < currentIdx ? '✓' : idx + 1}
        </span>
        <div class="timeline-content">
          <div class="timeline-row">
            <strong>${esc(stage.label)}</strong>
            <time class="timeline-time">${esc(stamp)}</time>
          </div>
          <p class="timeline-detail">${esc(note)}${actor}</p>
        </div>
      </li>
    `;
  }).join('');

  container.innerHTML = `
    <div class="case-timeline-card" aria-label="Case progress timeline">
      <div class="timeline-head">
        <span class="eyebrow">Live Case Milestone</span>
        <span class="timeline-badge">Stage ${currentIdx + 1} of ${CASE_STAGES.length}</span>
      </div>
      <ol class="case-timeline">${stepsHtml}</ol>
    </div>
  `;
}
