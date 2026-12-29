const SVG_NS = 'http://www.w3.org/2000/svg';
export const ODONTOGRAM_VIEW_W = 720;
export const ODONTOGRAM_VIEW_H = 920;

export const FDI_TOOTH_NAMES = {
  11: 'UR Central incisor', 12: 'UR Lateral incisor', 13: 'UR Canine',
  14: 'UR 1st premolar', 15: 'UR 2nd premolar', 16: 'UR 1st molar',
  17: 'UR 2nd molar', 18: 'UR 3rd molar',
  21: 'UL Central incisor', 22: 'UL Lateral incisor', 23: 'UL Canine',
  24: 'UL 1st premolar', 25: 'UL 2nd premolar', 26: 'UL 1st molar',
  27: 'UL 2nd molar', 28: 'UL 3rd molar',
  31: 'LL Central incisor', 32: 'LL Lateral incisor', 33: 'LL Canine',
  34: 'LL 1st premolar', 35: 'LL 2nd premolar', 36: 'LL 1st molar',
  37: 'LL 2nd molar', 38: 'LL 3rd molar',
  41: 'LR Central incisor', 42: 'LR Lateral incisor', 43: 'LR Canine',
  44: 'LR 1st premolar', 45: 'LR 2nd premolar', 46: 'LR 1st molar',
  47: 'LR 2nd molar', 48: 'LR 3rd molar',
};

const TOOTH_SHAPES = {
  incisor: {
    outline: 'M -28 -11 C -26 -24 26 -24 28 -11 C 28 3 16 19 0 21 C -16 19 -28 3 -28 -11 Z',
    fissure: 'M -18 -9 C -18 -13 -8 -14 0 -14 C 8 -14 18 -13 18 -9 C 18 -5 11 -3 5 -2 C 5 4 6 12 1 13 C -4 13 -5 5 -5 -2 C -11 -3 -18 -5 -18 -9 Z',
  },
  canine: {
    outline: 'M -25 -8 C -23 -23 23 -23 25 -8 C 26 7 12 20 0 23 C -12 20 -26 7 -25 -8 Z',
    fissure: 'M -15 -5 C -12 -12 -4 -14 0 -13 C 4 -14 12 -12 15 -5 C 14 -1 8 2 4 4 C 4 9 3 14 0 15 C -3 14 -4 9 -4 4 C -8 2 -14 -1 -15 -5 Z',
  },
  premolar: {
    outline: 'M -30 -5 C -30 -18 -14 -21 0 -21 C 14 -21 30 -18 30 -5 C 30 9 16 20 0 20 C -16 20 -30 9 -30 -5 Z',
    fissure: 'M -14 -10 C -9 -10 -4 -7 0 -7 C 4 -7 9 -10 14 -10 C 16 -8 14 -5 9 -4 C 6 -2 6 2 9 4 C 14 5 16 8 14 10 C 9 10 4 7 0 7 C -4 7 -9 10 -14 10 C -16 8 -14 5 -9 4 C -6 2 -6 -2 -9 -4 C -14 -5 -16 -8 -14 -10 Z',
  },
  molar6: {
    outline: 'M -34 -14 C -28 -27 -8 -29 8 -26 C 24 -25 36 -14 35 2 C 36 16 24 27 8 27 C -8 29 -28 27 -34 12 C -38 2 -38 -4 -34 -14 Z',
    fissure: 'M -12 -14 C -5 -19 4 -15 6 -9 C 11 -8 16 -4 14 2 C 12 7 7 9 6 14 C 3 19 -5 20 -10 15 C -14 11 -11 5 -8 1 C -11 -2 -16 -6 -12 -14 Z',
  },
  molar7: {
    outline: 'M -33 -12 C -31 -25 -13 -28 2 -27 C 19 -26 33 -19 34 -4 C 35 12 25 26 8 27 C -9 28 -29 24 -33 10 C -36 2 -36 -4 -33 -12 Z',
    fissure: 'M -2 -20 C 1 -20 3 -14 3 -8 C 9 -11 16 -14 18 -11 C 20 -8 13 -4 7 -1 C 14 0 21 2 20 6 C 19 9 12 7 6 5 C 10 10 13 17 10 19 C 7 21 3 14 0 9 C -3 14 -7 19 -10 17 C -13 15 -9 9 -6 5 C -11 7 -17 8 -18 5 C -19 2 -13 0 -7 -1 C -13 -4 -19 -8 -17 -11 C -15 -14 -9 -11 -4 -8 C -4 -14 -5 -20 -2 -20 Z',
  },
  molar8: {
    outline: 'M -31 -11 C -27 -24 -11 -26 4 -25 C 20 -25 32 -16 32 -1 C 32 14 21 25 5 25 C -12 26 -28 23 -32 9 C -35 1 -34 -3 -31 -11 Z',
    fissure: 'M -3 -16 C 1 -17 4 -11 3 -5 C 8 -7 15 -9 17 -6 C 19 -2 12 1 6 3 C 11 7 16 12 13 15 C 10 18 5 12 2 7 C -1 12 -5 18 -9 16 C -12 14 -9 8 -6 3 C -11 2 -17 0 -17 -4 C -17 -7 -10 -7 -5 -5 C -6 -11 -7 -15 -3 -16 Z',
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
    tx: ODONTOGRAM_VIEW_W - t.tx,
    rot: -t.rot,
    scaleX: -1,
    scaleY: 1,
    nx: ODONTOGRAM_VIEW_W - t.nx,
    cx: ODONTOGRAM_VIEW_W - t.cx,
  })),
  ...UPPER_RIGHT_DATA.map((t) => ({
    ...t,
    id: 40 + t.d,
    ty: ODONTOGRAM_VIEW_H - t.ty,
    rot: -t.rot,
    scaleX: 1,
    scaleY: -1,
    ny: ODONTOGRAM_VIEW_H - t.ny,
    cy: ODONTOGRAM_VIEW_H - t.cy,
  })),
  ...UPPER_RIGHT_DATA.map((t) => ({
    ...t,
    id: 30 + t.d,
    tx: ODONTOGRAM_VIEW_W - t.tx,
    ty: ODONTOGRAM_VIEW_H - t.ty,
    scaleX: -1,
    scaleY: -1,
    nx: ODONTOGRAM_VIEW_W - t.nx,
    ny: ODONTOGRAM_VIEW_H - t.ny,
    cx: ODONTOGRAM_VIEW_W - t.cx,
    cy: ODONTOGRAM_VIEW_H - t.cy,
  })),
];

