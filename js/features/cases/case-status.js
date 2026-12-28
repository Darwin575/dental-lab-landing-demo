export const CASE_STAGES = [
  {
    key: 'received',
    label: 'Case Received',
    shortLabel: 'Received',
    detail: 'Intake logged, reference verified, and preflight check queued.',
  },
  {
    key: 'in_production',
    label: 'CAD / Milling & Lab Work',
    shortLabel: 'In Production',
    detail: 'Margin design, scan alignment, and fabrication in progress.',
  },
  {
    key: 'qc',
    label: 'Quality Control & Shade Check',
    shortLabel: 'QC Check',
    detail: 'Fit, contacts, FDI tooth count, and shade verified before dispatch.',
  },
  {
    key: 'shipped',
    label: 'Dispatched to Clinic',
    shortLabel: 'Shipped',
    detail: 'Handed off to courier or clinic pickup with tracking details.',
  },
  {
    key: 'delivered',
    label: 'Delivered',
    shortLabel: 'Delivered',
    detail: 'Received by clinic; ready for chairside try-in or cementation.',
  },
];

const STAGE_INDEX = new Map(CASE_STAGES.map((s, i) => [s.key, i]));

export function normalizeCaseStatus(status) {
  return STAGE_INDEX.has(status) ? status : 'received';
}

export function getStageIndex(status) {
  return STAGE_INDEX.get(normalizeCaseStatus(status)) ?? 0;
}
