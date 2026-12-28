import { CASE_STAGES, getStageIndex } from '../features/cases/case-status.js';

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderCaseTimeline(container, { status = 'received', timeline = [] } = {}) {
  if (!container) return;

  const currentIdx = getStageIndex(status);
  const notesByStatus = new Map();

  for (const event of Array.isArray(timeline) ? timeline : []) {
    if (event?.status && !notesByStatus.has(event.status)) {
      notesByStatus.set(event.status, event);
    }
  }

  container.innerHTML = CASE_STAGES.map((stage, idx) => {
    const isDone = idx < currentIdx || status === 'delivered';
    const isCurrent = idx === currentIdx && status !== 'delivered';
    const rowClass = isCurrent ? 'is-current' : isDone ? 'is-done' : '';
    const stateLabel = isCurrent ? 'Current stage' : isDone ? 'Completed' : 'Upcoming';
    const event = notesByStatus.get(stage.key);

    const stamp = event?.at?.toDate
      ? event.at.toDate().toLocaleString()
      : typeof event?.at === 'string'
        ? event.at
        : '';

    const noteHtml = event?.note
      ? `<div class="tracker-note">${escapeHtml(event.note)}${stamp ? ` <span class="muted">(${escapeHtml(stamp)})</span>` : ''}</div>`
      : '';

    return `
      <li class="tracker-step ${rowClass}">
        <div class="tracker-rail">
          <div class="tracker-node">${isDone ? '✓' : idx + 1}</div>
          ${idx < CASE_STAGES.length - 1 ? '<div class="tracker-line"></div>' : ''}
        </div>
        <div class="tracker-body">
          <div class="tracker-title">${escapeHtml(stage.label)}</div>
          <div class="tracker-desc muted">${escapeHtml(stage.desc)}</div>
          <div class="tracker-state">${stateLabel}</div>
          ${noteHtml}
        </div>
      </li>
    `;
  }).join('');
}