export function normalizeToothIds(selectedTeeth = [], rawToothNumbers = '') {
  const fromSelection = Array.isArray(selectedTeeth) ? selectedTeeth : [];
  const fromInput = String(rawToothNumbers || '')
    .split(/[\s,;]+/)
    .map((token) => Number(token.trim()))
    .filter((num) => Number.isInteger(num) && num >= 11 && num <= 48);

  return [...new Set([...fromSelection, ...fromInput])].sort((a, b) => a - b);
}

export function formatTeethSummaryHtml(selectedTeeth = [], rawToothNumbers = '', escapeHtml) {
  const unique = normalizeToothIds(selectedTeeth, rawToothNumbers);
  if (!unique.length) return '—';

  const formatArch = (list) =>
    list
      .map((n) => {
        const name = FDI_TOOTH_NAMES[n];
        return name ? `${n} <span class="tooth-name">(${escapeHtml(name)})</span>` : String(n);
      })
      .join(', ');

  const upper = unique.filter((n) => n >= 11 && n <= 28);
  const lower = unique.filter((n) => n >= 31 && n <= 48);
  const parts = [];
  if (upper.length) parts.push(`<div><strong>Upper:</strong> ${formatArch(upper)}</div>`);
  if (lower.length) parts.push(`<div><strong>Lower:</strong> ${formatArch(lower)}</div>`);
  return `${parts.join('')}<div class="teeth-count">${unique.length} selected</div>`;
}

export function renderReviewOdontogramHtml(selectedTeeth = [], rawToothNumbers = '') {
  const unique = normalizeToothIds(selectedTeeth, rawToothNumbers);
  if (!unique.length) return '';

  const selectedSet = new Set(unique);
  const teethMarkup = ALL_TEETH.map((tooth) => {
    const shape = TOOTH_SHAPES[tooth.type];
    const isSelected = selectedSet.has(tooth.id);
    const transform = `translate(${tooth.tx}, ${tooth.ty}) rotate(${tooth.rot}) scale(${tooth.scaleX}, ${tooth.scaleY})`;

    return `
      <g class="tooth-group${isSelected ? ' is-selected' : ''}" transform="${transform}">
        <path class="tooth-outline" d="${shape.outline}"></path>
        <path class="tooth-fissure" d="${shape.fissure}"></path>
      </g>
      <text class="tooth-number" x="${tooth.nx}" y="${tooth.ny}">${tooth.id}</text>
    `;
  }).join('');

  return `
    <div class="review-odontogram" aria-label="Selected teeth preview">
      <svg viewBox="0 0 ${ODONTOGRAM_VIEW_W} ${ODONTOGRAM_VIEW_H}" role="img" aria-label="FDI odontogram review chart">
        <text class="arch-label" x="${ODONTOGRAM_VIEW_W / 2}" y="46">UPPER</text>
        <text class="arch-label" x="${ODONTOGRAM_VIEW_W / 2}" y="${ODONTOGRAM_VIEW_H - 46}">LOWER</text>
        ${teethMarkup}
      </svg>
    </div>
  `;
}

export function createOdontogramController({
  teethLayer,
  numbersLayer,
  checkboxLayer,
  selectionSummary,
  clearAllBtn,
  toothNumbersInput,
  onSelectionChange,
}) {
  const toothRefs = new Map();

  function getSelectedToothIds() {
    const ids = [];
    toothRefs.forEach(({ checkbox }, id) => {
      if (checkbox.checked) ids.push(id);
    });
    return ids.sort((a, b) => a - b);
  }

  function updateSummary() {
    const ids = getSelectedToothIds();
    if (selectionSummary) {
      selectionSummary.textContent = ids.length
        ? `Selected: ${ids.join(', ')} (${ids.length})`
        : 'Selected: None (0)';
    }
    if (clearAllBtn) {
      clearAllBtn.disabled = ids.length === 0;
    }
  }

  function syncFromInput() {
    const raw = toothNumbersInput?.value || '';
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
    updateSummary();
  }

  function clearAll() {
    toothRefs.forEach(({ group, checkbox }) => {
      checkbox.checked = false;
      group.classList.remove('is-selected');
    });
    if (toothNumbersInput) toothNumbersInput.value = '';
    updateSummary();
  }

  function render() {
    if (!teethLayer || !numbersLayer || !checkboxLayer) return;
    teethLayer.innerHTML = '';
    numbersLayer.innerHTML = '';
    checkboxLayer.innerHTML = '';
    toothRefs.clear();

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
      teethLayer.appendChild(g);

      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('x', tooth.nx);
      text.setAttribute('y', tooth.ny);
      text.setAttribute('class', 'tooth-number');
      text.textContent = String(tooth.id);
      numbersLayer.appendChild(text);

      const wrap = document.createElement('label');
      wrap.className = 'tooth-checkbox-wrap';
      wrap.style.left = `${(tooth.cx / ODONTOGRAM_VIEW_W) * 100}%`;
      wrap.style.top = `${(tooth.cy / ODONTOGRAM_VIEW_H) * 100}%`;
      wrap.title = `Tooth ${tooth.id}`;

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'tooth-checkbox';
      checkbox.value = String(tooth.id);
      checkbox.setAttribute('aria-label', `Select tooth ${tooth.id}`);

      wrap.appendChild(checkbox);
      checkboxLayer.appendChild(wrap);
      toothRefs.set(tooth.id, { group: g, checkbox });

      const onChange = () => {
        g.classList.toggle('is-selected', checkbox.checked);
        const ids = getSelectedToothIds();
        if (toothNumbersInput) toothNumbersInput.value = ids.join(', ');
        updateSummary();
        onSelectionChange?.(ids);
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

    updateSummary();
  }

  return { render, getSelectedToothIds, syncFromInput, clearAll };
}
